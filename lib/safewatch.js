'use strict';
/* =========================================================================
   "I'm safe": tell family when a new message is posted under a number.

   Family who look a number up can ask to hear when a message is left under
   it, as a browser notification (web push) or a Telegram message. Watching
   needs what reading needs: the number, and the PIN if one is set. It works
   before any message exists, which is the point: "nothing yet, tell me".

   Stored, for 30 days from when it was set:
     safew:<number key>   HASH  watcher id → { t:'push', endpoint, keys, lang, end }
                                          or { t:'tg', chat, lang, end }
     safewc:<chat id>     SET   number keys a Telegram chat watches (for /safe_unwatch)
     safewt:<token>       a one-time link token for Telegram, 15 minutes
     safewn:<number key>  a 10-minute quiet window after a website message
   `end` is the last 4 digits, so the notification can say which number it is
   about. The number itself is never stored.

   What a notification says: the status, and whether it is verified. Never
   the note (anyone can write a website note), and nothing at all but "a new
   message" when the number has a PIN, since the PIN guards the content.
   Website messages notify at most once per 10 minutes per number, so nobody
   can flood a family by posting fake ones; verified messages always notify.
   ========================================================================= */

const crypto = require('crypto');
const { cmd, pipeline } = require('./kv');
const WP = require('./webpush');
const TG = require('./telegram');

const TTL_S = 30 * 24 * 3600;
const MAX_WATCHERS = 10;
const QUIET_S = 600;
const TOKEN_S = 900;
const BUDGET_MS = 8000;

const T = {
  en: {
    st: { safe: 'I\'m safe', safe_away: 'I\'m safe, staying somewhere else', help: 'I need help' },
    title: end => 'New I\'m safe message: number ending ' + end,
    v: 'Verified: sent from this number\'s Telegram.',
    nv: 'Not verified: anyone who knows the number could have written it.',
    pin: 'This number has a PIN. Open nepaldisaster.com/safe and use it to read the message.',
    read: 'Read it at nepaldisaster.com/safe.',
    stop: 'Send /safe_unwatch to stop these messages.'
  },
  ne: {
    st: { safe: 'म सुरक्षित छु', safe_away: 'म सुरक्षित छु, अर्कै ठाउँमा बसेको छु', help: 'मलाई सहयोग चाहियो' },
    title: end => 'म सुरक्षित छु: ' + end + ' मा टुङ्गिने नम्बरमा नयाँ सन्देश',
    v: 'पुष्टि भएको: यही नम्बरको टेलिग्रामबाट पठाइएको।',
    nv: 'पुष्टि नभएको: नम्बर थाहा भएजो कोहीले लेखेको हुन सक्छ।',
    pin: 'यो नम्बरमा पिन छ। nepaldisaster.com/safe खोलेर पिनसहित सन्देश पढ्नुहोस्।',
    read: 'nepaldisaster.com/safe मा पढ्नुहोस्।',
    stop: 'यी सन्देश रोक्न /safe_unwatch पठाउनुहोस्।'
  }
};

const wKey = key => 'safew:' + key.slice(5);   // key is "safe:<hash>"
const pushId = endpoint => 'p_' + crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 24);
const tgWid = chat => 't_' + String(chat).replace(/[^0-9-]/g, '').slice(0, 20);
const lastFour = num => String(num).slice(-4);
const langOf = l => (l === 'ne' ? 'ne' : 'en');

async function add(key, id, rec) {
  const k = wKey(key);
  const [n, has] = await pipeline([['HLEN', k], ['HEXISTS', k, id]]);
  if (!has && n >= MAX_WATCHERS) return false;
  await pipeline([['HSET', k, id, JSON.stringify(rec)], ['EXPIRE', k, TTL_S]]);
  return true;
}

/* Web push. Returns 'ok', 'full' or 'bad'. */
async function watchPush(key, num, sub, lang) {
  if (!sub || !WP.validEndpoint(sub.endpoint) || !WP.validKeys(sub.keys)) return 'bad';
  const ok = await add(key, pushId(sub.endpoint), { t: 'push', endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, lang: langOf(lang), end: lastFour(num) });
  return ok ? 'ok' : 'full';
}
async function unwatchPush(key, endpoint) { await cmd(['HDEL', wKey(key), pushId(endpoint)]); }

/* Telegram: the page gets a one-time token and opens t.me/<bot>?start=w_<token>,
   so the number never goes into a link or a chat. */
async function tgToken(key, num, lang) {
  const token = crypto.randomBytes(12).toString('hex');
  await cmd(['SET', 'safewt:' + token, JSON.stringify({ k: key, end: lastFour(num), l: langOf(lang) }), 'EX', TOKEN_S]);
  return token;
}
/* Called by the bot on /start w_<token>. Returns { end, lang } or null / 'full'. */
async function tgRedeem(token, chat) {
  if (!/^[0-9a-f]{24}$/.test(String(token))) return null;
  const raw = await cmd(['GET', 'safewt:' + token]);
  if (!raw) return null;
  await cmd(['DEL', 'safewt:' + token]);
  let o; try { o = JSON.parse(raw); } catch (_) { return null; }
  if (!o || typeof o.k !== 'string') return null;
  if (!(await add(o.k, tgWid(chat), { t: 'tg', chat, lang: o.l, end: o.end }))) return 'full';
  await pipeline([['SADD', 'safewc:' + tgWid(chat), o.k], ['EXPIRE', 'safewc:' + tgWid(chat), TTL_S]]);
  return { end: o.end, lang: o.l };
}
/* /safe_unwatch: stop every number this chat watches. Returns how many. */
async function tgStopAll(chat) {
  const keys = (await cmd(['SMEMBERS', 'safewc:' + tgWid(chat)])) || [];
  const cmds = keys.map(k => ['HDEL', wKey(k), tgWid(chat)]);
  cmds.push(['DEL', 'safewc:' + tgWid(chat)]);
  await pipeline(cmds);
  return keys.length;
}

function text(w, msg, hasPin) {
  const L = T[langOf(w.lang)];
  if (hasPin) return { title: L.title(w.end), body: L.pin };
  return { title: L.title(w.end), body: L.st[msg.s] + '. ' + (msg.v ? L.v : L.nv) + ' ' + L.read };
}

/* After a message is saved. Never throws: a failed notification must not
   fail the post. Returns how many were sent (for tests). */
async function fanOut(key, msg, hasPin) {
  try {
    if (!msg.v) {
      const fresh = await cmd(['SET', 'safewn:' + key.slice(5), '1', 'NX', 'EX', QUIET_S]);
      if (fresh !== 'OK') return 0;
    }
    const all = (await cmd(['HGETALL', wKey(key)])) || [];
    const list = [];
    for (let i = 0; i + 1 < all.length; i += 2) { try { list.push([all[i], JSON.parse(all[i + 1])]); } catch (_) {} }
    if (!list.length) return 0;
    const push = WP.config(), tg = TG.config();
    let timer;
    const deadline = new Promise(r => { timer = setTimeout(r, BUDGET_MS, 'late'); });
    let sent = 0;
    const gone = [];
    await Promise.race([deadline, Promise.allSettled(list.map(async ([id, w]) => {
      const m = text(w, msg, hasPin);
      let out = null;
      if (w.t === 'push' && push) out = await WP.send(w, { title: m.title, body: m.body, tag: 'nd-safe-' + w.end, url: '/safe' }, { config: push, ttl: 24 * 3600, urgency: msg.s === 'help' ? 'high' : 'normal' });
      else if (w.t === 'tg' && tg) out = await TG.send(w.chat, m.title + '\n\n' + m.body + '\n\n' + T[langOf(w.lang)].stop, tg);
      if (out && out.ok) sent++;
      if (out && out.gone) gone.push(id);
    }))]);
    clearTimeout(timer);
    if (gone.length) await cmd(['HDEL', wKey(key)].concat(gone));
    return sent;
  } catch (_) { return 0; }
}

module.exports = { watchPush, unwatchPush, tgToken, tgRedeem, tgStopAll, fanOut, MAX_WATCHERS };
