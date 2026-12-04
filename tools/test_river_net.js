'use strict';
/* Run: node tools/test_river_net.js — the river network behind "upstream" (assets/river-net.js). */
const assert = require('assert');
const R = require('../assets/river-net.js');

assert.strictEqual(R.river('Marsyangdi River at Dharapani'), 'marsyangdi');
assert.strictEqual(R.river('Trishuli Khola at Dhunche'), 'trishuli');
assert.strictEqual(R.river('KhimtiKhola at Rasnalu'), 'khimti');
assert.strictEqual(R.river('Tila Nala at Raralihi Nagma'), R.river('Tila Nadi at Serighat'));
assert.strictEqual(R.river('Seti Gandaki at Damauli'), 'seti gandaki');
assert.notStrictEqual(R.river('West Seti at Banga'), R.river('Seti Gandaki at Damauli'));
assert.strictEqual(R.river('HS at Babai East-West Highway (Bardiya National Park)'), '');

// Every river in the map ends at a river with no outflow listed (no loops).
for (const r of Object.keys(R.JOINS)) {
  let x = r, n = 0; while (R.JOINS[x] && n < 20) { x = R.JOINS[x][0]; n++; }
  assert.ok(n < 20, 'loop at ' + r);
}

const st = (name, lat, lng) => ({ name, lat, lng });
// Kaski's own station is on the Mardi: Dharapani (Marsyangdi), Jomsom (Kali Gandaki) and
// Mangalghat (Myagdi) share BIPAD's Narayani basin but never reach it.
const kaski = R.upstreamOf([st('Mardi Khola at Lahachowk', 28.301, 83.918)]);
assert.ok(!kaski({ name: 'Marsyangdi River at Dharapani' }));
assert.ok(!kaski({ name: 'Kali Gandaki at Jomsom' }));
assert.ok(!kaski({ name: 'Myagdi at Mangalghat' }));
assert.ok(kaski({ name: 'Mardi Khola at Somewhere else' }), 'same river counts');

// Tanahun: the Mardi and Madi feed the Seti above Damauli; the Marsyangdi does not.
const tanahun = R.upstreamOf([st('Seti Gandaki at Damauli', 27.9645, 84.2634), st('Madi river at Benipatan', 27.9704, 84.2665)]);
assert.ok(tanahun({ name: 'Mardi Khola at Lahachowk' }) && tanahun({ name: 'Madi River at Sisaghat' }));
assert.ok(!tanahun({ name: 'Marsyangdi River at Dharapani' }));
// Devghat on the Narayani gets the whole system.
const narayani = R.upstreamOf([st('Narayani at Devghat', 27.71, 84.43)]);
assert.ok(narayani({ name: 'Marsyangdi River at Dharapani' }) && narayani({ name: 'Myagdi at Mangalghat' }) && narayani({ name: 'Seti Gandaki at Damauli' }));
// Where a tributary joins matters: the Marsyangdi joins the Trishuli at Mugling, below Galchi and
// Dhunche but above the Kali Khola station; the Seti joins near Devghat, below all three.
const kaliKhola = R.upstreamOf([st('Trishuli River at Kali Khola', 27.833, 84.546)]);
assert.ok(kaliKhola({ name: 'Marsyangdi River at Dharapani' }) && !kaliKhola({ name: 'Seti Gandaki at Damauli' }));
const galchi = R.upstreamOf([st('Trishuli at Galchi', 27.8023, 85.0031)]);
assert.ok(!galchi({ name: 'Marsyangdi at Bimalnagar' }));
assert.ok(!galchi(st('Trishuli River at Kali Khola', 27.833, 84.546)), 'same river but downstream, though further north');
assert.ok(galchi(st('Trishuli Khola at Dhunche', 28.0982, 85.3186)));
assert.ok(!R.upstreamOf([st('Trishuli Khola at Dhunche', 28.0982, 85.3186)])({ name: 'Khudi Khola at Khudibazar' }));
// Koshi: Tsho Rolpa drains through the Rolwaling and Tamakoshi into the Sunkoshi at Khurkot.
assert.ok(R.upstreamOf([st('Sunkoshi at Khurkot', 27.338, 85.9937)])({ name: 'Tsho Rolpa Lake at Outlet' }));
assert.ok(!R.upstreamOf([st('Sunkoshi at Pachuwarghat', 27.5537, 85.7487)])({ name: 'Tsho Rolpa Lake at Outlet' }));
// Bagmati: the Manohara joins below Gaurighat, above Khokana.
assert.ok(!R.upstreamOf([st('Bagmati River at Gaurighat', 27.713, 85.3497)])({ name: 'Manohara Khola at Balkumari' }));
assert.ok(R.upstreamOf([st('Bagmati River at Khokana', 27.6322, 85.2933)])({ name: 'Manohara Khola at Balkumari' }));

// A river the map does not know matches only itself.
const odd = R.upstreamOf([st('Jyagdi Khola at Dangsing', 27.9475, 83.8747)]);
assert.ok(odd({ name: 'Jyagdi Khola at Elsewhere' }) && !odd({ name: 'Kali Gandaki at Jomsom' }));
assert.ok(!R.upstreamOf([st('HS at Babai East-West Highway', 28.4, 81.4)])({ name: 'Babai at Chepang' }));

console.log('river-net tests passed');
