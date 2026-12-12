// Run: node tools/test_frame.js
// Checks the shared frame (layout step 2): every page carries the same header, tab bar, menu and footer list,
// the Call button lists the same numbers as the script and works with no script, every page is reachable
// from the footer, and every label has English and Nepali. Also checks the "Keep going" links at the
// end of every page (layout step 3).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { TAB_OF, TABS, CALLS, GROUPS, KEEP, frame } = require('./frame');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

const app = read('assets/app.js');
const pages = Object.keys(TAB_OF);

test('every framed page matches tools/frame.js (run it after editing the frame)', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'frame.js'), '--check'], { stdio: 'pipe' });
});

test('running the frame twice changes nothing', () => {
  for (const p of pages) { const once = read(p); assert.strictEqual(frame(once, p), once, p); }
});

test('every html page in the site is either framed or knowingly left out', () => {
  const html = fs.readdirSync(root).filter(f => f.endsWith('.html'));
  const left = html.filter(f => !(f in TAB_OF)).sort();
  // offline.html is shown by sw.js only when a page can't load with no signal: no frame, no scripts, not in the sitemap.
  assert.deepStrictEqual(left, ['404.html', 'adminprashant.html', 'offline.html']);
});

test('the tab bar has the five tabs, and exactly one tab is the current page or lit for its section', () => {
  for (const p of pages) {
    const bar = read(p).match(/<nav class="hx__tabs"[\s\S]*?<\/nav>/)[0];
    const hrefs = [...bar.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(hrefs, TABS.map(t => t.href), p);
    const on = (bar.match(/aria-current="page"|data-current="true"/g) || []).length;
    assert.strictEqual(on, TAB_OF[p] ? 1 : 0, p + ': lit tabs');
  }
});

test('the Call button lists the same numbers, in the same order, as HELPLINES in the script', () => {
  const a = app.indexOf('const HELPLINES = {'), b = app.indexOf('};', a) + 2;
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(app.slice(a, b).replace('const HELPLINES', 'var HELPLINES'), ctx);
  const js = Array.from(ctx.HELPLINES.national, h => h.tel);
  assert.deepStrictEqual(CALLS.map(c => c[0]), js);
  for (const p of pages) {
    const m = read(p).match(/<details class="hxcall"[\s\S]*?<\/details>/);
    assert.ok(m, p + ': call button');
    assert.deepStrictEqual([...m[0].matchAll(/href="tel:(\d+)"/g)].map(x => x[1]), js, p);
  }
});

test('the Call button is a <details> in the header, so it opens and dials before any script loads', () => {
  for (const p of pages) {
    const html = read(p);
    const head = html.slice(html.indexOf('<header class="hx"'), html.indexOf('</header>'));
    assert.ok(/<details class="hxcall"[^>]*><summary/.test(head), p);
  }
});

test('the district chip is in every header and points at the district picker on home', () => {
  assert.ok(/id="district"/.test(read('index.html')), 'home has the district card');
  for (const p of pages) assert.ok(read(p).includes('<a class="hxdist" href="index.html#district" data-hxdist>'), p);
});

test('the district card saves the Nepali name with the English one, and clears both', () => {
  assert.ok(/function _dcStore\(n\)\{[^\n]*_hxDistSaveNe\(n\);[^\n]*renderHxDist\(\);/.test(app));
  assert.ok(app.includes('if(!n){ localStorage.removeItem(DC_KEY_NE); return; }'));
});

test('the chip shows the saved name in the chosen language, or "Your district" when none is saved', () => {
  const store = {};
  const label = { textContent: '' };
  const chip = { attrs: {}, querySelector: () => label, setAttribute(k, v) { this.attrs[k] = v; }, toggleAttribute(k, on) { if (on) this.attrs[k] = ''; else delete this.attrs[k]; } };
  const a = app.indexOf('const DC_KEY_NE='), b = app.indexOf('function renderHxFrame(){');
  const ctx = {
    LANG: 'en', DC_KEY: 'nd.district',
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    $: () => chip,
    t: k => ({ 'hx.dist.none': 'Your district', 'hx.dist.aria': 'Your district: {d}. Change it on the home page.', 'hx.dist.pick': 'Choose your district on the home page' })[k],
    _dcFind: n => (n === 'Sindhupalchok' ? { properties: { n, ne: 'सिन्धुपाल्चोक' } } : null),
  };
  ctx._dcStored = () => store['nd.district'] || '';
  vm.createContext(ctx);
  vm.runInContext(app.slice(a, b).replace('const DC_KEY_NE', 'var DC_KEY_NE'), ctx);
  ctx.renderHxDist();
  assert.strictEqual(label.textContent, 'Your district');
  assert.ok('data-empty' in chip.attrs);
  store['nd.district'] = 'Sindhupalchok';
  ctx.renderHxDist();                       // a district saved before this change: Nepali filled in
  assert.strictEqual(store['nd.district.ne'], 'सिन्धुपाल्चोक');
  assert.strictEqual(label.textContent, 'Sindhupalchok');
  assert.ok(!('data-empty' in chip.attrs));
  ctx.LANG = 'ne'; vm.runInContext('LANG="ne"', ctx);
  ctx.renderHxDist();
  assert.strictEqual(label.textContent, 'सिन्धुपाल्चोक');
});

test('the footer lists every framed page and the text-only page, once each', () => {
  const listed = GROUPS.flatMap(g => g.pages.map(p => p.href));
  assert.strictEqual(new Set(listed).size, listed.length, 'no page twice');
  assert.deepStrictEqual(listed.filter(h => h !== '/lite').sort(), pages.slice().sort());
  assert.ok(listed.includes('/lite'));
  for (const p of pages) {
    const f = read(p).match(/<nav class="foot__pages"[\s\S]*?<\/div><\/nav>/);
    assert.ok(f, p + ': footer list');
    assert.strictEqual((f[0].match(/<a href="(?!mailto:)/g) || []).length, listed.length, p);
  }
});

test('the footer gives the contact and security address on every framed page, and security.txt names the same one', () => {
  const { CONTACT } = require('./frame.js');
  assert.ok(/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(CONTACT), 'a plain address');
  for (const p of pages) {
    const f = read(p).match(/<div class="foot__contact">[\s\S]*?<\/div>/);
    assert.ok(f && f[0].includes('href="mailto:' + CONTACT + '"') && /data-i18n="foot\.contact"/.test(f[0]), p + ': contact line');
  }
  const sec = read('.well-known/security.txt');
  assert.ok(sec.includes('Contact: mailto:' + CONTACT), 'security.txt Contact');
  const exp = new Date(sec.match(/^Expires: (.+)$/m)[1]);
  assert.ok(exp > new Date() && exp - new Date() < 400 * 864e5, 'security.txt Expires within a year (renew it before ' + exp.toISOString().slice(0, 10) + ')');
  assert.ok(read('SECURITY.md').includes(CONTACT), 'SECURITY.md');
});

test('the menu reaches every page the tabs do not', () => {
  const html = read('index.html');
  const m = html.match(/<div class="hx__menu" id="hxMore" hidden>[\s\S]*?<div class="hx__tools">/)[0];
  const inMenu = new Set([...m.matchAll(/<a [^>]*?href="([^"]+)"/g)].map(x => x[1]));
  const tabs = new Set(TABS.map(t => t.href));
  for (const p of pages.concat('/lite')) if (p !== 'nepal-disaster.html') assert.ok(inMenu.has(p) || tabs.has(p), p);
});

test('every page in the menu has its own icon', () => {
  const { MENU_ICON, MENU_SKIP } = require('./frame.js');
  const listed = GROUPS.filter(g => g.menuKey).flatMap(g => g.pages).map(p => p.href).filter(h => !MENU_SKIP.has(h));
  for (const h of listed) assert.ok(typeof MENU_ICON[h] === 'string' && MENU_ICON[h].length > 10, h);
  const m = read('index.html').match(/<div class="hx__menu" id="hxMore" hidden>[\s\S]*?<div class="hx__tools">/)[0];
  assert.strictEqual((m.match(/<a class="hx__mi" href=/g) || []).length, listed.length);
  assert.strictEqual((m.match(/<a class="hx__mi"[^>]*><svg aria-hidden="true"/g) || []).length, listed.length);
});

test('every label in the frame has English and Nepali', () => {
  const keys = new Set();
  for (const p of ['index.html', 'safe.html']) {
    const html = read(p);
    const frameHtml = html.slice(html.indexOf('<header class="hx"'), html.indexOf('</header>')) +
      html.match(/<nav class="foot__pages"[\s\S]*?<\/div><\/nav>/)[0] + html.match(/<nav class="hx__tabs"[\s\S]*?<\/nav>/)[0];
    for (const m of frameHtml.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) keys.add(m[1]);
  }
  const DEV = /[\u0900-\u097F]/;
  for (const k of keys) {
    const vals = [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
    assert.ok(vals.some(v => !DEV.test(v)), k + ' has no English string');
    assert.ok(vals.some(v => DEV.test(v)), k + ' has no Nepali string');
  }
});

test('every page ends with five to seven Keep going links, inside its main', () => {
  for (const p of pages) {
    const html = read(p);
    assert.strictEqual((html.match(/<section class="keep"/g) || []).length, 1, p + ': one Keep going section');
    const m = html.match(/<section class="keep"(?:(?!<\/section>)[\s\S])*<\/section>\s*<\/main>/g) || [];
    assert.strictEqual(m.length, 1, p + ': one Keep going section, right before </main>');
    const hrefs = [...m[0].matchAll(/<a href="([^"]+)"/g)].map(x => x[1]);
    assert.ok(hrefs.length >= 5 && hrefs.length <= 7, p + ': ' + hrefs.length + ' links');
    assert.deepStrictEqual(hrefs, KEEP[p], p + ': links in the order KEEP lists them');
    assert.strictEqual(new Set(hrefs).size, hrefs.length, p + ': no link twice');
    assert.ok(!hrefs.includes(p), p + ': no link to itself');
  }
});

test('a section added after Keep going is never deleted; the frame stops instead', () => {
  const html = read('safe.html').replace('</main>', '<section id="added"><p>new</p></section>\n</main>');
  assert.throws(() => frame(html, 'safe.html'), /Keep going section must be the last thing/);
  const moved = read('safe.html').replace(/<section class="keep"(?:(?!<\/section>)[\s\S])*<\/section>\s*<\/main>/, '</main>');
  assert.ok(frame(moved, 'safe.html').includes('<section class="keep"'), 'a page with no section gets one');
});

test('every Keep going link goes to a page that exists and says why to open it', () => {
  const routes = read('vercel.json');
  const known = new Map(GROUPS.flatMap(g => g.pages.map(x => [x.href, x])));
  for (const p of pages) for (const href of KEEP[p]) {
    if (href.startsWith('/')) assert.ok(routes.includes('"source": "' + href + '"'), href + ' has a route');
    else assert.ok(fs.existsSync(path.join(root, href)), href + ' exists');
    assert.ok(known.get(href) && known.get(href).sKey, href + ': has a one-line reason');
  }
  assert.deepStrictEqual(Object.keys(KEEP).sort(), pages.slice().sort(), 'KEEP covers every framed page');
});

test('every Keep going label has English and Nepali', () => {
  const keys = new Set();
  for (const p of pages) {
    const sec = read(p).match(/<section class="keep"[\s\S]*?<\/section>/)[0];
    for (const m of sec.matchAll(/data-i18n="([^"]+)"/g)) keys.add(m[1]);
  }
  assert.ok(keys.has('keep.h'));
  const DEV = /[ऀ-ॿ]/;
  for (const k of keys) {
    const vals = [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
    assert.ok(vals.some(v => !DEV.test(v)), k + ' has no English string');
    assert.ok(vals.some(v => DEV.test(v)), k + ' has no Nepali string');
  }
});

if (!process.exitCode) console.log('frame: all ' + passed + ' checks passed');
