'use strict';
/* =========================================================================
   Live monitoring parsers — river stations, rain stations, earthquakes.
   Pure functions (no network) so they can be tested with saved samples.

   Sources
   - Rivers and rain: the BIPAD Portal (NDRRMA), which republishes every DHM
     hydrology and rainfall station. One row per reading, newest first, so
     the first row seen for a station is its latest reading.
   - Earthquakes: the National Earthquake Monitoring & Research Centre
     (seismonepal.gov.np). It publishes no feed, so we read the "recent
     earthquakes" table on its homepage.

   Rule: we only relay what the source says. A reading too old to trust is
   flagged as old, never shown as "normal".
   ========================================================================= */

// Every station with its latest reading. The /river/ feed is a list of readings, so its newest 400 covered about
// half an hour, and a station that went quiet vanished from its district instead of showing as old.
const BIPAD_RIVER = 'https://bipadportal.gov.np/api/v1/river-stations/?format=json&limit=1000';
const BIPAD_RAIN = 'https://bipadportal.gov.np/api/v1/rain/?ordering=-measured_on&limit=600&format=json';
const NSC_HOME = 'https://seismonepal.gov.np/';

const OLD_MS = 3 * 3600 * 1000;   // a station reading older than 3 h is "old"
const GONE_MS = 7 * 24 * 3600 * 1000;   // a river station silent for a week is left out: many stopped months ago

function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}
function round(v, d) {
  if (v == null) return null;
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}
function text(s, max) {
  return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 120);
}
function point(p) {
  const c = p && Array.isArray(p.coordinates) ? p.coordinates : null;
  if (!c) return null;
  const lng = num(c[0]), lat = num(c[1]);
  // Nepal plus a margin; anything else is a bad record.
  if (lat == null || lng == null || lat < 25 || lat > 31.5 || lng < 79 || lng > 89.5) return null;
  return { lat: round(lat, 4), lng: round(lng, 4) };
}
function rank(s) { return s === 'danger' ? 3 : s === 'warning' ? 2 : s === 'normal' ? 1 : 0; }

/* River status: the stricter of DHM's own label and the numbers. */
function riverStatus(level, warning, danger, label) {
  const L = String(label || '').toUpperCase();
  let byLabel = 'unknown';
  if (/DANGER/.test(L) && !/BELOW DANGER/.test(L)) byLabel = 'danger';
  else if (/ABOVE WARNING|WARNING LEVEL/.test(L) && !/BELOW WARNING/.test(L)) byLabel = 'warning';
  else if (/BELOW/.test(L)) byLabel = 'normal';
  let byNum = 'unknown';
  if (level != null) {
    if (danger != null && level >= danger) byNum = 'danger';
    else if (warning != null && level >= warning) byNum = 'warning';
    else if (warning != null || danger != null) byNum = 'normal';
  }
  return rank(byNum) >= rank(byLabel) ? byNum : byLabel;
}

function parseRivers(results, now) {
  const seen = new Map();
  (results || []).forEach(r => {
    const id = r ? r.station ?? r.id : null;   // a reading row names its station; a station row is the station
    if (id == null || seen.has(id)) return;
    const pt = point(r.point);
    if (!pt) return;
    const level = num(r.waterLevel), warning = num(r.warningLevel), danger = num(r.dangerLevel);
    const t = Date.parse(r.waterLevelOn || r.modifiedOn || '') || null;
    if (t && now - t > GONE_MS) return;
    seen.set(id, {
      id,
      name: text(r.title, 80),
      basin: text(r.basin, 40),
      lat: pt.lat, lng: pt.lng,
      level: round(level, 2), warning, danger,
      status: riverStatus(level, warning, danger, r.status),
      trend: /RIS/i.test(r.steady) ? 'rising' : /FALL/i.test(r.steady) ? 'falling' : /STEADY/i.test(r.steady) ? 'steady' : '',
      t,
      old: !t || now - t > OLD_MS
    });
  });
  return [...seen.values()];
}

function parseRain(results, now) {
  const seen = new Map();
  (results || []).forEach(r => {
    if (!r || r.station == null || seen.has(r.station)) return;
    const pt = point(r.point);
    if (!pt) return;
    const mm = {};
    let status = /BELOW/i.test(r.status || '') ? 'normal' : 'unknown';
    (r.averages || []).forEach(a => {
      const v = num(a && a.value);
      if (a && [1, 3, 6, 12, 24].includes(a.interval)) mm['h' + a.interval] = v == null ? null : round(v, 1);
      const st = (a && a.status) || {};
      if (st.danger) status = 'danger';
      else if (st.warning && status !== 'danger') status = 'warning';
    });
    if (/DANGER/i.test(r.status || '') && !/BELOW DANGER/i.test(r.status || '')) status = 'danger';
    const t = Date.parse(r.measuredOn || r.modifiedOn || '') || null;
    seen.set(r.station, {
      id: r.station,
      name: text(r.title, 80),
      lat: pt.lat, lng: pt.lng,
      h1: mm.h1 ?? null, h3: mm.h3 ?? null, h24: mm.h24 ?? null,
      status,
      t,
      old: !t || now - t > OLD_MS
    });
  });
  return [...seen.values()];
}

/* NSC homepage table. Each <tr> holds: AD date, local time, UTC time,
   latitude, longitude, magnitude (ML), epicentre and a "Did you feel it?" link. */
function parseNSC(html) {
  const body = String(html || '').split(/<tbody[^>]*>/i)[1];
  if (!body) return [];
  const rows = body.split(/<\/tbody>/i)[0].split(/<tr[^>]*>/i).slice(1);
  const out = [];
  rows.forEach(row => {
    const flat = row.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
    const ad = (flat.match(/ई\.सं\.:<\/strong>\s*(\d{4}-\d{2}-\d{2})/) || flat.match(/(20\d{2}-\d{2}-\d{2})/) || [])[1];
    const bs = (flat.match(/वि\.सं\.:<\/strong>\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
    const local = (flat.match(/स्थानीय:<\/strong>\s*(\d{1,2}:\d{2}(?::\d{2})?)/) || [])[1];
    const cells = flat.split(/<td[^>]*>/i).slice(1).map(c => c.split(/<\/td>/i)[0]);
    if (!ad || !local || cells.length < 7) return;
    const lat = num(text(cells[3]).replace('°', ''));
    const lng = num(text(cells[4]).replace('°', ''));
    const mag = num((text(cells[5]).match(/[\d.]+/) || [])[0]);
    const place = text(cells[6], 80);
    if (lat == null || lng == null || mag == null || !place) return;
    // Local time is Nepal time (UTC+05:45). Build the instant from it.
    const hms = local.length === 5 ? local + ':00' : local.padStart(8, '0');
    const t = Date.parse(ad + 'T' + hms + '+05:45') || null;
    const feel = (row.match(/href="(https:\/\/seismonepal\.gov\.np\/[^"]*earthquakes\/form\/\d+)"/i) || [])[1] || '';
    out.push({ t, date: ad, bs, local: hms.slice(0, 5), lat: round(lat, 2), lng: round(lng, 2), mag: round(mag, 1), place, feel });
  });
  return out;
}

/* One station's readings for a chart, oldest first.
   river → { name, warning, danger, points: [{t, v}] } where v is the level in m
   rain  → { name, points: [{t, v}] } where v is the rain in that hour in mm */
function parseHistory(kind, rows) {
  const pts = [];
  const seen = new Set();
  let name = '', warning = null, danger = null;
  (rows || []).forEach(r => {
    if (!r) return;
    if (!name) name = text(r.title, 80);
    let t, v;
    if (kind === 'river') {
      t = Date.parse(r.waterLevelOn || '');
      v = num(r.waterLevel);
      if (warning == null) warning = num(r.warningLevel);
      if (danger == null) danger = num(r.dangerLevel);
    } else {
      t = Date.parse(r.measuredOn || '');
      const h1 = (r.averages || []).find(a => a && a.interval === 1);
      v = num(h1 && h1.value);
      if (Number.isFinite(t)) t = Math.floor(t / 3600000) * 3600000;   // one value per hour
    }
    if (!Number.isFinite(t) || v == null || seen.has(t)) return;
    seen.add(t);
    pts.push({ t, v: round(v, kind === 'river' ? 2 : 1) });
  });
  pts.sort((a, b) => a.t - b.t);
  return kind === 'river' ? { name, warning, danger, points: pts } : { name, points: pts };
}

/* BACKUP EARTHQUAKE SOURCE: the European-Mediterranean Seismological Centre (EMSC), used only when the Nepal
   centre's page cannot be read. Only events that fall inside a district on the site's map are kept, and each
   is named after that district. EMSC can miss small quakes the Nepal centre records, so it is always labelled. */
const EMSC_URL = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minlat=26.3&maxlat=30.5&minlon=80&maxlon=88.3&orderby=time&limit=60';
let _dist = null;
function districtAt(lat, lng) {
  if (!_dist) _dist = (require('../assets/geo/nepal-map.json').districts || {}).features || [];
  const inRing = ring => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const f = _dist.find(d => {
    const g = d.geometry || {};
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.some(pl => pl[0] && inRing(pl[0]));
  });
  return f ? String((f.properties || {}).n || '') : '';
}
function parseEMSC(json) {
  const out = [];
  ((json && json.features) || []).forEach(f => {
    const p = (f && f.properties) || {};
    const t = Date.parse(p.time || ''), lat = num(p.lat), lng = num(p.lon), mag = num(p.mag);
    if (!Number.isFinite(t) || lat == null || lng == null || mag == null) return;
    const place = districtAt(lat, lng);
    if (!place) return;
    const npt = new Date(t + (5 * 60 + 45) * 60000).toISOString();
    out.push({ t, date: npt.slice(0, 10), bs: '', local: npt.slice(11, 16), lat: round(lat, 2), lng: round(lng, 2), mag: round(mag, 1), place: text(place, 80), feel: '' });
  });
  return out.slice(0, 15);
}

module.exports = { EMSC_URL, parseEMSC, parseHistory, BIPAD_RIVER, BIPAD_RAIN, NSC_HOME, OLD_MS, riverStatus, parseRivers, parseRain, parseNSC };
