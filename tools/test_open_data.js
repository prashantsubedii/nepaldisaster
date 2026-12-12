// Run: node tools/test_open_data.js
// docs/reference/open-data.md tells outside readers which fields the live feeds carry. These checks tie the
// doc to the code that builds each answer, so a renamed field fails here instead of leaving the doc wrong.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
};

const doc = read('docs/reference/open-data.md');
// A field counts when the code writes it as `name:` or as the shorthand `name,` / `name }` inside an object.
const has = (src, field, where) => assert.ok(new RegExp('[{,]\\s*' + field + '\\s*[:,}]').test(src), field + ' not in ' + where);
const listed = field => assert.ok(doc.includes('`' + field + '`'), 'doc does not list ' + field);

test('/api/monitor: every river and rain field the doc lists is built in lib/monitor.js', () => {
  const src = read('lib/monitor.js');
  ['id', 'name', 'basin', 'level', 'warning', 'danger', 'status', 'trend', 'old', 'h1', 'h3', 'h24'].forEach(f => {
    listed(f); has(src, f, 'lib/monitor.js');
  });
});

test('/api/warnings: district and station fields match assets/warn-normalize.js', () => {
  const src = read('assets/warn-normalize.js');
  ['sev', 'crit', 'river', 'rain', 'road', 'ts', 'from', 'exp', 'pop', 'hh', 'station', 'place', 'district',
    'reason', 'window_hours'].forEach(f => { listed(f); has(src, f, 'assets/warn-normalize.js'); });
  assert.ok(/kind === 'river' \? 'danger' : 'watch'/.test(src), 'sev rule changed: update the doc');
  assert.ok(/rivers: vals\(rivers\)\.sort\(bySev\)\.slice\(0, 40\)/.test(src), 'rivers cap changed');
});

test('/api/history: the hour choices in the doc are the ones the function accepts', () => {
  const src = read('api/history.js');
  const m = src.match(/HOURS = new Set\(\[([\d, ]+)\]\)/);
  assert.ok(m, 'HOURS set not found');
  assert.ok(doc.includes('hours=' + m[1].split(/,\s*/).join('|')), 'doc hours differ from ' + m[1]);
});

test('/now: the doc lists every field the answer carries', () => {
  const src = read('lib/lite.js');
  ['level', 'rivers_at', 'warn_at'].forEach(f => { listed(f); has(src, f, 'lib/lite.js'); });
});

test('the doc stays honest about browser access until CORS is added', () => {
  const cors = /Access-Control-Allow-Origin/.test(read('vercel.json'));
  assert.ok(cors || doc.includes("don't send CORS headers"), 'CORS is on: update the doc');
});

console.log(passed + ' passed');
