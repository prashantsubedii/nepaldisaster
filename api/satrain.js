'use strict';
/* GET /api/satrain → the newest NASA GPM IMERG half-hour rain image that exists.

   NASA publishes the satellite rain estimate a few hours late. We probe one
   tile over Nepal, newest first, and return the first time that answers, so
   the map can say exactly which half-hour it shows. Cached 10 minutes. */

const { cmd } = require('../lib/kv');
const KEY = 'cache:satrain:v1', TTL = 10 * 60;
const LAYER = 'IMERG_Precipitation_Rate_30min';
const tileUrl = iso => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${LAYER}/default/${iso}/GoogleMapsCompatible_Level6/5/13/23.png`;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=900');
  try { const c = await cmd(['GET', KEY]); if (c) { const j = JSON.parse(c); if (Date.now() - j.at < TTL * 1000) { res.status(200).json(j); return; } } } catch (_) {}
  const now = Date.now(), step = 30 * 60000;
  let t = Math.floor((now - 60 * 60000) / step) * step;          // nothing newer than an hour ago exists
  for (let i = 0; i < 24; i++, t -= step) {                      // look back up to 13 hours
    const iso = new Date(t).toISOString().slice(0, 19) + 'Z';
    try {
      const r = await fetch(tileUrl(iso), { method: 'GET', signal: AbortSignal.timeout(6000) });
      if (r.ok && /image/.test(r.headers.get('content-type') || '')) {
        const payload = { at: now, time: iso, layer: LAYER, source: 'NASA GPM IMERG (Early run)' };
        try { await cmd(['SET', KEY, JSON.stringify(payload), 'EX', String(3600)]); } catch (_) {}
        res.status(200).json(payload); return;
      }
    } catch (_) { /* try the previous half-hour */ }
  }
  res.status(200).json({ at: null, time: null, error: 'unavailable' });
};
