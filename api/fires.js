'use strict';
/* GET /api/fires → heat spots detected by satellite over Nepal in the last 24 h.

   Source: NASA FIRMS public near-real-time files for South Asia (VIIRS on
   NOAA-20 and NOAA-21, and MODIS), no key needed. Points are cut to a box
   around Nepal here; the browser keeps only those inside Nepal's outline.
   Most are forest or farm fires; a satellite heat spot is not a confirmed fire. */

const { cmd } = require('../lib/kv');

const FILES = [
  ['VIIRS NOAA-20', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_South_Asia_24h.csv'],
  ['VIIRS NOAA-21', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-21-viirs-c2/csv/J2_VIIRS_C2_South_Asia_24h.csv'],
  ['MODIS', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_South_Asia_24h.csv']
];
const BOX = { s: 26.2, n: 30.6, w: 79.9, e: 88.3 };
const KEY = 'cache:fires:v1', TTL = 30 * 60;

function parse(csv, sat) {
  const lines = String(csv || '').trim().split(/\r?\n/);
  const head = (lines.shift() || '').split(',');
  const ix = k => head.indexOf(k);
  const iLat = ix('latitude'), iLng = ix('longitude'), iD = ix('acq_date'), iT = ix('acq_time'), iC = ix('confidence'), iF = ix('frp');
  if (iLat < 0 || iLng < 0) return [];
  const out = [];
  for (const ln of lines) {
    const c = ln.split(',');
    const lat = +c[iLat], lng = +c[iLng];
    if (!(lat >= BOX.s && lat <= BOX.n && lng >= BOX.w && lng <= BOX.e)) continue;
    const conf = String(c[iC] || '');
    if (conf === 'l' || conf === 'low' || (/^\d+$/.test(conf) && +conf < 30)) continue;   // drop low-confidence detections
    const hhmm = String(c[iT] || '').padStart(4, '0');
    const t = Date.parse(`${c[iD]}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00Z`) || null;
    out.push({ lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4, t, frp: +c[iF] || null, sat });
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=1800');
  try { const c = await cmd(['GET', KEY]); if (c) { const j = JSON.parse(c); if (Date.now() - j.at < TTL * 1000) { res.status(200).json(j); return; } } } catch (_) {}
  const results = await Promise.allSettled(FILES.map(([sat, url]) =>
    fetch(url, { headers: { 'User-Agent': 'nepaldisaster.com/1.0' }, signal: AbortSignal.timeout(20000) })
      .then(r => { if (!r.ok) throw new Error(sat + ' ' + r.status); return r.text(); })
      .then(txt => parse(txt, sat))));
  const ok = results.filter(r => r.status === 'fulfilled');
  if (!ok.length) {
    try { const c = await cmd(['GET', KEY]); if (c) { res.status(200).json(Object.assign(JSON.parse(c), { stale: true })); return; } } catch (_) {}
    res.status(200).json({ at: null, points: [], error: 'unavailable' }); return;
  }
  const points = ok.flatMap(r => r.value);
  const payload = { at: Date.now(), points, sources: FILES.filter((_, i) => results[i].status === 'fulfilled').map(f => f[0]), source: 'NASA FIRMS' };
  try { await cmd(['SET', KEY, JSON.stringify(payload), 'EX', String(6 * 3600)]); } catch (_) {}
  res.status(200).json(payload);
};
