'use strict';
/* River readings straight from the Department of Hydrology and Meteorology, which measures them. BIPAD republishes
   these, so this is the way in when BIPAD does not answer. One page lists every station with its reading time.
   It is large (about 4 MB), so it is asked only when needed. */
const M = require('../monitor');
const PAGE = 'https://dhm.gov.np/hydrology/river-watch';
const key = n => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* The stations in the page, shaped like BIPAD's so the same rules judge them. `saved` is the last BIPAD list: its
   station numbers are kept, so charts and history still line up. */
function read(html, saved, now) {
  const line = String(html).split('\n').find(l => l.includes('var coordinates = [{'));
  if (!line) return null;
  let list;
  try { list = JSON.parse(line.slice(line.indexOf('['), line.lastIndexOf(']') + 1)); } catch (_) { return null; }
  const ids = new Map((saved || []).map(s => [key(s.name), s.id]));
  const rows = list.filter(s => s.waterLevel && s.waterLevel.datetime && (!ids.size || ids.has(key(s.name)))).map(s => ({
    station: ids.get(key(s.name)) || 'dhm-' + s.id, title: String(s.name).trim(), basin: s.basin, status: s.status, steady: s.steady,
    point: { coordinates: [s.longitude, s.latitude] },
    waterLevel: s.waterLevel.value, waterLevelOn: s.waterLevel.datetime, warningLevel: s.warning_level, dangerLevel: s.danger_level
  }));
  const out = M.parseRivers(rows, now);
  return out.some(s => !s.old) ? out : null;   // nothing recent is no answer, not a quiet river
}

async function rivers(saved, now, wait = 30000) {
  try {
    const r = await fetch(PAGE, { headers: { 'User-Agent': 'nepaldisaster.com/1.0', Accept: 'text/html' }, signal: AbortSignal.timeout(wait) });
    return r.ok ? read(await r.text(), saved, now) : null;
  } catch (_) { return null; }
}

module.exports = { rivers, read };
