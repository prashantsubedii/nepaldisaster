// Run: node tools/test_lite.js — checks the lite page (lib/lite.js) on made-up feeds.
const assert = require('assert');
const { render } = require('../lib/lite');
const now = Date.parse('2026-12-04T10:00:00+05:45');
const ago = m => now - m * 60000;

const rivers = n => Array.from({ length: n }, (_, i) => ({ id: i, name: 'Station ' + i, status: 'normal', level: 1, warning: 5, danger: 7, t: ago(20), old: false }));
const calm = {
  warnings: { at: ago(10), window_hours: 24, count: 0, critical: 0, districts: [], rivers: [], rain: [], roads: [] },
  monitor: { rivers: { at: ago(12), items: rivers(60) }, rain: { at: ago(12), items: [] }, quakes: { at: ago(30), items: [] } },
  updates: { items: [] }
};

// Calm only when both feeds answered.
let html = render(calm, 'en', now);
assert.ok(html.includes('No active disaster warnings'));
assert.ok(html.includes('All 60 reporting river stations'));
assert.ok(!/<script/i.test(html), 'no scripts');
assert.ok(Buffer.byteLength(html) < 30 * 1024, 'under 30 KB');

// A feed that did not answer is never read as "all clear".
for (const gone of [{ warnings: null }, { warnings: { error: 'unavailable' } }, { monitor: { rivers: { error: 'unavailable', items: [] } } }, { monitor: null }]) {
  html = render(Object.assign({}, calm, gone), 'en', now);
  assert.ok(!html.includes('No active disaster warnings'), JSON.stringify(gone));
  assert.ok(html.includes("We can&#39;t confirm the situation right now"), JSON.stringify(gone));
}

// Readings over 3 hours old do not count, and the page says how old its figures are.
html = render(Object.assign({}, calm, { monitor: { rivers: { at: ago(300), items: rivers(5).map(r => Object.assign(r, { old: true })) } } }), 'en', now);
assert.ok(html.includes("We can&#39;t confirm"));
html = render(Object.assign({}, calm, { warnings: Object.assign({}, calm.warnings, { at: ago(240) }) }), 'en', now);
assert.ok(html.includes('more than 3 hours old'));

// Danger: rivers above danger first, districts listed, Nepali digits and names in Nepali.
const busy = JSON.parse(JSON.stringify(calm));
busy.monitor.rivers.items[0] = Object.assign(busy.monitor.rivers.items[0], { name: 'Trishuli at Betrawati', status: 'danger', level: 7.4, danger: 7, trend: 'rising' });
busy.monitor.rivers.items[1] = Object.assign(busy.monitor.rivers.items[1], { name: 'Bagmati at Khokana', status: 'warning' });
busy.warnings.count = 2; busy.warnings.critical = 1;
busy.warnings.districts = [{ name: 'Rasuwa', ne: 'रसुवा', crit: 1, river: 2, rain: 0, road: 1 }, { name: 'Nuwakot', crit: 0, river: 1, rain: 1, road: 0 }];
busy.warnings.roads = [{ place: 'Betrawati', district: 'Rasuwa', reason: '<b>Blocked</b> by flood' }];
busy.monitor.quakes.items = [{ t: ago(90), mag: 4.6, place: 'Dolakha' }];
html = render(busy, 'en', now);
assert.ok(html.includes('1 river above danger level'));
assert.ok(html.indexOf('Trishuli at Betrawati') < html.indexOf('Bagmati at Khokana'));
assert.ok(html.includes('Level 7.4 m, danger mark 7 m'));
assert.ok(html.includes('Magnitude 4.6'));
assert.ok(html.includes('&lt;b&gt;Blocked'), 'text from feeds is escaped');
html = render(busy, 'ne', now);
assert.ok(html.includes('lang="ne"') && html.includes('रसुवा') && html.includes('१ नदी खतरा तहमाथि'));
assert.ok(html.includes('href="tel:100"'), 'phone links keep 0-9');
assert.ok(Buffer.byteLength(html) < 30 * 1024);

console.log('lite page: all checks passed');
