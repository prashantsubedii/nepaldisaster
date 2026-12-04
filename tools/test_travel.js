// Run: node tools/test_travel.js — checks the "Travel tonight?" logic (assets/travel.js) on made-up warnings.
const assert = require('assert');
const { ROUTES, NAMES, check, nightIn, districtKey } = require('../assets/travel');
const { BY_KEY } = require('../lib/places');

// Every road names real districts (the map file's keys) and has headline words.
const ids = new Set();
for (const r of ROUTES) {
  assert.ok(!ids.has(r.id), 'unique id ' + r.id); ids.add(r.id);
  assert.ok(r.en && r.ne && r.k.length, r.id);
  for (const d of r.d) {
    assert.ok(BY_KEY.has(d), r.id + ': unknown district ' + d);
    assert.deepStrictEqual(NAMES[d], [BY_KEY.get(d).en, BY_KEY.get(d).ne], 'name of ' + d);
  }
}
// BIPAD's spellings land on the map's keys.
for (const [bipad, map] of [['Chitawan', 'chitwan'], ['Makawanpur', 'makwanpur'], ['Kabhrepalanchok', 'kavrepalanchok'], ['Tanahun', 'tanahu'], ['Nawalparasi (Bardaghat Susta East)', 'nawalparasieast'], ['Dhanusha', 'dhanusa']])
  assert.strictEqual(districtKey(bipad), map);

// Night is 6 pm to 6 am Nepal time (UTC+5:45).
const npt = (h, m) => Date.UTC(2026, 11, 4, h, m || 0) - (5 * 60 + 45) * 60000;
assert.strictEqual(nightIn(npt(12)), false);
assert.strictEqual(nightIn(npt(17, 59)), false);
assert.strictEqual(nightIn(npt(18)), true);
assert.strictEqual(nightIn(npt(2)), true);
assert.strictEqual(nightIn(npt(6)), false);

const pkr = ROUTES.find(r => r.id === 'ktm-pkr');
const noon = npt(12), late = npt(21);
const feed = districts => ({ at: noon, window_hours: 24, districts, roads: [] });
const dist = (name, o) => Object.assign({ name, river: 0, rain: 0, road: 0, crit: 0, ts: noon }, o);

// The feed did not answer: never "no warnings".
for (const w of [null, undefined, { error: 'unavailable', districts: [] }, {}])
  assert.strictEqual(check(pkr, w, null, 'now', noon).verdict, 'unknown');

// Nothing on the route: clear, even with warnings elsewhere.
assert.strictEqual(check(pkr, feed([dist('Jhapa', { rain: 3 })]), null, 'now', noon).verdict, 'clear');
assert.strictEqual(check(pkr, feed([]), null, 'tonight', late).verdict, 'clear');

// Rain on the route: careful by day, wait at night or when leaving tonight.
const rain = feed([dist('Chitawan', { rain: 2 })]);
assert.strictEqual(check(pkr, rain, null, 'now', noon).verdict, 'careful');
assert.strictEqual(check(pkr, rain, null, 'tonight', noon).verdict, 'wait');
assert.strictEqual(check(pkr, rain, null, 'now', late).verdict, 'wait');
const c = check(pkr, rain, null, 'now', noon);
assert.strictEqual(c.hits.length, 1); assert.strictEqual(c.hits[0].key, 'chitwan'); assert.strictEqual(c.hits[0].name, 'Chitwan');

// A river above danger: wait even by day. A road notice outranks everything.
assert.strictEqual(check(pkr, feed([dist('Dhading', { river: 1, crit: 1 })]), null, 'now', noon).verdict, 'wait');
assert.strictEqual(check(pkr, feed([dist('Dhading', { road: 1 })]), null, 'now', noon).verdict, 'road');
const withRoad = Object.assign(feed([]), { roads: [{ place: 'Krishnabhir', district: 'Dhading', reason: 'Blocked', ts: noon }] });
const r = check(pkr, withRoad, null, 'now', noon);
assert.strictEqual(r.verdict, 'road'); assert.strictEqual(r.roads.length, 1);

// Hits come in the order the road passes them.
const order = check(pkr, feed([dist('Kaski', { rain: 1 }), dist('Kathmandu', { rain: 1 }), dist('Tanahun', { rain: 1 })]), null, 'now', noon);
assert.deepStrictEqual(order.hits.map(h => h.key), ['kathmandu', 'tanahu', 'kaski']);

// News: only matching headlines from the last 2 days, at most 3.
const H = 3600000;
const news = { items: [
  { title: 'Prithvi Highway blocked at Krishnabhir', ts: noon - 2 * H, url: 'u1', source: 'A' },
  { title: 'Mugling road reopens', ts: noon - 30 * H, url: 'u2', source: 'B' },
  { title: 'Krishnabhir landslide again', ts: noon - 3 * 24 * H, url: 'u3', source: 'C' },
  { title: 'Koshi Highway obstructed', ts: noon - H, url: 'u4', source: 'D' },
  { title: 'Naubise traffic', ts: noon - 3 * H, url: 'u5', source: 'E' },
  { title: 'Malekhu one-way', ts: noon - 4 * H, url: 'u6', source: 'F' }
] };
const n = check(pkr, feed([]), news, 'now', noon).news.map(x => x.url);
assert.deepStrictEqual(n, ['u1', 'u2', 'u5']);
// News alone never changes the verdict.
assert.strictEqual(check(pkr, feed([]), news, 'now', noon).verdict, 'clear');

console.log('test_travel: all passed');
