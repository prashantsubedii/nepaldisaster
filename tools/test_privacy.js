// Run: node tools/test_privacy.js
// The privacy page (privacy.html) says what the site keeps and for how long. These checks tie its numbers
// to the code that does the keeping, so the page fails here instead of going quietly wrong when one changes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
};

const page = read('privacy.html');
const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const days = (src, re) => { const m = src.match(re); assert.ok(m, 'constant not found: ' + re); return eval(m[1]) / 86400; };

test('I\'m safe: the page gives the same days and message cap as lib/safe.js', () => {
  const safe = read('lib/safe.js');
  const d = days(safe, /const TTL_S = ([\d* ]+);/);
  const max = Number(safe.match(/const MAX_MSGS = (\d+);/)[1]);
  assert.ok(text.includes('for ' + d + ' days'), 'page says ' + d + ' days');
  assert.ok(text.includes('At most ' + max + ' messages per number'), 'page says ' + max + ' messages');
  assert.ok(text.includes('up to 100 characters'), 'note length');
});

test('I\'m safe watchers: kept as long as lib/safewatch.js keeps them', () => {
  const d = days(read('lib/safewatch.js'), /const TTL_S = ([\d* ]+);/);
  assert.ok(/last 4 digits of the number, for (\d+) days/.test(text) && RegExp.$1 === String(d), 'watchers ' + d + ' days');
});

test('alert sign-ups: "about 13 months" matches lib/subs.js', () => {
  const d = days(read('lib/subs.js'), /const SUB_TTL = ([\d* ]+);/);
  const months = Math.round(d / 30.44);
  assert.ok(text.includes('about ' + months + ' months'), 'page should say about ' + months + ' months');
});

test('every English line has its Nepali line', () => {
  const en = (page.match(/<span lang="en">/g) || []).length, ne = (page.match(/<span lang="ne">/g) || []).length;
  assert.ok(en > 20, 'page has its sections');
  assert.strictEqual(en, ne);
});

test('own address, and no sign-in or form on the page', () => {
  assert.ok(page.includes('<link rel="canonical" href="https://www.nepaldisaster.com/privacy" />'));
  assert.ok(!/<form\b|<input\b/.test(page));
});

test('the menu and the "Every page" footer on every page link to it', () => {
  const { GROUPS, TAB_OF } = require('./frame');
  assert.ok(GROUPS.some(g => g.pages.some(p => p.href === 'privacy.html')));
  for (const p of Object.keys(TAB_OF)) assert.ok(read(p).includes('<a href="privacy.html"'), p);
});

test('the menu line has a Nepali translation', () => {
  const app = read('assets/app.js');
  assert.strictEqual((app.match(/"hx\.priv":"/g) || []).length, 2);
  assert.strictEqual((app.match(/"hx\.priv\.s":"/g) || []).length, 2);
});

console.log(passed + ' privacy checks passed');
