// Run: node tools/test_bs.js — checks the Bikram Sambat (Nepali calendar) dates shown next to English dates
// (12 Dec 2026): the month table in assets/app.js, known New Year days and checked days, Nepal-time day
// boundaries, the English and Nepali wording, and that no BS date is shown outside the table.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'assets/app.js'), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name); throw e; } };

// The BS block from app.js, run on its own with the two things it needs from the rest of the file.
const start = app.indexOf('/* ---- Bikram Sambat'), end = app.indexOf('/* ---- phone icon ---- */');
assert.ok(start > 0 && end > start, 'BS block found');
const ctx = { LANG: 'en' };
vm.createContext(ctx);
vm.runInContext(`
  function toNepDigits(s){ return LANG!=="ne" ? s : String(s).replace(/[0-9]/g, d => "०१२३४५६७८९"[d]); }
  ${app.slice(start, end)}
  this.bsFromMs = bsFromMs; this.bsDate = bsDate; this.withBs = withBs; this.BS_MONTHS = BS_MONTHS;
`, ctx);
const npt = (iso, hm) => Date.parse(iso + 'T' + (hm || '12:00') + ':00+05:45');
const bs = (iso, hm) => { const b = ctx.bsFromMs(npt(iso, hm)); return b && [b.y, b.m, b.d].join('-'); };

test('every year is 365 or 366 days, every month 29 to 32', () => {
  for (const yr of ctx.BS_MONTHS) {
    const n = yr.reduce((a, b) => a + b, 0);
    assert.ok(n === 365 || n === 366, String(yr));
    assert.ok(yr.length === 12 && yr.every(d => d >= 29 && d <= 32));
  }
});
test('New Year (1 Baisakh) falls on the right day', () => {
  const NY = { 2078: '2021-04-14', 2080: '2023-04-14', 2081: '2024-04-13', 2082: '2025-04-14', 2083: '2026-04-14', 2084: '2027-04-14' };
  for (const [y, iso] of Object.entries(NY)) assert.strictEqual(bs(iso), y + '-1-1', y);
});
test('2083 matches Hamro Patro and the Vedic Marga panchang', () => {
  assert.strictEqual(bs('2026-12-12'), '2083-8-26');   // 26 Mangsir
  assert.strictEqual(bs('2026-12-15'), '2083-8-29');   // last day of Mangsir
  assert.strictEqual(bs('2026-12-16'), '2083-9-1');    // 1 Poush
  assert.strictEqual(bs('2027-02-13'), '2083-11-1');   // 1 Falgun
  assert.strictEqual(bs('2027-03-14'), '2083-11-30');  // last day of Falgun
  assert.strictEqual(bs('2027-03-15'), '2083-12-1');   // 1 Chaitra
});
test('the day turns over at midnight in Nepal, not in the reader\'s time zone', () => {
  assert.strictEqual(bs('2026-12-11', '23:59'), '2083-8-25');
  assert.strictEqual(bs('2026-12-12', '00:01'), '2083-8-26');
});
test('outside the table: no BS date at all', () => {
  assert.strictEqual(ctx.bsFromMs(npt('2021-04-13')), null);
  assert.strictEqual(ctx.bsFromMs(npt('2035-01-01')), null);
  assert.strictEqual(ctx.bsDate(npt('2035-01-01')), '');
  assert.strictEqual(ctx.withBs(npt('2035-01-01'), '1 January 2035'), '1 January 2035');
});
test('wording in English and Nepali', () => {
  const ms = npt('2026-12-12');
  ctx.LANG = 'en';
  assert.strictEqual(ctx.bsDate(ms), '26 Mangsir 2083');
  assert.strictEqual(ctx.withBs(ms, '12 December 2026'), '12 December 2026 (26 Mangsir 2083)');
  ctx.LANG = 'ne';
  assert.strictEqual(ctx.bsDate(ms), '२६ मंसिर २०८३');
  assert.strictEqual(ctx.withBs(ms, '१२ डिसेम्बर २०२६'), '२६ मंसिर २०८३ (१२ डिसेम्बर २०२६)');
  assert.strictEqual(ctx.withBs(ms, ''), '');
  ctx.LANG = 'en';
});
test('the full dates on the site use it', () => {
  assert.ok(/d=withBs\(Date\.now\(\),d\);/.test(app), '"as of {date}" notes');
  assert.ok(/class="wdate mono">\$\{esc\(withBs\(Date\.now\(\)/.test(app), 'warning pop-up date');
  assert.ok(/date=withBs\(ts,date\);/.test(app), 'highway table age');
  assert.strictEqual((app.match(/return withBs\(ms,/g) || []).length, 2, 'highway day, both languages');
});

console.log('bs dates: ' + passed + ' checks passed');
