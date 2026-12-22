'use strict';
/* GET /api/monitor → live river stations, rain stations and recent earthquakes.

   rivers, rain: every DHM station via the BIPAD Portal (NDRRMA)
   quakes:       the National Earthquake Monitoring & Research Centre table; EMSC if that cannot be read

   Each source is cached on its own in KV, so one slow or failing source never
   blanks the others. A failing source falls back to its last good copy, which
   keeps its original time: the page then says "last heard from this source X
   ago" instead of showing anything as normal. */

const { cmd } = require('../lib/kv');
const { once } = require('../lib/once');
const M = require('../lib/monitor');

const TTL = 60;                // re-check each source at most once a minute
const KEEP = 7 * 24 * 3600;    // keep the last good copy for a week: the page decides how old is too old
// BIPAD itself takes about 5 s to answer, and on a bad day 25 s or more, so a page must never wait for it.
// A normal request returns the last good copy at once, however old (its own time travels with it, and the
// page shows "N min ago", or "no recent data" past each feed's cutoff). The page then asks again with
// ?refresh=1, which does wait for the sources and renews the copy.
// Before, a copy over 15 minutes old made a normal request wait for the sources too. When BIPAD was slow
// that request ran into the function's 30 s limit, the page got no answer at all, and every tile said
// "Source not reachable right now" although a good copy was sitting in the store.
// A refresh gives up on a source after DEADLINE and returns its last copy, so it always answers in time.
const DEADLINE = Number(process.env.MONITOR_DEADLINE_MS) || 22 * 1000;   // tools/test_feeds.js shortens it
const LOCK = 25;               // seconds one request to a source holds the others back (lib/once.js): longer than DEADLINE

const JSON_UA = { 'User-Agent': 'nepaldisaster.com/1.0', Accept: 'application/json' };
// The NSC site rejects requests that don't look like a browser.
const HTML_UA = {
  'User-Agent': 'Mozilla/5.0 (compatible; nepaldisaster.com/1.0; +https://www.nepaldisaster.com)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9'
};

const SOURCES = {
  rivers: {
    key: 'cache:monitor:rivers:v1',
    name: 'DHM via BIPAD (NDRRMA)',
    async load(now) {
      const r = await fetch(M.BIPAD_RIVER, { headers: JSON_UA, signal: AbortSignal.timeout(25000) });
      if (!r.ok) throw new Error('bipad river ' + r.status);
      return M.parseRivers(((await r.json()) || {}).results, now);
    }
  },
  rain: {
    key: 'cache:monitor:rain:v1',
    name: 'DHM via BIPAD (NDRRMA)',
    async load(now) {
      const r = await fetch(M.BIPAD_RAIN, { headers: JSON_UA, signal: AbortSignal.timeout(25000) });
      if (!r.ok) throw new Error('bipad rain ' + r.status);
      return M.parseRain(((await r.json()) || {}).results, now);
    }
  },
  quakes: {
    key: 'cache:monitor:quakes:v1',
    name: 'National Earthquake Monitoring & Research Centre',
    async load() {
      try {
        const r = await fetch(M.NSC_HOME, { headers: HTML_UA, signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error('nsc ' + r.status);
        const items = M.parseNSC(await r.text());
        if (items.length) return items;
      } catch (_) { /* the Nepal centre is unreachable: use the backup below */ }
      const b = await fetch(M.EMSC_URL, { headers: JSON_UA, signal: AbortSignal.timeout(15000) });
      if (!b.ok) throw new Error('emsc ' + b.status);
      const items = M.parseEMSC(await b.json());
      items.backup = 'EMSC (backup: the Nepal centre cannot be reached)';
      return items;
    }
  }
};

async function getSource(id, now, refresh) {
  const s = SOURCES[id];
  let cached = null;
  try { const c = await cmd(['GET', s.key]); if (c) cached = JSON.parse(c); } catch (_) { /* KV not configured */ }
  if (cached && now - cached.at < TTL * 1000) return cached;
  if (cached && !refresh) return cached;
  const renew = async () => {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('deadline')), DEADLINE); });
    const items = await Promise.race([s.load(now), late]).finally(() => clearTimeout(timer));
    // An empty result from a source that normally has rows is a fault, not an all-clear.
    if (!items.length) throw new Error('empty');
    const fresh = { at: now, source: items.backup || s.name, items };
    if (items.backup) fresh.backup = true;
    try { await cmd(['SET', s.key, JSON.stringify(fresh), 'EX', String(KEEP)]); } catch (_) {}
    return fresh;
  };
  const saved = async () => {
    const j = JSON.parse(await cmd(['GET', s.key]));
    return j && Date.now() - j.at < TTL * 1000 ? j : null;
  };
  try {
    const copy = await once(s.key, LOCK, renew, saved);
    if (!copy) throw new Error('no answer');
    return copy;
  } catch (e) {
    if (cached) return Object.assign({}, cached, { stale: true });
    return { at: null, source: s.name, items: [], error: 'unavailable' };
  }
}

module.exports = async (req, res) => {
  const refresh = req.query && req.query.refresh === '1';
  res.setHeader('Cache-Control', refresh ? 'no-store' : 'public, max-age=0, s-maxage=30, stale-while-revalidate=900');
  const now = Date.now();
  const [rivers, rain, quakes] = await Promise.all(Object.keys(SOURCES).map(id => getSource(id, now, refresh)));
  res.status(200).json({ at: now, rivers, rain, quakes });
};
