#!/usr/bin/env node
'use strict';
/* Tests for the app's live server routes: /api/collect, /status.json, /map.json, /people.json and the phone
   apps' access to "I'm safe" (lib/status/serve.js, lib/safe.js, vercel.json).

     node tools/test_server_feed.js

   Nothing leaves this machine: Upstash and every source are replaced by a fake `fetch`. */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

process.env.KV_REST_API_URL = 'https://kv.test';
process.env.KV_REST_API_TOKEN = 'test';
process.env.CRON_SECRET = 'timer-secret';

const data = new Map();
let storeDown = false;
const run = {
  GET: k => data.has(k) ? data.get(k) : null,
  SET: (k, v, ...o) => { if (o.includes('NX') && data.has(k)) return null; data.set(k, v); return 'OK'; },
  INCR: k => { const n = Number(data.get(k) || 0) + 1; data.set(k, String(n)); return n; },
  EXPIRE: () => 1, DEL: k => Number(data.delete(k))
};
const answer = body => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
let asked = [];
global.fetch = async (url, opt = {}) => {
  const u = String(url);
  if (u.startsWith('https://kv.test')) {
    if (storeDown) return { ok: false, status: 500 };
    const b = JSON.parse(opt.body), one = c => ({ result: run[c[0]] ? run[c[0]](...c.slice(1)) : null });
    return answer(u.endsWith('/pipeline') ? b.map(one) : one(b));
  }
  asked.push(u);
  if (u.includes('ndrrma.gov.np/api/v1/rescues')) return answer({ results: [{ name: 'A Person', age: 40 }, { name: 'A Child', age: 9 }] });
  throw new Error('no network in tests');
};

const signup = require('../api/signup');
function call(fn, { method = 'GET', headers = {}, query = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const out = { code: 200, headers: {}, body: null };
    const res = {
      setHeader(k, v) { out.headers[k.toLowerCase()] = v; },
      status(c) { out.code = c; return res; },
      json(v) { out.body = v; resolve(out); },
      end(v) { out.body = v ? JSON.parse(v) : null; resolve(out); },
      send() { resolve(out); }
    };
    Promise.resolve(signup({ method, headers, query: Object.assign({ fn }, query), body }, res)).catch(reject);
  });
}
const timer = { authorization: 'Bearer timer-secret' };

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('before the first collection the files say not ready and are not cached', async () => {
  for (const f of ['status', 'map', 'people']) {
    const r = await call('feed', { query: { f } });
    assert.strictEqual(r.code, 503);
    assert.strictEqual(r.headers['cache-control'], 'no-store');
  }
});

test('collect needs the timer secret', async () => {
  for (const headers of [{}, { authorization: 'Bearer wrong' }]) assert.strictEqual((await call('collect', { headers })).code, 401);
  assert.strictEqual(asked.length, 0);
});

test('collect saves the three files; with every source down no district looks quiet', async () => {
  const r = await call('collect', { method: 'POST', headers: timer });
  assert.deepStrictEqual([r.code, r.body], [200, { warnings: 'saved', lists: 'saved' }]);
  const s = await call('feed', { query: { f: 'status' } });
  assert.strictEqual(s.code, 200);
  const districts = Object.values(s.body.districts);
  assert.strictEqual(districts.length, 77);
  assert(districts.every(d => d.level === 'unknown'), 'quiet district with no source: ' + JSON.stringify(districts.find(d => d.level !== 'unknown')));
  assert.strictEqual((await call('feed', { query: { f: 'map' } })).code, 200);
});

test('the files may be read by the apps and are kept by the CDN', async () => {
  const s = await call('feed', { query: { f: 'status' } }), p = await call('feed', { query: { f: 'people' } });
  assert.strictEqual(s.headers['access-control-allow-origin'], '*');
  assert.strictEqual(s.headers['cache-control'], 'public, max-age=0, s-maxage=60');
  assert.strictEqual(p.headers['cache-control'], 'public, max-age=0, s-maxage=3600');
  assert.deepStrictEqual(p.body.lists.m.items.map(i => i.name), ['A Person']);
});

test('only the three files can be asked for', async () => {
  for (const f of ['state', 'collect:lock', '__proto__', ['status', 'people'], undefined]) {
    assert.strictEqual((await call('feed', { query: { f } })).code, 404, String(f));
  }
});

test('a second timer call at once is skipped', async () => {
  assert.deepStrictEqual((await call('collect', { headers: timer })).body, { skipped: 'another run is in progress' });
});

test('the next run leaves the name lists alone', async () => {
  data.delete('app:collect:lock');
  asked = [];
  assert.strictEqual((await call('collect', { headers: timer })).body.lists, 'not due');
  assert(!asked.some(u => u.includes('rescues')));
});

test('a store that is down is reported, never shown as quiet', async () => {
  storeDown = true;
  assert.strictEqual((await call('collect', { headers: timer })).code, 503);
  assert.strictEqual((await call('feed', { query: { f: 'status' } })).code, 503);
  storeDown = false;
});

test('the phone apps may use "I\'m safe"', async () => {
  for (const origin of ['capacitor://localhost', 'https://localhost']) {
    const pre = await call('safe', { method: 'OPTIONS', headers: { origin } });
    assert.strictEqual(pre.code, 204);
    assert.strictEqual(pre.headers['access-control-allow-origin'], origin);
    assert.strictEqual(pre.headers['access-control-allow-headers'], 'Content-Type');
    const post = await call('safe', { method: 'POST', headers: { origin }, body: { action: 'look', phone: '9800000000' } });
    assert.notStrictEqual(post.code, 403);
    assert.strictEqual(post.headers['access-control-allow-origin'], origin);
  }
});

test('other sites get no access to "I\'m safe"', async () => {
  const r = await call('safe', { method: 'OPTIONS', headers: { origin: 'https://example.com' } });
  assert.strictEqual(r.code, 405);
  assert.strictEqual(r.headers['access-control-allow-origin'], undefined);
});

test('vercel.json sends each address to the router and lets the apps read news and river history', async () => {
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  const to = s => (v.rewrites.find(r => r.source === s) || {}).destination;
  assert.strictEqual(to('/api/collect'), '/api/signup?fn=collect');
  for (const f of ['status', 'map', 'people']) {
    assert.strictEqual(to(`/${f}.json`), `/api/signup?fn=feed&f=${f}`);
    assert(!fs.existsSync(path.join(__dirname, '..', f + '.json')), 'a static file would hide the route');
  }
  for (const s of ['/api/news', '/api/history', '/assets/updates_en.json']) {
    assert(v.headers.some(h => h.source === s && h.headers.some(x => x.key === 'Access-Control-Allow-Origin' && x.value === '*')), s);
  }
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('ok  ' + name); }
    catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
  }
  console.log(`${passed} of ${tests.length} passed`);
})();
