// Run: node tools/test_people.js
// Checks the People hub (layout step 4): one search over the missing and rescued lists, a phone number handed to
// the I'm safe look-up, no phone number ever shown, only the place for anyone under 18, lists downloaded only when
// the reader searches, the page framed with its sections, and every label in English and Nepali.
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
// Seven or more digits close together, the way a phone number is written; a plain date is not one.
const phoneIn = s => (text(s).replace(/\d{4}-\d{2}-\d{2}|[०-९]{4}-[०-९]{2}-[०-९]{2}/g, ' ').match(/[0-9०-९](?:[\s.\-()\/]{0,2}[0-9०-९]){6,}/) || [null])[0];

const missing = [
  { name: 'Ram Tamang', name_ne: 'राम तामाङ', age: 34, remarks: 'Last seen at Syaphrubesi, family on 9841234567', last_contact: '2026-08-26', status: 'Missing' },
  { name: '', name_ne: 'सीता तामाङ', age: '15', remarks: 'school student, call 98-4123-4568', last_contact: 'phone 9812345678' },
  { name: 'Jean Dupont', name_ne: '', age: '', country: 'France', remarks: '' },
];
const rescued = [
  { name: '', name_ne: 'हरि तामाङ', age: 41, location: 'स्याफ्रुबेशी', location_ne: 'स्याफ्रुबेशी', date: '2026-08-29', status: 'Safe' },
  { name: '', name_ne: 'माया गुरुङ', age: '१२', location: 'धुुन्चे', location_ne: 'धुुन्चे', date: '' },
  { name: 'Ram Tamang 9801234567', name_ne: '', age: 60, location: 'Rasuwa', date: '2026-08-30' },
];
const records = () => missing.map(p => P.fromMissing(p, '2026-12-10')).concat(rescued.map(p => P.fromRescued(p, '2026-08-31')));

test('one search finds people on both lists, by name or by place', () => {
  const hits = P.search(records(), 'tamang');
  assert.deepStrictEqual(hits.map(r => r.list).sort(), ['m', 'r'], 'one from each list');
  assert.strictEqual(P.search(records(), 'तामाङ').length, 3, 'Nepali name');
  assert.strictEqual(P.search(records(), 'rasuwa').length, 1, 'by place');
  assert.strictEqual(P.search(records(), 'ram tamang')[0].name, 'Ram Tamang', 'the name that starts with the search comes first');
  assert.strictEqual(P.search(records(), 'nobody here').length, 0);
});

test('common Nepali spelling differences still match', () => {
  assert.strictEqual(P.search(records(), 'स्याफ्रुबेसी').length, 1, 'श and स');
  assert.strictEqual(P.search(records(), 'धुन्चे').length, 1, 'a vowel sign typed twice');
  assert.strictEqual(P.search(records(), 'सिता').length, 1, 'long and short इ');
});

test('the real rescued list can be searched by place, and every result shows its source and date', () => {
  const data = JSON.parse(read('assets/rescues.json'));
  const all = data.persons.map(p => P.fromRescued(p, data.fetched_at.slice(0, 10)));
  const hits = P.search(all, 'रसुवा');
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

test('phone numbers are never shown, wherever the list put them', () => {
  for (const r of records()) for (const L of ['en', 'ne']) {
    const h = P.entry(r, L, L === 'ne' ? ne : en);
    assert.strictEqual(phoneIn(h), null, (r.name || r.name_ne) + ' (' + L + '): ' + phoneIn(h));
  }
  const ram = P.entry(P.fromMissing(missing[0], '2026-12-10'), 'en', en);
  assert.ok(ram.includes('Last seen at Syaphrubesi'), 'the rest of the note stays');
  assert.ok(!P.entry(P.fromMissing(missing[1], ''), 'en', en).includes('phone'), 'a last-contact field that is not a date is not shown');
  assert.strictEqual(P.noPhones('2026-08-29'), '2026-08-29', 'a date is kept');
});

test('for anyone under 18, only the place is shown: no name, age or note', () => {
  const sita = P.entry(P.fromMissing(missing[1], '2026-12-10'), 'ne', ne);
  assert.ok(!sita.includes('सीता') && !sita.includes('school') && !sita.includes('१५'), sita);
  assert.ok(sita.includes(ne('ppl.minor')));
  const maya = P.fromRescued(rescued[1], '2026-08-31');
  assert.ok(P.isMinor(maya), 'an age in Devanagari digits counts');
  for (const L of ['en', 'ne']) {
    const h = P.entry(maya, L, L === 'ne' ? ne : en);
    assert.ok(!h.includes('माया') && !h.includes('गुरुङ'), L + ': no name');
    assert.ok(h.includes('धुुन्चे'), L + ': the place is shown');
  }
  // the real list: every child it holds is shown without a name
  const data = JSON.parse(read('assets/rescues.json'));
  const kids = data.persons.filter(p => p.age !== '' && p.age != null && +p.age < 18 && (p.name_ne || p.name));
  assert.ok(kids.length > 0);
  for (const p of kids.slice(0, 200)) {
    const h = P.entry(P.fromRescued(p, ''), 'ne', ne);
    assert.ok(!h.includes(p.name_ne.trim() || p.name.trim()), 'name hidden: ' + h);
  }
  // no age given: the name is shown
  assert.ok(P.entry(P.fromMissing(missing[2], ''), 'en', en).includes('Jean Dupont'));
});

test('nothing is downloaded until the reader searches; a number hands off; a search covers both lists', async () => {
  const handlers = {}, calls = { rescue: 0, missing: 0 };
  let timer = null;
  const out = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const input = { value: '', addEventListener: (ev, fn) => { handlers['input:' + ev] = fn; } };
  const form = { addEventListener: (ev, fn) => { handlers['form:' + ev] = fn; } };
  const ctx = {
    document: { documentElement: { getAttribute: () => 'en' }, getElementById: id => ({ pplForm: form, pplQ: input, pplOut: out })[id] || null },
    location: { href: 'people.html' }, setTimeout: fn => { timer = fn; return 1; }, clearTimeout: () => { timer = null; },
    t: en, RESCUE: null, OFFICIAL_MISSING: null, _rescueLiveRun: null,
    loadRescue: () => { calls.rescue++; ctx.RESCUE = { fetched_at: '2026-08-31T06:00:00Z', persons: rescued }; return Promise.resolve(ctx.RESCUE); },
    _srcMissingRegistry: () => { calls.missing++; ctx.OFFICIAL_MISSING = { count: 3, fetched: Date.UTC(2026, 11, 10), persons: missing }; return Promise.resolve(true); },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/people.js'), ctx);
  const flush = () => new Promise(r => setImmediate(r));
  assert.deepStrictEqual(calls, { rescue: 0, missing: 0 }, 'nothing loaded on opening the page');

  input.value = '98412 34567'; handlers['input:input'](); timer();
  assert.deepStrictEqual(calls, { rescue: 0, missing: 0 }, 'a phone number loads no list');
  assert.ok(out.innerHTML.includes('href="safe.html#look=9841234567"'), 'offers the I\'m safe look-up');
  let prevented = false;
  handlers['form:submit']({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  assert.strictEqual(ctx.location.href, 'safe.html#look=9841234567', 'pressing Search goes straight there');

  input.value = 'तामाङ'; handlers['input:input'](); timer();
  assert.ok(out.innerHTML.includes(en('ppl.loading')));
  await flush(); await flush();
  assert.deepStrictEqual(calls, { rescue: 1, missing: 1 }, 'both lists loaded once');
  assert.ok(out.innerHTML.includes('ppl__hit--missing') && out.innerHTML.includes('ppl__hit--rescued'), 'results from both lists');
  assert.ok(out.innerHTML.includes(en('ppl.found').replace('{m}', '2').replace('{r}', '1')), out.innerHTML);
  assert.ok(!out.innerHTML.includes('सीता') && out.innerHTML.includes(en('ppl.minor')), 'the child on the list shows without a name');
  assert.strictEqual(phoneIn(out.innerHTML), null);

  input.value = 'rasuwa'; handlers['input:input'](); timer(); await flush(); await flush();
  assert.deepStrictEqual(calls, { rescue: 1, missing: 1 }, 'a second search reuses the lists');
});

test('"Load more" shows the next twenty, not one huge list', () => {
  assert.strictEqual(P.PAGE, 20);
  const src = read('assets/people.js');
  assert.ok(src.includes('hits.slice(0, S.show)') && src.includes('S.show += PAGE'));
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

Promise.all(pending).then(() => {
  if (!failed) console.log('people: all ' + passed + ' checks passed');
});
