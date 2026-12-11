'use strict';
/* GET /api/news  → live Nepal-flood news headlines.
   Fetches Google News RSS server-side (no CORS/UA issues in the browser),
   parses it to clean JSON, and caches the result in KV for 10 minutes so we
   never hammer the upstream feed. Falls back to stale cache, then to [] —
   the site always keeps working, it just shows its built-in bulletins if the
   live feed is unreachable. Nothing here is hand-typed; it's whatever the wire
   is reporting right now. */

const { cmd } = require('../lib/kv');
const { collectOutlets, mergeNews } = require('../lib/outlets');

// Two feeds merged: broad wire coverage + reliable Nepali outlets, so the list
// always carries fresh Nepali reporting alongside the international headlines.
const NEPALI_SITES = [
  'onlinekhabar.com', 'kathmandupost.com', 'ratopati.com',
  'myrepublica.nagariknetwork.com', 'setopati.com', 'ekantipur.com',
  'thehimalayantimes.com', 'nepalnews.com'
];
// Topic scope: any Nepal natural-hazard / weather / emergency story — NOT pinned
// to the 2026 flood, so the list stays current on its own every day. When a new
// event happens it is already covered; in quiet periods it carries preparedness,
// forecast and recovery reporting. Keep the terms broad but hazard-scoped so the
// feed never drifts into unrelated Nepal politics/sport.
const HAZARD =
  '(flood OR flooding OR landslide OR earthquake OR "heavy rain" OR rainfall OR ' +
  'monsoon OR avalanche OR disaster OR NDRRMA OR DHM OR "weather warning" OR ' +
  '"weather forecast" OR "road blocked" OR "highway blocked" OR rescue OR relief)';
const FEEDS = [
  // 1) What is happening NOW — short window, broad hazard/weather terms.
  'https://news.google.com/rss/search?q=' +
    encodeURIComponent('Nepal ' + HAZARD + ' when:3d') + '&hl=en-US&gl=US&ceid=US:en',
  // 2) Fresh reporting from trusted Nepali outlets (7-day window).
  'https://news.google.com/rss/search?q=' +
    encodeURIComponent('Nepal ' + HAZARD + ' when:7d (' + NEPALI_SITES.map(s => 'site:' + s).join(' OR ') + ')') +
    '&hl=en-US&gl=US&ceid=US:en',
  // 3) Backfill so the list is never empty in a calm week (14-day window).
  'https://news.google.com/rss/search?q=' +
    encodeURIComponent('Nepal ' + HAZARD + ' when:14d') + '&hl=en-US&gl=US&ceid=US:en'
];
const CACHE_KEY = 'cache:news:v6';   // v6: items carry img + host (outlets' own feeds merged in)
const TTL = 600;          // serve cached for 10 minutes
const TTL_FAST = 60;      // …but only 1 minute while an emergency is on (?fast=1, sent by the page)
const STALE = 6 * 3600;   // keep a stale copy up to 6h for fallback

function decode(s) {
  return String(s == null ? '' : s)
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function parse(xml) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  return items.map(mm => {
    const b = mm[1];
    const pick = re => { const m = b.match(re); return m ? decode(m[1]) : ''; };
    let title = pick(/<title>([\s\S]*?)<\/title>/);
    const link = pick(/<link>([\s\S]*?)<\/link>/);
    const date = pick(/<pubDate>([\s\S]*?)<\/pubDate>/);
    let source = pick(/<source[^>]*>([\s\S]*?)<\/source>/);
    // Google appends " - Source" to the title; split it off.
    const dash = title.lastIndexOf(' - ');
    if (dash > 0) {
      const tail = title.slice(dash + 3);
      if (!source) source = tail;
      if (title.endsWith(' - ' + source)) title = title.slice(0, dash);
    }
    // Google names the publisher's site in <source url="...">; that is what lets us show its logo.
    let host = ''; try { host = new URL((b.match(/<source[^>]*\burl="([^"]+)"/) || [])[1] || '').hostname.replace(/^www\./, ''); } catch (_) {}
    const ts = date ? Date.parse(date) : 0;
    return { title, source: source || 'News', host, url: link, date, ts: isNaN(ts) ? 0 : ts };
  }).filter(x => x.title && x.url)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 24);
}

async function fetchFeed(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; nepaldisaster.com/1.0)' },
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('rss ' + r.status);
  return parse(await r.text());
}

async function fresh(prev) {
  const results = await Promise.allSettled(FEEDS.map(fetchFeed));
  const google = [];
  results.forEach(r => { if (r.status === 'fulfilled') r.value.forEach(it => google.push(it)); });
  // Outlets' own feeds: real address + picture. A story already looked up is reused from `prev`.
  let own = [];
  try { own = await collectOutlets(prev || [], { lookups: 8, perOutlet: 6 }); } catch (_) {}
  const merged = mergeNews(google, own, 40);
  if (!merged.length) throw new Error('no items');
  return { at: Date.now(), items: merged };
}

module.exports = async (req, res) => {
  // One function serves these feeds (Vercel's free plan caps the site at 12 functions).
  if (req.query && req.query.feed === 'updates') return require('../lib/updates')(req, res);
  // /lite is rewritten here (vercel.json): the plain, script-free page for weak signal. See lib/lite.js.
  if (req.query && req.query.feed === 'lite') return require('../lib/lite')(req, res);
  // /now is rewritten here too: the home card's answer as tiny JSON, shown before the big script loads.
  if (req.query && req.query.feed === 'now') return require('../lib/lite').now(req, res);
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
  // 1) serve a warm cache if it's still fresh (1 minute in an emergency, 10 otherwise)
  const ttl = (req.query && req.query.fast === '1') ? TTL_FAST : TTL;
  if (ttl === TTL_FAST) res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=30');
  let prev = [];
  try {
    const c = await cmd(['GET', CACHE_KEY]);
    if (c) { const j = JSON.parse(c); prev = j.items || []; if (Date.now() - j.at < ttl * 1000) { res.status(200).json(j); return; } }
  } catch (_) { /* KV not configured — just fetch live */ }
  // 2) fetch fresh, cache it
  try {
    const payload = await fresh(prev);
    try { await cmd(['SET', CACHE_KEY, JSON.stringify(payload), 'EX', String(STALE)]); } catch (_) {}
    res.status(200).json(payload);
  } catch (e) {
    // 3) stale cache, then empty (client falls back to built-in bulletins)
    try { const c = await cmd(['GET', CACHE_KEY]); if (c) { res.status(200).json(JSON.parse(c)); return; } } catch (_) {}
    res.status(200).json({ at: Date.now(), items: [], error: 'unavailable' });
  }
};
