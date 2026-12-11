// Run: node tools/test_roads.js
// Checks the Roads page (layout step 9): "Check my route" starts on the saved district and reads the very same
// sections as the list below it, so the two can never disagree; the list is grouped Blocked, then One-way or
// slow, then Open; a notice not confirmed for 7 days folds under "Older notices" with its date, in the list and in
// the route check; every district and road named is a real district; every new string is in English and Nepali;
// "Before you travel" carries no figures; and the page keeps its frame.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { frame } = require('./frame');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; }
};

const app = read('assets/app.js');
const html = read('highway-updates.html');
const MAP = JSON.parse(read('assets/geo/nepal-map.json'));
const HW = JSON.parse(read('assets/highways.json'));
const key = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const DISTRICTS = new Map(MAP.districts.features.map(f => [key(f.properties.n), f.properties]));
const pos = k => (DISTRICTS.get(k) || {}).lp;

// The page's own code, run in Node: status classes, severity order, the 7-day rule and the route check logic.
const slice = (from, to) => { const s = app.indexOf(from), e = app.indexOf(to, s); assert.ok(s >= 0 && e > s, 'found ' + from); return app.slice(s, e + to.length); };
const code = [
  slice('const HW_STATUS=', '\n'), slice('function _hwClass(', '\n'),
  slice('const _HW_RANK=', '\n'), slice('function _hwSevRank(', '\n'),
  slice('const _HW_STALE_H=', '\n}\n'),
  slice('/* ROUTE CHECK: logic */', '/* ROUTE CHECK: end of logic */')
].join('\n').replace(/^const /gm, 'var ');
const ctx = {}; vm.createContext(ctx); vm.runInContext(code, ctx);
const { _hwSections, _hwGroups, _hwPath, _hwRouteCheck, _hwTownKey, _HW_DIST, _HW_ROADS, _HW_TOWNS } = ctx;
// Arrays made inside the vm context have that context's prototypes, so compare them by value.
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m);
const body = name => { const s = app.indexOf('function ' + name + '('); return app.slice(s, app.indexOf('\n}\n', s)); };

const DAY = 864e5, NOW = Date.parse('2026-12-10T12:00:00Z');
const iso = ms => new Date(ms).toISOString();
const made = (routes, updated) => ({ updated_at: updated || iso(NOW - DAY), source: 'Test source', provinces: [{ name: { en: 'Bagmati', ne: 'बागमती' }, routes }] });

test('every section, road and town names real districts, and only two sections are left unplaced', () => {
  for (const [name, ds] of Object.entries(_HW_DIST)) for (const d of ds) assert.ok(DISTRICTS.has(d), name + ': ' + d);
  for (const line of _HW_ROADS) for (const d of line.split(' ')) assert.ok(DISTRICTS.has(d), 'road: ' + d);
  for (const [, d] of _HW_TOWNS) assert.ok(DISTRICTS.has(d), 'town: ' + d);
  const names = HW.provinces.flatMap(p => p.routes.map(r => r.name));
  for (const n of Object.keys(_HW_DIST)) assert.ok(names.includes(n), 'placed section is in highways.json: ' + n);
  const unplaced = _hwSections(HW, NOW).filter(s => !s.d.length).map(s => s.rt.name).sort();
  eq(unplaced, ['Chharuwakhola – Nawakhola – Ranigaon', 'Ranka section']);
  assert.strictEqual(_hwTownKey('c:pokhara'), 'kaski');
  assert.strictEqual(_hwTownKey('c:kathmandu'), 'kathmandu');
  assert.strictEqual(_hwTownKey('dhading'), 'dhading');
});

test('the route follows the main road between two districts', () => {
  eq(_hwPath('Kathmandu', 'Kaski', pos), ['kathmandu', 'dhading', 'tanahu', 'kaski']);
  eq(_hwPath('kathmandu', 'chitwan', pos), ['kathmandu', 'dhading', 'chitwan']);
  eq(_hwPath('kathmandu', 'kathmandu', pos), ['kathmandu']);
  for (const far of ['jhapa', 'kanchanpur', 'jumla', 'taplejung', 'mustang', 'rasuwa', 'darchula'])
    assert.ok(_hwPath('kathmandu', far, pos), 'a road to ' + far);
  assert.strictEqual(_hwPath('humla', 'kathmandu', pos), null, 'no road on the list: no route');
  assert.strictEqual(_hwPath('', 'kathmandu', pos), null);
});

test('the route check and the list read the same sections', () => {
  const secs = _hwSections(HW, NOW);
  const all = new Set(secs);
  for (const [a, b] of [['kathmandu', 'kaski'], ['jhapa', 'kathmandu'], ['okhaldhunga', 'kathmandu'], ['kailali', 'baitadi']]) {
    const rc = _hwRouteCheck(secs, a, b, pos);
    for (const g of rc.groups.concat(rc.older)) for (const s of g.items) assert.ok(all.has(s), 'same object as in the list: ' + s.rt.name);
  }
  // Both blocks take their sections from _hwSections(HW_DATA, ...), and the route check draws nothing of its own.
  assert.ok(/_hwRouteCheck\(_hwSections\(HW_DATA,now\)/.test(body('renderRouteCheck')), 'route check reads HW_DATA');
  assert.ok(/=_hwSections\(HW_DATA,now\)/.test(body('renderHighways')), 'list reads HW_DATA');
  assert.ok(!/fetch\(/.test(body('renderRouteCheck')), 'the route check fetches no data of its own');
  assert.ok(!/getElementById\('travelApp'\)|\bmount\b/.test(read('assets/travel.js')), 'travel.js no longer draws a second route check');
  assert.ok(html.indexOf('id="hwCheck"') > 0 && html.indexOf('id="hwCheck"') < html.indexOf('id="hwRoot"'), 'route check sits above the list');
  assert.ok(!html.includes('id="travelApp"'));
});

test('groups run Blocked, then One-way or slow, then Open, worst first inside each', () => {
  const st = ['open', 'caution', 'closed', 'oneway', 'open', 'closed'];
  const secs = _hwSections(made(st.map((s, i) => ({ name: 'R' + i, status: s, reason: { en: 'x' } }))), NOW);
  const g = _hwGroups(secs);
  eq(g.map(x => x.id), ['blocked', 'slow', 'open']);
  eq(g.map(x => x.items.length), [2, 2, 2]);
  eq(g.flatMap(x => x.items.map(s => s.st)), ['closed', 'closed', 'oneway', 'caution', 'open', 'open']);
  // The list draws the groups in that order, and folds the open ones.
  const gh = body('_hwGroupsHtml');
  assert.ok(gh.includes('_hwGroups(list)') && gh.includes('g.id==="open"') && gh.includes('<details'));
  for (const k of ['hw.g.blocked', 'hw.g.slow', 'hw.g.open.n', 'hw.checked'])
    assert.ok(app.includes('"' + k + '":"'), k);
});

test('a route shows its own sections only, worst first', () => {
  const routes = [
    { name: 'Mugling – Kathmandu (Krishnabhir)', status: 'oneway', reason: { en: 'a' } },
    { name: 'Narayanghat – Mugling', status: 'closed', reason: { en: 'b' } },
    { name: 'Mugling – Pokhara', status: 'closed', reason: { en: 'c' } },
    { name: 'Tokha – Chhahare', status: 'closed', reason: { en: 'd' } },
    { name: 'Itahari – Bardibas (East–West)', status: 'open', reason: { en: 'e' } }
  ];
  const secs = _hwSections(made(routes), NOW);
  const names = rc => rc.groups.flatMap(g => g.items.map(s => s.rt.name));
  const pkr = _hwRouteCheck(secs, 'kathmandu', 'kaski', pos);
  assert.strictEqual(pkr.verdict, 'blocked');
  eq(names(pkr), ['Mugling – Pokhara', 'Mugling – Kathmandu (Krishnabhir)'], 'not Narayanghat, not Tokha');
  const ngd = _hwRouteCheck(secs, 'kathmandu', 'chitwan', pos);
  eq(names(ngd), ['Narayanghat – Mugling', 'Mugling – Kathmandu (Krishnabhir)']);
  const east = _hwRouteCheck(secs, 'sunsari', 'mahottari', pos);
  assert.strictEqual(east.verdict, 'open');
  const none = _hwRouteCheck(secs, 'kailali', 'kanchanpur', pos);
  assert.strictEqual(none.verdict, 'none');
  // No road on the list: only sections in the start or end district.
  const fb = _hwRouteCheck(_hwSections(HW, NOW), 'okhaldhunga', 'kathmandu', pos);
  assert.strictEqual(fb.path, null);
  assert.ok(fb.older.flatMap(g => g.items).some(s => s.rt.name === 'Okhaldhunga – Salleri (Solu Khola)'));
  // A section not placed on a district is named only on a route through its province.
  const prov = k => (DISTRICTS.get(k) || {}).p;
  const real = _hwSections(HW, NOW);
  eq(_hwRouteCheck(real, 'kathmandu', 'kaski', pos, prov).unplaced.map(s => s.rt.name), []);
  eq(_hwRouteCheck(real, 'jhapa', 'taplejung', pos, prov).unplaced.map(s => s.rt.name), ['Chharuwakhola – Nawakhola – Ranigaon']);
  eq(_hwRouteCheck(real, 'banke', 'jumla', pos, prov).unplaced.map(s => s.rt.name), ['Ranka section']);
});

test('a notice not confirmed in 7 days folds under "Older notices", in the list and in the route check', () => {
  const routes = [
    { name: 'Mugling – Pokhara', status: 'closed', reason: { en: 'old' }, checked: iso(NOW - 8 * DAY) },
    { name: 'Mugling – Kathmandu (Krishnabhir)', status: 'oneway', reason: { en: 'new' }, checked: iso(NOW - DAY) }
  ];
  const secs = _hwSections(made(routes, iso(NOW - 9 * DAY)), NOW);
  eq(secs.map(s => s.old), [true, false], 'each section by its own date');
  const rc = _hwRouteCheck(secs, 'kathmandu', 'kaski', pos);
  assert.strictEqual(rc.verdict, 'slow', 'an old closure is not today\'s answer');
  eq(rc.older.flatMap(g => g.items.map(s => s.rt.name)), ['Mugling – Pokhara']);
  // Only old notices: the route check says so instead of giving a status.
  const old = _hwRouteCheck(_hwSections(HW, NOW), 'kathmandu', 'kaski', pos);
  assert.strictEqual(old.verdict, 'old');
  assert.strictEqual(old.groups.flatMap(g => g.items).length, 0);
  assert.ok(old.older.flatMap(g => g.items).length >= 2);
  // The list folds them, with the date; the route check folds them too.
  const rh = body('renderHighways');
  assert.ok(rh.includes('<details class="hwold"') && rh.includes('_hwGroupsHtml(older') && rh.includes('"hw.old.sum"'));
  assert.ok(body('renderRouteCheck').includes('<details class="hwold hwrc__old"'));
  assert.ok(body('_hwSrcLine').includes('hw.checked'), 'every section shows when it was checked');
});

test('"From" starts on the saved district the header chip uses; "To" starts on Kathmandu', () => {
  assert.ok(/localStorage\.getItem\(DC_KEY\)/.test(body('_hwSaved')));
  assert.ok(/const DC_KEY="nd\.district"/.test(app));
  assert.ok(/HW_RC=\{from:null, to:"c:kathmandu"/.test(app));
  assert.ok(!/localStorage\.setItem/.test(body('renderRouteCheck')), 'changing From here does not change the saved district');
});

test('every new string has English and Nepali', () => {
  const keys = ['hw.rc.h', 'hw.rc.p', 'hw.rc.from', 'hw.rc.to', 'hw.rc.pick', 'hw.rc.cities', 'hw.rc.districts', 'hw.rc.when',
    'hw.rc.now', 'hw.rc.tonight', 'hw.rc.nofrom', 'hw.rc.way', 'hw.rc.way.note', 'hw.rc.noway', 'hw.rc.v.blocked', 'hw.rc.v.slow',
    'hw.rc.v.open', 'hw.rc.v.old', 'hw.rc.v.none', 'hw.rc.call', 'hw.rc.warn.h', 'hw.rc.wload', 'hw.rc.unplaced', 'hw.rc.same', 'hw.g.blocked',
    'hw.g.slow', 'hw.g.open', 'hw.g.open.n', 'hw.checked', 'hw.src', 'hw.older', 'hw.list.h', 'hw.nofresh', 'hw.bt.h',
    'hw.bt.1', 'hw.bt.2', 'hw.bt.3', 'hw.bt.4', 'hw.bt.5', 'hw.bt.more'];
  const DEV = /[ऀ-ॿ]/;
  for (const k of keys) {
    const v = [...app.matchAll(new RegExp('^\\s*"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'gm'))].map(m => m[1]);
    assert.strictEqual(v.length, 2, k + ' is in both tables');
    assert.ok(!DEV.test(v[0]) && DEV.test(v[1]), k + ': English, then Nepali');
    const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.strictEqual(ph(v[0]), ph(v[1]), k + ': same placeholders');
  }
  // Every hw.* key the page asks for by name exists in both languages.
  for (const m of new Set([...app.matchAll(/t\("(hw\.[\w.]+)"\)/g)].map(m => m[1])))
    assert.strictEqual((app.match(new RegExp('"' + m.replace(/\./g, '\\.') + '":"', 'g')) || []).length, 2, m);
});

test('"Before you travel" is general advice: no figures but the traffic police number', () => {
  for (const i of [1, 2, 3, 4, 5]) {
    const v = app.match(new RegExp('"hw\\.bt\\.' + i + '":"([^"]*)"'))[1];
    eq((v.match(/\d+/g) || []).filter(n => n !== '103'), [], 'hw.bt.' + i);
  }
  assert.ok(!/"hw\.precau2"/.test(app), 'the old "2–3x travel time" line is gone');
});

test('the page keeps its frame', () => {
  assert.strictEqual(frame(html, 'highway-updates.html'), html, 'frame is up to date');
  for (const m of ['<header class="hx">', '<footer class="foot">', 'class="hx__tabs"', 'id="main"', 'src="assets/app.js"', 'src="assets/travel.js"'])
    assert.ok(html.includes(m), m);
});

if (!process.exitCode) console.log('test_roads: all ' + passed + ' passed');
