'use strict';
/* GET /api/history?kind=river|rain&station=<id>&hours=24|72|168
   → one station's recent readings, for the charts.

   river: water level every ~10 min, plus the station's warning and danger marks
   rain:  rainfall per hour

   Source: BIPAD Portal (NDRRMA), which republishes DHM's stations. Input is
   checked strictly (whole-number station id, fixed hour choices) so the
   request we send upstream can only ever be one of these shapes. */

const { cmd } = require('../lib/kv');
const M = require('../lib/monitor');

const HOURS = new Set([24, 72, 168]);
const TTL = 120;                      // a station reports every 10 min; 2 min is fresh enough
const UA = { 'User-Agent': 'nepaldisaster.com/1.0', Accept: 'application/json' };

function npt(ms) {
  // BIPAD filters take Nepal local time without an offset.
  return new Date(ms + (5 * 60 + 45) * 60000).toISOString().slice(0, 16);
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const kind = q.kind === 'rain' ? 'rain' : q.kind === 'river' ? 'river' : null;
  const station = /^\d{1,7}$/.test(String(q.station || '')) ? Number(q.station) : null;
  const hours = HOURS.has(Number(q.hours)) ? Number(q.hours) : 24;
  if (!kind || !station) { res.status(400).json({ error: 'bad request' }); return; }

  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=120');
  const key = `cache:history:v1:${kind}:${station}:${hours}`;
  try {
    const c = await cmd(['GET', key]);
    if (c) { const j = JSON.parse(c); if (Date.now() - j.at < TTL * 1000) { res.status(200).json(j); return; } }
  } catch (_) { /* KV not configured */ }

  const now = Date.now();
  const since = npt(now - hours * 3600000);
  const url = kind === 'river'
    ? `https://bipadportal.gov.np/api/v1/river/?format=json&station=${station}&ordering=-water_level_on&water_level_on__gt=${since}&limit=1200`
    : `https://bipadportal.gov.np/api/v1/rain/?format=json&station=${station}&ordering=-measured_on&measured_on__gt=${since}&limit=400`;
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error('bipad ' + r.status);
    const rows = ((await r.json()) || {}).results || [];
    const out = M.parseHistory(kind, rows);
    if (!out.points.length) throw new Error('empty');
    const payload = Object.assign({ at: now, kind, station, hours, source: 'DHM via BIPAD (NDRRMA)' }, out);
    try { await cmd(['SET', key, JSON.stringify(payload), 'EX', String(6 * 3600)]); } catch (_) {}
    res.status(200).json(payload);
  } catch (e) {
    try { const c = await cmd(['GET', key]); if (c) { res.status(200).json(Object.assign(JSON.parse(c), { stale: true })); return; } } catch (_) {}
    res.status(200).json({ at: null, kind, station, hours, points: [], error: 'unavailable' });
  }
};
