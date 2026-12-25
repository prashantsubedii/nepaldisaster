// Run: node tools/test_people.js
// Checks the People hub (layout step 4): one search over the missing and rescued lists, a phone number handed to
// the I'm safe look-up, no phone number ever shown or searchable, children only counted and never listed, the
// missing list reused from liveRefresh's fetch, the rescued saved copy fetched once and never the live list, each
// list shown as it arrives with a Retry when one fails or is slow, the page framed with its sections, and every
// label in English and Nepali.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { TAB_OF, TABS, KEEP, frame } = require('./frame');
const P = require('../assets/people.js');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0, failed = 0;
const pending = [];
const test = (name, fn) => {
  const done = () => { passed++; }, bad = e => { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; };
  try { const r = fn(); if (r && r.then) pending.push(r.then(done, bad)); else done(); } catch (e) { bad(e); }
};

const app = read('assets/app.js');
const html = read('people.html');
const DEV = /[ऀ-ॿ]/;
const vals = k => [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
const words = lang => k => { const v = vals(k); return (lang === 'ne' ? v.find(x => DEV.test(x)) : v.find(x => !DEV.test(x))) || k; };
const en = words('en'), ne = words('ne');
// What a reader sees: the text with the markup taken out.
const text = s => s.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
// Seven or more digits close together (up to three separators between them), the way a phone number is written;
// a plain date is not one, and neither are the helpline numbers 100 and 1234.
const phoneIn = s => (text(s).replace(/\d{4}-\d{2}-\d{2}|[०-९]{4}-[०-९]{2}-[०-९]{2}/g, ' ').match(/[0-9०-९](?:[\s.\-()\/]{0,3}[0-9०-९]){6,}/) || [null])[0];

const missing = [
  { name: 'Ram Tamang', name_ne: 'राम तामाङ', age: 34, remarks: 'Last seen at Syaphrubesi, family on 9841234567', last_contact: '2026-08-26', status: 'Missing' },
  { name: '', name_ne: 'सीता तामाङ', age: '15', remarks: 'school student, call 98-4123-4568', last_contact: 'phone 9812345678' },
  { name: 'Jean Dupont', name_ne: '', age: '', country: 'France', remarks: 'call 9841 - 234567 or ९८४१ - २३४५६८' },
  { name: '', name_ne: 'गीता तामांग', age: '१० वर्ष', remarks: 'with her aunt' },
];
const rescued = [
  { name: '', name_ne: 'हरि तामाङ', age: 41, location: 'स्याफ्रुबेशी', location_ne: 'स्याफ्रुबेशी', date: '2026-08-29', status: 'Safe' },
  { name: '', name_ne: 'माया गुरुङ', age: '१२', location: 'धुुन्चे', location_ne: 'धुुन्चे', date: '' },
  { name: 'Ram Tamang 9801234567', name_ne: '', age: 60, location: 'Rasuwa', date: '2026-08-30' },
];
const mRecs = () => missing.map(p => P.fromMissing(p, '2026-12-10'));
const rRecs = () => rescued.map(p => P.fromRescued(p, '2026-08-31'));
const records = () => mRecs().concat(rRecs());

test('one search finds people on both lists, by name or by place', () => {
  const hits = P.search(records(), 'tamang');
  assert.deepStrictEqual(hits.map(r => r.list).sort(), ['m', 'r'], 'one from each list');
  assert.strictEqual(P.search(records(), 'तामाङ').length, 4, 'Nepali name, both spellings');
  assert.strictEqual(P.search(records(), 'rasuwa').length, 1, 'by place');
  assert.strictEqual(P.search(records(), 'ram tamang')[0].name, 'Ram Tamang', 'the name that starts with the search comes first');
  assert.strictEqual(P.search(records(), 'nobody here').length, 0);
});

test('common Nepali spelling differences still match', () => {
  assert.strictEqual(P.search(records(), 'स्याफ्रुबेसी').length, 1, 'श and स');
  assert.strictEqual(P.search(records(), 'धुन्चे').length, 1, 'a vowel sign typed twice');
  assert.strictEqual(P.search(records(), 'सिता').length, 1, 'long and short इ');
});

test('the nasal sound matches however it is written: ं, ङ, ङ्ग, or a half न/म before a consonant', () => {
  const same = (a, b) => assert.strictEqual(P.fold(a), P.fold(b), a + ' and ' + b);
  same('तामांग', 'तामाङ'); same('तामाङ्ग', 'तामाङ'); same('गुरुंग', 'गुरुङ');
  same('सन्तोष', 'संतोष'); same('चन्द्र', 'चंद्र'); same('कुम्भ', 'कुंभ');
  assert.notStrictEqual(P.fold('राम'), P.fold('रान'), 'a full न or म at the end of a word stays itself');
  assert.notStrictEqual(P.fold('नेपाल'), P.fold('ंेपाल'), 'न before a vowel stays itself');
  assert.strictEqual(P.search(records(), 'तामांग').length, 4, 'तामांग finds तामाङ');
  assert.strictEqual(P.search(mRecs(), 'गीता तामाङ').length, 1, 'तामाङ finds तामांग');
});

test('the age is the first number in the field, in either script; no number means a child, no field an adult', () => {
  const cases = [['15', 15, true], ['15 years', 15, true], ['१५ वर्ष', 15, true], ['15.5', 15.5, true], ['17.9', 17.9, true],
    ['45 yrs', 45, false], [34, 34, false], ['18', 18, false], [0, 0, true], ['unknown', null, true], ['बच्चा', null, true],
    ['', null, false], [null, null, false], [undefined, null, false]];
  for (const [age, n, minor] of cases) {
    assert.strictEqual(P.ageOf({ age }), n, JSON.stringify(age));
    assert.strictEqual(P.isMinor({ age }), minor, JSON.stringify(age) + ' minor');
  }
  assert.strictEqual(P.isMinor({}), false, 'no age field at all: an adult');
  const adult = P.entry(P.fromMissing({ name: 'Ama', age: '45 years' }, ''), 'ne', ne);
  assert.ok(adult.includes(ne('ppl.age').replace('{n}', '४५')), adult);
});

test('the real rescued list can be searched by place, and every result shows its source and date', () => {
  const data = JSON.parse(read('assets/rescues.json'));
  const all = data.persons.map(p => P.fromRescued(p, data.fetched_at.slice(0, 10)));
  const hits = P.search(all, 'रसुवा').filter(r => !r.minor);
  assert.ok(hits.length > 0, 'some results for Rasuwa');
  for (const r of hits) {
    const h = P.entry(r, 'en', en);
    assert.ok(h.includes('NDRRMA rescued list'), 'source on each entry');
    assert.ok(/\d{4}-\d{2}-\d{2}/.test(h), 'date on each entry');
    assert.strictEqual(phoneIn(h), null, 'no phone number');
  }
});

test('a phone number in the search goes to the I\'m safe look-up, not into the lists', () => {
  assert.strictEqual(P.phoneOf('9841234567'), '9841234567');
  assert.strictEqual(P.phoneOf(' +977 984-123-4567 '), '9779841234567');
  assert.strictEqual(P.phoneOf('९८४१२३४५६७'), '9841234567', 'Devanagari digits');
  assert.strictEqual(P.phoneOf('Ram'), '');
  assert.strictEqual(P.phoneOf('Ram 9841234567'), '', 'a name with a number is a search');
  assert.strictEqual(P.phoneOf('2026'), '', 'too short to be a number');
  assert.strictEqual(P.handoff('9841234567'), 'safe.html#look=9841234567');
});

test('phone numbers are never shown, wherever the list put them, up to three separators apart', () => {
  for (const r of records()) for (const L of ['en', 'ne']) {
    const h = P.entry(r, L, L === 'ne' ? ne : en);
    assert.strictEqual(phoneIn(h), null, (r.name || r.name_ne) + ' (' + L + '): ' + phoneIn(h));
  }
  for (const s of ['9841 - 234567', '९८४१ - २३४५६७', '98 / 41.23-45 67', '01 - 4123 - 456', '+977 - 9841 - 234567'])
    assert.strictEqual(P.noPhones('at ' + s + ' now'), 'at ••• now', s);
  const ram = P.entry(P.fromMissing(missing[0], '2026-12-10'), 'en', en);
  assert.ok(ram.includes('Last seen at Syaphrubesi'), 'the rest of the note stays');
  const jean = P.entry(P.fromMissing(missing[2], ''), 'en', en);
  assert.ok(jean.includes('call ••• or •••') && !/234567|२३४५६८/.test(jean), jean);
  assert.strictEqual(P.noPhones('2026-08-29'), '2026-08-29', 'a date is kept');
  assert.strictEqual(P.noPhones('from 2026-08-29'), 'from 2026-08-29');
});

test('a phone number in a record can never be found by searching its digits', () => {
  for (const q of ['9841234567', '234567', '9841', '4123', '9801234567', '२३४५६८', '98-4123'])
    assert.strictEqual(P.search(records(), q).length, 0, q);
  assert.strictEqual(P.search(records(), 'Ram Tamang 9801234567').length, 0, 'not even beside the name');
  assert.strictEqual(P.search(records(), 'ram tamang').length, 2, 'the names themselves still match');
});

test('children are never listed: each list says only how many match and who to call', () => {
  const hits = P.search(mRecs(), 'तामाङ');
  assert.strictEqual(hits.length, 3);
  for (const L of ['en', 'ne']) {
    const tr = L === 'ne' ? ne : en, h = P.listHtml('m', hits, L, tr, 20);
    for (const w of ['सीता', 'गीता', 'school', 'aunt', 'age 15', 'उमेर १५', 'age 10', 'उमेर १०']) assert.ok(!text(h).includes(w), L + ': ' + w + ' in ' + h);
    assert.strictEqual((h.match(/class="ppl__hit /g) || []).length, 1, L + ': only the adult is an entry');
    assert.ok(h.includes(P.esc(tr('ppl.kids').replace('{n}', L === 'ne' ? '२' : '2'))), L + ': one line counts two children');
    assert.ok(h.includes(P.esc(tr('ppl.found.m').replace('{n}', L === 'ne' ? '३' : '3'))), L + ': the count includes them');
  }
  assert.ok(en('ppl.kids').includes('100') && en('ppl.kids').includes('1234'), 'who to call, English');
  assert.ok(ne('ppl.kids').includes('१००') && ne('ppl.kids').includes('१२३४'), 'who to call, Nepali digits');
  const one = P.listHtml('r', P.search(rRecs(), 'माया'), 'en', en, 20);
  assert.ok(one.includes(P.esc(en('ppl.kid1'))) && !one.includes('माया') && !one.includes('धुुन्चे'), 'one child: no name and no place');
  assert.strictEqual(P.entry(P.fromRescued(rescued[1], ''), 'en', en), '', 'a child is never an entry');
  // the saved list, which anyone can download, holds no child at all; it only says how many were left out
  const data = JSON.parse(read('assets/rescues.json'));
  assert.strictEqual(data.persons.map(p => P.fromRescued(p, '')).filter(r => r.minor).length, 0, 'no child in the public file');
  assert.ok(data.children > 0, 'the number of children is kept');
  // the live NDRRMA list is cut the same way, by the same rule
  const app = read('assets/app.js'), ctx = {};
  require('vm').runInNewContext(app.slice(app.indexOf('function _adultRescued(p){'), app.indexOf('function loadRescueSaved(){')), ctx);
  for (const age of ['', null, undefined, 0, 5, '17', '18', 45, '15 years', '१५ वर्ष', '१८', '15.5', 'unknown', 'बच्चा'])
    assert.strictEqual(ctx._adultRescued({ age }), !P.isMinor({ age }), 'age ' + age);
  assert.ok(app.includes('.filter(_adultRescued)'), 'the live list is filtered');
  // the rescued results say why a child is not found, and who to call
  for (const L of ['en', 'ne']) assert.ok(P.listHtml('r', [], L, L === 'ne' ? ne : en, 20).includes(P.esc((L === 'ne' ? ne : en)('ppl.nokids'))), L);
  // no age given: the name is shown
  assert.ok(P.entry(P.fromMissing(missing[2], ''), 'en', en).includes('Jean Dupont'));
});

test('"Load more" shows the next twenty, not one huge list; the rescued list links to the latest full list', () => {
  assert.strictEqual(P.PAGE, 20);
  const many = Array.from({ length: 25 }, (_, i) => P.fromRescued({ name: 'Test Person ' + i, age: 30, location: 'Rasuwa', date: '2026-08-30' }, ''));
  const h = P.listHtml('r', many, 'en', en, 20);
  assert.strictEqual((h.match(/class="ppl__hit /g) || []).length, 20);
  assert.ok(h.includes('data-ppl-more') && h.includes(en('ppl.more') + ' (5)'));
  assert.strictEqual((P.listHtml('r', many, 'en', en, 40).match(/class="ppl__hit /g) || []).length, 25);
  assert.ok(h.includes('<a href="rescue.html">' + en('ppl.latest.r') + '</a>'), 'See the latest full list');
  assert.ok(!P.listHtml('m', [], 'en', en, 20).includes('rescue.html'), 'only under the rescued list');
});

test('a missing entry whose note gives the place never says "Place not given"; the list explains the 3,915', () => {
  for (const L of ['en', 'ne']) {
    const tr = L === 'ne' ? ne : en;
    const withNote = P.entry(P.fromMissing({ name: 'Hari Gurung', age: 40, remarks: 'Upper Trishuli-1 Hydropower, Rasuwa' }, ''), L, tr);
    assert.ok(!withNote.includes(P.esc(tr('ppl.noplace'))), L + ': ' + withNote);
    assert.ok(withNote.includes('Upper Trishuli-1 Hydropower, Rasuwa'), L + ': the place is still shown, in the note');
    const bare = P.entry(P.fromMissing({ name: 'Hari Gurung', age: 40, remarks: '' }, ''), L, tr);
    assert.ok(bare.includes(P.esc(tr('ppl.noplace'))), L + ': no note and no place still says so');
    const h = P.listHtml('m', [], L, tr, 20);
    assert.ok(h.includes(P.esc(tr('ppl.scope.m'))) && h.includes('Rasuwa_Bhotekoshi_Compressed.pdf'), L + ': the scope note and the PDF');
    assert.ok(!P.listHtml('r', [], L, tr, 20).includes('ppl__scope'), L + ': only under the missing list');
  }
  assert.ok(en('ppl.scope.m').includes('3,915') && ne('ppl.scope.m').includes('३,९१५'));
});

/* ---- the page itself, in a small stand-in for the browser ---- */
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)); };
const defer = () => { let res; const p = new Promise(a => { res = a; }); return { p, res }; };
const node = () => ({
  children: [], _h: '', btns: {}, sets: 0, className: '',
  get innerHTML() { return this._h + this.children.map(c => c.innerHTML).join(''); },
  set innerHTML(v) { this._h = v; this.children = []; this.btns = {}; this.sets++; },
  appendChild(c) { this.children.push(c); return c; },
  querySelector(sel) { const a = sel.slice(1, -1); if (!this._h.includes(a)) return null; return this.btns[a] || (this.btns[a] = { addEventListener(ev, fn) { this.click = fn; } }); },
  querySelectorAll() { return []; },
});
const MISSING = () => ({ count: missing.length, fetched: Date.UTC(2026, 11, 10), persons: missing });
const RESCUED = () => ({ fetched_at: '2026-08-31T06:00:00Z', persons: rescued });
function page(o = {}) {
  const handlers = {}, calls = { missing: 0, saved: 0, live: 0 }, timers = [];
  let tid = 0;
  const out = node();
  const input = { value: '', addEventListener: (ev, fn) => { handlers.input = fn; } };
  const form = { addEventListener: (ev, fn) => { handlers.submit = fn; } };
  const ctx = {
    document: { documentElement: { getAttribute: () => o.lang || 'en' }, createElement: node,
      getElementById: id => ({ pplForm: form, pplQ: input, pplOut: out })[id] || null },
    location: { href: 'people.html' },
    setTimeout: (fn, ms) => { timers.push({ fn, ms, id: ++tid }); return tid; },
    clearTimeout: id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    t: o.lang === 'ne' ? ne : en,
    OFFICIAL_MISSING: o.missingLoaded ? MISSING() : null, RESCUE: null,
    _srcMissingRegistry: () => { calls.missing++; if (o.missing) return o.missing(ctx, calls.missing); ctx.OFFICIAL_MISSING = MISSING(); return Promise.resolve(true); },
    loadRescueSaved: () => { calls.saved++; if (o.saved) return o.saved(ctx, calls.saved); ctx.RESCUE = RESCUED(); return Promise.resolve(ctx.RESCUE); },
    loadRescue: () => { calls.live++; return Promise.resolve(null); },
    _rescueLive: () => { calls.live++; return Promise.resolve(null); },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/people.js'), ctx);
  const fire = ms => { const due = timers.filter(x => x.ms === ms); due.forEach(x => timers.splice(timers.indexOf(x), 1)); due.forEach(x => x.fn()); };
  const type = v => { input.value = v; handlers.input(); fire(300); };
  return { ctx, calls, out, handlers, timers, fire, type, sec: k => out.children[k === 'm' ? 0 : 1] };
}

test('nothing is downloaded on opening; a number hands off; the missing list liveRefresh loaded is reused', async () => {
  const pg = page({ missingLoaded: true });
  assert.deepStrictEqual(pg.calls, { missing: 0, saved: 0, live: 0 }, 'nothing loaded on opening the page');

  pg.type('98412 34567');
  assert.deepStrictEqual(pg.calls, { missing: 0, saved: 0, live: 0 }, 'a phone number loads no list');
  assert.ok(pg.out.innerHTML.includes('href="safe.html#look=9841234567"'), 'offers the I\'m safe look-up');
  let prevented = false;
  pg.handlers.submit({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  assert.strictEqual(pg.ctx.location.href, 'safe.html#look=9841234567', 'pressing Search goes straight there');

  pg.type('तामाङ');
  await flush();
  assert.deepStrictEqual(pg.calls, { missing: 0, saved: 1, live: 0 }, 'missing list reused from liveRefresh, rescued saved copy fetched once, no live list');
  const m = pg.sec('m').innerHTML, r = pg.sec('r').innerHTML;
  assert.ok(m.includes('ppl__hit--missing') && r.includes('ppl__hit--rescued'), 'results from both lists');
  assert.ok(m.includes(en('ppl.found.m').replace('{n}', '3')), m);
  assert.ok(m.includes(P.esc(en('ppl.kids').replace('{n}', '2'))) && !m.includes('सीता') && !m.includes('गीता'), 'children counted, not listed');
  assert.ok(r.includes('href="rescue.html"') && r.includes(en('ppl.latest.r')), 'link to the latest full rescued list');
  assert.strictEqual(phoneIn(pg.out.innerHTML), null);

  pg.type('rasuwa'); await flush();
  assert.deepStrictEqual(pg.calls, { missing: 0, saved: 1, live: 0 }, 'a second search reuses the lists');
});

test('typing again while the lists are loading starts no second download', async () => {
  const dm = defer(), dr = defer();
  const pg = page({ missing: () => dm.p, saved: () => dr.p });
  pg.type('ta'); pg.type('tam'); pg.type('tamang');
  await flush();
  assert.deepStrictEqual(pg.calls, { missing: 1, saved: 1, live: 0 }, 'one download per list');
  assert.ok(pg.sec('m').innerHTML.includes(en('ppl.loading.m')) && pg.sec('r').innerHTML.includes(en('ppl.loading.r')));
  pg.ctx.OFFICIAL_MISSING = MISSING(); dm.res(true);
  pg.ctx.RESCUE = RESCUED(); dr.res(pg.ctx.RESCUE);
  await flush();
  assert.ok(pg.sec('m').innerHTML.includes('Ram Tamang') && pg.sec('r').innerHTML.includes('Rasuwa'), 'the last search is answered');
  pg.type('tamang hari'); await flush();
  assert.deepStrictEqual(pg.calls, { missing: 1, saved: 1, live: 0 });
});

test('each list shows as soon as it arrives, and results on screen are not redrawn when the other list arrives', async () => {
  const dm = defer(), dr = defer();
  const pg = page({ missing: () => dm.p, saved: () => dr.p });
  pg.type('tamang'); await flush();
  pg.ctx.OFFICIAL_MISSING = MISSING(); dm.res(true); await flush();
  assert.ok(pg.sec('m').innerHTML.includes('Ram Tamang'), 'missing results without waiting for the rescued list');
  assert.ok(pg.sec('r').innerHTML.includes(en('ppl.loading.r')), 'the rescued list still says it is searching');
  const drawn = pg.sec('m').sets, before = pg.sec('m').innerHTML;
  pg.ctx.RESCUE = RESCUED(); dr.res(pg.ctx.RESCUE); await flush();
  assert.ok(pg.sec('r').innerHTML.includes('ppl__hit--rescued'));
  assert.strictEqual(pg.sec('m').sets, drawn, 'the missing results were not redrawn');
  assert.strictEqual(pg.sec('m').innerHTML, before);
});

test('a list slower than 15 seconds shows a failed line with Retry; the other list stays; Retry reuses the same download', async () => {
  const dm = defer();
  const pg = page({ missing: () => dm.p });
  pg.type('tamang'); await flush();
  assert.ok(pg.sec('r').innerHTML.includes('ppl__hit--rescued'), 'rescued results while the missing list waits');
  const rDrawn = pg.sec('r').sets;
  assert.ok(pg.timers.some(x => x.ms === P.WAIT) && P.WAIT === 15000, 'a 15 second wait');
  pg.fire(15000); await flush();
  const m = pg.sec('m').innerHTML;
  assert.ok(m.includes(en('ppl.fail.m')) && m.includes('data-ppl-retry') && m.includes('>' + en('ppl.retry') + '<'), m);
  assert.strictEqual(pg.sec('r').sets, rDrawn, 'the rescued results stay as they were');
  pg.sec('m').btns['data-ppl-retry'].click();
  assert.ok(pg.sec('m').innerHTML.includes(en('ppl.loading.m')));
  await flush();
  assert.strictEqual(pg.calls.missing, 1, 'the download still on its way is reused, not started again');
  pg.ctx.OFFICIAL_MISSING = MISSING(); dm.res(true); await flush();
  assert.ok(pg.sec('m').innerHTML.includes('Ram Tamang'), 'Retry shows the list once it arrives');
  assert.strictEqual(pg.sec('r').sets, rDrawn);
});

test('a list that fails says so in the reader\'s language, and Retry asks again', async () => {
  const pg = page({ lang: 'ne', saved: (ctx, n) => { if (n === 1) return Promise.resolve(null); ctx.RESCUE = RESCUED(); return Promise.resolve(ctx.RESCUE); } });
  pg.type('तामाङ'); await flush();
  const r = pg.sec('r').innerHTML;
  assert.ok(r.includes(ne('ppl.fail.r')) && r.includes(ne('ppl.retry')) && r.includes(ne('ppl.latest.r')), r);
  assert.ok(pg.sec('m').innerHTML.includes('ppl__hit--missing'), 'the missing results are still shown');
  pg.sec('r').btns['data-ppl-retry'].click(); await flush();
  assert.strictEqual(pg.calls.saved, 2, 'a failed download is asked for again');
  assert.ok(pg.sec('r').innerHTML.includes('ppl__hit--rescued'));
  assert.ok(pg.sec('r').innerHTML.includes(ne('ppl.found.r').replace('{n}', '१')), 'Nepali digits in Nepali');
  assert.strictEqual(pg.calls.live, 0);
});

test('the hub never starts the live rescued list; it searches only the saved copy', () => {
  const src = read('assets/people.js');
  assert.ok(!/\bloadRescue\b(?!Saved)/.test(src) && !/_rescueLive/.test(src), 'people.js never calls loadRescue or the live list');
  const ctx = { fetches: [], RESCUE_OUT: null };
  ctx.fetch = u => { ctx.fetches.push(u); return Promise.resolve({ ok: true, json: () => Promise.resolve(RESCUED()) }); };
  vm.createContext(ctx);
  const body = app.slice(app.indexOf('let _rescueSavedRun=null;'), app.indexOf('async function loadRescue(){'));
  assert.ok(!/_rescueLive|ndrrma/.test(body), 'loadRescueSaved knows nothing of the live list');
  vm.runInContext('let RESCUE=null;' + body + ';this.get=()=>RESCUE;', ctx);
  return Promise.all([ctx.loadRescueSaved(), ctx.loadRescueSaved()]).then(() => {
    assert.deepStrictEqual(ctx.fetches, ['assets/rescues.json'], 'one fetch of the saved copy, shared');
    assert.strictEqual(ctx.get().persons.length, rescued.filter(p => !P.isMinor(p)).length, 'children are dropped from the saved copy too');
  });
});

test('the missing list: a second caller while liveRefresh\'s fetch is on its way gets that fetch, not a new one', async () => {
  const d = defer(), ctx = { fetches: 0, AbortSignal: { timeout: () => null }, _reportSrc: () => {} };
  ctx.fetch = () => { ctx.fetches++; return d.p; };
  vm.createContext(ctx);
  const body = app.slice(app.indexOf('let OFFICIAL_MISSING=null'), app.indexOf('/* The Missing Persons page loads this on its own'));
  vm.runInContext(body + ';this.get=()=>OFFICIAL_MISSING;', ctx);
  const fromLiveRefresh = ctx._srcMissingRegistry(), fromHub = ctx._srcMissingRegistry();
  assert.strictEqual(fromLiveRefresh, fromHub);
  d.res({ ok: true, json: () => Promise.resolve({ count: 1, results: [{ name: 'Ram', age: 30, remarks: '' }] }) });
  await fromHub;
  assert.strictEqual(ctx.fetches, 1);
  assert.strictEqual(ctx.get().persons[0].name, 'Ram');
  await flush();
  ctx._srcMissingRegistry();
  assert.strictEqual(ctx.fetches, 2, 'once it has settled, the next refresh fetches again');
});


test('the people page is framed, is the People tab, and has its sections', () => {
  assert.strictEqual(TAB_OF['people.html'], 'people');
  assert.strictEqual(TABS.find(t => t.id === 'people').href, 'people.html');
  assert.strictEqual(frame(html, 'people.html'), html, 'frame is up to date');
  assert.strictEqual((html.match(/<main id="main">/g) || []).length, 1);
  assert.strictEqual((html.match(/<\/main>/g) || []).length, 1);
  for (const asset of ['assets/style.css', 'assets/august.css', 'assets/warn-normalize.js', 'assets/app.js', 'assets/people.js', 'assets/august.js'])
    assert.ok(html.includes(asset), asset);
  assert.ok(html.includes('<link rel="canonical" href="https://www.nepaldisaster.com/people" />'));
  const main = html.slice(html.indexOf('<main id="main">'), html.indexOf('<section class="keep"'));
  for (const id of ['pplFindH', 'pplSafeH', 'pplRepH', 'pplListsH', 'pplHelpH']) assert.ok(main.includes('aria-labelledby="' + id + '"'), id);
  assert.ok(main.includes('id="pplForm"') && main.includes('id="pplQ"') && main.includes('id="pplOut"'), 'search box');
  assert.ok(!/<form[^>]*id="(?!pplForm)/.test(main), 'no report form: the only form is the search');
  assert.ok(!/is this real/i.test(main), 'the "Is this real?" step waits on moderation');
  for (const href of ['safe.html', 'missing.html', 'rescue.html', 'relief.html']) assert.ok(main.includes('href="' + href + '"'), href);
  assert.ok(!/rescues\.json/.test(html), 'the page itself loads no list');
});

test('the report card uses only the number and links the Missing persons page already shows', () => {
  const main = html.slice(html.indexOf('<main id="main">'), html.indexOf('<section class="keep"'));
  assert.deepStrictEqual([...main.matchAll(/href="tel:(\d+)"/g)].map(m => m[1]), ['100']);
  const miss = read('missing.html');
  const outside = [...main.matchAll(/href="(https?:[^"]+)"/g)].map(m => m[1]);
  assert.ok(outside.length >= 2);
  for (const u of outside) assert.ok(miss.includes('href="' + u + '"'), u + ' is on missing.html');
  for (const k of ['mr.p', 'mr.i1', 'mr.i2', 'mr.i3', 'mr.i4', 'mr.call']) assert.ok(main.includes('data-i18n="' + k + '"'), k);
});

test('the I\'m safe card lists the statuses safe.html really offers', () => {
  const safe = read('assets/safe.js');
  const st = [...safe.matchAll(/st: \{ safe: '((?:\\'|[^'])*)', safe_away: '((?:\\'|[^'])*)', help: '((?:\\'|[^'])*)' \}/g)]
    .map(m => m.slice(1).map(s => s.replace(/\\'/g, "'")));
  assert.strictEqual(st.length, 2, 'English and Nepali statuses in safe.js');
  const keys = ['ppl.st.safe', 'ppl.st.safe_away', 'ppl.st.help'];
  assert.deepStrictEqual(keys.map(en), st[0]);
  assert.deepStrictEqual(keys.map(ne), st[1]);
  assert.deepStrictEqual([...html.matchAll(/data-i18n="(ppl\.st\.[a-z_]+)"/g)].map(m => m[1]), keys);
});

test('safe.html fills its look-up box from the address, never a PIN, and looks nothing up by itself', () => {
  const safe = read('assets/safe.js');
  assert.ok(safe.includes("String(location.hash).match(/^#look=([0-9]{7,15})$/)"));
  assert.ok(/if \(handed\) \{\s*S\.qPhone = handed;/.test(safe));
  assert.ok(!/qPin\s*=\s*[^'"]*location/.test(safe) && !/location[^\n]*pin/i.test(safe), 'no PIN from the address');
  const after = safe.slice(safe.indexOf('if (handed) {'));
  assert.ok(!/^\s*look\(\)/m.test(after.slice(0, after.indexOf('fetch('))), 'no look-up on load');
});

test('people.html is in the Keep going lists of the other People pages, and keeps to its own rules', () => {
  for (const p of ['safe.html', 'missing.html', 'rescue.html', 'relief.html']) {
    assert.ok(KEEP[p].includes('people.html'), p);
    assert.ok(KEEP[p].length >= 5 && KEEP[p].length <= 7, p);
  }
  assert.ok(!KEEP['people.html'].includes('people.html'));
  for (const p of ['safe.html', 'missing.html', 'rescue.html', 'relief.html'])
    assert.ok(!KEEP['people.html'].includes(p), 'the hub already links ' + p + ' in its cards');
});

test('every label on the people page and in its search has English and Nepali', () => {
  const keys = new Set();
  const page = html.slice(html.indexOf('<div class="pagehead">'), html.indexOf('</main>'));
  for (const m of page.matchAll(/data-i18n(?:-ph|-aria)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of read('assets/people.js').matchAll(/'(ppl\.[a-z.]+[a-z])'/g)) keys.add(m[1]);
  ['ppl.d.rescued', 'ppl.d.contact', 'ppl.d.asof'].forEach(k => keys.add(k));
  for (const m of app.matchAll(/"(ppl\.[a-z._]+)":"/g)) keys.add(m[1]);
  assert.ok(keys.size > 40, keys.size + ' keys');
  for (const k of keys) {
    const v = vals(k);
    assert.ok(v.some(x => !DEV.test(x)), k + ' has no English string');
    assert.ok(v.some(x => DEV.test(x)), k + ' has no Nepali string');
    if (k.startsWith('ppl.')) assert.strictEqual(v.length, 2, k + ' is defined once in each language');
  }
});

test('relief: "Other ways to help" lists only official channels, each label in English and Nepali', () => {
  const relief = read('relief.html');
  const sec = relief.slice(relief.indexOf('<section class="relief-help"'), relief.indexOf('<section class="keep"'));
  assert.ok(sec.length > 100, 'the section sits before Keep going');
  // Checked on the organisations' own sites (Dec 2026): nrcs.org links donation.nrcs.org and its volunteer page,
  // and ifrc.org runs the 2026 floods appeal. Add a channel only with its own official page.
  const ext = [...sec.matchAll(/href="(https:[^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(ext, ['https://donation.nrcs.org/', 'https://www.ifrc.org/emergency/nepal-flash-floods-2026',
    'https://nrcs.org/get-involved/volunteer/']);
  assert.ok(sec.includes('href="highway-updates.html"'));
  const keys = [...sec.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length >= 10);
  for (const k of keys) {
    const v = vals(k);
    assert.strictEqual(v.length, 2, k + ' is defined once in each language');
    assert.ok(v.some(x => !DEV.test(x)) && v.some(x => DEV.test(x)), k);
  }
});

Promise.all(pending).then(() => {
  if (!failed) console.log('people: all ' + passed + ' checks passed');
});
