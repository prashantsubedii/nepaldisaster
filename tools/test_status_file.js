'use strict';
/* The one status file: rules on real alerts from October and December 2026, then the builder and collector. */
const assert = require('assert');
const R = require('../lib/status/rules');
const { build, mapFile, alertRows, roadRows } = require('../lib/status/build');
const RAW = require('./fixtures/status-alerts.json');

let n = 0;
const ok = (name, got, want) => { assert.deepStrictEqual(got, want, name); n++; };
const T = s => Date.parse(s + '+05:45'), H = 3600000;

/* ---- rules ---- */
const all = alertRows(RAW), of = d => all.filter(a => a.district === d);
const at = (d, t, x = {}) => R.status(Object.assign({ alerts: of(d), now: T(t), checkedAt: T(t) }, x));
ok('before the Gorkha flood', at('Gorkha', '2026-10-11T08:00').level, 'none');
ok('first alert is danger', at('Gorkha', '2026-10-11T08:06').level, 'danger');
ok('alert expired, flood still rising', at('Gorkha', '2026-10-11T08:35').level, 'danger');
ok('station silent next day is not quiet', at('Gorkha', '2026-10-12T08:00').level, 'unknown');
ok('source down mid-flood keeps danger', at('Gorkha', '2026-10-11T09:30', { checkedAt: T('2026-10-11T08:50') }).why, 'last known');
const st = of('Gorkha')[0].station;
ok('gauge back to normal after 3 days', at('Gorkha', '2026-10-14T08:00', { gauges: { [st]: { at: T('2026-10-14T07:50'), status: 'normal' } } }).level, 'none');
const dol = at('Dolakha', '2026-12-19T12:30');
ok('one warning station', [dol.level, dol.stations, dol.top.noDangerMark], ['warning', 1, true]);
ok('480 m reading not believed', of('Dadeldhura').filter(a => a.kind === 'river').every(R.believable), false);
ok('so it cannot be confirmed', at('Dadeldhura', '2026-12-19T19:30').level, 'unknown');
const quiet = x => R.status(Object.assign({ alerts: [], now: T('2026-12-21T12:00'), checkedAt: T('2026-12-21T12:00') }, x));
ok('quiet', quiet().level, 'none');
ok('alert feed quiet for an hour', quiet({ checkedAt: T('2026-12-21T11:00') }).level, 'unknown');
ok('never checked', quiet({ checkedAt: null }).level, 'unknown');
ok('old river readings are not calm', quiet({ fresh: false }).why, 'readings old');
ok('quake reach', [4.9, 5, 6, 7].map(R.quakeReach), [0, 100, 200, Infinity]);

/* ---- builder ---- */
const now = T('2026-12-21T12:00');
const gauge = (id, name, lat, lng, x = {}) => Object.assign({ id, name, lat, lng, level: 2, warning: 4, danger: 5, status: 'normal', t: now - 600000 }, x);
// Real station places: one in Chitwan, one upstream of it on the same river, one far away in Kailali.
const trishuli = gauge(67, 'Trishuli River at Kali Khola', 27.833, 84.546), narayani = gauge(25, 'Narayani at Devghat', 27.71, 84.43), far = gauge(3, 'Karnali at Chisapani', 28.64, 81.29);
const src = (items, x = {}) => Object.assign({ at: now, items }, x);
const make = x => build(Object.assign({ now, alertsAt: now, rivers: src([trishuli, far]), rain: src([]), quakes: src([]) }, x));
const calm = make().file;
ok('all 77 districts', Object.keys(calm.districts).length, 77);
ok('calm with fresh readings', calm.districts.Chitwan.level, 'none');
ok('old flag of a saved copy is not trusted', make({ now: now + 4 * H, alertsAt: now + 4 * H }).file.districts.Chitwan.why, 'readings old');
ok('no river source at all', Object.values(make({ rivers: null }).file.districts).every(d => d.level === 'unknown'), true);
ok('no alert source ever', make({ alertsAt: null }).file.districts.Chitwan.level, 'unknown');

const high = Object.assign({}, trishuli, { level: 5.4, status: 'danger' });
const flood = make({ rivers: src([high, far]) });
const downstream = make({ rivers: src([Object.assign({}, narayani, { level: 5.4, status: 'danger' }), trishuli, far]) }).file.districts;
ok('a station across the district line counts for its own district', downstream['Nawalparasi East'].level, 'danger');
ok('station above its mark, no alert row needed', flood.file.districts.Chitwan.level, 'danger');
ok('the screen can name it', flood.file.districts.Chitwan.top.name, 'Trishuli River at Kali Khola');
ok('far district stays calm', flood.file.districts.Kailali.level, 'none');
const later = make({ now: now + 2 * H, alertsAt: now + 2 * H, history: flood.history, rivers: src([Object.assign({}, trishuli, { t: now + 2 * H }), far]) });
ok('down only after 3 hours', later.file.districts.Chitwan.level, 'danger');
const much = make({ now: now + 4 * H, alertsAt: now + 4 * H, history: flood.history, rivers: src([Object.assign({}, trishuli, { t: now + 4 * H }), far]) });
ok('then back below', much.file.districts.Chitwan.level, 'after');
ok('memory stays one row per station and level', make({ history: flood.history, rivers: src([high, far]) }).history.length, flood.history.length);

const rain = make({ rain: src([{ id: 9, name: 'Chitwan rain', lat: 27.833, lng: 84.546, h24: 190, status: 'danger', t: now - 600000 }]) }).file.districts.Chitwan;
ok('heavy rain alone is a warning', [rain.level, rain.kind, rain.rain.mm], ['warning', 'rain', 190]);

const quake = (mag, lat, lng, t = now - 600000) => make({ quakes: src([{ t, mag, lat, lng, place: 'x' }]) }).file.districts.Chitwan;
ok('M5.6 near', quake(5.6, 27.7, 84.4).why, 'earthquake');
ok('M5.6 far', quake(5.6, 28.9, 80.6).level, 'none');
ok('M7.1 anywhere', quake(7.1, 28.9, 80.6).level, 'danger');
ok('7 hours later', quake(5.6, 27.7, 84.4, now - 7 * H).level, 'none');

/* ---- a strong quake just over the border, which the backup list of Nepal's own quakes drops ---- */
const tibet = { t: now - 600000, mag: 6.5, lat: 28.6, lng: 86.3, place: 'XIZANG' };
const over = make({ quakes: Object.assign(src([]), { backup: true }), near: src([tibet]) }).file;
ok('quake over the border reaches Dolakha', [over.districts.Dolakha.why, over.districts.Dolakha.quake.by], ['earthquake', 'EMSC']);
ok('and not the far west', over.districts.Kanchanpur.level, 'none');
ok('the check time counts it', over.checked.quakes > 0, true);

/* ---- an earthquake must not hide a flood ---- */
const two = make({ rivers: src([high, far]), history: flood.history, near: src([{ t: now - 600000, mag: 5.6, lat: 27.7, lng: 84.4, place: 'x' }]) }).file.districts.Chitwan;
ok('quake and flood together', [two.why, two.flood.level, two.flood.why], ['earthquake', 'danger', 'river']);

/* ---- the file for the Map tab ---- */
const nsc = src([{ t: now - 600000, mag: 6.5, lat: 28.61, lng: 86.31, place: 'x' }, { t: now - 2 * H, mag: 3, lat: 27.7, lng: 85.3, place: 'y' }]);
const drawn = mapFile({ now, quakes: nsc, near: src([tibet]), fires: src([{ lat: 27.7, lng: 85.3 }, { lat: 28.6, lng: 86.3 }]), rivers: src([high]) });
ok('one quake listed once, newest first', drawn.quakes.map(q => [q.mag, q.by]), [[6.5, 'National Earthquake Centre'], [3, 'National Earthquake Centre']]);
ok('fires outside Nepal are dropped', drawn.fires.length, 1);
ok('station names are cleaned for the map', drawn.rivers[0].name.includes('('), false);

/* ---- collector: a source that stops answering ages, it never turns quiet ---- */
(async () => {
  const { collect } = require('../lib/status/collect');
  const rows = [{ station: 67, title: 'Trishuli River at Kali Khola', point: { coordinates: [84.546, 27.833] }, waterLevel: 2, warningLevel: 4, dangerLevel: 5, waterLevelOn: new Date(now).toISOString() }];
  let up = true, clock = now;
  const realNow = Date.now;
  Date.now = () => clock;
  global.fetch = async url => {
    const u = String(url);
    if (!up) throw new Error('down');
    if (u.includes('/alert/')) return { ok: true, json: async () => ({ results: [{ referenceType: 'road', title: 'Road at x, Chitwan', createdOn: new Date(clock).toISOString() }] }) };
    if (u.includes('/river-stations/')) return { ok: true, json: async () => ({ results: rows }) };
    if (u.includes('/rain/')) return { ok: true, json: async () => ({ results: [] }) };
    return { ok: false };
  };
  const first = await collect({}, () => clock);
  ok('first collection', first.file.districts.Chitwan.level, 'none');
  up = false; clock = now + 10 * 60000;
  const second = await collect(first.state, () => clock);
  ok('keeps the old time when down', second.file.checked, { alerts: now, rivers: now, rain: null, quakes: null });
  ok('briefly down is still calm', second.file.districts.Chitwan.level, 'none');
  clock = now + 40 * 60000;
  ok('40 minutes down', (await collect(second.state, () => clock)).file.districts.Chitwan.level, 'unknown');
  Date.now = realNow;

  /* ---- road closures: the shapes the official feed uses ---- */
  const road = (title, from, x = {}) => Object.assign({ referenceType: 'road', title, description: 'Road is closed due to <b>Landslide</b>', startedOn: new Date(from).toISOString(), point: { coordinates: [84.5, 27.8] } }, x);
  const told = roadRows([], [road('Road closed in Ichchhakamana-4, Chitwan', now - H), road('Road closed in Ichchhakamana-4, Chitwan', now - 3 * H), road('Road closed in Kaligandaki-1, Gulmi', now - 25 * H), road('Road closed in x, Nowhere', now)], now);
  ok('one row for each place, a day old at most', told.map(r => [r.district, r.place, r.from, r.reason, r.lat]), [['Chitwan', 'Ichchhakamana-4', now - H, 'Road is closed due to Landslide', 27.8]]);
  ok('remembered when the feed moves on', roadRows(told, [], now + 22 * H).length, 1);
  ok('dropped after a day', roadRows(told, [], now + 23 * H).length, 0);
  ok('a road is not a flood warning', alertRows([road('Road closed in Ichchhakamana-4, Chitwan', now)]).length, 0);
  ok('map file carries them with the feed time', (m => [m.roads.length, m.checked.roads])(mapFile({ now, roads: told, alertsAt: now })), [1, now]);
  const known = new Set(require('../assets/geo/nepal-map.json').districts.features.map(f => f.properties.n)), T_ = require('../assets/travel.js');
  ok('every route district is on the map', T_.ROUTES.flatMap(r => r.d).filter(k => !known.has((T_.NAMES[k] || [])[0])), []);
  const st = (id, name, lat, lng) => ({ id, name, lat, lng, level: 1, warning: 4, danger: 5, status: 'normal', trend: 'rising', t: now });
  const pts = mapFile({ now, rivers: src([st(1, 'Trishuli River at Kali Khola', 27.833, 84.546), st(2, 'Trishuli River at Galchi', 27.80, 85.0), st(3, 'Marsyangdi River at Gopling Ghat', 27.93, 84.55), st(4, 'Karnali at Chisapani', 28.64, 81.29)]) }).rivers;
  ok('higher up: same river and a joining one, never itself or a far river', pts[0].up.sort(), ['2', '3']);
  ok('a station carries what its screen needs', [pts[0].id, pts[0].warning, pts[0].trend], ['1', 4, 'rising']);
  const { people } = require('../lib/status/people'), real = global.fetch;
  global.fetch = async url => ({ ok: true, json: async () => ({ results: String(url).includes('missing') ? [{ name: 'Ram', age: 40, remarks: 'Call 9841 234567', last_contact: '2026-08-29' }, { name: 'Child', age: '12' }, { name: 'Unclear', age: 'small' }] : [] }) });
  const got = await people({ v: 1, lists: { r: { at: 5, items: [{ name: 'Sita' }] } } }, () => now);
  global.fetch = real;
  ok('children and unreadable ages are left out', got.lists.m.items.map(p => p.name), ['Ram']);
  ok('phone numbers are hidden', got.lists.m.items[0].remarks, 'Call •••');
  ok('an empty answer keeps the last copy and its time', got.lists.r, { at: 5, items: [{ name: 'Sita' }] });
  const dhm = require('../lib/status/dhm');
  const row = (name, value, t, extra) => Object.assign({ id: 9, name, basin: 'X', district: 'Kaski', latitude: 28.2, longitude: 83.9, status: 'BELOW WARNING LEVEL', warning_level: '4', danger_level: '5', steady: 'RISING', waterLevel: t ? { datetime: new Date(t).toISOString(), value } : null }, extra);
  const page = rows => '<script>\n   var coordinates = ' + JSON.stringify(rows) + ';\n</script>';
  const own = dhm.read(page([row(' Seti at Pokhara', 5.2, now - 600000), row('New Khola', 1, now - 600000), row('Silent Khola', 1, null)]), [{ id: 77, name: 'Seti at Pokhara' }], now);
  ok('department readings keep our station number and are judged by the same marks', own.map(s => [s.id, s.status, s.level, s.old]), [[77, 'danger', 5.2, false]]);
  ok('with no earlier list, every timed station counts', dhm.read(page([row('A', 1, now - 600000), row('Silent', 1, null)]), null, now).map(s => s.id), ['dhm-9']);
  ok('a changed or stale page is no answer', [dhm.read('<html></html>', null, now), dhm.read(page([row('A', 1, now - 30 * H)]), null, now)], [null, null]);
  console.log(n + ' checks passed');
})().catch(e => { console.error(e.message); process.exit(1); });
