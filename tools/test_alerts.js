#!/usr/bin/env node
'use strict';
/* Tests for alert sign-up: push encryption, alert rules, the Telegram bot,
   /api/subscribe, /api/telegram and /api/notify.

     node tools/test_alerts.js

   Nothing leaves this machine. Upstash, BIPAD, the push services and Telegram
   are all replaced by an in-memory fake of `fetch`, so no real notification
   or Telegram message can be sent. The keys below are throwaway test keys. */

const assert = require('assert');
const crypto = require('crypto');

process.env.KV_REST_API_URL = 'https://kv.test';
process.env.KV_REST_API_TOKEN = 'test';

const WP = require('../lib/webpush');
const R = require('../lib/alertrules');
const TG = require('../lib/telegram');
const P = require('../lib/places');

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const hex = s => Buffer.from(s, 'hex');

/* ---------- fakes ---------- */
const kv = new Map(), ttl = new Map(), sets = new Map();
function redis(a) {
  const [c, k, ...r] = a; const C = String(c).toUpperCase();
  const set = () => sets.get(k) || (sets.set(k, new Set()), sets.get(k));
  switch (C) {
    case 'GET': return kv.has(k) ? kv.get(k) : null;
    case 'MGET': return [k, ...r].map(x => kv.has(x) ? kv.get(x) : null);
    case 'SET': {
      if (r.includes('NX') && kv.has(k)) return null;
      kv.set(k, r[0]); return 'OK';
    }
    case 'DEL': { const had = kv.delete(k) || sets.delete(k); return had ? 1 : 0; }
    case 'INCR': { const v = (parseInt(kv.get(k) || '0', 10) + 1); kv.set(k, String(v)); return v; }
    case 'EXPIRE': ttl.set(k, r[0]); return 1;
    case 'SADD': { const s = set(); let n = 0; r.forEach(x => { if (!s.has(x)) { s.add(x); n++; } }); return n; }
    case 'SREM': { const s = set(); let n = 0; r.forEach(x => { if (s.delete(x)) n++; }); return n; }
    case 'SMEMBERS': return [...(sets.get(k) || [])];
    case 'SUNIONSTORE': { const u = new Set(r.flatMap(x => [...(sets.get(x) || [])])); u.size ? sets.set(k, u) : sets.delete(k); return u.size; }
    case 'SCARD': return (sets.get(k) || new Set()).size;
    default: throw new Error('fake redis: ' + C);
  }
}
const sent = [];            // every request that would have left the machine
let bipadAlerts = null, bipadRivers = null, pushStatus = 201;
global.fetch = async (url, opts) => {
  url = String(url); opts = opts || {};
  const json = (o, status) => ({ ok: (status || 200) < 400, status: status || 200, json: async () => o, text: async () => JSON.stringify(o) });
  if (url === 'https://kv.test') return json({ result: redis(JSON.parse(opts.body)) });
  if (url === 'https://kv.test/pipeline') return json(JSON.parse(opts.body).map(a => ({ result: redis(a) })));
  if (url.startsWith('https://bipadportal.gov.np/api/v1/alert/')) return bipadAlerts ? json(bipadAlerts) : json({}, 503);
  if (url.startsWith('https://bipadportal.gov.np/api/v1/river-stations/')) return bipadRivers ? json(bipadRivers) : json({}, 503);
  if (url.startsWith('https://fcm.googleapis.com/')) { sent.push({ kind: 'push', url, opts }); return json({}, pushStatus); }
  if (url.startsWith('https://api.telegram.org/')) { sent.push({ kind: 'tg', url, body: JSON.parse(opts.body) }); return json({ ok: true }); }
  throw new Error('unexpected fetch ' + url);
};
function resetWorld() { kv.clear(); ttl.clear(); sets.clear(); sent.length = 0; bipadAlerts = null; bipadRivers = null; pushStatus = 201; }

function call(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      code: 200, headers: {}, body: undefined,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(o) { this.body = o; resolve(this); return this; },
      end() { resolve(this); return this; }
    };
    Promise.resolve(handler(Object.assign({ headers: {}, query: {} }, req), res)).catch(reject);
  });
}

/* Browser-side keys for a fake subscriber, and the receiving end of RFC 8291. */
function browser() {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  return { ecdh, auth, keys: { p256dh: WP.b64u(ecdh.getPublicKey()), auth: WP.b64u(auth) } };
}
function decrypt(body, b) {
  const salt = body.subarray(0, 16), idlen = body[20], asPublic = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const h = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  const prkKey = h(b.auth, b.ecdh.computeSecret(asPublic));
  const ikm = h(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), b.ecdh.getPublicKey(), asPublic, Buffer.from([1])]));
  const prk = h(salt, ikm);
  const cek = h(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = h(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.strictEqual(pt[pt.length - 1], 2, 'last-record delimiter');
  return pt.subarray(0, pt.length - 1).toString();
}

/* ---------- web push ---------- */
test('encryption matches a fixed vector made with the reference http_ece library', () => {
  const ua = crypto.createECDH('prime256v1'); ua.setPrivateKey(hex('c9f58f89813e9f8e872e71f42aa64e1757c9254dcc62b72ddc010bb4043ea11c'));
  const keys = { p256dh: WP.b64u(ua.getPublicKey()), auth: WP.b64u(hex('05305932a1c7eabe13b6cec9fda48882')) };
  const out = WP.encrypt('When I grow up, I want to be a watermelon', keys, {
    asPrivate: hex('6a0c5a22e3d2b9a7e9b5f2c4c9f1e0d8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2'), salt: hex('0c6bfaadad67958803092d454676f397')
  });
  assert.strictEqual(out.toString('hex'),
    '0c6bfaadad67958803092d454676f397000010004104515eb572a0cc9119527bd5ead502e9bd9b7bdaa6c11d6bd1b6c1ccfa5ed56c062e661210326728bc14f16cbb1a708dd46171545d693fc701fd41016202bab219895e2b197c9130f10c0df3f77295795827de80b8bbf5ead2681904b3780f4a0d0cbae18670782e5bd41b69edf421108039a4db59facf69e3dd72');
});
test('encryption round-trips with Nepali text', () => {
  const b = browser();
  const msg = JSON.stringify({ title: 'बाढी खतरा: सिन्धुली', body: 'नदी किनारबाट टाढा रहनुहोस्' });
  assert.strictEqual(decrypt(WP.encrypt(msg, b.keys), b), msg);
});
const vapid = (() => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { publicKey: WP.b64u(e.getPublicKey()), privateKey: WP.b64u(e.getPrivateKey()), subject: 'mailto:alerts@example.com' }; })();
test('VAPID header is a valid ES256 JWT for the push service origin', () => {
  const h = WP.vapidHeader('https://fcm.googleapis.com/fcm/send/xyz', vapid, Date.UTC(2026, 11, 4));
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
  assert.ok(m); assert.strictEqual(m[4], vapid.publicKey);
  const claims = JSON.parse(WP.unb64u(m[2]).toString());
  assert.strictEqual(claims.aud, 'https://fcm.googleapis.com');
  assert.strictEqual(claims.sub, vapid.subject);
  assert.ok(claims.exp - Date.UTC(2026, 11, 4) / 1000 <= 24 * 3600);
  const pub = WP.unb64u(vapid.publicKey);
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: WP.b64u(pub.subarray(1, 33)), y: WP.b64u(pub.subarray(33)) }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(m[1] + '.' + m[2]), { key, dsaEncoding: 'ieee-p1363' }, WP.unb64u(m[3])));
});
test('only real push services are accepted as endpoints', () => {
  assert.ok(WP.validEndpoint('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(WP.validEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'));
  assert.ok(WP.validEndpoint('https://web.push.apple.com/abc'));
  ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x',
    'https://user@fcm.googleapis.com/x', 'https://169.254.169.254/latest', 'javascript:alert(1)', ''].forEach(u => assert.ok(!WP.validEndpoint(u), u));
  assert.ok(WP.validKeys(browser().keys));
  assert.ok(!WP.validKeys({ p256dh: 'AAAA', auth: 'AAAA' }));
});

/* ---------- alert rules ---------- */
const NOW = Date.UTC(2026, 11, 4, 6, 0);
const ago = min => new Date(NOW - min * 60000).toISOString();
function alertRow(id, kind, title, minAgo, f) {
  return { id, referenceType: kind, title, createdOn: ago(minAgo), referenceData: JSON.stringify([{ fields: f || {} }]) };
}
const ROWS = [
  alertRow(1, 'river', 'Flood warning at Golanjor-7, Sindhuli', 20, { title: 'Kamala at Chisapani', water_level: 5.61, warning_level: 4.8, danger_level: 5.4, status: 'ABOVE DANGER LEVEL' }),
  alertRow(2, 'river', 'Flood warning at Golanjor-7, Sindhuli', 400, { title: 'Old reading', status: 'ABOVE DANGER LEVEL' }),
  alertRow(3, 'rain', 'Heavy rainfall at Bharatpur-1, Chitawan', 30, { title: 'Bharatpur rain', status: 'ABOVE WARNING LEVEL' }),
  alertRow(4, 'road', 'Road blocked at Mugling, Chitawan', 10, {}),
  alertRow(5, 'river', 'Flood warning at Somewhere-1, Atlantis', 10, { status: 'ABOVE DANGER LEVEL' })
];
test('district levels come only from fresh river and rain alerts', () => {
  const L = R.districtLevels(ROWS, NOW);
  assert.deepStrictEqual(Object.keys(L).sort(), ['d:chitwan', 'd:sindhuli']);
  assert.strictEqual(L['d:sindhuli'].level, 2);
  assert.strictEqual(L['d:sindhuli'].events.length, 1, 'the 400-minute-old alert is ignored');
  assert.strictEqual(L['d:chitwan'].level, 1, 'rain warning, road closure ignored');
});
test('a river alert at or above its danger mark counts as danger even without the label', () => {
  const L = R.districtLevels([alertRow(9, 'river', 'Flood warning at X-1, Sindhuli', 5, { water_level: 5.4, danger_level: 5.4, warning_level: 4.8, status: 'ABOVE WARNING LEVEL' })], NOW);
  assert.strictEqual(L['d:sindhuli'].level, 2);
});
test('station levels skip old or unknown readings', () => {
  const L = R.stationLevels([
    { id: 5, name: 'Narayani at Devghat', status: 'danger', old: false },
    { id: 6, name: 'B', status: 'warning', old: true },
    { id: 7, name: 'C', status: 'unknown', old: false },
    { id: 8, name: 'D', status: 'normal', old: false }
  ]);
  assert.deepStrictEqual(Object.keys(L).sort(), ['r:5', 'r:8']);
  assert.strictEqual(L['r:8'].level, 0);
});
test('messages go out only when a level rises, with hysteresis and no all-clear', () => {
  const H = 3600 * 1000;
  let s = null, d;
  d = R.decide(s, 0, 0); assert.ok(!d.send); s = d.state;
  d = R.decide(s, 1, 1); assert.ok(d.send); s = d.state;              // nothing → warning
  d = R.decide(s, 1, 2); assert.ok(!d.send); s = d.state;             // still warning
  d = R.decide(s, 2, 3); assert.ok(d.send); s = d.state;              // warning → danger
  d = R.decide(s, 1, 4); assert.ok(!d.send); s = d.state;             // falls back: silent
  d = R.decide(s, 2, 5); assert.ok(!d.send); s = d.state;             // bobbing back up within 3 h: silent
  d = R.decide(s, 0, 6); assert.ok(!d.send); s = d.state;             // quiet: no "all clear"
  d = R.decide(s, 0, 6 + 2 * H); assert.ok(!d.send); s = d.state;
  d = R.decide(s, 0, 6 + 3 * H); assert.ok(!d.send); s = d.state;     // 3 h quiet: reset
  assert.strictEqual(s.sent, 0);
  d = R.decide(s, 1, 7 + 3 * H); assert.ok(d.send);                   // a new event is announced again
});
test('message text names the station, its reading and the source, in English and Nepali', () => {
  const L = R.districtLevels(ROWS, NOW);
  const en = R.message('d:sindhuli', L['d:sindhuli'], 'en');
  assert.strictEqual(en.title, 'Flood danger: Sindhuli');
  assert.ok(/Kamala at Chisapani is above its danger level: 5\.61 m \(danger mark 5\.4 m\)/.test(en.body), en.body);
  assert.ok(/DHM via BIPAD, 11:25 NPT/.test(en.body), en.body);
  const ne = R.message('d:sindhuli', L['d:sindhuli'], 'ne');
  assert.ok(ne.title.indexOf('सिन्धुली') > 0 && /५\.६१/.test(ne.body), ne.body);
  const all = JSON.stringify([en, ne, R.message('d:chitwan', L['d:chitwan'], 'en')]);
  assert.ok(!/all clear|safe now|सुरक्षित छ/i.test(all));
  assert.ok(R.message('r:5', { level: 2, station: { name: 'Narayani at Devghat', level: 8.1, danger: 8, warning: 7, trend: 'rising', t: NOW } }, 'en').body.indexOf('8.1 m (danger mark 8 m)') > 0);
});
test('every message opens with the one thing to do, which differs by level, and gives 1234', () => {
  const L = R.districtLevels(ROWS, NOW);
  const en = R.message('d:sindhuli', L['d:sindhuli'], 'en'), ne = R.message('d:sindhuli', L['d:sindhuli'], 'ne');
  assert.ok(en.body.startsWith('Move to higher ground now, away from rivers.'), en.body);
  assert.ok(ne.body.startsWith('अहिले नै नदीबाट टाढा अग्लो ठाउँमा जानुहोस्।'), ne.body);
  assert.ok(en.body.endsWith('Disaster hotline 1234, Police 100.') && ne.body.indexOf('१२३४') > 0);
  const rain = R.message('d:chitwan', L['d:chitwan'], 'en');
  assert.ok(rain.body.startsWith('Stay away from rivers and steep slopes.'), rain.body);
  const st = s => R.message('r:5', { level: s, station: { name: 'Narayani at Devghat', level: 8.1, danger: 8, warning: 7, t: NOW } }, 'en').body;
  assert.ok(st(2).startsWith('Move to higher ground') && st(1).startsWith('Stay away from riverbanks'));
  assert.notStrictEqual(st(2).split('.')[0], st(1).split('.')[0]);
});
test('no river message says "uphill": 18 districts are flat, and a station alert does not know its ground', () => {
  for (const d of P.DISTRICTS) for (const level of [1, 2]) for (const lang of ['en', 'ne']) {
    const info = { level, district: d, events: [{ kind: 'river', level, ts: NOW, station: 'X', reading: 5, warning: 4, danger: 5 }] };
    const body = R.message('d:' + d.key, info, lang).body;
    assert.ok(!/uphill|उकालो/i.test(body), d.en + ': ' + body);
    assert.ok(/higher ground|अग्लो ठाउँ/.test(body), d.en + ': ' + body);
  }
});
test('a district message opens that district card; a station message opens the map', () => {
  const L = R.districtLevels(ROWS, NOW);
  assert.strictEqual(R.message('d:sindhuli', L['d:sindhuli'], 'en').url, '/?district=Sindhuli#district');
  assert.strictEqual(R.message('r:5', { level: 1, station: { name: 'x', t: NOW } }, 'en').url, '/alerts?station=5');
});
test('topics are checked against the 77 districts and numeric station ids', () => {
  assert.strictEqual(P.DISTRICTS.length, 77);
  assert.ok(R.topicOk('d:sindhuli') && R.topicOk('r:123'));
  ['d:atlantis', 'r:0', 'r:abc', 'x:sindhuli', 'd:', 'd:sindhuli;DEL', 'r:12345678'].forEach(t => assert.ok(!R.topicOk(t), t));
});

/* ---------- Telegram commands ---------- */
test('Telegram commands follow, list, remove and stop', () => {
  let o = TG.handle('/start ne_d_sindhuli', null);
  assert.deepStrictEqual(o.topics, ['d:sindhuli']); assert.strictEqual(o.lang, 'ne');
  o = TG.handle('/district chitawan', { topics: o.topics, lang: 'en' });
  assert.deepStrictEqual(o.topics, ['d:sindhuli', 'd:chitwan']);
  o = TG.handle('/district सिन्धुली', { topics: o.topics, lang: 'en' });
  assert.ok(/already/.test(o.reply));
  o = TG.handle('/river 123', { topics: o.topics, lang: 'en' });
  assert.deepStrictEqual(o.topics, ['d:sindhuli', 'd:chitwan', 'r:123']);
  o = TG.handle('/remove Sindhuli', { topics: o.topics, lang: 'en' });
  assert.deepStrictEqual(o.topics, ['d:chitwan', 'r:123']);
  o = TG.handle('/list', { topics: o.topics, lang: 'en' });
  assert.ok(/Chitwan/.test(o.reply) && /123/.test(o.reply));
  assert.ok(TG.handle('/stop', { topics: ['d:chitwan'] }).remove);
  assert.ok(/could not find/.test(TG.handle('/district Atlantis', null).reply));
  assert.strictEqual(TG.parseStart('en_d_atlantis'), null);
  const five = ['d:sindhuli', 'd:chitwan', 'd:jhapa', 'd:kaski', 'r:1'];
  assert.ok(/up to 5/.test(TG.handle('/district Rasuwa', { topics: five, lang: 'en' }).reply));
});

/* ---------- endpoints ---------- */
process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
process.env.VAPID_SUBJECT = vapid.subject;
process.env.TELEGRAM_BOT_TOKEN = '000:TEST';
process.env.TELEGRAM_WEBHOOK_SECRET = 'webhook-secret-for-tests';
process.env.TELEGRAM_BOT_USERNAME = 'TestAlertsBot';
process.env.CRON_SECRET = 'cron-secret-for-tests';
const subscribe = require('../lib/alerts/subscribe');
const telegram = require('../lib/alerts/telegram');
const notify = require('../lib/alerts/notify');
const SITE = { origin: 'https://www.nepaldisaster.com', 'x-forwarded-for': '203.0.113.9' };

test('GET /api/subscribe reports what is switched on', async () => {
  resetWorld();
  const r = await call(subscribe, { method: 'GET' });
  assert.strictEqual(r.body.push.publicKey, vapid.publicKey);
  assert.strictEqual(r.body.telegram.bot, 'TestAlertsBot');
  assert.strictEqual(r.body.districts.length, 77);
});
test('/api/subscribe saves, reports and removes a browser', async () => {
  resetWorld();
  const b = browser(), endpoint = 'https://fcm.googleapis.com/fcm/send/abc123';
  let r = await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'save', subscription: { endpoint, keys: b.keys }, topics: ['d:sindhuli', 'r:5', 'd:atlantis'], lang: 'ne' } });
  assert.strictEqual(r.code, 200); assert.deepStrictEqual(r.body.topics, ['d:sindhuli', 'r:5']);
  assert.deepStrictEqual([...sets.get('topics:active')].sort(), ['d:sindhuli', 'r:5']);
  const rec = JSON.parse(kv.get('sub:' + require('../lib/subs').pushId(endpoint)));
  assert.deepStrictEqual(Object.keys(rec).sort(), ['at', 'endpoint', 'id', 'keys', 'lang', 't', 'topics', 'upd']);
  r = await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'status', endpoint } });
  assert.deepStrictEqual(r.body.topics, ['d:sindhuli', 'r:5']); assert.strictEqual(r.body.lang, 'ne');
  r = await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'remove', endpoint } });
  assert.strictEqual(r.code, 200);
  assert.strictEqual(sets.get('topics:active').size, 0);
  assert.ok(![...kv.keys()].some(k => k.startsWith('sub:')));
});
test('/api/subscribe refuses other sites, fake endpoints and too many topics', async () => {
  resetWorld();
  const b = browser();
  let r = await call(subscribe, { method: 'POST', headers: { origin: 'https://evil.example' }, body: { action: 'save', subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: b.keys }, topics: ['d:sindhuli'] } });
  assert.strictEqual(r.code, 403);
  r = await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'save', subscription: { endpoint: 'https://169.254.169.254/x', keys: b.keys }, topics: ['d:sindhuli'] } });
  assert.strictEqual(r.code, 400);
  r = await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'save', subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: b.keys }, topics: ['d:sindhuli', 'd:jhapa', 'd:kaski', 'd:rasuwa', 'd:dhading', 'd:gorkha'] } });
  assert.strictEqual(r.code, 400);
  assert.strictEqual(sent.length, 0);
});
test('/api/telegram checks the secret and stores only the chat id', async () => {
  resetWorld();
  const upd = text => ({ message: { text, chat: { id: 4242, type: 'private', first_name: 'Ram', username: 'ram_np' }, from: { id: 4242, first_name: 'Ram', phone_number: '9800000000' } } });
  let r = await call(telegram, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 'wrong' }, body: upd('/district Sindhuli') });
  assert.strictEqual(r.code, 401);
  r = await call(telegram, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 'webhook-secret-for-tests' }, body: upd('/district Sindhuli') });
  assert.strictEqual(r.body.method, 'sendMessage'); assert.strictEqual(r.body.chat_id, 4242);
  const raw = kv.get('sub:t_4242');
  assert.ok(raw && !/Ram|ram_np|9800000000/.test(raw), raw);
  assert.ok(sets.get('topic:d:sindhuli').has('t_4242'));
  r = await call(telegram, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 'webhook-secret-for-tests' }, body: upd('/stop') });
  assert.ok(!kv.has('sub:t_4242')); assert.strictEqual(sets.get('topics:active').size, 0);
  assert.strictEqual(sent.length, 0, 'the webhook replies in its response, no outbound call');
});

async function seedSubscribers() {
  const b = browser();
  await call(subscribe, { method: 'POST', headers: SITE, body: { action: 'save', subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/dev1', keys: b.keys }, topics: ['d:sindhuli', 'r:5'], lang: 'en' } });
  await call(telegram, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 'webhook-secret-for-tests' }, body: { message: { text: '/start ne_d_sindhuli', chat: { id: 77, type: 'private' } } } });
  sent.length = 0;
  return b;
}
const AUTH = { authorization: 'Bearer cron-secret-for-tests' };
const realNow = Date.now;

test('/api/notify needs the cron secret', async () => {
  resetWorld();
  const r = await call(notify, { method: 'GET', headers: { authorization: 'Bearer nope' } });
  assert.strictEqual(r.code, 401);
});
test('/api/notify sends one combined message per subscriber when a level rises, then stays quiet', async () => {
  resetWorld();
  const b = await seedSubscribers();
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS };
    bipadRivers = { results: [{ station: 5, title: 'Narayani at Devghat', basin: 'Narayani', point: { coordinates: [84.43, 27.71] }, waterLevel: 8.1, warningLevel: 7, dangerLevel: 8, status: 'ABOVE DANGER LEVEL', steady: 'RISING', waterLevelOn: ago(10) }] };
    let r = await call(notify, { method: 'GET', headers: AUTH });
    assert.strictEqual(r.code, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.sent, { push: 1, tg: 1 });
    const push = sent.find(x => x.kind === 'push');
    assert.strictEqual(push.opts.headers['Content-Encoding'], 'aes128gcm');
    assert.ok(/^vapid t=/.test(push.opts.headers.Authorization));
    const msg = JSON.parse(decrypt(push.opts.body, b));
    assert.strictEqual(msg.title, 'Flood danger: Sindhuli');
    assert.ok(/River danger: Narayani at Devghat/.test(msg.body), 'second topic combined into the same notification');
    const tg = sent.find(x => x.kind === 'tg');
    assert.strictEqual(tg.body.chat_id, 77); assert.ok(/सिन्धुली/.test(tg.body.text));
    sent.length = 0;
    r = await call(notify, { method: 'GET', headers: AUTH });
    assert.deepStrictEqual(r.body.sent, { push: 0, tg: 0 }); assert.strictEqual(sent.length, 0, 'same warning is not sent twice');
    assert.ok(!kv.has('notify:lock'), 'lock released');
  } finally { Date.now = realNow; }
});
test('/api/notify sends nothing and keeps state when the source is down', async () => {
  resetWorld();
  await seedSubscribers();
  Date.now = () => NOW;
  try {
    bipadAlerts = null; bipadRivers = null;
    const r = await call(notify, { method: 'GET', headers: AUTH });
    assert.strictEqual(r.body.sources.alerts, 'unavailable');
    assert.strictEqual(r.body.evaluated, 0); assert.strictEqual(sent.length, 0);
    assert.ok(![...kv.keys()].some(k => k.startsWith('alertstate:')));
  } finally { Date.now = realNow; }
});
test('/api/notify dry run reports messages without sending or saving', async () => {
  resetWorld();
  await seedSubscribers();
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS };
    bipadRivers = { results: [] };
    const r = await call(notify, { method: 'GET', headers: AUTH, query: { dry: '1' } });
    assert.strictEqual(r.body.would.length, 2);
    assert.strictEqual(sent.length, 0);
    assert.ok(![...kv.keys()].some(k => k.startsWith('alertstate:')));
  } finally { Date.now = realNow; }
});
test('/api/notify forgets a browser the push service says is gone, and respects the lock', async () => {
  resetWorld();
  await seedSubscribers();
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS }; bipadRivers = { results: [] }; pushStatus = 410;
    kv.set('notify:lock', '1');
    let r = await call(notify, { method: 'GET', headers: AUTH });
    assert.ok(r.body.skipped); assert.strictEqual(sent.length, 0);
    kv.delete('notify:lock');
    r = await call(notify, { method: 'GET', headers: AUTH });
    assert.strictEqual(r.body.removed, 1);
    assert.ok(![...kv.keys()].some(k => k.startsWith('sub:p_')));
  } finally { Date.now = realNow; }
});
test('/api/notify caps messages per subscriber per day', async () => {
  resetWorld();
  await seedSubscribers();
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS }; bipadRivers = { results: [] };
    const day = new Date(NOW + (5 * 60 + 45) * 60000).toISOString().slice(0, 10);
    for (const k of [...kv.keys()].filter(k => k.startsWith('sub:'))) kv.set('rl:alert:' + k.slice(4) + ':' + day, '10');
    const r = await call(notify, { method: 'GET', headers: AUTH });
    assert.strictEqual(r.body.capped, 2); assert.strictEqual(sent.length, 0);
  } finally { Date.now = realNow; }
});

/* `n` browsers following Sindhuli, and which of them got a message since `sent` was last emptied. */
async function seedMany(n) {
  const S = require('../lib/subs'), keys = browser().keys;
  for (let i = 0; i < n; i++) await S.save(S.pushId('https://fcm.googleapis.com/fcm/send/many' + i), { t: 'push', lang: 'en', endpoint: 'https://fcm.googleapis.com/fcm/send/many' + i, keys }, ['d:sindhuli']);
}
const told = () => sent.map(x => x.url).sort();
const run = async () => (await call(notify, { method: 'GET', headers: AUTH })).body;

test('/api/notify tries again on the next run when the push service fails, and then stops', async () => {
  resetWorld();
  await seedMany(3);
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS }; pushStatus = 503;
    let r = await run();
    assert.deepStrictEqual([r.sent.push, r.failed, r.waiting], [0, 3, 3]);
    sent.length = 0; pushStatus = 201;
    r = await run();
    assert.deepStrictEqual([r.sent.push, r.waiting, told().length], [3, 0, 3], 'everyone is told once the service is back');
    assert.ok([...kv].filter(([k]) => k.startsWith('rl:alert:')).every(([, v]) => v === '1'), 'a failed send does not use up the daily limit');
    sent.length = 0;
    r = await run();
    assert.strictEqual(sent.length, 0, 'nobody is told twice');
  } finally { Date.now = realNow; }
});
test('/api/notify finishes the list on the next run when time runs out: nobody skipped, nobody told twice', async () => {
  resetWorld();
  await seedMany(50);
  let clock = NOW;
  Date.now = () => clock;
  const wire = global.fetch;
  global.fetch = async (url, opts) => { if (String(url).startsWith('https://fcm.')) clock += 5000; return wire(url, opts); };
  try {
    bipadAlerts = { results: ROWS };
    let r = await run();
    assert.ok(r.sent.push > 0 && r.sent.push < 50, 'the first run is cut short, sent ' + r.sent.push);
    assert.strictEqual(r.waiting, 50 - r.sent.push);
    for (let i = 0; i < 5 && r.waiting; i++) r = await run();
    assert.strictEqual(sent.length, 50);
    assert.strictEqual(new Set(told()).size, 50);
  } finally { Date.now = realNow; global.fetch = wire; }
});
test('/api/notify leaves out people who turned alerts off while they were waiting', async () => {
  resetWorld();
  await seedMany(2);
  Date.now = () => NOW;
  try {
    bipadAlerts = { results: ROWS }; pushStatus = 503;
    await run();
    const S = require('../lib/subs'), id = S.pushId('https://fcm.googleapis.com/fcm/send/many0');
    await S.remove(id);
    assert.ok(![...sets.values()].some(s => s.has(id)), 'no list still holds the id');
    sent.length = 0; pushStatus = 201;
    await run();
    assert.deepStrictEqual(told(), ['https://fcm.googleapis.com/fcm/send/many1']);
  } finally { Date.now = realNow; }
});
test('/api/notify sends nothing late once the level is back to normal, and tells nobody if the list cannot be saved', async () => {
  resetWorld();
  await seedMany(2);
  Date.now = () => NOW;
  const wire = global.fetch;
  try {
    bipadAlerts = { results: ROWS }; pushStatus = 503;
    await run();
    sent.length = 0; pushStatus = 201; bipadAlerts = { results: [] };
    await run();
    assert.strictEqual(sent.length, 0);
    bipadAlerts = { results: ROWS };
    assert.strictEqual((await run()).sent.push, 2, 'a feed that only dropped out for a moment loses nobody');

    resetWorld();
    await seedMany(2);
    bipadAlerts = { results: ROWS };
    global.fetch = async (url, opts) => {
      const r = await wire(url, opts);
      if (!String(url).endsWith('/pipeline')) return r;
      const cmds = JSON.parse(opts.body), out = await r.json();
      return { ok: true, status: 200, json: async () => out.map((x, i) => cmds[i][0] === 'SUNIONSTORE' ? { error: 'full' } : x) };
    };
    assert.strictEqual((await run()).error, 'failed');
    assert.ok(![...kv.keys()].some(k => k.startsWith('alertstate:')), 'not recorded as announced');
    global.fetch = wire;
    assert.strictEqual((await run()).sent.push, 2, 'the next run tells everyone');
  } finally { Date.now = realNow; global.fetch = wire; }
});

test('auth: a malformed cookie does not throw', () => {
  const A = require('../lib/auth');
  const req = { headers: { cookie: 'other=%E0%A4%A; ' + A.COOKIE + '=%zz' } };
  assert.doesNotThrow(() => A.isAuthed(req));
  assert.strictEqual(A.isAuthed(req), false);
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('ok   ' + name); }
    catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); process.exitCode = 1; }
  }
  console.log('\n' + passed + '/' + tests.length + ' passed');
})();
