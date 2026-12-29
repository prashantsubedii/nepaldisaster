// Run: node tools/test_lite.js — checks the lite page (lib/lite.js) on made-up feeds.
const assert = require('assert');
const { render, answer } = require('../lib/lite');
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
// A day-old reading is counted in hours, like the rest of the site: never "1 days ago".
for (const [mins, lang, words] of [[30 * 60, 'en', '30 h ago'], [30 * 60, 'ne', '३० घण्टा अघि'], [50 * 60, 'en', '2 days ago']]) {
  const h = render(Object.assign({}, calm, { monitor: { rivers: { at: ago(mins), items: rivers(5).map(r => Object.assign(r, { old: true, t: ago(mins) })) } } }), lang, now);
  assert.ok(h.includes(words) && !/1 days/.test(h), words);
}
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

// The date reads "4 Dec", never "4/12" (April 12 to half the world).
html = render(calm, 'en', now);
assert.ok(/Figures from 4 Dec, 09:\d\d Nepal time/.test(html), 'date as day and month name');
assert.ok(render(calm, 'ne', now).includes('४ डिसेम्बर'));

// Nothing to report: empty sections fold into one line instead of four headings that say "None".
assert.ok(html.includes('Nothing to report right now: no rivers above warning level, no district alerts, no road closure notices, no earthquakes in the last 3 days.'));
assert.ok(!html.includes('<h2>Rivers above warning level</h2>') && !html.includes('<h2>District alerts</h2>'));
assert.ok(html.includes('call 103'), 'road tip kept');
// ...but a source that can't be reached keeps its own section.
html = render(Object.assign({}, calm, { warnings: null }), 'en', now);
assert.ok(html.includes('<h2>District alerts</h2>') && html.includes('Can&#39;t be reached right now.'));

// District picker: a plain form, every district, no scripts.
html = render(calm, 'en', now);
assert.ok(html.includes('<form action="/lite" method="get">') && html.includes('<option value="kaski">Kaski</option>'));
assert.equal((html.match(/<option /g) || []).length, 78, '77 districts plus all of Nepal');
assert.ok(render(calm, 'ne', now).includes('<input type="hidden" name="lang" value="ne">'));

// One district: its own stations and the ones upstream, its alerts and roads, and the rest of Nepal in one line.
const kaski = JSON.parse(JSON.stringify(calm));
kaski.monitor.rivers.items = [
  { id: 1, name: 'Mardi Khola at Lahachowk', basin: 'Narayani', lat: 28.301, lng: 83.918, status: 'normal', level: 2, warning: 5, danger: 7, t: ago(20), old: false },
  { id: 2, name: 'Mardi Khola at Upstream', basin: 'Narayani', lat: 28.70, lng: 84.0, status: 'warning', level: 5.5, warning: 5, danger: 7, t: ago(20), old: false },
  // Same BIPAD basin, north, within 120 km, but the Marsyangdi never reaches Kaski's rivers.
  { id: 4, name: 'Marsyangdi River at Dharapani', basin: 'Narayani', lat: 28.5162, lng: 84.3588, status: 'warning', level: 5, warning: 4.5, danger: 6, t: ago(20), old: false },
  { id: 5, name: 'Kali Gandaki at Jomsom', basin: 'Narayani', lat: 28.7684, lng: 83.7064, status: 'warning', level: 5, warning: 4.5, danger: 5.5, t: ago(20), old: false },
  { id: 3, name: 'Far away', basin: 'Koshi', lat: 27.0, lng: 87.5, status: 'danger', level: 9, warning: 5, danger: 7, t: ago(20), old: false }];
kaski.warnings.roads = [{ place: 'Lumle', district: 'Kaski', reason: 'Landslide' }, { place: 'Elsewhere', district: 'Jhapa', reason: 'x' }];
html = render(kaski, 'en', now, 'kaski');
assert.ok(html.includes('<option value="kaski" selected>'));
assert.ok(html.includes('Warning for Kaski'), 'district level from its own and upstream stations');
assert.ok(html.indexOf('Mardi Khola at Upstream') < html.indexOf('Mardi Khola at Lahachowk'), 'worst first');
assert.ok(!html.includes('Dharapani') && !html.includes('Jomsom'), 'Kaski does not list rivers that never reach it as upstream');
assert.ok(html.includes('upstream') && html.includes('It is an estimate.'));
assert.ok(!html.includes('Far away'), 'only this district and upstream');
assert.ok(html.includes('Lumle') && !html.includes('Elsewhere'));
assert.ok(html.includes('<h2>Rest of Nepal</h2>') && html.includes('1 river above danger level'), 'national danger still shown');
assert.ok(html.includes('Bookmark this page to open Kaski'));
assert.ok(html.includes('href="https://nepaldisaster.com/lite?d=kaski"'));
html = render(kaski, 'ne', now, 'kaski');
assert.ok(html.includes('कास्की का लागि चेतावनी') && html.includes('href="/lite?d=kaski"'));
// A calm district with both feeds up says so; with a feed down it says it can't confirm.
html = render(calm, 'en', now, 'kaski');
assert.ok(html.includes('No active warnings for Kaski'));
html = render(Object.assign({}, calm, { warnings: null }), 'en', now, 'kaski');
assert.ok(html.includes('We can&#39;t confirm the situation in Kaski'));

// Old readings or old alerts are never "calm", for the country or a district, and the page says how old they are.
const aged = JSON.parse(JSON.stringify(kaski));
aged.warnings.roads = [];
aged.monitor.rivers.items = kaski.monitor.rivers.items.slice(0, 1).map(r => Object.assign({}, r, { old: true, t: ago(360) }));
for (const dk of ['', 'kaski']) {
  html = render(aged, 'en', now, dk);
  assert.ok(html.includes('We can&#39;t confirm') && !html.includes('No active') && !html.includes('b-calm">'), dk + ' old readings');
  assert.ok(html.includes('The newest river reading is from 6 h ago. This does not mean all is clear.'));
  assert.ok(!html.includes('no rivers above') && !html.includes('no river stations nearby'), dk + ' old readings are not "nothing to report"');
  assert.ok(render(aged, 'ne', now, dk).includes('नदीको पछिल्लो मापन ६ घण्टा अघिको हो।'));
  html = render(Object.assign({}, calm, { warnings: Object.assign({}, calm.warnings, { at: ago(180) }) }), 'en', now, dk);
  assert.ok(html.includes('We can&#39;t confirm') && html.includes('The newest district alert data is from 3 h ago.') && !html.includes('no DHM alerts') && !html.includes('no district alerts'), dk + ' old alerts');
  html = render(Object.assign({}, calm, { monitor: Object.assign({}, calm.monitor, { rivers: { at: ago(240), items: rivers(3).map(r => Object.assign(r, { t: ago(250) })) } }) }), 'en', now, dk);
  assert.ok(html.includes('We can&#39;t confirm') && html.includes('from 4 h ago'), dk + ' an old copy of readings that were fresh when it was saved');
}
// A fresh gauge elsewhere does not speak for Kaski, whose own gauge is silent; an old warning still counts as one.
aged.monitor.rivers.items.push(Object.assign({}, kaski.monitor.rivers.items[4], { status: 'normal' }));
assert.ok(render(aged, 'en', now, 'kaski').includes('We can&#39;t confirm the situation in Kaski'));
assert.ok(render(aged, 'en', now).includes('No active disaster warnings'));

// Stations that are not reporting are counted wherever the page says there is no warning.
const some = n => Object.assign({}, calm, { monitor: Object.assign({}, calm.monitor, { rivers: { at: ago(12),
  items: rivers(60).concat(rivers(n).map(r => Object.assign(r, { id: 100 + r.id, old: true, t: ago(600) }))) } }) });
assert.ok(render(some(18), 'en', now).includes('18 other stations are not reporting. No reading does not mean safe.'));
assert.ok(render(some(1), 'en', now).includes('1 other station is not reporting. No reading does not mean safe.'));
assert.ok(render(some(18), 'ne', now).includes('अन्य १८ केन्द्रबाट मापन आइरहेको छैन।'));
assert.ok(!render(calm, 'en', now).includes('not reporting'), 'none silent, nothing said');
assert.ok(answer(some(18)).en.p.includes('18 other stations are not reporting.'), 'the early home card too');
assert.ok(!answer(calm).en.p.includes('not reporting'));
const half = JSON.parse(JSON.stringify(calm));
half.monitor.rivers.items = [kaski.monitor.rivers.items[0],
  Object.assign({}, kaski.monitor.rivers.items[1], { old: true, status: 'normal', t: ago(600) })];
html = render(half, 'en', now, 'kaski');
assert.ok(html.includes('No active warnings for Kaski') && html.includes('The 1 reporting river station in and upstream of Kaski is below warning level'));
assert.ok(html.includes('1 river station for this district is not reporting. No reading does not mean safe.'));
assert.ok(render(half, 'ne', now, 'kaski').includes('यो जिल्लासँग जोडिएका १ नदी केन्द्रबाट मापन आइरहेको छैन।'));

// Size: still small with the full district list, in both languages.
for (const l of ['en', 'ne']) for (const dk of ['', 'kaski']) {
  const b = Buffer.byteLength(render(busy, l, now, dk));
  assert.ok(b < 30 * 1024, l + ' ' + dk + ' ' + b);
}

// Copies nobody has renewed for hours: the page asks the sources once before it answers. Recent ones: it does not.
(async () => {
  const asked = [], real = Date.now(), H = 3600e3;
  let age = 5 * H;
  const stub = (file, make) => { const p = require.resolve(file); require.cache[p] = { id: p, filename: p, loaded: true, exports: async (req, res) => { const r = req.query.refresh === '1'; asked.push(file.slice(7) + (r ? '!' : '')); res.json(make(real - (r ? 0 : age))); } }; };
  stub('../api/warnings', at => ({ at, count: 0, critical: 0, districts: [], roads: [] }));
  stub('../api/monitor', at => ({ rivers: { at, items: [{ id: 1, name: 'A', lat: 28, lng: 84, status: 'normal', t: at, old: false }] } }));
  stub('../lib/updates', () => ({ items: [] }));
  delete require.cache[require.resolve('../lib/lite')];
  const page = () => new Promise(ok => require('../lib/lite')({ query: {} }, { setHeader() {}, status() { return this; }, send: ok }));
  assert.ok((await page()).includes('No active disaster warnings'));
  assert.deepStrictEqual(asked.filter(x => x.endsWith('!')), ['warnings!', 'monitor!']);
  asked.length = 0; age = 60000;
  assert.ok((await page()).includes('No active disaster warnings'));
  assert.strictEqual(asked.filter(x => x.endsWith('!')).length, 0);
  console.log('lite page: all checks passed');
  process.exit(process.exitCode || 0);   // the page's own 9-second limits are still ticking
})().catch(e => { console.error(e); process.exit(1); });
