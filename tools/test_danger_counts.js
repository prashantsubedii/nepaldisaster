// Run: node tools/test_danger_counts.js
// A river above its mark counts in the district tiles and map summary even when no district alert has been issued.
// Lohandra Khola stood above danger on the home card while the map said "0 Critical" (23 Dec 2026).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'assets/app.js'), 'utf8');
const fn = name => { const s = app.indexOf('function ' + name + '('); assert.ok(s >= 0, name); return app.slice(s, app.indexOf('\n}\n', s) + 3); };
const line = start => { const s = app.indexOf(start); assert.ok(s >= 0, start); return app.slice(s, app.indexOf('\n', s)); };

const ctx = { Object };
vm.createContext(ctx);
vm.runInContext([line('const _dcKey='), fn('_riverHigh'), fn('_sitCounts')].join('\n').replace(/^const /gm, 'var '), ctx);
ctx._dcIn = (f, lat) => f.properties.lat === lat;
ctx._geo = { districts: { features: [{ properties: { n: 'Morang', lat: 26.6 } }] } };
const river = (status, old) => ({ rivers: { at: 1, items: [{ id: 1, name: 'Lohandra Khola', lat: 26.6, lng: 87.4, status, old: !!old }] } });
const counts = () => { const c = ctx._sitCounts(); return [c.crit, c.warn, c.adv]; };

ctx.LIVE_WARN = { districts: [], at: 1 };
ctx.LIVE_MON = river('danger');
assert.deepStrictEqual(counts(), [1, 0, 0], 'a river in danger, no alert');
ctx.LIVE_MON = river('warning');
assert.deepStrictEqual(counts(), [0, 1, 0], 'a river at warning, no alert');
ctx.LIVE_WARN = { districts: [{ name: 'Morang', sev: 'other' }], at: 1 };
ctx.LIVE_MON = river('danger');
assert.deepStrictEqual(counts(), [1, 0, 0], 'the same district is counted once, at its highest level');
ctx.LIVE_WARN = { districts: [], at: 1 };
ctx.LIVE_MON = river('danger', true);
assert.deepStrictEqual(counts(), [null, null, 0], 'no current river reading: a dash, never zero');
console.log('4 passed');
