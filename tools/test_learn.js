// Run: node tools/test_learn.js
// Checks the Learn page (layout step 8, prepare.html): every anchor the page had before still exists, the
// "5 things to do this week" checklist has five items that each link to a real id on the page and work without
// JavaScript, each hazard guide reads During, then Before, then After, the ticks are kept under "nd.learn." keys
// with a way to clear them, the "Guides for" row is there, every phrase has English and Nepali, and the page is
// still saved for offline use. Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; } };

const html = read('prepare.html');
const js = read('assets/prepare.js');
const css = read('assets/prepare.css');
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));

// Every id prepare.html had on main before the Learn rebuild (collected from origin/main). Old links and the
// header, menu and footer scripts point at these, so none may go.
const OLD_IDS = ['after', 'after-h', 'bell', 'bellBadge', 'earthquake', 'earthquake-h', 'flood', 'flood-h', 'footPagesH',
  'go-bag', 'go-bag-h', 'hxMore', 'hxcallH', 'keepH', 'landslide', 'landslide-h', 'langBtn', 'main', 'numbers',
  'numbers-h', 'sources', 'sources-h', 'themeBtn'];
const HAZARDS = ['earthquake', 'landslide', 'flood'];

test('every anchor the page had before is still there, once', () => {
  for (const id of OLD_IDS) {
    const n = (html.match(new RegExp('\\sid="' + id + '"', 'g')) || []).length;
    assert.strictEqual(n, 1, '#' + id + ' found ' + n + ' times');
  }
});

test('no id is used twice, and every in-page link points at an id that exists', () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(all.filter((x, i) => all.indexOf(x) !== i), [], 'duplicate ids');
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(m[1]), 'link to missing #' + m[1]);
});

const weekSec = (main.match(/<section[^>]*id="this-week"[\s\S]*?<\/section>/) || [''])[0];

test('the checklist comes first, before the hazard guides, and the jump links reach it', () => {
  assert.ok(weekSec, 'no #this-week section');
  const first = main.match(/<section[^>]*id="([^"]+)"/);
  assert.strictEqual(first && first[1], 'this-week', 'the first section in <main> is the checklist');
  assert.ok(/class="prep-jump"[\s\S]*?href="#this-week"/.test(main), 'jump link to #this-week');
  assert.ok(/class="prep-jump"[\s\S]*?href="#guides-for"/.test(main), 'jump link to #guides-for');
});

test('the checklist has exactly 5 items, each with a box and a link to an existing id below it', () => {
  const items = [...weekSec.matchAll(/<li class="prep-week__item">([\s\S]*?)<\/li>/g)].map(m => m[1]);
  assert.strictEqual(items.length, 5, 'items: ' + items.length);
  const keys = new Set();
  for (const it of items) {
    const box = it.match(/<input type="checkbox" data-week="([a-z]+)">/);
    assert.ok(box, 'a checkbox with data-week: ' + it.slice(0, 80));
    keys.add(box[1]);
    const links = [...it.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    assert.strictEqual(links.length, 1, 'one link per item');
    assert.ok(ids.has(links[0]), 'links to missing #' + links[0]);
    assert.ok(html.indexOf('id="' + links[0] + '"') > html.indexOf('id="this-week"'), '#' + links[0] + ' is below the checklist');
    assert.ok(/<a [^>]*href="#[^"]+"/.test(it.slice(it.indexOf('</label>'))), 'the link sits outside the label, so tapping it does not tick the box');
  }
  assert.strictEqual(keys.size, 5, 'five different keys');
  assert.ok(/1234/.test(weekSec) && /100/.test(weekSec) && /102/.test(weekSec), 'the numbers item names 1234, 100 and 102');
});

test('without JavaScript the checklist is a plain list: an <ol>, no item hidden, the reset button hidden until a tick', () => {
  assert.ok(/<ol class="prep-checks prep-week__list">/.test(weekSec));
  assert.ok(!/<li[^>]*\shidden/.test(weekSec), 'no hidden items');
  assert.ok(/<button[^>]*data-week-reset[^>]*\shidden/.test(weekSec), 'reset starts hidden');
});

test('each hazard guide reads During, then Before, then After, each part once and with a heading', () => {
  for (const hz of HAZARDS) {
    const sec = (main.match(new RegExp('<section[^>]*id="' + hz + '"[\\s\\S]*?</section>')) || [''])[0];
    assert.ok(sec, 'no #' + hz);
    const parts = [...sec.matchAll(/class="prep-part" id="([a-z]+)-([a-z]+)" data-part="([a-z]+)"/g)];
    assert.deepStrictEqual(parts.map(p => p[3]), ['during', 'before', 'after'], hz + ' order');
    for (const p of parts) {
      assert.strictEqual(p[1], hz, 'part id starts with the hazard');
      assert.strictEqual(p[2], p[3], 'part id ends with its part');
      assert.ok(new RegExp('id="' + hz + '-' + p[3] + '-h"').test(sec), hz + ' ' + p[3] + ' heading');
    }
    const at = name => sec.indexOf('id="' + hz + '-' + name + '"');
    assert.ok(at('during') > -1 && at('during') < at('before') && at('before') < at('after'), hz + ' positions');
    // nothing but the section intro comes before During
    const head = sec.slice(0, at('during'));
    assert.ok(!/prep-rows|prep-steps|prep-signs/.test(head), hz + ': guide content before During');
  }
});

test('the guides keep their old text: drop, cover, hold on; the landslide signs; the flood steps and boiled water', () => {
  const eq = main.slice(main.indexOf('id="earthquake-during"'), main.indexOf('id="earthquake-before"'));
  for (const w of ['>Drop<', '>Cover<', '>Hold on<', 'In a wheelchair:']) assert.ok(eq.includes(w), 'earthquake During has ' + w);
  assert.ok(main.slice(main.indexOf('id="earthquake-after"')).includes('Expect aftershocks.'), 'aftershocks under After');
  const lsBefore = main.slice(main.indexOf('id="landslide-before"'), main.indexOf('id="landslide-after"'));
  assert.strictEqual((lsBefore.match(/class="prep-sign"/g) || []).length, 6, 'six warning signs under Before');
  const flDuring = main.slice(main.indexOf('id="flood-during"'), main.indexOf('id="flood-before"'));
  assert.ok(flDuring.includes('Do not walk in moving water') && flDuring.includes('Do not drive into floodwater'));
  const flAfter = main.slice(main.indexOf('id="flood-after"'), main.indexOf('id="go-bag"'));
  assert.ok(flAfter.includes('Boil drinking water'), 'boiling water is an After step');
});

test('"Guides for" has the five groups, 3 or 4 tips each', () => {
  const sec = (main.match(/<section[^>]*id="guides-for"[\s\S]*?<\/section>/) || [''])[0];
  assert.ok(sec, 'no #guides-for');
  for (const id of ['for-family', 'for-school', 'for-farmer', 'for-traveller', 'for-abroad']) {
    const card = (sec.match(new RegExp('<li class="prep-for__card" id="' + id + '">[\\s\\S]*?</ul></li>')) || [''])[0];
    assert.ok(card, 'no #' + id);
    const n = (card.match(/<li>/g) || []).length;
    assert.ok(n >= 3 && n <= 4, id + ' has ' + n + ' tips');
  }
});

test('every phrase in the new parts is written in English and in Nepali', () => {
  const DEV = /[ऀ-ॿ]/;
  const spans = [...main.matchAll(/<span lang="(en|ne)">([\s\S]*?)<\/span>/g)];
  assert.ok(spans.length > 100);
  const en = spans.filter(s => s[1] === 'en').length, ne = spans.filter(s => s[1] === 'ne').length;
  assert.strictEqual(en, ne, 'en ' + en + ' / ne ' + ne);
  for (const s of spans) if (s[1] === 'ne' && /[a-z]{4}/.test(s[2].replace(/<[^>]+>|PDF|NDRRMA/g, ''))) assert.fail('English inside a Nepali span: ' + s[2].slice(0, 60));
  for (const sel of ['this-week', 'guides-for', 'earthquake-before', 'landslide-before', 'landslide-after']) {
    const i = main.indexOf('id="' + sel + '"'); assert.ok(i > -1, sel);
    assert.ok(DEV.test(main.slice(i, i + 2000)), sel + ' has Nepali');
  }
});

/* ---------- the ticks ---------- */
test('every localStorage key in the Learn checklist code starts with nd.learn.', () => {
  const block = js.slice(js.indexOf('/* Learn:'));
  assert.ok(block.length > 200, 'Learn block in assets/prepare.js');
  const prefix = (block.match(/PREFIX\s*=\s*"([^"]+)"/) || [])[1];
  assert.strictEqual(prefix, 'nd.learn.');
  const calls = [...block.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*([^,)]+)/g)].map(m => m[1].trim());
  assert.ok(calls.length >= 3, 'reads, writes and clears');
  for (const c of calls) assert.strictEqual(c, 'KEY', 'localStorage called with ' + c);
  const key = block.match(/KEY\s*=\s*PREFIX\s*\+\s*"([^"]+)"/);
  assert.ok(key, 'KEY is built from PREFIX');
});

// Run the script against a tiny fake page to check the ticks are saved, counted, cleared and shown in Nepali.
function fakePage(store) {
  const mk = key => ({ key, checked: false, l: {}, getAttribute: () => key, addEventListener(t, f) { this.l[t] = f; }, focus() {} });
  const boxes = ['numbers', 'meet', 'bag', 'ground', 'house'].map(mk);
  const count = { textContent: '' };
  const reset = { hidden: true, l: {}, addEventListener(t, f) { this.l[t] = f; } };
  const doc = {
    documentElement: { lang: 'en' },
    querySelectorAll: sel => sel === '[data-week]' ? boxes : [],
    querySelector: sel => sel === '[data-week-count]' ? count : sel === '[data-week-reset]' ? reset : null,
  };
  const localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  };
  vm.runInNewContext(js, { document: doc, localStorage, window: {}, JSON, Object, String });
  return { boxes, count, reset, doc };
}

test('ticks are saved under nd.learn.week, counted, restored, and Clear ticks removes them', () => {
  const store = {};
  let p = fakePage(store);
  assert.strictEqual(p.count.textContent, '0 of 5 done');
  assert.strictEqual(p.reset.hidden, true);
  p.boxes[0].checked = true; p.boxes[0].l.change();
  p.boxes[3].checked = true; p.boxes[3].l.change();
  assert.deepStrictEqual(Object.keys(store), ['nd.learn.week']);
  assert.deepStrictEqual(JSON.parse(store['nd.learn.week']), { numbers: true, ground: true });
  assert.strictEqual(p.count.textContent, '2 of 5 done');
  assert.strictEqual(p.reset.hidden, false);
  p = fakePage(store);
  assert.deepStrictEqual(p.boxes.map(b => b.checked), [true, false, false, true, false], 'restored on the next visit');
  p.reset.l.click();
  assert.deepStrictEqual(p.boxes.map(b => b.checked), [false, false, false, false, false]);
  assert.deepStrictEqual(Object.keys(store), [], 'nothing left on the phone');
  assert.strictEqual(p.reset.hidden, true);
  for (const k of Object.keys(store)) assert.ok(k.startsWith('nd.learn.') || k === 'nd_gobag', k);
});

test('a broken saved value or a phone that blocks storage does not stop the page', () => {
  const p = fakePage({ 'nd.learn.week': '{not json' });
  assert.strictEqual(p.count.textContent, '0 of 5 done');
  const boom = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const boxes = [{ checked: false, getAttribute: () => 'a', addEventListener(t, f) { this.c = f; }, focus() {} }];
  const doc = { documentElement: { lang: 'ne' }, querySelectorAll: s => s === '[data-week]' ? boxes : [], querySelector: s => s === '[data-week-count]' ? (doc.out = { textContent: '' }) : null };
  vm.runInNewContext(js, { document: doc, localStorage: boom, window: {}, JSON, Object, String });
  boxes[0].checked = true; boxes[0].c();
  assert.strictEqual(doc.out.textContent, '१ मध्ये १ गरियो', 'counted in Nepali digits');
});

/* ---------- phone and offline ---------- */
test('new styles keep text at 14px or more and add no raw colours', () => {
  const block = css.slice(css.indexOf('/* Learn (layout step 8)'), css.indexOf('@media (max-width: 820px)'));
  assert.ok(block.length > 200, 'Learn block in prepare.css');
  for (const m of block.matchAll(/font-size:\s*([\d.]+)rem/g)) assert.ok(+m[1] >= 0.875, 'font-size ' + m[1] + 'rem');
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(block), 'raw colour');
  assert.ok(/min-height:\s*44px/.test(block), 'tap targets');
});

test('the page still works offline: the service worker keeps /prepare, its script and its styles', () => {
  const sw = read('sw.js');
  assert.ok(/'\/prepare'/.test(sw) && sw.includes("'/assets/prepare.js'") && sw.includes("'/assets/prepare.css'"));
  assert.ok(html.includes('src="assets/prepare.js"') && html.includes('href="assets/prepare.css"'));
  assert.ok(/these guides open without it/.test(html), 'the page still says it opens without signal');
  assert.ok(!/<script[^>]+src="https?:/.test(html), 'no script from another site');
});

console.log(passed + ' learn checks passed' + (process.exitCode ? ', some failed' : ''));
