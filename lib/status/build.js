'use strict';
/* Turns what the sources said into one status file that the website, the app and the alerts all read.
   Pure: the same input always gives the same file. */

const R = require('./rules');
const P = require('../places');
const M = require('../monitor');
const W = require('../../assets/warn-normalize.js');
const RIV = require('../../assets/river-net.js');
const MAP = require('../../assets/geo/nepal-map.json');

const UP_KM = 120, NEAR_KM = 40;   // same as the live district card (assets/app.js, DC_UP_KM / DC_NEAR_KM)

const rings = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]);
function inside(f, lat, lng) {
  return rings(f.geometry).some(ring => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  });
}
function km(a, b, c, d) { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; }
const toDistrict = (f, lat, lng) => inside(f, lat, lng) ? 0 : Math.min(...rings(f.geometry).flat().map(([x, y]) => km(lat, lng, y, x)));

/* Raw BIPAD alert rows → rule rows, each with its district. Road, fire and pollution rows are not warnings. */
function alertRows(raw) {
  return (raw || []).flatMap(row => {
    if (row.referenceType !== 'river' && row.referenceType !== 'rain') return [];
    const d = P.findDistrict(W.splitPlace(row.title).district), a = R.read(row);
    return d && Number.isFinite(a.from) ? [Object.assign(a, { district: d.en, name: clean(a.name) })] : [];
  });
}

/* The alert feed only reaches back a few days, so we keep our own memory: for each district, station and level,
   the row that ends last. That is all the rules look at, and it stays small. */
function remember(history, rows, now) {
  const kept = new Map();
  for (const a of history.concat(rows)) {
    if (now >= a.until + R.LIMITS.silent) continue;
    const k = [a.district, a.station, R.believable(a) ? a.level : 'wrong'].join('|'), p = kept.get(k);
    if (!p || a.until > p.until) kept.set(k, a);
  }
  return [...kept.values()];
}

const ROAD_FOR = 24 * 3600000;
/* Road closures are told for a day. They never change a district's level. */
function roadRows(saved, raw, now) {
  const rows = (raw || []).flatMap(row => {
    if (row.referenceType !== 'road') return [];
    const s = W.splitPlace(row.title), d = P.findDistrict(s.district), from = Date.parse(row.startedOn || row.createdOn || ''), c = (row.point && row.point.coordinates) || [];
    const reason = String(row.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    return d && from ? [{ district: d.en, place: s.place, reason, from, lat: Number.isFinite(c[1]) ? c[1] : null, lng: Number.isFinite(c[0]) ? c[0] : null }] : [];
  });
  const kept = new Map();
  for (const r of (saved || []).concat(rows)) { const k = r.district + '|' + r.place, p = kept.get(k); if (now - r.from < ROAD_FOR && (!p || r.from >= p.from)) kept.set(k, r); }
  return [...kept.values()].sort((a, b) => b.from - a.from);
}

const RANK = { danger: 2, warning: 1 };
const fresh = (s, now) => !!s.t && now - s.t <= M.OLD_MS;   // a saved copy's own "old" flag is from when it was fetched
const items = src => (src && src.items) || [];
const clean = name => String(name).replace(/\s*\(\d+\)|\s+(RLS|Telemetry)$/g, '');   // equipment words and codes

/* The stations that belong to a district: inside it, upstream of it on the same river, and the ones whose
   fresh reading is needed before the district may be called quiet. */
function stationsOf(f, rivers) {
  const lp = f.properties.lp || [0, 0], dist = s => km(lp[0], lp[1], s.lat, s.lng);
  const own = rivers.filter(s => inside(f, s.lat, s.lng)), ids = new Set(own.map(s => s.id));
  const onRiver = RIV.upstreamOf(own), south = Math.min(...own.map(s => s.lat));
  const up = own.length ? rivers.filter(s => !ids.has(s.id) && onRiver(s) && s.lat > south && dist(s) <= UP_KM) : [];
  const near = own.length ? [] : rivers.filter(s => dist(s) <= NEAR_KM);
  return { own, up, calm: own.length ? own : near.length ? near : rivers };
}

/* A station at or above its own official mark counts, whether or not the alert feed has a row for it. */
function readingRows(district, { own, up }, rain, now) {
  const river = (s, upstream) => ({
    kind: 'river', district, station: String(s.id), name: clean(s.name), level: s.status, from: s.t, until: s.t,
    water: s.level, warnMark: s.warning, dangerMark: s.danger, upstream
  });
  const high = s => fresh(s, now) && RANK[s.status];
  return own.filter(high).map(s => river(s, false)).concat(up.filter(high).map(s => river(s, true)),
    // Heavy rain alone is a warning, never a flood danger.
    rain.filter(high).map(s => ({ kind: 'rain', district, station: s.name, name: clean(s.name), level: 'warning', from: s.t, until: s.t })));
}

/* The national centre's list (or its backup), plus strong quakes just outside Nepal, which the backup drops. */
function allQuakes(quakes, near) {
  const by = quakes && quakes.backup ? 'EMSC' : 'National Earthquake Centre';
  const list = items(quakes).map(q => Object.assign({ by }, q));
  const same = (a, b) => Math.abs(a.t - b.t) < 120000 && km(a.lat, a.lng, b.lat, b.lng) < 150;
  return list.concat(items(near).filter(n => !list.some(q => same(q, n))).map(n => Object.assign({ by: 'EMSC' }, n)));
}

/* Up to four stations higher up the same river, or on a river joining it above this one. Nearest first. */
function higherUp(s, all) {
  const above = RIV.upstreamOf([s]), dist = x => km(s.lat, s.lng, x.lat, x.lng);
  return all.filter(x => x.id !== s.id && above(x) && dist(x) <= UP_KM).sort((a, b) => dist(a) - dist(b)).slice(0, 4).map(x => String(x.id));
}

/* The points for the Map tab. Kept apart so the status file stays small. */
function mapFile({ now, rivers, rain, quakes, near, fires, satTime, roads, alertsAt }) {
  const at = src => (src && src.at) || null;
  const nepal = p => MAP.districts.features.some(f => inside(f, p.lat, p.lng));
  return {
    v: 1, at: now, checked: { rivers: at(rivers), rain: at(rain), quakes: at(quakes) || at(near), fires: at(fires), roads: alertsAt || null },
    roads: roads || [],
    rivers: items(rivers).map(s => ({ id: String(s.id), name: clean(s.name), lat: s.lat, lng: s.lng, status: s.status, level: s.level, warning: s.warning, danger: s.danger, trend: s.trend, t: s.t, up: higherUp(s, items(rivers)) })),
    rain: items(rain).map(s => ({ name: clean(s.name), lat: s.lat, lng: s.lng, h24: s.h24, t: s.t })),
    quakes: allQuakes(quakes, near).sort((a, b) => b.t - a.t).slice(0, 15).map(q => ({ t: q.t, mag: q.mag, lat: q.lat, lng: q.lng, place: q.place, by: q.by, feel: /^https:\/\/seismonepal\.gov\.np\//.test(q.feel || '') ? q.feel : undefined })),
    fires: items(fires).filter(nepal).map(p => ({ lat: p.lat, lng: p.lng })),
    satTime: satTime || null
  };
}

function build({ now, history = [], raw = [], alertsAt, rivers, rain, quakes, near }) {
  const riv = items(rivers), rn = items(rain);
  const gauges = {};
  riv.forEach(s => { gauges[String(s.id)] = { at: s.t, status: s.status }; });
  const recent = allQuakes(quakes, near).filter(q => q.t && q.t <= now + 600000 && now - q.t < R.LIMITS.quake).sort((a, b) => b.mag - a.mag);

  const per = MAP.districts.features.map(f => {
    const name = f.properties.n;
    return { f, name, st: stationsOf(f, riv), rain: rn.filter(s => inside(f, s.lat, s.lng)) };
  });
  history = remember(history, alertRows(raw).concat(...per.map(d => readingRows(d.name, d.st, d.rain, now))), now);

  const districts = {};
  for (const { f, name, st, rain: here } of per) {
    const q = recent.find(q => toDistrict(f, q.lat, q.lng) <= R.quakeReach(q.mag));
    const s = R.status({
      alerts: history.filter(a => a.district === name), now, checkedAt: alertsAt, gauges,
      quake: q ? { mag: q.mag, at: q.t, place: q.place, by: q.by } : null, fresh: st.calm.some(x => fresh(x, now))
    });
    const rows = st.own.map(x => ({
      id: String(x.id), name: clean(x.name), status: x.status, t: x.t, old: !fresh(x, now),
      below: x.danger != null && x.level != null ? Math.round((x.danger - x.level) * 100) / 100 : null
    }));
    // Closest to its danger mark first.
    rows.sort((a, b) => (a.old || a.below == null ? 1e4 : a.below) - (b.old || b.below == null ? 1e4 : b.below));
    const wet = here.filter(x => fresh(x, now) && x.h24 != null);
    districts[name] = Object.assign(s, { rivers: rows, rain: wet.length ? { mm: Math.max(...wet.map(x => x.h24)), stations: wet.length } : null });
  }
  const at = src => (src && src.at) || null;
  return {
    history,
    file: {
      v: 1, at: now,
      checked: { alerts: alertsAt || null, rivers: at(rivers), rain: at(rain), quakes: Math.max(at(quakes) || 0, at(near) || 0) || null },
      quakeBackup: !!(quakes && quakes.backup),
      districts
    }
  };
}

module.exports = { build, mapFile, alertRows, roadRows, remember, inside };
