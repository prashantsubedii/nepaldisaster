// Run: node tools/test_feeds.js — the live feeds keep answering when a government source is slow or down.
//  1. /api/monitor and /api/warnings answer at once from their last good copy, however old, and a refresh
//     that cannot reach a source returns that copy marked stale, within the function's time limit.
//  2. The page keeps each feed's last good reading, shows its age, and stops showing it past the feed's cutoff.
process.env.MONITOR_DEADLINE_MS = '300';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- a fake KV store and a fake network -------------------------------------------------------------
const store = new Map();
const kvPath = require.resolve('../lib/kv');
require.cache[kvPath] = { id: kvPath, filename: kvPath, loaded: true, exports: {
  cmd: async ([op, key, val]) => op === 'GET' ? (store.has(key) ? store.get(key) : null) : (store.set(key, val), 'OK')
} };
let network = 'hang', calls = 0;
global.fetch = async () => {
  calls++;
  if (network === 'down') throw new Error('unreachable');
  return new Promise(() => {});                     // 'hang': never answers
};
const call = async (handler, query) => {
  const res = { body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status() { return this; }, json(b) { this.body = b; } };
  await handler({ query: query || {} }, res);
  return res.body;
};

(async () => {
  const monitor = require('../api/monitor');
  const warnings = require('../api/warnings');
  const H = 3600 * 1000, now = Date.now();
  const copy = (at, n) => JSON.stringify({ at, source: 'DHM via BIPAD (NDRRMA)', items: Array.from({ length: n }, (_, i) => ({ id: i })) });
  store.set('cache:monitor:rivers:v1', copy(now - 3 * H, 48));
  store.set('cache:monitor:rain:v1', copy(now - 20 * 60000, 290));
  store.set('cache:monitor:quakes:v1', copy(now - 5 * H, 10));

  // A normal request never waits on the sources, even with a 3-hour-old copy.
  calls = 0;
  let t0 = Date.now(), j = await call(monitor);
  assert.strictEqual(calls, 0, 'a normal request must not call the sources');
  assert.ok(Date.now() - t0 < 200);
  assert.strictEqual(j.rivers.items.length, 48);
  assert.strictEqual(j.rivers.at, now - 3 * H, 'a kept copy keeps its own time');

  // A refresh that cannot reach a slow source gives up at the deadline and returns the kept copy, marked stale.
  calls = 0; t0 = Date.now();
  j = await call(monitor, { refresh: '1' });
  assert.ok(calls >= 3, 'a refresh asks the sources');
  assert.ok(Date.now() - t0 < 2000, 'a refresh answers within the deadline');
  assert.strictEqual(j.rivers.stale, true);
  assert.strictEqual(j.rivers.items.length, 48);

  // Nothing kept and nothing reachable: an explicit "unavailable", never an empty all-clear.
  store.clear(); network = 'down';
  j = await call(monitor, { refresh: '1' });
  assert.deepStrictEqual([j.rivers.at, j.rivers.items.length, j.rivers.error], [null, 0, 'unavailable']);

  // District alerts: the kept copy is served at once; a failed refresh serves it marked stale.
  const W = { at: now - 90 * 60000, districts: [], rivers: [], rain: [], roads: [{ place: 'Muglin' }], count: 0 };
  store.set('cache:warnings:v3', JSON.stringify(W));
  calls = 0;
  j = await call(warnings);
  assert.strictEqual(calls, 0);
  assert.strictEqual(j.roads.length, 1);
  j = await call(warnings, { refresh: '1' });
  assert.deepStrictEqual([j.stale, j.at, j.roads.length], [true, W.at, 1]);

  // ---- the page's side: the LAST GOOD READING block of assets/app.js, run on its own ----------------
  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'app.js'), 'utf8');
  const a = src.indexOf('const MON_SOURCE_OLD='), b = src.indexOf('async function fetchMonitor(){');
  assert.ok(a > 0 && b > a, 'LAST GOOD READING block not found in app.js');
  const mem = {};
  const ctx = { LIVE_MON: null, Date, JSON, Object, Array,
    localStorage: { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; } } };
  vm.createContext(ctx);
  vm.runInContext(src.slice(a, b).replace(/^const |^let /gm, 'var ') + '\nthis.api={_feedAge,_monMerge,FEED_MAX};', ctx);
  const { _feedAge, _monMerge, FEED_MAX } = ctx.api;
  const at = mins => ({ at: Date.now() - mins * 60000, source: 'DHM', items: [{ id: 1 }] });

  // live for 30 minutes, then shown with its age, then gone at each feed's cutoff
  assert.strictEqual(_feedAge(at(10), FEED_MAX.rivers), 'live');
  assert.strictEqual(_feedAge(at(45), FEED_MAX.rivers), 'old');
  assert.strictEqual(_feedAge(at(179), FEED_MAX.rivers), 'old');
  assert.strictEqual(_feedAge(at(181), FEED_MAX.rivers), 'gone');
  assert.strictEqual(_feedAge(at(5 * 60), FEED_MAX.rain), 'old');
  assert.strictEqual(_feedAge(at(7 * 60), FEED_MAX.rain), 'gone');
  assert.strictEqual(_feedAge(at(20 * 60), FEED_MAX.quakes), 'old');
  assert.strictEqual(_feedAge(at(25 * 60), FEED_MAX.quakes), 'gone');
  assert.strictEqual(_feedAge(at(121), FEED_MAX.warn), 'gone');
  assert.strictEqual(_feedAge(Object.assign(at(2), { stale: true }), FEED_MAX.rivers), 'old', 'a source that failed just now is not live');

  // A good answer is kept on the device; when the next answer fails, the kept reading comes back with its age.
  ctx.LIVE_MON = _monMerge({ at: Date.now(), rivers: at(5), rain: at(5), quakes: at(60) });
  assert.ok(mem['nd.feeds.v1'], 'saved on the device');
  ctx.LIVE_MON = null;
  const down = { at: null, source: 'DHM', items: [], error: 'unavailable' };
  const m = _monMerge({ at: Date.now(), rivers: down, rain: down, quakes: down });
  assert.deepStrictEqual([m.rivers.items.length, m.rivers.stale], [1, true]);
  assert.strictEqual(_feedAge(m.quakes, FEED_MAX.quakes), 'old');

  // Past its cutoff, a reading keeps its time (for "last reading 4 h ago") but loses its figures.
  ctx.LIVE_MON = null; delete mem['nd.feeds.v1']; ctx._feedMem = null;   // a device that has nothing newer
  const old = _monMerge({ at: Date.now(), rivers: at(4 * 60), rain: down, quakes: down });
  assert.deepStrictEqual([old.rivers.items.length, old.rivers.gone, !!old.rivers.at], [0, true, true]);

  // The home card's "No active warnings" holds while readings are inside their cutoffs. DHM updates about hourly,
  // so a 53-minute-old river reading must not turn the card into "We can't confirm the situation".
  const hs = src.indexOf('function _homeState(){'), he = src.indexOf('\n}\n', hs) + 3;
  assert.ok(hs > 0, '_homeState not found in app.js');
  Object.assign(ctx, { RAINWARN: {}, RAINWARN_STALE: false, LIVE_MON_TRIED: true, LIVE_WARN_TRIED: true });
  vm.runInContext(src.slice(hs, he) + '\nthis.home=_homeState;', ctx);
  const river = mins => ({ at: Date.now() - mins * 60000, source: 'DHM', items: [{ name: 'Koshi', status: 'normal' }] });
  const warn = mins => ({ at: Date.now() - mins * 60000, count: 0, critical: 0, window_hours: 24 });
  const level = (r, w) => { ctx.LIVE_MON = { rivers: r }; ctx.LIVE_WARN = w; return ctx.home().level; };
  assert.strictEqual(level(river(53), warn(15)), 'calm', 'an hour-old DHM reading still gives no active warnings');
  assert.strictEqual(level(river(4 * 60), warn(15)), 'unknown', 'past the 3 h river cutoff the card cannot confirm');
  assert.strictEqual(level(river(10), warn(3 * 60)), 'unknown', 'past the 2 h alert cutoff the card cannot confirm');

  // Feeds that answer with only old readings are not "can't be reached": the card names the newest reading's age.
  const t6 = Date.now() - 6 * H, aged = river(2);
  aged.items = [{ name: 'Koshi', status: 'normal', old: true, t: t6 - H }, { name: 'Bagmati', status: 'normal', old: true, t: t6 }];
  assert.strictEqual(level(aged, warn(2)), 'unknown');
  assert.strictEqual(ctx.home().oldAt, t6, 'the newest reading, not the first');
  level(aged, warn(3 * 60));
  assert.strictEqual(ctx.home().oldAt, 0, 'the alerts are out of date too: say the feeds cannot be reached');
  level({ at: null, error: 'unavailable', items: [] }, warn(2));
  assert.strictEqual(ctx.home().oldAt, 0, 'no river feed: say the feeds cannot be reached');

  // A past event stops heading every page a month after its last check.
  const gs = src.indexOf('function _eventGone('), ge = src.indexOf('\n}\n', gs) + 3;
  assert.ok(gs > 0, '_eventGone not found in app.js');
  vm.runInContext('const EVENT_HIDE_DAYS = 30;\n' + src.slice(gs, ge) + '\nthis.gone=_eventGone;', ctx);
  const day = 864e5, upd = '2026-10-11T09:30:00+05:45', ev0 = Date.parse(upd);
  assert.strictEqual(ctx.gone(upd, ev0 + 10 * day), false, 'a 10-day-old event still shows as a recent event');
  assert.strictEqual(ctx.gone(upd, ev0 + 61 * day), true, 'a 61-day-old event no longer heads every page');
  assert.strictEqual(ctx.gone('not a date', ev0), false, 'a bad date never hides a live event');

  console.log('feeds: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
