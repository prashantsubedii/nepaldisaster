'use strict';
/* District status rules. Pure functions, no network.
   Levels: danger, warning, unknown ("Can't confirm"), after ("Back below warning level"), none ("No official warning").
   Silence never looks like safety. A level goes up at once and comes down only after 3 hours and a normal reading. */

const MIN = 60000, H = 60 * MIN;
const LIMITS = {
  sourceQuiet: 30 * MIN,  // no successful check of the alert feed for this long: nothing can be confirmed
  hold: 3 * H,            // keep a level this long after its last alert ends
  noExpiry: 3 * H,        // how long an alert with no end time counts as active
  silent: 168 * H,        // a station silent since its alert keeps "Can't confirm" up to 7 days
  after: 24 * H,          // how long "Back below warning level" shows
  maxAbove: 30,           // metres above the warning mark that no real reading reaches
  quake: 6 * H            // how long a strong quake keeps the red screen
};
const RANK = { danger: 2, warning: 1 };

/* How far a quake's red screen reaches, in km. Our proposal, to be confirmed by the National Earthquake Centre. */
const quakeReach = m => m >= 7 ? Infinity : m >= 6 ? 200 : m >= 5 ? 100 : 0;

/* One BIPAD alert row. The caller adds the district. */
function read(row) {
  let f = {};
  try { const r = JSON.parse(row.referenceData || '{}'); f = (Array.isArray(r) ? r[0] : r).fields || {}; } catch (_) { /* unreadable record: no fields */ }
  const from = Date.parse(row.createdOn), end = Date.parse(row.expireOn || '');
  const name = f.title || row.title;
  return {
    kind: row.referenceType, station: f.station != null ? String(f.station) : name, name,
    level: /ABOVE DANGER/i.test(f.status || '') ? 'danger' : 'warning', from, until: Number.isFinite(end) ? end : from + LIMITS.noExpiry,
    water: f.water_level ?? null, warnMark: f.warning_level ?? null, dangerMark: f.danger_level ?? null
  };
}
const believable = a => a.water == null || a.warnMark == null || a.water - a.warnMark <= LIMITS.maxAbove;

/* alerts: rows of one district. checkedAt: last successful check of the alert feed.
   gauges: { station: { at, status } } newest reading per station. quake: the strongest one in reach, or null.
   fresh: false when no river station near the district has reported for 3 hours. */
function status(input) {
  const { quake = null, now } = input, flood = water(input);
  // An earthquake takes the red screen, but a flood in the same district must not disappear behind it.
  return quake && now - quake.at < LIMITS.quake ? { level: 'danger', why: 'earthquake', quake, flood } : flood;
}
function water({ alerts, now, checkedAt, gauges = {}, fresh = true }) {
  const seen = alerts.filter(a => (a.kind === 'river' || a.kind === 'rain') && a.from <= now);
  const held = new Map(), past = new Map();
  for (const a of seen.filter(believable)) {                 // one entry per station, however often it repeats
    if (now < a.until + LIMITS.hold) { const p = held.get(a.station); if (!p || RANK[a.level] > RANK[p.level]) held.set(a.station, a); }
    const p = past.get(a.station); if (!p || a.until > p.until) past.set(a.station, a);
  }
  const live = checkedAt != null && now - checkedAt <= LIMITS.sourceQuiet;
  if (held.size) {
    const top = [...held.values()].sort((a, b) => RANK[b.level] - RANK[a.level] || !!a.upstream - !!b.upstream || b.from - a.from)[0];
    return {
      level: top.level, why: live ? top.kind : 'last known', kind: top.kind, stations: held.size,
      top: { name: top.name, at: top.from, upstream: !!top.upstream, noDangerMark: top.kind === 'river' && top.dangerMark == null }
    };
  }
  if (!live) return { level: 'unknown', why: 'source not answering' };
  const silent = [...past.values()].filter(a => now < a.until + LIMITS.silent && a.kind === 'river' && !(gauges[a.station] && now - gauges[a.station].at <= LIMITS.hold && gauges[a.station].status === 'normal'));
  if (silent.length) return { level: 'unknown', why: 'station silent since its alert' };
  if (seen.some(a => !believable(a) && now < a.until)) return { level: 'unknown', why: 'reading looks wrong' };
  if (!fresh) return { level: 'unknown', why: 'readings old' };
  if ([...past.values()].some(a => now < a.until + LIMITS.hold + LIMITS.after)) return { level: 'after', why: 'back below warning level' };
  return { level: 'none', why: 'nothing official' };
}

module.exports = { LIMITS, quakeReach, read, believable, status };
