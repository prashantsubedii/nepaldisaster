// Run: node tools/test_light_home.js — checks the lighter home page (11 Dec 2026): no map or map library on the
// home page, the three heavy map layers off at first on the Map page, no web fonts, and the early answer
// (/now in lib/lite.js, shown by assets/now.js before assets/app.js arrives).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name); throw e; } };

const index = read('index.html'), alerts = read('alerts.html'), css = read('assets/style.css'), app = read('assets/app.js');

test('home: no live map and no map library', () => {
  assert.ok(!/leaflet/i.test(index), 'no Leaflet');
  assert.ok(!/id="map"/.test(index) && !/id="mapLayers"/.test(index), 'no map or layer switches');
});
test('home: the helplines are still written into the page, in the header Call button', () => {
  const call = index.slice(index.indexOf('data-hxcall'), index.indexOf('</details>', index.indexOf('data-hxcall')));
  assert.ok((call.match(/href="tel:/g) || []).length >= 7);
});
test('home: the early answer loads before the big script, without blocking the page', () => {
  const n = index.indexOf('<script src="assets/now.js" async></script>'), a = index.indexOf('<script src="assets/app.js"');
  assert.ok(n > index.indexOf('id="nowRoot"') && n < a);
});
test('map page: satellite rain, fires and landslide zones start off; the rest start on', () => {
  for (const v of ['satrain', 'fires', 'landslide']) assert.ok(new RegExp('value="' + v + '">').test(alerts), v);
  for (const v of ['warnings', 'rivers', 'rain', 'quakes']) assert.ok(new RegExp('value="' + v + '" checked>').test(alerts), v);
});
test('fonts: the phone\'s own, nothing downloaded', () => {
  // Old face names left in a few rules (august.css, Nepali headings) no longer match any font file, so the
  // browser skips them and uses the next font in the list; nothing is downloaded.
  for (const f of ['assets/style.css', 'assets/august.css', 'assets/prepare.css']) assert.ok(!/@font-face|woff2?\b|fonts\.g/.test(read(f)), f);
  assert.ok(!fs.existsSync(path.join(root, 'assets/fonts')), 'no font folder');
  assert.ok(/--b-text: system-ui/.test(css) && /--f-np: "Noto Sans Devanagari"/.test(css));
});

// lib/lite.js answer(): the same rule as the lite page and the home card.
const { answer } = require('../lib/lite');
const now = Date.now(), ago = m => now - m * 60000;
const riv = (n, st) => Array.from({ length: n }, (_, i) => ({ id: i, name: 'S' + i, status: st || 'normal', old: false }));
const W0 = { at: ago(10), window_hours: 24, count: 0, critical: 0 };
const feeds = (items, W) => ({ monitor: { rivers: { at: ago(12), items } }, warnings: W === undefined ? W0 : W });

test('answer: calm, warning, danger, and never "calm" when a feed is missing', () => {
  let a = answer(feeds(riv(40)));
  assert.strictEqual(a.level, 'calm');
  assert.ok(a.en.h === 'No active disaster warnings' && /All 40 reporting/.test(a.en.p) && a.ne.h && a.rivers_at && a.warn_at);
  a = answer(feeds(riv(3).concat(riv(2, 'warning'))));
  assert.strictEqual(a.level, 'warning'); assert.strictEqual(a.en.h, '2 rivers above warning level');
  a = answer(feeds(riv(3).concat(riv(1, 'danger'))));
  assert.strictEqual(a.level, 'danger'); assert.strictEqual(a.en.h, '1 river above danger level');
  a = answer(feeds(riv(3), Object.assign({}, W0, { count: 4, critical: 2 })));
  assert.strictEqual(a.level, 'danger');
  assert.strictEqual(answer(feeds(riv(40), null)).level, 'unknown');
  assert.strictEqual(answer({ monitor: { rivers: { error: 'x' } }, warnings: W0 }).level, 'unknown');
  assert.ok(JSON.stringify(answer(feeds(riv(40)))).length < 1500, 'small');
});

// assets/now.js on a tiny fake page.
function runNow(ans, cardClass, store) {
  const card = { className: cardClass, innerHTML: 'Checking the live feeds…', attrs: {},
    classList: { contains: c => card.className.split(' ').includes(c) }, setAttribute(k, v) { card.attrs[k] = v; } };
  const rootEl = { querySelector: () => card };
  let done;
  const p = new Promise(r => { done = r; });
  const ctx = {
    document: { getElementById: id => id === 'nowRoot' ? rootEl : null },
    localStorage: { getItem: k => (store || {})[k] || null },
    JSON, Date, String, Promise,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(ans) })
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/now.js'), ctx);
  setTimeout(() => done(card), 20);
  return p;
}
const fresh = Object.assign(answer(feeds(riv(40))), {});

(async () => {
  let c = await runNow(answer(feeds(riv(3).concat(riv(2, 'warning')))), 'now__card now--loading');
  test('now.js: fills the waiting card', () => {
    assert.strictEqual(c.className, 'now__card now--warning');
    assert.ok('data-early' in c.attrs && c.innerHTML.includes('2 rivers above warning level') && c.innerHTML.includes('href="nepal-emergency-numbers.html" data-open-call'));
  });
  c = await runNow(fresh, 'now__card now--loading', { nd_lang: 'ne' });
  test('now.js: Nepali with Nepali digits', () => { assert.ok(/[०-९]/.test(c.innerHTML) && !/All 40/.test(c.innerHTML)); });
  c = await runNow(fresh, 'now__card now--calm');
  test('now.js: never touches a card the full script already drew', () => { assert.strictEqual(c.innerHTML, 'Checking the live feeds…'); });
  c = await runNow(Object.assign({}, fresh, { warn_at: Date.now() - 3 * 3600e3 }), 'now__card now--loading');
  test('now.js: no "calm" from old readings', () => { assert.strictEqual(c.className, 'now__card now--loading'); });
  c = await runNow(answer(feeds(riv(40), null)), 'now__card now--loading');
  test('now.js: leaves "can\'t confirm" to the full script', () => { assert.strictEqual(c.className, 'now__card now--loading'); });
  test('app.js keeps the early answer until it has readings of its own', () => {
    assert.ok(/S\.level==="loading" && root\.querySelector\("\.now__card\[data-early\]"\)/.test(app));
  });
  console.log('light home: ' + passed + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });
