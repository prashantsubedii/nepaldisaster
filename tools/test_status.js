// Run: node tools/test_status.js
// The data status page (status.html, drawn by assets/status.js) says when each official source last answered.
// These checks tie its limits to the ones the rest of the site uses, and draw it against faked answers to make
// sure a source that failed never reads as working, and a failed alert feed never reads as "0 districts".
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const js = read('assets/status.js');
const page = read('status.html');
const ms = expr => eval(expr);

test('its limits are the site\'s own: FEED_MAX, MON_SOURCE_OLD and OLD_MS', () => {
  const app = read('assets/app.js');
  const feed = app.match(/const FEED_MAX=\{rivers:([^,]+), rain:([^,]+), quakes:([^,]+), warn:([^}]+)\}/);
  assert.ok(feed, 'FEED_MAX not found in app.js');
  const cut = js.match(/CUTOFF = \{ rivers: ([^,]+), rain: ([^,]+), quakes: ([^,]+), warn: ([^}]+) \}/);
  assert.ok(cut, 'CUTOFF not found in status.js');
  const HOUR = 3600000;
  for (let i = 1; i <= 4; i++) assert.strictEqual(eval(cut[i].replace('HOUR', String(HOUR))), ms(feed[i]), 'cutoff ' + i);
  const live = app.match(/const MON_SOURCE_OLD=([\d*]+);/);
  assert.strictEqual(30 * 60000, ms(live[1]), 'MON_SOURCE_OLD');
  assert.ok(/var LIVE_MS = 30 \* MIN;/.test(js), 'LIVE_MS');
  const old = read('lib/monitor.js').match(/const OLD_MS = ([\d* ]+);/);
  assert.strictEqual(3 * HOUR, ms(old[1]), 'OLD_MS');
  assert.ok(/var STATION_OLD = 3 \* HOUR;/.test(js), 'STATION_OLD');
});

test('the page states the same limits in both languages', () => {
  const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('3 hours for rivers, 6 hours for rain, 24 hours for earthquakes and 2 hours for district alerts'));
  assert.ok(text.includes('नदीका लागि ३ घण्टा, वर्षाका लागि ६ घण्टा, भूकम्पका लागि २४ घण्टा र जिल्ला सतर्कताका लागि २ घण्टा'));
  assert.ok(text.includes('in the last 30 minutes') && text.includes('पछिल्लो ३० मिनेटभित्र'));
  assert.ok(text.includes('call 1234 or Police on 100'));
});

test('the page loads its script and is reachable from every page', () => {
  assert.ok(page.includes('<div id="statusRoot"'));
  assert.ok(page.includes('<script src="assets/status.js" defer></script>'));
  assert.ok(page.includes('<link rel="canonical" href="https://www.nepaldisaster.com/status" />'));
  const { GROUPS, TAB_OF } = require('./frame');
  assert.ok(GROUPS.some(g => g.pages.some(p => p.href === 'status.html')));
  for (const p of Object.keys(TAB_OF)) assert.ok(read(p).includes('<a href="status.html"'), p);
  const app = read('assets/app.js');
  assert.strictEqual((app.match(/"hx\.status":"/g) || []).length, 2);
  assert.strictEqual((app.match(/"hx\.status\.s":"/g) || []).length, 2);
});

/* Run status.js against faked answers. `answers(url)` returns the JSON for each address. */
async function draw(answers) {
  const box = { innerHTML: '' };
  const asked = [];
  const ctx = {
    document: { getElementById: id => (id === 'statusRoot' ? box : null) },
    fetch: url => { asked.push(url); const j = answers(url); return Promise.resolve({ ok: j !== undefined, json: () => Promise.resolve(j) }); },
    setInterval: () => 0,
    Date, Promise, Math, String, Object
  };
  vm.runInNewContext(js, ctx);
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  const en = box.innerHTML.replace(/<span lang="ne">.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return { html: box.innerHTML, en, asked };
}
const now = Date.now(), MIN = 60000;
const station = (t) => ({ id: 1, name: 'x', t, old: now - t > 3 * 3600000 });
const monitor = (over) => Object.assign({
  at: now,
  rivers: { at: now - 2 * MIN, source: 'DHM via BIPAD (NDRRMA)', items: [station(now - 20 * MIN), station(now - 5 * 3600000)] },
  rain: { at: now - 2 * MIN, source: 'DHM via BIPAD (NDRRMA)', items: [station(now - 40 * MIN)] },
  quakes: { at: now - 2 * MIN, source: 'National Earthquake Monitoring & Research Centre', items: [] }
}, over);
const warnings = (over) => Object.assign({ at: now - MIN, window_hours: 24, count: 3, critical: 0, districts: [{}, {}, {}] }, over);

test('all sources fresh: four "Working" rows, and it asks once plainly and once with refresh', async () => {
  const r = await draw(u => (u.startsWith('/api/monitor') ? monitor() : warnings()));
  assert.strictEqual((r.html.match(/status-row--ok/g) || []).length, 4, r.en);
  assert.ok(r.en.includes('All 4 sources answered in the last 30 minutes'), r.en);
  assert.ok(r.en.includes('1 of 2 stations reported in the last 3 hours'), r.en);
  assert.ok(r.en.includes('3 districts with an alert in the last 24 hours'), r.en);
  assert.ok(r.en.includes('Every source was asked again'), r.en);
  assert.deepStrictEqual(r.asked, ['/api/monitor', '/api/warnings', '/api/monitor?refresh=1', '/api/warnings?refresh=1']);
});

test('a source that failed with no copy reads "No recent data", never "0 districts"', async () => {
  const r = await draw(u => (u.startsWith('/api/monitor')
    ? monitor({ rain: { at: null, source: 'x', items: [], error: 'unavailable' } })
    : { at: now, districts: [], rivers: [], rain: [], roads: [], count: 0, alerts: 0, error: 'unavailable' }));
  assert.strictEqual((r.html.match(/status-row--none/g) || []).length, 2, r.en);
  assert.ok(!r.en.includes('0 districts'), r.en);
  assert.ok(r.en.includes('Not reachable, and this site has no earlier copy'), r.en);
  assert.ok(r.en.includes('2 of 4 sources answered'), r.en);
});

test('an old kept copy reads "Late" with its age; past the cutoff it reads "No recent data"', async () => {
  const r = await draw(u => (u.startsWith('/api/monitor')
    ? monitor({ rivers: { at: now - 50 * MIN, stale: true, source: 'x', items: [station(now - 50 * MIN)] },
                quakes: { at: now - 25 * 3600000, stale: true, source: 'x', items: [] } })
    : warnings()));
  assert.ok(r.en.includes('Did not answer just now. Its last answer came 50 min ago'), r.en);
  assert.strictEqual((r.html.match(/status-row--late/g) || []).length, 1, r.en);
  assert.strictEqual((r.html.match(/status-row--none/g) || []).length, 1, r.en);
  assert.ok(r.en.includes('past this feed\'s limit'), r.en);
});

test('earthquakes from the backup say so', async () => {
  const r = await draw(u => (u.startsWith('/api/monitor')
    ? monitor({ quakes: { at: now - MIN, backup: true, source: 'EMSC (backup: the Nepal centre cannot be reached)', items: [] } })
    : warnings()));
  assert.ok(r.en.includes('Using the backup, EMSC'), r.en);
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
  }
  console.log(passed + ' passed');
})();
