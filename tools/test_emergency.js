// Run: node tools/test_emergency.js
// Checks the fixes from the December 2026 emergency test (someone in a flood, on a phone, on weak signal):
// a number to call on the first screen, 1234 first, a missing page that says who to call, flood steps for the
// plains, old road notices folded away, a still screen during a warning, and the text-only page one tap away.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { fn(); passed++; };

const index = read('index.html');
const app = read('assets/app.js');

test('home: the numbers are in the header Call button, written into the page, 1234 first, before the status card', () => {
  const call = index.indexOf('data-hxcall'), now = index.indexOf('id="nowRoot"');
  assert.ok(call > 0 && call < now, 'the Call button comes before the status card');
  const tels = index.slice(call, index.indexOf('</details>', call)).match(/href="tel:(\d+)"/g).map(x => x.match(/\d+/)[0]);
  assert.strictEqual(tels[0], '1234');
});

test('home: the page body does not repeat the numbers the Call button already lists', () => {
  const main = index.slice(index.indexOf('<main id="main" class="home">'), index.indexOf('</main>'));
  assert.ok(!/href="tel:/.test(main), 'no tel: links in the home page body');
  assert.ok(!/class="callbar"|id="helplines"|id="homeHelp"/.test(main), 'no call row and no helpline list');
});

test('"Emergency numbers" buttons open the Call list, and go to the numbers page without the script', () => {
  const now = read('assets/now.js');
  assert.ok(!/#helplines/.test(app) && !/#helplines/.test(now), 'nothing points at the old helpline list');
  assert.strictEqual((app.match(/href="nepal-emergency-numbers\.html" data-open-call/g) || []).length, 3);
  assert.ok(now.includes('href="nepal-emergency-numbers.html" data-open-call'));
  const w = app.slice(app.indexOf('function wireHxCall(){'), app.indexOf('\n}\n', app.indexOf('function wireHxCall(){')));
  assert.ok(/closest\("\[data-open-call\]"\)[\s\S]*preventDefault\(\)[\s\S]*d\.open=true/.test(w), 'opens the Call list');
});

test('home: the text-only page is linked on the first screen, not only in the footer', () => {
  const lite = index.indexOf('id="liteLink"'), now = index.indexOf('id="nowRoot"');
  assert.ok(lite > 0 && lite < now);
});

test('the header Call button lists every national helpline the script knows, in the same order, 1234 first', () => {
  const m = index.match(/<ul class="hxcall__list"[^>]*>([\s\S]*?)<\/ul>/);
  assert.ok(m, 'list found');
  const html = m[1].match(/tel:(\d+)/g).map(x => x.slice(4));
  const a = app.indexOf('const HELPLINES = {'), b = app.indexOf('};', a) + 2;
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(app.slice(a, b).replace('const HELPLINES', 'var HELPLINES'), ctx);
  const js = Array.from(ctx.HELPLINES.national, h => h.tel);
  assert.strictEqual(js[0], '1234');
  assert.deepStrictEqual(html, js);
});

test('home: the text-only link opens on the saved district and language', () => {
  const s = app.indexOf('function _liteHref('), e = app.indexOf('\n}\n', s) + 3;
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(app.slice(s, e) + '\nthis.f=_liteHref;', ctx);
  assert.strictEqual(ctx.f('en', ''), '/lite');
  assert.strictEqual(ctx.f('en', 'Chitwan'), '/lite?d=chitwan');
  assert.strictEqual(ctx.f('ne', 'Nawalparasi West'), '/lite?d=nawalparasiwest&lang=ne');
});

test('district card: flood steps on the plains, landslide signs in the hills, both in the inner Terai', () => {
  const s = app.indexOf('const DC_PLAIN='), e = app.indexOf('\n}\n', app.indexOf('function _dcDoKeys(')) + 3;
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(app.slice(s, e).replace(/^const /gm, 'var ') + '\nthis.k=_dcDoKeys; this.p=_dcPlain;', ctx);
  const k = (lv, d) => Array.from(ctx.k(lv, d));
  assert.deepStrictEqual(k('calm', 'Bardiya'), ['dc.do.c1', 'dc.do.c2', 'dc.do.fl']);
  assert.deepStrictEqual(k('calm', 'Chitwan'), ['dc.do.c1', 'dc.do.c2', 'dc.do.fl', 'dc.do.ls']);
  assert.deepStrictEqual(k('calm', 'Gorkha'), ['dc.do.c1', 'dc.do.c2', 'dc.do.ls']);
  assert.deepStrictEqual(k('danger', 'Saptari'), ['dc.do.d1.t', 'dc.do.d2', 'dc.do.d3']);
  assert.deepStrictEqual(k('danger', 'Rasuwa'), ['dc.do.d1', 'dc.do.d2', 'dc.do.d3']);
  assert.ok(!k('warning', 'Kailali').includes('dc.do.ls') && k('warning', 'Kailali').includes('dc.do.w2.t'));
  assert.ok(k('warning', 'Sindhupalchok').includes('dc.do.ls'));
  assert.strictEqual(ctx.p('Jhapa'), true);
  assert.strictEqual(ctx.p('Kathmandu'), false);
  // every district named is a real one from the map file, so a typo can't silently drop a district
  const names = new Set(JSON.parse(read('assets/geo/nepal-map.json')).districts.features.map(f => f.properties.n));
  const listed = (app.slice(s, e).match(/"[A-Z][A-Za-z ]+"/g) || []).map(x => x.slice(1, -1));
  listed.forEach(n => assert.ok(names.has(n), n + ' is in the map file'));
  // every new key has English and Nepali text
  ['dc.do.fl', 'dc.do.d1.t', 'dc.do.w2.t', 'dc.go.p.t'].forEach(key =>
    assert.strictEqual((app.match(new RegExp('^\\s*"' + key.replace(/\./g, '\\.') + '":"', 'gm')) || []).length, 2, key));
});

test('roads: notices not confirmed for 7 days fold under "Older notices"', () => {
  const s = app.indexOf('const _HW_STALE_H='), e = app.indexOf('\n}\n', s) + 3;
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(app.slice(s, e).replace(/^const /gm, 'var ') + '\nthis.f=_hwIsOld;', ctx);
  const now = Date.parse('2026-12-10T12:00:00Z'), day = 864e5;
  assert.strictEqual(ctx.f('2026-09-27T10:00:00+05:45', now), true, 'a 74-day-old table is old');
  assert.strictEqual(ctx.f(new Date(now - 6 * day).toISOString(), now), false);
  assert.strictEqual(ctx.f(new Date(now - 7 * day).toISOString(), now), true);
  assert.strictEqual(ctx.f('', now), false, 'no date never hides the table');
  assert.ok(app.includes('<details class="hwold"'), 'renderHighways folds the old table');
  assert.ok(app.includes('const rainAdv = (RAINWARN.active && !RAINWARN_GONE)'), 'a month-old travel note no longer heads the road page');
  assert.ok(!read('highway-updates.html').includes('Live status of Nepal'), 'the page no longer calls itself live');
});

test('missing: the page says who to call, with a tappable 100, before the device-only note form', () => {
  const html = read('missing.html');
  const box = html.indexOf('class="panel mreport"'), form = html.indexOf('id="missingForm"');
  assert.ok(box > 0 && box < form);
  assert.ok(html.slice(box, form).includes('href="tel:100"'));
  assert.ok(html.slice(box, form).includes('familylinks.icrc.org'));
  ['mr.h', 'mr.p', 'mr.call', 'mr.i1', 'mr.i2', 'mr.i3', 'mr.i4', 'mr.trace'].forEach(key =>
    assert.strictEqual((app.match(new RegExp('"' + key.replace('.', '\\.') + '":"', 'g')) || []).length, 2, key));
});

test("I'm safe: \"I need help\" shows numbers you can tap, and the saved district is offered", () => {
  const js = read('assets/safe.js');
  assert.ok(/href: 'tel:1234'/.test(js) && /href: 'tel:100'/.test(js));
  assert.ok(js.includes("localStorage.getItem('nd.district')"));
});

test('a warning holds the screen still: no headline strip or "Just in" card', () => {
  const src = read('assets/august.js');
  const nodes = { now: null, agt: null, agj: null };
  const removed = [];
  const el = name => ({ remove() { removed.push(name); nodes[name] = null; } });
  const document = {
    readyState: 'loading',
    querySelector(sel) {
      if (sel.includes('now--danger')) return nodes.now;
      if (sel === '.agt') return nodes.agt;
      if (sel === '.agj') return nodes.agj;
      return null;
    },
    getElementById: () => ({}),
    createElement: () => { throw new Error('nothing new may be added during a warning'); }
  };
  let onload = null;
  const ctx = { document, window: { addEventListener: (ev, f) => { onload = f; } }, sessionStorage: { getItem: () => null },
    setTimeout: f => f(), setInterval: () => 0, MutationObserver: function () { this.observe = () => {}; },
    _mediaStories: () => [{ title: 'Headline', url: 'https://example.com/a' }], LANG: 'en', esc: x => x, safeUrl: x => x,
    newsDate: () => '', LIVE_MON: null };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  nodes.now = {}; nodes.agt = el('agt'); nodes.agj = el('agj');
  onload();
  assert.deepStrictEqual(removed.sort(), ['agj', 'agt']);
});

test('the text-only page puts 1234 first and a call row right under the status', () => {
  const lite = require('../lib/lite.js');
  for (const lang of ['en', 'ne']) {
    const html = lite.render({ warnings: null, monitor: null, updates: null }, lang, Date.now(), '');
    const call = html.indexOf('<p class="call">'), form = html.indexOf('<form');
    assert.ok(call > 0 && call < form, lang + ': call row before the district picker');
    const row = html.slice(call, html.indexOf('</p>', call));
    assert.deepStrictEqual(Array.from(row.matchAll(/tel:(\d+)/g), m => m[1]), ['1234', '100', '102'], lang + ': same first three as the home call buttons');
    const list = html.slice(html.indexOf('<ul class="help">')).match(/tel:(\d+)/)[1];
    assert.strictEqual(list, '1234');
  }
});

test('1166, the national mental health and suicide prevention line, is on both pages with its sources', () => {
  // Checked on WHO's page about the helpline (run by the government at the Mental Hospital, Lagankhel, 24 hours)
  // and Ncell's notice that it is free from Ncell. Add no other mental health number without an official source.
  for (const f of ['nepal-emergency-numbers.html', 'prepare.html']) {
    const html = read(f);
    assert.ok(html.includes('href="tel:1166"'), f + ': 1166 to tap');
    assert.ok(html.includes('who.int/southeastasia/news/feature-stories/detail/nepal-suicide-prevention-helpline'), f + ': WHO source');
    assert.ok(html.includes('ncell.com.np/en/about/media-room/press-release/national-suicide-prevention-helpline-1166'), f + ': Ncell source');
  }
  const nums = read('nepal-emergency-numbers.html');
  assert.ok(nums.indexOf('id="mind"') < nums.indexOf('id="family"'), 'the section sits before "Find family"');
});

console.log(`emergency fixes: ${passed}/11 passed`);
