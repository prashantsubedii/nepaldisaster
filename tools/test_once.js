// Run: node tools/test_once.js — many open pages never become many requests to BIPAD (lib/once.js).
// The store and every source are fakes in memory; nothing leaves this computer. Takes about 10 seconds.
const assert = require('assert');
const store = new Map();
const kvPath = require.resolve('../lib/kv');
let storeUp = true;
require.cache[kvPath] = { id: kvPath, filename: kvPath, loaded: true, exports: {
  cmd: async ([op, key, val, ...rest]) => {
    if (!storeUp) throw new Error('KV not configured');
    const hit = store.get(key), live = hit && hit.until > Date.now() ? hit.val : null;
    if (op === 'GET') return live;
    if (rest.includes('NX') && live != null) return null;
    store.set(key, { val, until: Date.now() + 1000 * Number(rest[rest.indexOf('EX') + 1]) });
    return 'OK';
  }
} };

const asked = {};
let up = true;
global.fetch = async url => {
  const name = /\/(alert|district|river|rain)(?:-stations)?\//.exec(url), k = name ? name[1] : 'quakes';
  asked[k] = (asked[k] || 0) + 1;
  await new Promise(r => setTimeout(r, 300));
  if (!up) return { ok: false, status: 503 };
  const rows = k === 'river' ? [{ station: 5, title: 'Narayani', point: { coordinates: [84.4, 27.7] }, waterLevel: 3, warningLevel: 7, dangerLevel: 8, waterLevelOn: new Date().toISOString() }] : [];
  return { ok: true, status: 200, json: async () => ({ results: rows }), text: async () => '' };
};

const PAGES = 200;
/* A fresh copy of the handler and lib/once.js, as on another server that shares only the store. */
const server = file => { delete require.cache[require.resolve('../lib/once')]; delete require.cache[require.resolve(file)]; return require(file); };
const call = (handler, query) => new Promise((resolve, reject) => {
  const res = { setHeader() {}, status() { return this; }, json: resolve };
  handler({ query: query || {} }, res).catch(reject);
});
const crowd = file => { const servers = Array.from({ length: 10 }, () => server(file)); return Promise.all(Array.from({ length: PAGES }, (_, i) => call(servers[i % 10], { refresh: '1' }))); };
const reset = () => { store.clear(); Object.keys(asked).forEach(k => delete asked[k]); };

(async () => {
  // 200 pages, on 10 servers, ask at the same moment: BIPAD is asked once and everyone gets the answer.
  let got = await crowd('../api/warnings');
  assert.deepStrictEqual(asked, { alert: 1, district: 1 });
  assert.ok(got.every(j => Array.isArray(j.districts) && !j.error && !j.stale), 'every page gets the new copy');

  // Half a minute later the copy is old and the lock has run out: one more request, not none and not 200.
  const lock = store.get('lock:cache:warnings:v3'), copy = JSON.parse(store.get('cache:warnings:v3').val), age = 31000;
  assert.ok(lock.until - Date.now() < 15000, 'the lock runs out before the copy is old');
  lock.until -= age; copy.at -= age; store.get('cache:warnings:v3').val = JSON.stringify(copy);
  got = await crowd('../api/warnings');
  assert.strictEqual(asked.alert, 2);
  assert.ok(got.every(j => Date.now() - j.at < 10000), 'every page gets the newer copy');

  reset();
  got = await crowd('../api/monitor');
  assert.deepStrictEqual([asked.river, asked.rain], [1, 1]);
  assert.ok(got.every(j => j.rivers.items.length === 1 && !j.rivers.stale));

  // BIPAD is failing: it is asked once, not by every page, and the kept copy comes back marked stale.
  reset(); up = false;
  const old = { at: Date.now() - 600000, districts: [], rivers: [], rain: [], roads: [], count: 0 };
  store.set('cache:warnings:v3', { val: JSON.stringify(old), until: Infinity });
  got = await crowd('../api/warnings');
  assert.strictEqual(asked.alert, 1);
  assert.ok(got.every(j => j.stale && j.at === old.at));

  // Nothing kept either: the next page is told at once instead of waiting for a source that has just failed.
  reset();
  await call(server('../api/warnings'));
  const t0 = Date.now(), none = await call(server('../api/warnings'));
  assert.ok(none.error === 'unavailable' && Date.now() - t0 < 200 && asked.alert === 1, 'answered in ' + (Date.now() - t0) + ' ms');

  // Without a store the site still answers, straight from BIPAD.
  reset(); up = true; storeUp = false;
  const j = await call(server('../api/warnings'), {});
  assert.ok(!j.error && asked.alert === 1);

  console.log('once: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
