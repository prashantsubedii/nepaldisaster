// Run: node tools/test_district_card_far.js
// Checks the home district card when a district has no river gauge of its own and none within 40 km (Gorkha and
// Chitwan in December 2026): the card names the closest gauge and its distance instead of reading like the feed
// is missing, that far gauge never changes the card's level, and the new line is in English and Nepali.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'assets/app.js'), 'utf8');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; }
};
const fn = name => { const s = app.indexOf('function ' + name + '('); assert.ok(s >= 0, name); return app.slice(s, app.indexOf('\n}\n', s) + 3); };
const line = start => { const s = app.indexOf(start); assert.ok(s >= 0, start); return app.slice(s, app.indexOf('\n', s)); };

const code = [
  line('const _monRank='), line('const _dcKey='), line('const DC_KEY='), fn('_dcKm'), fn('_dcData')
].join('\n').replace(/^const /gm, 'var ');
const ctx = { LIVE_MON_TRIED: true, LIVE_WARN_TRIED: true };
vm.createContext(ctx); vm.runInContext(code, ctx);
// A square district around (28.0, 84.6), roughly Gorkha. "Inside" is a box test, enough for these cases.
ctx._dcIn = (f, lat, lng) => Math.abs(lat - 28.0) < 0.2 && Math.abs(lng - 84.6) < 0.2;
const F = { properties: { n: 'Gorkha', lp: [28.0, 84.6] } };
const st = (id, lat, lng, status) => ({ id, name: 'Station ' + id, lat, lng, status: status || 'normal', old: false });
const mon = rivers => ({ rivers: { at: 1, items: rivers }, rain: { at: 1, items: [] } });
ctx.LIVE_WARN = { districts: [], roads: [], at: 1 };

test('no gauge within 40 km: the closest one and its distance are given', () => {
  ctx.LIVE_MON = mon([st(1, 28.0, 85.4), st(2, 28.0, 86.0)]);   // about 78 km and 137 km east
  const D = ctx._dcData(F);
  assert.strictEqual(D.own.length + D.near.length, 0);
  assert.strictEqual(D.far.id, 1);
  assert.ok(D.farKm > 70 && D.farKm < 90, 'km ' + D.farKm);
});

test('a far gauge in danger does not raise the card above calm', () => {
  ctx.LIVE_MON = mon([st(1, 28.0, 85.4, 'danger')]);
  const D = ctx._dcData(F);
  assert.strictEqual(D.level, 'calm');
  assert.strictEqual(D.reasons.length, 0);
});

test('a gauge within 40 km is listed as near, and no far gauge is named', () => {
  ctx.LIVE_MON = mon([st(1, 28.0, 84.9), st(2, 28.0, 85.4)]);   // about 29 km and 78 km
  const D = ctx._dcData(F);
  assert.strictEqual(D.near.length, 1);
  assert.strictEqual(D.far, null);
});

test('a gauge inside the district: no far gauge is named', () => {
  ctx.LIVE_MON = mon([st(1, 28.05, 84.6)]);
  assert.strictEqual(ctx._dcData(F).far, null);
});

test('an empty feed names no far gauge', () => {
  ctx.LIVE_MON = mon([]);
  assert.strictEqual(ctx._dcData(F).far, null);
});

test('the new line is in English and Nepali with the same placeholders', () => {
  const m = app.match(/"dc\.g\.none\.far":"[^"]*"/g) || [];
  assert.strictEqual(m.length, 2, 'one English, one Nepali');
  m.forEach(s => ['{d}', '{s}', '{km}'].forEach(k => assert.ok(s.includes(k), k + ' in ' + s)));
  assert.ok(/[ऀ-ॿ]/.test(m[1]), 'second is Nepali');
});

console.log(passed + ' passed');
