// Run: node tools/test_sources.js — checks the "Official" and "News report" words in front of sources
// (12 Dec 2026). Official live figures (home tiles, river/rain/quake rows, district cards, warnings) say
// "Official"; news headlines say "News report"; the highway table, whose notes mix Department of Roads notices
// with newspaper reports, gets neither word.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'assets/app.js'), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name); throw e; } };

const start = app.indexOf('/* ---- what kind of source'), end = app.indexOf("/* A tile's detail line is short facts");
assert.ok(start > 0 && end > start, 'kindTag block found');
const ctx = { LANG: 'en' };
vm.createContext(ctx);
vm.runInContext(`const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  ${app.slice(start, end)} this.kindTag = kindTag;`, ctx);

test('the words, in English and Nepali, as text not colour alone', () => {
  assert.strictEqual(ctx.kindTag('official'), '<span class="vbadge">Official</span>');
  assert.strictEqual(ctx.kindTag('news'), '<span class="vbadge un">News report</span>');
  ctx.LANG = 'ne';
  assert.strictEqual(ctx.kindTag('official'), '<span class="vbadge">आधिकारिक</span>');
  assert.strictEqual(ctx.kindTag('news'), '<span class="vbadge un">समाचार रिपोर्ट</span>');
  ctx.LANG = 'en';
  assert.strictEqual(ctx.kindTag('other'), '');
});
const count = re => (app.match(re) || []).length;
test('official figures say "Official"', () => {
  assert.strictEqual(count(/class="tile__src">\$\{kindTag\("official"\)\}/g), 1, 'home tiles');
  assert.strictEqual(count(/class="mon__src[^>]*>\$\{kindTag\("official"\)\}/g), 1, 'river, rain and quake rows');
  assert.strictEqual(count(/class="dcard__src mono">\$\{kindTag\("official"\)\}/g), 2, 'district cards');
  assert.strictEqual(count(/class="rwarn__src">\$\{kindTag\("official"\)\}/g), 3, 'warnings');
});
test('the backup earthquake centre is not called official', () => {
  assert.strictEqual(count(/if\(src\.backup\) return `<p class="mon__src[^>]*>\$\{esc\(t\("mon\.eq\.backup"\)\)\}/g), 1, 'quake row');
  assert.strictEqual(count(/src\.startsWith\("EMSC"\)\?`<span class="tile__src">\$\{esc\(src\)\}/g), 1, 'home tile');
});
test('news says "News report"', () => {
  assert.strictEqual(count(/class="news__src">\$\{kindTag\("news"\)\}/g), 1);
  assert.strictEqual(count(/class="nrow__src">\$\{kindTag\("news"\)\}/g), 1);
});
test('the highway table, which mixes notices and news, is not called official', () => {
  assert.ok(!/class="hwcard__src">\$\{kindTag/.test(app) && !/class="hwrc__src">\$\{kindTag/.test(app));
});

console.log('sources: ' + passed + ' checks passed');
