// Run: node tools/test_home_modes.js
// Checks the home page in two modes (changes/layout-home-modes.md): the layout follows the status card's level
// (warning and danger put the status card, the call row, "Your district" and the helplines first; calm, unknown
// and loading keep the written order), the "This season" card picks the month in Nepal time (UTC+5:45), always
// ends with the earthquake line, links only to pages and anchors that exist, has English and Nepali for every
// line, uses no severity colours, and the step adds no file under api/ and no new data fetching.
// Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

const app = read('assets/app.js'), STYLE = read('assets/style.css'), index = read('index.html');

// The block of app.js that holds the two modes: from its heading to renderHome.
const BS = app.indexOf('   HOME IN TWO MODES'), BE = app.indexOf('function renderHome(){', BS);
assert.ok(BS > 0 && BE > BS, 'the HOME IN TWO MODES block is in app.js, just before renderHome');
const block = app.slice(app.lastIndexOf('/*', BS), BE);

// A very small DOM: enough elements, siblings and selectors for _applyHomeMode.
function makeDom(order) {
  const main = { tagName: 'MAIN', children: [], classList: null, dataset: {} };
  const cls = new Set(['home']);
  main.classList = { toggle: (c, on) => { if (on) cls.add(c); else cls.delete(c); }, contains: c => cls.has(c) };
  const els = {};
  const sib = (el, d) => { const i = main.children.indexOf(el); return main.children[i + d] || null; };
  const remove = el => { const i = main.children.indexOf(el); if (i >= 0) main.children.splice(i, 1); };
  for (const id of order) {
    const el = { id, tagName: id === 'script' ? 'SCRIPT' : 'SECTION', moves: 0 };
    Object.defineProperty(el, 'nextElementSibling', { get: () => sib(el, 1) });
    Object.defineProperty(el, 'previousElementSibling', { get: () => sib(el, -1) });
    el.after = n => { remove(n); n.moves++; main.children.splice(main.children.indexOf(el) + 1, 0, n); };
    el.before = n => { remove(n); n.moves++; main.children.splice(main.children.indexOf(el), 0, n); };
    els[id] = el; main.children.push(el);
  }
  const SEL = {
    'main.home': main, '#nowRoot': els.now, '.home > .callbar': els.callbar, '#updRoot': els.upd, '#seasonRoot': els.season,
    '#district': els.district, '.home > .tiles': els.tiles, '.home > .hmap--help': els.help, '.home > .find': els.find,
    '.home > .hacc': els.more,
  };
  const document = { querySelector: s => SEL[s] || null, activeElement: null, body: {}, contains: () => true };
  return { main, els, cls, document, ids: () => main.children.map(e => e.id) };
}

function load(dom) {
  const ctx = { document: dom ? dom.document : { querySelector: () => null }, LANG: 'en', t: k => k, esc: s => String(s) };
  ctx.$ = s => ctx.document.querySelector(s);
  vm.createContext(ctx);
  vm.runInContext(block + '\nthis.api={HOME_SEASON,_seasonMonth,_seasonLines,_homeMode,_homeOrder,HOME_SECTIONS,_applyHomeMode};', ctx);
  // Arrays made inside the sandbox have its own prototypes; copy results out so deepStrictEqual compares values.
  const plain = x => JSON.parse(JSON.stringify(x)), api = ctx.api;
  return Object.assign({}, api, { _seasonLines: ms => plain(api._seasonLines(ms)), _homeOrder: m => plain(api._homeOrder(m)),
    HOME_SEASON: plain(api.HOME_SEASON), HOME_SECTIONS: plain(api.HOME_SECTIONS) });
}
const A = load();

// The site's season research, as the card should show it (month index in Nepal time -> line ids before the quake line).
const WANT = {
  0: ['cold', 'fog'], 1: ['fogend', 'firestart'], 2: ['fire'], 3: ['fire'], 4: ['storm'],
  5: ['monsoon', 'roads'], 6: ['monsoon', 'roads', 'glof'], 7: ['monsoon', 'glof', 'dengue'], 8: ['monsoon', 'roads', 'dengue'],
  9: ['festival', 'lateslide'], 10: ['festival', 'lateslide'], 11: ['cold', 'fog'],
};

test('season: every month of the year gets its own lines, then the earthquake line', () => {
  for (let m = 0; m < 12; m++) {
    const at = Date.UTC(2026, m, 15, 6, 0);
    assert.strictEqual(A._seasonMonth(at), m, 'month ' + m);
    assert.deepStrictEqual(A._seasonLines(at), WANT[m].concat('quake'), 'month ' + (m + 1));
  }
});

test('season: the month is Nepal\'s (UTC+5:45), not the phone\'s', () => {
  // 2026-11-30T18:20Z is 00:05 on 1 December in Nepal; 18:10Z is still 23:55 on 30 November.
  assert.strictEqual(A._seasonMonth(Date.parse('2026-11-30T18:20:00Z')), 11);
  assert.deepStrictEqual(A._seasonLines(Date.parse('2026-11-30T18:20:00Z')), ['cold', 'fog', 'quake']);
  assert.strictEqual(A._seasonMonth(Date.parse('2026-11-30T18:10:00Z')), 10);
  assert.deepStrictEqual(A._seasonLines(Date.parse('2026-11-30T18:10:00Z')), ['festival', 'lateslide', 'quake']);
  // New Year: 18:15Z on 31 December is midnight in Kathmandu.
  assert.strictEqual(A._seasonMonth(Date.parse('2026-12-31T18:15:00Z')), 0);
  assert.strictEqual(A._seasonMonth(Date.parse('2026-12-31T18:14:59Z')), 11);
  // Monsoon starts on 1 June Nepal time.
  assert.strictEqual(A._seasonMonth(Date.parse('2026-05-31T18:15:00Z')), 5);
});

test('season: the earthquake line is shown every month, once, last, and links to the earthquake guide', () => {
  for (let m = 0; m < 12; m++) {
    const ids = A._seasonLines(Date.UTC(2027, m, 1, 12));
    assert.strictEqual(ids.filter(x => x === 'quake').length, 1, 'month ' + (m + 1));
    assert.strictEqual(ids[ids.length - 1], 'quake');
    assert.ok(ids.length >= 2 && ids.length <= 4, 'short: ' + ids.length + ' lines');
  }
  assert.strictEqual(A.HOME_SEASON.lines.quake.href, 'prepare.html#earthquake');
});

test('season: every line links to a page and anchor that exist', () => {
  for (const [id, L] of Object.entries(A.HOME_SEASON.lines)) {
    const [file, anchor] = L.href.split('#');
    assert.ok(fs.existsSync(path.join(root, file)), id + ': ' + file);
    if (anchor) assert.ok(new RegExp('id="' + anchor + '"').test(read(file)), id + ': #' + anchor + ' in ' + file);
  }
  for (const ids of Object.values(A.HOME_SEASON.months)) for (const id of ids) assert.ok(A.HOME_SEASON.lines[id], 'line ' + id);
});

// Dictionary strings: every "key":"value" pair in app.js. Each season key needs one English and one Nepali.
const DEV = /[ऀ-ॿ]/;
const strings = key => [...app.matchAll(new RegExp('"' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":"([^"]*)"', 'g'))].map(m => m[1]);
test('season: every line and the heading have English and Nepali, with no figures', () => {
  const keys = ['home.season.h'].concat(Object.values(A.HOME_SEASON.lines).map(L => L.key));
  for (const k of keys) {
    const v = strings(k);
    assert.strictEqual(v.length, 2, k + ' appears ' + v.length + ' times');
    assert.ok(!DEV.test(v[0]) && DEV.test(v[1]), k + ': English first, then Nepali');
    for (const s of v) assert.ok(!/[0-9०-९]/.test(s), k + ': no figures in "' + s + '"');
  }
  assert.ok(/earthquake/i.test(strings('home.season.quake')[0]) && /drop, cover, hold on/i.test(strings('home.season.quake')[0]));
});

test('season card: neutral colours only, text at least 14px', () => {
  const rules = STYLE.split('\n').filter(l => /^\.season|\.season[_ \[{]/.test(l));
  assert.ok(rules.length >= 5, 'season rules found');
  for (const r of rules) {
    assert.ok(!/--sev-|--crimson|--danger|--watch|#[0-9a-f]{3,6}\b|rgba?\(|\bred\b/i.test(r), 'no severity or raw colour: ' + r);
    for (const m of r.matchAll(/font-size:\s*([\d.]+)rem/g)) assert.ok(+m[1] >= 0.875, r);
  }
});

test('mode: warning and danger get the alert layout; calm, unknown and loading the calm one', () => {
  for (const lv of ['warning', 'danger']) assert.strictEqual(A._homeMode(lv), 'alert', lv);
  for (const lv of ['calm', 'unknown', 'loading', undefined]) assert.strictEqual(A._homeMode(lv), 'calm', String(lv));
});

test('mode: each layout lists every section once; alert puts the call row, your district and helplines first', () => {
  const all = Object.keys(A.HOME_SECTIONS).sort();
  for (const mode of ['alert', 'calm']) {
    const O = A._homeOrder(mode), ids = O.before.concat(O.after);
    assert.deepStrictEqual(ids.slice().sort(), all, mode + ' lists every section once');
  }
  const a = A._homeOrder('alert');
  assert.deepStrictEqual(a.before, [], 'nothing above the status card');
  assert.deepStrictEqual(a.after.slice(0, 3), ['callbar', 'district', 'help']);
  for (const late of ['find', 'more']) assert.ok(a.after.indexOf(late) > a.after.indexOf('help'), late + ' after the helplines');
});

test('index.html: the written order is the calm layout, with the season card waiting (hidden) before your district', () => {
  const main = index.slice(index.indexOf('<main id="main" class="home">'), index.indexOf('</main>'));
  const at = {
    callbar: main.indexOf('<nav class="callbar"'), now: main.indexOf('id="nowRoot"'), upd: main.indexOf('id="updRoot"'),
    season: main.indexOf('<section class="season" id="seasonRoot" aria-labelledby="seasonH" hidden>'),
    district: main.indexOf('id="district"'), tiles: main.indexOf('<section class="tiles"'), help: main.indexOf('class="hmap hmap--help"'),
    find: main.indexOf('<section class="find"'), more: main.indexOf('<section class="hacc"'), keep: main.indexOf('<section class="keep"'),
  };
  for (const [k, v] of Object.entries(at)) assert.ok(v > 0, k + ' is in the page');
  const calm = A._homeOrder('calm'), want = calm.before.concat('now', calm.after, 'keep');
  assert.deepStrictEqual(Object.keys(at).sort((x, y) => at[x] - at[y]), want);
});

test('_applyHomeMode: moves sections into the alert order and back, never moves the status card', () => {
  const START = ['callbar', 'now', 'script', 'upd', 'season', 'district', 'tiles', 'help', 'find', 'more', 'keep'];
  const dom = makeDom(START), B = load(dom);
  B._applyHomeMode('loading');
  assert.deepStrictEqual(dom.ids(), START, 'calm: nothing moves');
  assert.ok(dom.cls.has('home--calm') && !dom.cls.has('home--alert'));
  B._applyHomeMode('danger');
  assert.deepStrictEqual(dom.ids().filter(x => x !== 'script'),
    ['now', 'callbar', 'district', 'help', 'upd', 'season', 'tiles', 'find', 'more', 'keep']);
  assert.ok(dom.cls.has('home--alert') && !dom.cls.has('home--calm'));
  assert.strictEqual(dom.els.now.moves, 0, 'the status card (a live region) stays put');
  assert.strictEqual(dom.els.keep.moves, 0, 'Keep going stays last');
  const moves = Object.values(dom.els).reduce((a, e) => a + e.moves, 0);
  B._applyHomeMode('warning');
  assert.strictEqual(Object.values(dom.els).reduce((a, e) => a + e.moves, 0), moves, 'same mode again: nothing moves');
  B._applyHomeMode('calm');
  assert.deepStrictEqual(dom.ids().filter(x => x !== 'script'), START.filter(x => x !== 'script'), 'back to the written order');
  assert.strictEqual(dom.els.now.moves, 0);
});

test('no new data fetching and no new api files', () => {
  assert.ok(!/fetch\(|\bget\(|XMLHttpRequest|\/api\//.test(block), 'the two-modes block reads only what the page already has');
  const fns = fs.readdirSync(path.join(root, 'api')).filter(f => /\.(js|mjs|cjs|ts)$/.test(f) && !f.startsWith('_')).sort();
  assert.deepStrictEqual(fns, ['alerts.js', 'fires.js', 'highways.js', 'history.js', 'login.js', 'monitor.js', 'news.js',
    'satrain.js', 'signup.js', 'stats.js', 'track.js', 'warnings.js']);
});

test('renderHome sets the mode and the season card from the level it shows', () => {
  const r = app.slice(app.indexOf('function renderHome(){'), app.indexOf('\n}\n', app.indexOf('function renderHome(){')));
  assert.ok(/_applyHomeMode\(S\.level\);\s*_renderSeason\(S\.level\);/.test(r), 'from the live level');
  assert.ok(/data-early[\s\S]*_applyHomeMode\(early/.test(r), 'and from the early answer (assets/now.js)');
});

console.log(passed + ' passed' + (process.exitCode ? ', some failed' : ''));
