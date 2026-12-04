#!/usr/bin/env node
'use strict';
/* Tests for /api/safe ("I'm safe" messages, lib/safe.js).

     node tools/test_safe.js

   Nothing leaves this machine: Upstash is replaced by an in-memory fake of
   `fetch`. */

const assert = require('assert');
const crypto = require('crypto');

process.env.KV_REST_API_URL = 'https://kv.test';
process.env.KV_REST_API_TOKEN = 'test';
process.env.TELEGRAM_BOT_TOKEN = 'tok';
process.env.TELEGRAM_WEBHOOK_SECRET = 'hook-secret';
process.env.TELEGRAM_BOT_USERNAME = 'nd_test_bot';
const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const vapid = crypto.createECDH('prime256v1'); vapid.generateKeys();
process.env.VAPID_PUBLIC_KEY = b64u(vapid.getPublicKey());
process.env.VAPID_PRIVATE_KEY = b64u(vapid.getPrivateKey());
process.env.VAPID_SUBJECT = 'mailto:test@example.com';

const SAFE = require('../lib/safe');
const SAFETG = require('../lib/safetg');
const signup = require('../api/signup');

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---------- fakes ---------- */
const kv = new Map(), ttl = new Map();
function redis(a) {
  const [c, k, ...r] = a; const C = String(c).toUpperCase();
  switch (C) {
    case 'GET': return kv.has(k) ? kv.get(k) : null;
    case 'SET': { if (r.includes('NX') && kv.has(k)) return null; kv.set(k, r[0]); const i = r.indexOf('EX'); if (i >= 0) ttl.set(k, r[i + 1]); return 'OK'; }
    case 'HSET': { const h = kv.get(k) || new Map(); h.set(r[0], r[1]); kv.set(k, h); return 1; }
    case 'HLEN': return kv.has(k) ? kv.get(k).size : 0;
    case 'HEXISTS': return kv.has(k) && kv.get(k).has(r[0]) ? 1 : 0;
    case 'HDEL': { let n = 0; if (kv.has(k)) r.forEach(f => { if (kv.get(k).delete(f)) n++; }); return n; }
    case 'HGETALL': return kv.has(k) ? [].concat(...[...kv.get(k)].map(([f, v]) => [f, v])) : [];
    case 'SADD': { const st = kv.get(k) || new Set(); r.forEach(x => st.add(x)); kv.set(k, st); return 1; }
    case 'SMEMBERS': return kv.has(k) ? [...kv.get(k)] : [];
    case 'DEL': return kv.delete(k) ? 1 : 0;
    case 'INCR': { const v = parseInt(kv.get(k) || '0', 10) + 1; kv.set(k, String(v)); return v; }
    case 'EXPIRE': ttl.set(k, r[0]); return 1;
    default: throw new Error('fake redis: ' + C);
  }
}
global.fetch = async (url, opts) => {
  url = String(url); opts = opts || {};
  const json = o => ({ ok: true, status: 200, json: async () => o });
  if (url === 'https://kv.test') return json({ result: redis(JSON.parse(opts.body)) });
  if (url === 'https://kv.test/pipeline') return json(JSON.parse(opts.body).map(a => ({ result: redis(a) })));
  if (url.startsWith('https://api.telegram.org/bot')) { sentTg.push(JSON.parse(opts.body)); return json({ ok: true }); }
  if (url.startsWith('https://fcm.googleapis.com/')) {
    sentPush.push(url);
    const code = url.endsWith('/gone') ? 410 : 201;
    return { ok: code < 300, status: code, json: async () => ({}) };
  }
  throw new Error('unexpected fetch ' + url);
};
const sentTg = [], sentPush = [];
const reset = () => { kv.clear(); ttl.clear(); sentTg.length = 0; sentPush.length = 0; };

let ipN = 0;
function call(body, opt) {
  opt = opt || {};
  return new Promise((resolve, reject) => {
    const res = {
      code: 200, headers: {}, body: undefined,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(o) { this.body = o; resolve(this); return this; },
      end() { resolve(this); return this; }
    };
    const req = {
      method: opt.method || 'POST',
      query: { fn: 'safe' },
      headers: Object.assign({ origin: 'https://www.nepaldisaster.com', 'x-real-ip': opt.ip || ('10.0.0.' + (++ipN % 250)) }, opt.headers || {}),
      body
    };
    Promise.resolve(signup(req, res)).catch(reject);
  });
}

/* ---------- phone numbers ---------- */
test('Nepal mobile numbers in every common form key the same', () => {
  const want = '9779841234567';
  ['9841234567', '+977 984-1234567', '00977 9841234567', '977-9841234567', '(984) 123 4567', '+9779841234567']
    .forEach(s => assert.strictEqual(SAFE.normPhone(s), want, s));
  assert.strictEqual(SAFE.normPhone('9741234567'), '9779741234567');
  assert.strictEqual(SAFE.normPhone('9611234567'), '9779611234567');
});
test('Nepal landlines and foreign numbers are accepted', () => {
  assert.strictEqual(SAFE.normPhone('01-4412345'), '97714412345');
  assert.strictEqual(SAFE.normPhone('+977 1 4412345'), '97714412345');
  assert.strictEqual(SAFE.normPhone('+81 90 1234 5678'), '819012345678');
  assert.strictEqual(SAFE.normPhone('001 212 555 0100'), '12125550100');
});
test('things that are not phone numbers are refused', () => {
  ['', '123', '98412345', '98412345678', '8841234567', 'abc9841234567', '98-41+234567', '+0 123 456 7890',
    '+1234567890123456', '9841234567; DROP', null, undefined, 9841234567 * 1000]
    .forEach(s => assert.strictEqual(SAFE.normPhone(s), null, String(s)));
});
test('the number itself is never stored, only a hash of it', async () => {
  reset();
  await call({ action: 'post', phone: '9841234567', status: 'safe' });
  const dump = JSON.stringify([...kv.entries()]);
  assert.ok(!/9841234567|984123/.test(dump), dump);
  assert.ok([...kv.keys()].some(k => /^safe:[0-9a-f]{40}$/.test(k)));
});

/* ---------- notes ---------- */
test('notes are plain text: links, markup and control characters go, 100 characters at most', () => {
  assert.strictEqual(SAFE.cleanNote('At school <b>with</b> Ama'), 'At school bwith/b Ama');
  assert.strictEqual(SAFE.cleanNote('Call me https://evil.example/x now'), 'Call me now');
  assert.strictEqual(SAFE.cleanNote('see www.bad.example and bad.com/pay'), 'see and');
  assert.strictEqual(SAFE.cleanNote('line1\nline2\u0007'), 'line1 line2');
  assert.strictEqual(Array.from(SAFE.cleanNote('क'.repeat(150))).length, 100);
  assert.strictEqual(SAFE.cleanNote('धुन्चेको स्कूलमा आमासँग छु।'), 'धुन्चेको स्कूलमा आमासँग छु।');
});

/* ---------- the endpoint ---------- */
test('post then read, newest first, with district and note', async () => {
  reset();
  let r = await call({ action: 'post', phone: '9841234567', status: 'safe_away', district: 'Rasuwa', note: 'At the school in Dhunche' });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.pin, false);
  r = await call({ action: 'post', phone: '+977 9841234567', status: 'safe' });
  r = await call({ action: 'read', phone: '984-1234567' });
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.body.found, true);
  assert.deepStrictEqual(r.body.msgs.map(m => m.status), ['safe', 'safe_away']);
  assert.strictEqual(r.body.msgs[1].district, 'rasuwa');
  assert.strictEqual(r.body.msgs[1].note, 'At the school in Dhunche');
  assert.ok(Math.abs(r.body.msgs[0].t - Date.now()) < 5000);
  assert.strictEqual(r.headers['Cache-Control'], 'no-store');
});
test('messages expire after 30 days and only the 10 newest are kept', async () => {
  reset();
  for (let i = 0; i < 12; i++) await call({ action: 'post', phone: '9841234567', status: 'safe', note: 'n' + i });
  const r = await call({ action: 'read', phone: '9841234567' });
  assert.strictEqual(r.body.msgs.length, 10);
  assert.strictEqual(r.body.msgs[0].note, 'n11');
  const k = [...kv.keys()].find(x => x.startsWith('safe:'));
  assert.strictEqual(ttl.get(k), 30 * 24 * 3600);
});
test('an unknown number reads as not found, not as an error', async () => {
  reset();
  const r = await call({ action: 'read', phone: '9800000000' });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.found, false); assert.deepStrictEqual(r.body.msgs, []);
});
test('bad input is refused', async () => {
  reset();
  assert.strictEqual((await call({ action: 'post', phone: '123', status: 'safe' })).body.error, 'phone');
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'dead' })).body.error, 'status');
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe', district: 'Atlantis' })).body.error, 'district');
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '12' })).body.error, 'pin format');
  assert.strictEqual((await call({ action: 'list', phone: '9841234567' })).body.error, 'bad action');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' }, { method: 'GET' })).code, 405);
  assert.strictEqual((await call('not json')).code, 400);
  assert.strictEqual(kv.size === 0 || [...kv.keys()].every(k => k.startsWith('rl:')), true);
});
test('other sites cannot write', async () => {
  reset();
  const r = await call({ action: 'post', phone: '9841234567', status: 'safe' }, { headers: { origin: 'https://evil.example' } });
  assert.strictEqual(r.code, 403);
  assert.ok(![...kv.keys()].some(k => k.startsWith('safe:')));
});

/* ---------- PIN ---------- */
test('with a PIN: reading, adding and deleting all need it', async () => {
  reset();
  let r = await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '4821' });
  assert.strictEqual(r.body.pin, true);
  const stored = [...kv.values()].join(' ');
  assert.ok(!stored.includes('4821'), 'PIN stored in clear');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.error, 'pin needed');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567', pin: '1111' })).body.error, 'pin wrong');
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'help' })).body.error, 'pin needed');
  r = await call({ action: 'read', phone: '9841234567', pin: '4821' });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.msgs.length, 1);
  assert.strictEqual((await call({ action: 'delete', phone: '9841234567', pin: '0000' })).body.error, 'pin wrong');
  r = await call({ action: 'delete', phone: '9841234567', pin: '4821' });
  assert.strictEqual(r.body.deleted, true);
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.found, false);
});
test('a PIN cannot be added later, and without one nothing can be deleted', async () => {
  reset();
  await call({ action: 'post', phone: '9841234567', status: 'safe' });
  const r = await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '9999' });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.pin, false);
  assert.strictEqual((await call({ action: 'delete', phone: '9841234567', pin: '9999' })).body.error, 'no pin');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.msgs.length, 2);
});
test('wrong PINs lock the number for an hour; a missing PIN does not count', async () => {
  reset();
  await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '4821' });
  for (let i = 0; i < 20; i++) assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.error, 'pin needed');
  for (let i = 0; i < 10; i++) assert.strictEqual((await call({ action: 'read', phone: '9841234567', pin: String(1000 + i) })).body.error, 'pin wrong');
  const r = await call({ action: 'read', phone: '9841234567', pin: '4821' });
  assert.strictEqual(r.code, 429); assert.strictEqual(r.body.error, 'pin locked');
});

/* ---------- verified through Telegram ---------- */
let upd = 0;
function tg(message, opt) {
  opt = opt || {};
  return new Promise((resolve, reject) => {
    const res = {
      code: 200, body: undefined, headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(o) { this.body = o; resolve(this); return this; },
      end() { resolve(this); return this; }
    };
    const req = { method: 'POST', query: { fn: 'telegram' },
      headers: { 'x-telegram-bot-api-secret-token': opt.secret || 'hook-secret' },
      body: { update_id: ++upd, message } };
    Promise.resolve(signup(req, res)).catch(reject);
  });
}
const ME = 555001, OTHER = 555002;
const dm = (extra, from) => Object.assign({ message_id: upd, chat: { id: from || ME, type: 'private' }, from: { id: from || ME } }, extra);
const say = text => tg(dm({ text }));
const share = (phone, userId) => tg(dm({ contact: { phone_number: phone, user_id: userId == null ? ME : userId, first_name: 'A' } }));
const btns = r => (r.body.reply_markup && r.body.reply_markup.keyboard || []).map(row => row[0]);

test('Telegram: /safe asks for the number with a share button', async () => {
  reset();
  const r = await say('/safe');
  assert.strictEqual(r.body.method, 'sendMessage');
  assert.strictEqual(btns(r)[0].request_contact, true);
});
test('Telegram: a contact that is not the sender\'s own is refused and nothing is stored', async () => {
  reset();
  const r = await share('9779841234567', OTHER);
  assert.ok(/own number/.test(r.body.text));
  assert.ok(![...kv.keys()].some(k => k.startsWith('safe')));
  const r2 = await tg(dm({ contact: { phone_number: '9779841234567', first_name: 'A' } }));   // no user_id: a typed contact
  assert.ok(/own number/.test(r2.body.text));
});
test('Telegram: own number → status buttons → a verified message the website shows as verified', async () => {
  reset();
  let r = await share('+977 984-1234567');
  assert.deepStrictEqual(btns(r).map(b => b.text), ['I\'m safe', 'I\'m safe, staying somewhere else', 'I need help']);
  const dump = JSON.stringify([...kv.entries()]);
  assert.ok(!/9841234567|984123/.test(dump), 'number stored: ' + dump);
  r = await say('I\'m safe, staying somewhere else');
  assert.ok(/verified/.test(r.body.text)); assert.strictEqual(r.body.reply_markup.remove_keyboard, true);
  await call({ action: 'post', phone: '9841234567', status: 'help', note: 'fake' });
  r = await call({ action: 'read', phone: '9841234567' });
  assert.strictEqual(r.body.owner, true);
  assert.deepStrictEqual(r.body.msgs.map(m => [m.status, m.verified]), [['help', false], ['safe_away', true]]);
});
test('Telegram: "I need help" also gives the hotline numbers', async () => {
  reset();
  await share('9779841234567');
  const r = await say('I need help');
  assert.ok(/1234/.test(r.body.text) && /100/.test(r.body.text));
});
test('Telegram: a status tap before sharing a number asks for the number', async () => {
  reset();
  const r = await say('I\'m safe');
  assert.strictEqual(btns(r)[0].request_contact, true);
  assert.ok(![...kv.keys()].some(k => k.startsWith('safe:')));
});
test('a squatter\'s website PIN is dropped when the owner proves the number', async () => {
  reset();
  await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '1111' });   // someone else got there first
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.error, 'pin needed');
  const r = await share('9779841234567');
  assert.ok(/PIN had been set/.test(r.body.text));
  await say('I\'m safe');
  const read = await call({ action: 'read', phone: '9841234567' });
  assert.strictEqual(read.code, 200); assert.strictEqual(read.body.msgs.length, 2);
  // and the website still can't put a PIN back on
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '2222' })).body.pin, false);
  assert.strictEqual((await call({ action: 'delete', phone: '9841234567', pin: '1111' })).body.error, 'no pin');
});
test('Telegram: only the owner sets or removes a PIN; /safe_clear deletes everything', async () => {
  reset();
  await share('9779841234567');
  await say('I\'m safe');
  assert.ok(/PIN set/.test((await say('/safe_pin 4821')).body.text));
  assert.ok(![...kv.values()].join(' ').includes('4821'), 'PIN stored in clear');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.error, 'pin needed');
  assert.strictEqual((await call({ action: 'read', phone: '9841234567', pin: '4821' })).body.msgs.length, 1);
  assert.ok(/4 to 6 digits/.test((await say('/safe_pin 12')).body.text));
  assert.ok(/removed/.test((await say('/safe_pin off')).body.text));
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).code, 200);
  assert.ok(/deleted/.test((await say('/safe_clear')).body.text));
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' })).body.found, false);
});
test('Telegram: /note goes on the newest verified message, never on a website one', async () => {
  reset();
  await share('9779841234567');
  assert.ok(/status first/.test((await say('/note At school')).body.text));
  await say('I\'m safe');
  await call({ action: 'post', phone: '9841234567', status: 'help' });
  assert.ok(/Note added/.test((await say('/note At the school in Dhunche https://x.example')).body.text));
  const m = (await call({ action: 'read', phone: '9841234567' })).body.msgs;
  assert.strictEqual(m[0].note, ''); assert.strictEqual(m[1].note, 'At the school in Dhunche');
});
test('Telegram: commands that need a proven number ask for it first, and /safe_forget unlinks', async () => {
  reset();
  for (const c of ['/note hi', '/safe_pin 4821', '/safe_clear']) assert.strictEqual(btns(await say(c))[0].request_contact, true, c);
  await share('9779841234567');
  assert.strictEqual(btns(await say('/safe'))[0].text, 'I\'m safe');
  assert.ok(/no longer knows/.test((await say('/safe_forget')).body.text));
  assert.strictEqual(btns(await say('/safe'))[0].request_contact, true);
});
test('Telegram: the site\'s Nepali link sets Nepali, and groups are told to use a private chat', async () => {
  reset();
  let r = await say('/start safe_ne');
  assert.strictEqual(btns(r)[0].text, 'मेरो फोन नम्बर साझा गर्नुहोस्');
  r = await share('9779841234567');
  assert.strictEqual(btns(r)[0].text, 'म सुरक्षित छु');
  r = await tg({ message_id: 1, chat: { id: -100, type: 'group' }, from: { id: ME }, text: '/safe' });
  assert.ok(/private chat/.test(r.body.text));
  assert.ok(![...kv.keys()].some(k => k.startsWith('safetg:t_-100')));
});
test('Telegram: alert commands and stray text still go where they did', async () => {
  reset();
  assert.ok(/warnings/.test((await say('/help')).body.text));
  assert.deepStrictEqual((await say('hello')).body, { ok: true });
  assert.strictEqual(SAFETG.wants({ chat: { type: 'private' }, text: 'I\'m safe' }), true);
  assert.strictEqual(SAFETG.wants({ chat: { type: 'group' }, text: 'I\'m safe' }), false);
  assert.strictEqual(SAFETG.wants({ chat: { type: 'group' }, contact: {} }), false);
  assert.strictEqual((await tg(dm({ text: '/safe' }), { secret: 'wrong' })).code, 401);
});

/* ---------- notify me ---------- */
function browserSub(path) {
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  return { endpoint: 'https://fcm.googleapis.com/fcm/send/' + (path || 'abc123'), keys: { p256dh: b64u(e.getPublicKey()), auth: b64u(crypto.randomBytes(16)) } };
}
test('notify me: a browser can watch a number before any message exists, and hears about the first one', async () => {
  reset();
  let r = await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: browserSub(), lang: 'en' });
  assert.strictEqual(r.code, 200);
  assert.ok(!/9841234567/.test(JSON.stringify([...kv.entries()].map(([k, v]) => [k, v instanceof Map ? [...v] : v]))), 'number stored');
  await call({ action: 'post', phone: '9841234567', status: 'safe', note: 'secret note' });
  assert.strictEqual(sentPush.length, 1);
});
test('notify me: Telegram watchers get the status and whether it is verified, never the note', async () => {
  reset();
  const r = await call({ action: 'watch', phone: '9841234567', via: 'telegram', lang: 'en' });
  assert.ok(/^[0-9a-f]{24}$/.test(r.body.token));
  const fam = 777001;
  const w = await tg(dm({ text: '/start w_' + r.body.token }, fam));
  assert.ok(/ending 4567/.test(w.body.text), w.body.text);
  assert.ok(/expired/.test((await tg(dm({ text: '/start w_' + r.body.token }, fam))).body.text), 'token reused');
  await call({ action: 'post', phone: '9841234567', status: 'help', note: 'send money to x' });
  assert.strictEqual(sentTg.length, 1);
  assert.strictEqual(sentTg[0].chat_id, fam);
  assert.ok(/I need help/.test(sentTg[0].text) && /Not verified/.test(sentTg[0].text) && !/money/.test(sentTg[0].text));
  // the owner's verified message is marked so
  await share('9779841234567'); await say('I\'m safe');
  assert.strictEqual(sentTg.length, 2);
  assert.ok(/Verified/.test(sentTg[1].text));
});
test('notify me: website messages notify at most once per 10 minutes; verified ones always do', async () => {
  reset();
  await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: browserSub() });
  for (let i = 0; i < 5; i++) await call({ action: 'post', phone: '9841234567', status: 'safe' });
  assert.strictEqual(sentPush.length, 1);
  await share('9779841234567'); await say('I\'m safe'); await say('I need help');
  assert.strictEqual(sentPush.length, 3);
});
test('notify me: a PIN guards watching, and the notice then says only that there is a message', async () => {
  reset();
  await call({ action: 'post', phone: '9841234567', status: 'safe', pin: '4821' });
  assert.strictEqual((await call({ action: 'watch', phone: '9841234567', via: 'telegram' })).body.error, 'pin needed');
  const r = await call({ action: 'watch', phone: '9841234567', via: 'telegram', pin: '4821' });
  await tg(dm({ text: '/start w_' + r.body.token }, 777002));
  kv.delete('safewn:' + [...kv.keys()].find(k => k.startsWith('safe:')).slice(5));
  await call({ action: 'post', phone: '9841234567', status: 'help', pin: '4821' });
  assert.strictEqual(sentTg.length, 1);
  assert.ok(/has a PIN/.test(sentTg[0].text) && !/need help/.test(sentTg[0].text), sentTg[0].text);
});
test('notify me: at most 10 watchers per number; gone browsers are dropped; unwatch and /safe_unwatch stop it', async () => {
  reset();
  for (let i = 0; i < 10; i++) assert.strictEqual((await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: browserSub(i === 0 ? 'gone' : 'b' + i) })).code, 200);
  assert.strictEqual((await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: browserSub('b99') })).body.error, 'full');
  assert.strictEqual((await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: { endpoint: 'https://evil.example/x', keys: {} } })).body.error, 'subscription');
  await call({ action: 'post', phone: '9841234567', status: 'safe' });
  assert.strictEqual(sentPush.length, 10);
  const h = [...kv.entries()].find(([k]) => k.startsWith('safew:'))[1];
  assert.strictEqual(h.size, 9, 'gone browser kept');
  await call({ action: 'unwatch', phone: '9841234567', endpoint: browserSub('b1').endpoint });
  assert.strictEqual(h.size, 8);
  reset();
  const r = await call({ action: 'watch', phone: '9841234567', via: 'telegram' });
  await tg(dm({ text: '/start w_' + r.body.token }, 777003));
  assert.ok(/Stopped/.test((await tg(dm({ text: '/safe_unwatch' }, 777003))).body.text));
  await call({ action: 'post', phone: '9841234567', status: 'safe' });
  assert.strictEqual(sentTg.length, 0);
});
test('notify me: a failing notification never fails the post', async () => {
  reset();
  await call({ action: 'watch', phone: '9841234567', via: 'push', subscription: browserSub() });
  const real = global.fetch;
  global.fetch = async (url, o) => { if (String(url).startsWith('https://fcm')) throw new Error('push down'); return real(url, o); };
  try { assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe' })).code, 200); }
  finally { global.fetch = real; }
});

/* ---------- limits ---------- */
test('one connection is limited per hour', async () => {
  reset();
  for (let i = 0; i < 10; i++) assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe' }, { ip: '1.2.3.4' })).code, 200);
  assert.strictEqual((await call({ action: 'post', phone: '9841234567', status: 'safe' }, { ip: '1.2.3.4' })).code, 429);
  for (let i = 0; i < 40; i++) assert.strictEqual((await call({ action: 'read', phone: '98' + String(10000000 + i) }, { ip: '5.6.7.8' })).code, 200);
  assert.strictEqual((await call({ action: 'read', phone: '9841234567' }, { ip: '5.6.7.8' })).code, 429);
});
test('the KV store failing gives a plain 503', async () => {
  reset();
  const real = global.fetch;
  global.fetch = async () => { throw new Error('down'); };
  try {
    const r = await call({ action: 'read', phone: '9841234567' });
    assert.strictEqual(r.code, 503); assert.strictEqual(r.body.error, 'unavailable');
  } finally { global.fetch = real; }
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('ok   ' + name); }
    catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); }
  }
  console.log(`\n${passed}/${tests.length} passed`);
  process.exit(passed === tests.length ? 0 : 1);
})();
