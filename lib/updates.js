'use strict';
/* GET /api/news?feed=updates → the latest OFFICIAL notices from NDRRMA.

   This lives in lib/ and is served by api/news.js, not by a function of its own:
   Vercel's free plan allows 12 serverless functions and the site already has 12.

   Three public NDRRMA feeds, each cached on its own so one slow or failing
   source never blanks the others:
     press    ndrrma.gov.np/api/v1/pressnotenews/newsinfo/   press notes (Nepali)
     bulletin ndrrma.gov.np/api/v1/bulletin/bulletins/       the daily disaster bulletin (PDF)
     notice   ndrrma.gov.np/api/v1/website/popup/            the notice pinned on NDRRMA's homepage

   Nothing here is translated or reworded. Titles are NDRRMA's own. English
   wording comes from the reviewed list in assets/updates_en.json, applied in
   the browser, so a machine translation never reaches a notice about the dead.
   A failing source falls back to its last good copy with its original time, so
   the page can say "last heard from NDRRMA X ago" instead of showing a gap. */

const crypto = require('crypto');
const { cmd } = require('./kv');

const BASE = 'https://ndrrma.gov.np/api/v1/';
const HOST = 'https://ndrrma.gov.np/';
const TTL = 600;                    // look again at most every 10 minutes
const STALE = 7 * 24 * 3600;        // keep a last good copy for a week
const CACHE_KEY = 'cache:updates:v1';

const SOURCES = {
  press: { path: 'pressnotenews/newsinfo/?omit=description,description_ne&limit=8', kind: 'press' },
  bulletin: { path: 'bulletin/bulletins/?limit=3&omit=description,description_ne,summary,summary_ne', kind: 'bulletin' },
  notice: { path: 'website/popup/', kind: 'notice' }
};

function clean(s, max) {
  return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 300);
}
/* Only ever link to NDRRMA's own host. */
function ndrrmaUrl(u) {
  try { const x = new URL(String(u || ''), HOST); return x.protocol === 'https:' && x.hostname === 'ndrrma.gov.np' ? x.href : ''; } catch (_) { return ''; }
}
function isoDate(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : '';
}

async function pull(path) {
  const r = await fetch(BASE + path, {
    headers: { 'User-Agent': 'nepaldisaster.com/1.0 (+https://nepaldisaster.com)', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('ndrrma ' + r.status);
  return r.json();
}

function press(j) {
  return ((j && j.results) || []).map(x => ({
    id: 'press-' + x.id, kind: 'press', date: isoDate(x.date),
    title_ne: clean(x.title_ne || x.title), summary_ne: clean(x.summary_ne || x.summary, 400),
    url: 'https://ndrrma.gov.np/np/news/' + encodeURIComponent(String(x.id).replace(/[^0-9]/g, ''))
  })).filter(x => x.date && x.title_ne);
}
function bulletin(j) {
  return ((j && j.results) || []).map(x => ({
    id: 'bulletin-' + x.id, kind: 'bulletin', date: isoDate(x.date),
    title_en: clean(x.title), title_ne: clean(x.title_ne), url: ndrrmaUrl(x.pdffile)
  })).filter(x => x.date && x.title_ne);
}
function notice(j) {
  const r = Array.isArray(j) ? j[0] : (j && j.results ? j.results[0] : j);
  if (!r || !(r.title_ne || r.title)) return [];
  const pdf = ndrrmaUrl(r.pdf);
  // Keyed on the title, not the file: NDRRMA has re-uploaded this notice under a new
  // PDF name with the same title, and that must not look like a new notice.
  const key = crypto.createHash('sha1').update(clean(r.title_ne || r.title, 300)).digest('hex').slice(0, 10);
  return [{ id: 'notice-' + key, kind: 'notice', date: '', title_ne: clean(r.title_ne || r.title), url: pdf || ndrrmaUrl(r.link) }];
}
const PARSE = { press, bulletin, notice };

async function build(prev) {
  const now = Date.now();
  const out = { at: now, sources: {}, items: [] };
  await Promise.all(Object.entries(SOURCES).map(async ([name, s]) => {
    try {
      const items = PARSE[name](await pull(s.path));
      out.sources[name] = { ok: true, at: now };
      out.items.push(...items);
    } catch (_) {
      const old = prev && prev.sources && prev.sources[name];
      out.sources[name] = { ok: false, at: old ? old.at : 0 };
      if (prev && prev.items) out.items.push(...prev.items.filter(i => i.kind === s.kind));
    }
  }));
  // A notice has no date of its own. Remember when we first saw it, so the page
  // can say "first seen here" rather than inventing a publication date.
  const seen = prev && prev.firstSeen ? prev.firstSeen : {};
  out.firstSeen = {};
  for (const i of out.items) {
    if (i.kind !== 'notice') continue;
    out.firstSeen[i.id] = seen[i.id] || now;
    i.seen = out.firstSeen[i.id];
  }
  out.items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
  let prev = null;
  try {
    const c = await cmd(['GET', CACHE_KEY]);
    if (c) { prev = JSON.parse(c); if (Date.now() - prev.at < TTL * 1000) { res.status(200).json(prev); return; } }
  } catch (_) {}
  try {
    const payload = await build(prev);
    const anyOk = Object.values(payload.sources).some(s => s.ok);
    if (anyOk) { try { await cmd(['SET', CACHE_KEY, JSON.stringify(payload), 'EX', String(STALE)]); } catch (_) {} }
    res.status(200).json(payload);
  } catch (_) {
    if (prev) { res.status(200).json(prev); return; }
    res.status(200).json({ at: Date.now(), sources: {}, items: [], error: 'unavailable' });
  }
};
