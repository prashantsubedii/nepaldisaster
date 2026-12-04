#!/usr/bin/env node
'use strict';
/* Tests for /api/safe ("I'm safe" messages, lib/safe.js).

     node tools/test_safe.js

   Nothing leaves this machine: Upstash is replaced by an in-memory fake of
   `fetch`. */

const assert = require('assert');

process.env.KV_REST_API_URL = 'https://kv.test';
process.env.KV_REST_API_TOKEN = 'test';

const SAFE = require('../lib/safe');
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
    case 'SET': { kv.set(k, r[0]); const i = r.indexOf('EX'); if (i >= 0) ttl.set(k, r[i + 1]); return 'OK'; }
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
  throw new Error('unexpected fetch ' + url);
};
const reset = () => { kv.clear(); ttl.clear(); };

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
