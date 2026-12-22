'use strict';
/* =========================================================================
   /api/safe: "I'm safe" messages, kept under a phone number.

   Modelled on Japan's disaster message board (NTT web171 and 171 by voice):
   after a disaster, the person in trouble leaves a short message under their
   own phone number, and family anywhere look it up by that number. Phone
   lines and data are jammed after a big event; one person writing once
   replaces dozens of calls.

   POST { action:"post", phone, status, district?, note?, pin? }
   POST { action:"read", phone, pin? }
   POST { action:"delete", phone, pin }
   POST { action:"watch", phone, pin?, via:"push", subscription, lang }   tell me when they post
   POST { action:"watch", phone, pin?, via:"telegram", lang }             → { token } for t.me/<bot>?start=w_<token>
   POST { action:"unwatch", phone, endpoint }

   What is stored, under KV key safe:<hash of the number>, for 30 days:
     { pin: <scrypt hash> | null, msgs: [ { t, s, d, n } ] }   newest first, 10 at most
   - The number itself is never stored, only a keyed hash of it.
   - Nothing is listed or searchable. A message can be read only by someone
     who already knows the exact number (and the PIN, if one was set).
   - A PIN, if set with the first message, is needed to read, to add a
     message and to delete. Without a PIN, anyone who knows the number can
     read and add; the page says so before anyone writes.
   - status is one of a few fixed choices; district must be one of the 77;
     note is up to 100 characters of plain text with links removed.
   - Per-IP limits, and a limit on wrong PINs per number, stop guessing. A
     missing PIN is not counted as a wrong one, so nobody can lock a family
     out just by looking the number up.

   Who wrote it. The website can't tell whether the person typing a number
   owns it, so every message left here is shown as "not verified". The owner
   can prove the number through the Telegram bot (lib/safetg.js): Telegram
   shares a user's own number only when that user taps "Share my phone
   number". Messages sent that way carry v:1 and show as verified, and the
   record gets own:1. A verified owner also beats a squatter: a PIN set
   from the website (pinV absent) is dropped the moment the owner proves the
   number, and only the owner can then set one (pinV:1).
   ========================================================================= */

const crypto = require('crypto');
const { pipeline, cmd } = require('./kv');
const { clientIp } = require('./auth');
const P = require('./places');
const W = require('./safewatch');

const TTL_S = 30 * 24 * 3600;
const MAX_MSGS = 10;
const STATUSES = ['safe', 'safe_away', 'help'];
const NOTE_MAX = 100;
const LIMITS = { post: 10, read: 40, delete: 10, watch: 10, unwatch: 20 };   // per IP per hour
const PIN_TRIES = 10;                                  // wrong PINs per number per hour
const PEPPER = process.env.SAFE_PEPPER || 'nepaldisaster.com/safe/v1';

/* A phone number → the digits we key on, in international form, or null.
   Nepal mobile 98xxxxxxxx / 97xxxxxxxx / 96xxxxxxxx, with or without +977;
   Nepal landline 0xx-xxxxxxx; any other country written with + or 00. */
function normPhone(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length > 24 || /[^0-9+\-\s().]/.test(s)) return null;
  let d = s.replace(/[^0-9+]/g, '');
  if (d.indexOf('+') > 0) return null;
  let intl = false;
  if (d.startsWith('+')) { d = d.slice(1); intl = true; }
  else if (d.startsWith('00')) { d = d.slice(2); intl = true; }
  if (!/^[0-9]+$/.test(d)) return null;
  if (!intl) {
    if (/^9[678][0-9]{8}$/.test(d)) return '977' + d;
    if (/^0[1-9][0-9]{5,8}$/.test(d)) return '977' + d.slice(1);
    if (/^977(9[678][0-9]{8}|[1-9][0-9]{5,8})$/.test(d)) return d;
    return null;
  }
  if (d.startsWith('977')) return /^977(9[678][0-9]{8}|[1-9][0-9]{5,8})$/.test(d) ? d : null;
  return /^[1-9][0-9]{6,14}$/.test(d) ? d : null;
}

function keyFor(num) { return 'safe:' + crypto.createHmac('sha256', PEPPER).update(num).digest('hex').slice(0, 40); }
function validPin(p) { return typeof p === 'string' && /^[0-9]{4,6}$/.test(p); }
function hashPin(pin, salt) {
  salt = salt || crypto.randomBytes(12).toString('hex');
  return salt + ':' + crypto.scryptSync(pin, salt, 24).toString('hex');
}
function pinOk(pin, stored) {
  if (!stored) return true;
  if (!validPin(pin)) return false;
  const salt = stored.split(':')[0];
  const a = Buffer.from(hashPin(pin, salt)), b = Buffer.from(stored);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* Plain text only: no links, no markup characters, no control characters. */
function cleanNote(n) {
  let s = String(n == null ? '' : n).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  s = s.replace(/\b(?:https?:\/\/|www\.)\S*/gi, '').replace(/\b[a-z0-9-]+\.(?:com|net|org|np|io|me|info|xyz|ly|co)(?:\/\S*)?/gi, '');
  s = s.replace(/[<>{}[\]\\`]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, NOTE_MAX).join('');
}

// The iPhone and Android apps' own addresses: the browser inside them needs to be told it may read the answer.
const PHONE = ['capacitor://localhost', 'https://localhost'];

// Same check as lib/alerts/subscribe.js: only the site's own pages may write.
function sameSite(req) {
  const o = String(req.headers.origin || '');
  if (!o) return req.headers['sec-fetch-site'] === 'same-origin';
  try {
    const h = new URL(o).hostname;
    return h === 'nepaldisaster.com' || h.endsWith('.nepaldisaster.com') || h.endsWith('.vercel.app') || h === 'localhost';
  } catch (_) { return false; }
}

async function limited(kind, req) {
  const rk = 'rl:safe:' + kind + ':' + clientIp(req) + ':' + new Date().toISOString().slice(0, 13);
  const [hits] = await pipeline([['INCR', rk], ['EXPIRE', rk, 3700]]);
  return !(hits <= LIMITS[kind]);
}
async function pinTriesLeft(key) {
  const v = await cmd(['GET', 'pinfail:' + key]);
  return PIN_TRIES - (parseInt(v, 10) || 0);
}
async function pinFailed(key) { await pipeline([['INCR', 'pinfail:' + key], ['EXPIRE', 'pinfail:' + key, 3600]]); }

async function load(key) {
  const raw = await cmd(['GET', key]);
  if (!raw) return null;
  try { const o = JSON.parse(raw); return o && Array.isArray(o.msgs) ? o : null; } catch (_) { return null; }
}
const view = msgs => msgs.map(m => ({ t: m.t, status: m.s, district: m.d || null, note: m.n || '', verified: !!m.v }));
async function store(key, rec) { await cmd(['SET', key, JSON.stringify(rec), 'EX', TTL_S]); }

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (PHONE.includes(req.headers.origin)) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.status(204).end();
      return;
    }
  }
  if (req.method !== 'POST') { res.status(405).json({ error: 'post only' }); return; }
  if (!sameSite(req)) { res.status(403).json({ error: 'forbidden' }); return; }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { b = null; } }
  if (!b || typeof b !== 'object') { res.status(400).json({ error: 'bad request' }); return; }
  const action = b.action;
  if (!Object.prototype.hasOwnProperty.call(LIMITS, action)) { res.status(400).json({ error: 'bad action' }); return; }
  const num = normPhone(b.phone);
  if (!num) { res.status(400).json({ error: 'phone' }); return; }
  const pin = b.pin == null || b.pin === '' ? null : String(b.pin);
  if (pin != null && !validPin(pin)) { res.status(400).json({ error: 'pin format' }); return; }

  try {
    if (await limited(action, req)) { res.status(429).json({ error: 'slow down' }); return; }
    const key = keyFor(num);
    // Stopping your own browser's notifications needs no PIN: it only removes this endpoint.
    if (action === 'unwatch') { await W.unwatchPush(key, String(b.endpoint || '')); res.status(200).json({ ok: true }); return; }
    const rec = await load(key);

    // Every action on a number with a PIN checks it, with a cap on wrong tries.
    if (rec && rec.pin) {
      if (await pinTriesLeft(key) <= 0) { res.status(429).json({ error: 'pin locked' }); return; }
      if (!pin) { res.status(403).json({ error: 'pin needed' }); return; }
      if (!pinOk(pin, rec.pin)) { await pinFailed(key); res.status(403).json({ error: 'pin wrong' }); return; }
    }

    if (action === 'read') {
      res.status(200).json({ ok: true, found: !!(rec && rec.msgs.length), pin: !!(rec && rec.pin), owner: !!(rec && rec.own), msgs: rec ? view(rec.msgs) : [] });
      return;
    }
    if (action === 'watch') {
      if (b.via === 'telegram') {
        if (!require('./telegram').config()) { res.status(503).json({ error: 'telegram off' }); return; }
        res.status(200).json({ ok: true, token: await W.tgToken(key, num, b.lang) });
        return;
      }
      if (b.via !== 'push') { res.status(400).json({ error: 'via' }); return; }
      if (!require('./webpush').config()) { res.status(503).json({ error: 'push off' }); return; }
      const r = await W.watchPush(key, num, b.subscription, b.lang);
      if (r === 'bad') { res.status(400).json({ error: 'subscription' }); return; }
      if (r === 'full') { res.status(409).json({ error: 'full' }); return; }
      res.status(200).json({ ok: true });
      return;
    }
    if (action === 'delete') {
      if (!rec) { res.status(200).json({ ok: true, deleted: false }); return; }
      if (!rec.pin) { res.status(403).json({ error: 'no pin' }); return; }   // without a PIN, nobody can prove the number is theirs
      await cmd(['DEL', key]);
      res.status(200).json({ ok: true, deleted: true });
      return;
    }
    // post
    if (STATUSES.indexOf(b.status) < 0) { res.status(400).json({ error: 'status' }); return; }
    const d = b.district ? P.findDistrict(String(b.district)) : null;
    if (b.district && !d) { res.status(400).json({ error: 'district' }); return; }
    const msg = { t: Date.now(), s: b.status };
    if (d) msg.d = d.key;
    const note = cleanNote(b.note);
    if (note) msg.n = note;
    const next = rec || { pin: pin ? hashPin(pin) : null, msgs: [] };
    next.msgs = [msg].concat(next.msgs).slice(0, MAX_MSGS);
    await store(key, next);
    await W.fanOut(key, msg, !!next.pin);
    res.status(200).json({ ok: true, pin: !!next.pin, owner: !!next.own, msgs: view(next.msgs) });
  } catch (_) {
    res.status(503).json({ error: 'unavailable' });
  }
};

/* ---- the verified owner (called from the Telegram bot, lib/safetg.js) ----
   `key` is keyFor(number) for a number Telegram has confirmed belongs to the
   person. None of these check a PIN: proving the number outranks a PIN. */

/* Mark the number as proven. A PIN someone set from the website is dropped,
   since nothing showed that person owned the number. Returns { pinDropped }. */
async function claim(key) {
  const rec = (await load(key)) || { pin: null, msgs: [] };
  const pinDropped = !!(rec.pin && !rec.pinV);
  if (pinDropped) { rec.pin = null; delete rec.pinV; }
  rec.own = 1;
  await store(key, rec);
  if (pinDropped) await cmd(['DEL', 'pinfail:' + key]);
  return { pinDropped };
}
async function ownerPost(key, status, note) {
  if (STATUSES.indexOf(status) < 0) throw new Error('status');
  const rec = (await load(key)) || { pin: null, msgs: [] };
  const msg = { t: Date.now(), s: status, v: 1 };
  const n = cleanNote(note);
  if (n) msg.n = n;
  rec.own = 1;
  rec.msgs = [msg].concat(rec.msgs).slice(0, MAX_MSGS);
  await store(key, rec);
  await W.fanOut(key, msg, !!rec.pin);
  return msg;
}
/* Put a note on the owner's newest verified message. false if there is none. */
async function ownerNote(key, note) {
  const rec = await load(key);
  const m = rec && rec.msgs.find(x => x.v);
  const n = cleanNote(note);
  if (!m || !n) return false;
  m.n = n;
  await store(key, rec);
  return true;
}
/* pin: 4 to 6 digits to set one, null to remove it. */
async function ownerPin(key, pin) {
  if (pin != null && !validPin(pin)) throw new Error('pin format');
  const rec = (await load(key)) || { pin: null, msgs: [] };
  rec.own = 1;
  if (pin == null) { rec.pin = null; delete rec.pinV; } else { rec.pin = hashPin(pin); rec.pinV = 1; }
  await store(key, rec);
  await cmd(['DEL', 'pinfail:' + key]);
}
async function ownerClear(key) { await cmd(['DEL', key]); }

module.exports.normPhone = normPhone;
module.exports.validPin = validPin;
module.exports.claim = claim;
module.exports.ownerPost = ownerPost;
module.exports.ownerNote = ownerNote;
module.exports.ownerPin = ownerPin;
module.exports.ownerClear = ownerClear;
module.exports.cleanNote = cleanNote;
module.exports.keyFor = keyFor;
module.exports.STATUSES = STATUSES;
