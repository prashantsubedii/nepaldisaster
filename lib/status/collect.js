'use strict';
/* Ask the sources, decide, and return the new status file with what to remember for next time.
   A source that fails keeps its last good copy, with its old time, so it ages instead of looking quiet. */

const monitor = require('../../api/monitor');
const W = require('../../assets/warn-normalize.js');
const { build, mapFile, roadRows } = require('./build');
const fires = require('../../api/fires'), satrain = require('../../api/satrain');
const dhm = require('./dhm');

/* Strong quakes in and around Nepal. About 300 km past the border, so a big one next door is not missed. */
const NEAR = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minlat=23.6&maxlat=33.2&minlon=76.8&maxlon=91.4&minmag=5&orderby=time&limit=50';
async function nearQuakes(now) {
  try {
    const r = await fetch(NEAR + '&start=' + new Date(now - 6 * 3600000).toISOString().slice(0, 19), { headers: { 'User-Agent': 'nepaldisaster.com/1.0' }, signal: AbortSignal.timeout(15000) });
    if (r.status === 204) return [];   // the service's way of saying none
    if (!r.ok) return null;
    return (await r.json()).features.map(f => f.properties).map(p => ({ t: Date.parse(p.time), mag: p.mag, lat: p.lat, lng: p.lon, place: String(p.flynn_region || '').slice(0, 80) }));
  } catch (_) { return null; }
}

function call(handler, query) {
  return new Promise(resolve => {
    const res = { setHeader() {}, status() { return res; }, json: resolve, end: () => resolve(null), send: () => resolve(null) };
    Promise.resolve().then(() => handler({ query }, res)).catch(() => resolve(null));
  });
}

/* One page of 80 answers in a few seconds. A single bigger request often takes over a minute, so read in pages. */
async function page(offset) {
  for (let go = 0; go < 2; go++) {
    try {
      const r = await fetch(W.BIPAD_ALERTS + '&offset=' + offset, { headers: { 'User-Agent': 'nepaldisaster.com/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return ((await r.json()) || {}).results || null;
    } catch (_) { /* try once more */ }
  }
  return null;
}
/* The newest page must answer. An empty one is a fault, not an all-clear. */
async function alerts(pages) {
  const got = await Promise.all(Array.from({ length: pages }, (_, i) => page(i * 80)));
  return got[0] && got[0].length ? { rows: got.filter(Boolean).flat(), whole: got.every(Boolean) } : null;
}

async function collect(state = {}, clock = Date.now) {
  // The first time, after being away for over an hour, or after a gap in the older pages, read further back.
  const before = clock(), away = !state.alertsAt || !state.whole || before - state.alertsAt > 3600000;
  const due = (saved, minutes) => !saved || before - saved.at > minutes * 60000;
  const [mon, got, close, fire, sat] = await Promise.all([
    call(monitor, { refresh: '1' }), alerts(away ? 5 : 1), nearQuakes(before),
    due(state.fires, 30) ? call(fires, {}) : null, due(state.sat, 10) ? call(satrain, {}) : null
  ]);
  const raw = got ? got.rows : [];
  const fresh = id => { const s = mon && mon[id]; return s && s.at && !s.error ? { at: s.at, items: s.items, backup: s.backup } : null; };
  const keep = id => fresh(id) || state[id] || null;
  /* BIPAD silent, or only passing on readings over an hour old: ask the department that measures the rivers. */
  let riv = fresh('rivers');
  if (!riv || !riv.items.some(s => s.t > clock() - 3600000)) {
    const own = await dhm.rivers((riv || state.rivers || {}).items, clock(), Math.max(5000, Math.min(30000, 55000 - (clock() - before))));
    if (own) riv = { at: clock(), items: own };
  }
  const now = clock();
  const next = {
    alertsAt: got ? now : state.alertsAt || null, whole: got ? (away ? got.whole : true) : state.whole || false, rivers: riv || state.rivers || null, rain: keep('rain'), quakes: keep('quakes'),
    near: close ? { at: now, items: close } : state.near || null,
    fires: fire && fire.at ? { at: fire.at, items: fire.points } : state.fires || null,
    roads: roadRows(state.roads, raw, now),
    sat: sat && sat.time ? { at: now, time: sat.time } : state.sat || null
  };
  const { file, history } = build(Object.assign({ now, history: state.history || [], raw }, next));
  const map = mapFile(Object.assign({ now, satTime: next.sat && next.sat.time }, next));
  return { file, map, state: Object.assign(next, { history }) };
}

module.exports = { collect };
