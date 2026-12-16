// Run: node tools/test_dcwarn.js — checks the district warnings sign-up rules (assets/dcwarn.js): the district's
// key matches the one the server uses, and the district joins this device's list without losing anything on it.
const assert = require('assert');
const W = require('../assets/dcwarn.js');
const places = require('../lib/places.js');

// The key is the server's own key for the same name.
for (const n of ['Sindhupalchok', 'Nawalparasi East', 'Rukum West', 'Kathmandu', 'Kavrepalanchok']) {
  assert.strictEqual(W.key(n), places.key(n), n);
  assert.ok(W.valid(W.topic(n)), 'topic is valid: ' + W.topic(n));
}
assert.strictEqual(W.topic('Nawalparasi East'), 'd:nawalparasieast');
// Every one of the 77 districts makes a topic the server accepts.
assert.strictEqual(places.DISTRICTS.length, 77);
for (const d of places.DISTRICTS) assert.ok(W.valid(W.topic(d.en)) && W.key(d.en) === d.key, d.en);

// Added after what the server and the browser already have, with no repeats.
let r = W.merge(['d:kathmandu'], ['d:kathmandu', 'r:123'], 'd:sindhupalchok');
assert.deepStrictEqual(r, { topics: ['d:kathmandu', 'r:123', 'd:sindhupalchok'], added: true, full: false });

// Already on the list: nothing changes.
r = W.merge(['d:sindhupalchok'], [], 'd:sindhupalchok');
assert.strictEqual(r.added, false); assert.strictEqual(r.full, false);
assert.deepStrictEqual(r.topics, ['d:sindhupalchok']);

// Full list: the district is not added and nothing is dropped.
const five = ['d:kathmandu', 'd:lalitpur', 'd:bhaktapur', 'r:123', 'r:456'];
r = W.merge(five, [], 'd:sindhupalchok');
assert.strictEqual(r.full, true); assert.strictEqual(r.added, false);
assert.deepStrictEqual(r.topics, five);

// A full list that already has the district is fine.
r = W.merge(five.slice(0, 4).concat('d:sindhupalchok'), [], 'd:sindhupalchok');
assert.strictEqual(r.full, false); assert.strictEqual(r.topics.length, W.MAX);

// Bad entries from storage are left out; a bad district is refused.
r = W.merge(['<x>', 'd:kathmandu', 7, null], ['r:0'], 'd:lalitpur');
assert.deepStrictEqual(r.topics, ['d:kathmandu', 'd:lalitpur']);
assert.strictEqual(W.merge([], [], 'd:').bad, true);

console.log('test_dcwarn: ok');

/* Both files load on the home page as plain scripts: each needs its own global, or the second one silently
   replaces the first (the district-warning fallback broke that way). */
{
  const fs = require('fs'), vm = require('vm'), path = require('path');
  const win = vm.createContext({});
  win.self = win;
  for (const f of ['warn-normalize.js', 'dcwarn.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', f), 'utf8'), win);
  require('assert').ok(win.NDWarn && win.NDWarn.BIPAD_ALERTS && win.NDDistWarn && win.NDDistWarn.merge, 'the two warning libraries keep separate globals');
  console.log('ok the two warning libraries keep separate globals');
}
