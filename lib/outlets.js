'use strict';
/* lib/outlets.js — hazard stories straight from the outlets' own public RSS feeds.

   Why: the Google News feed gives redirect links and no pictures. Each outlet's
   own feed gives the real article address, usually the date, and sometimes a
   picture. For the rest, the picture is the page's own social-preview image
   (og:image), read from the <head> the same way a chat app builds a link preview.

   Everything is best effort and never throws: an outlet that is down or has
   changed its feed is skipped, and a story with no picture keeps its outlet's
   logo on the card. */

const UA = 'Mozilla/5.0 (compatible; nepaldisaster.com/1.0; +https://nepaldisaster.com)';

// Nepali outlets are already about Nepal; world outlets must name Nepal.
const OUTLETS = [
  { name: 'The Kathmandu Post', host: 'kathmandupost.com',      url: 'https://kathmandupost.com/rss',                         world: false },
  { name: 'Onlinekhabar English', host: 'english.onlinekhabar.com', url: 'https://english.onlinekhabar.com/feed',            world: false },
  { name: 'The Rising Nepal',   host: 'risingnepaldaily.com',   url: 'https://risingnepaldaily.com/rss',                      world: false },
  { name: 'The Himalayan Times', host: 'thehimalayantimes.com', url: 'https://thehimalayantimes.com/rssFeed/15',           world: false },
  { name: 'Ratopati English',  host: 'english.ratopati.com',   url: 'https://english.ratopati.com/feed',                     world: false },
  { name: 'Nepali Times',      host: 'nepalitimes.com',        url: 'https://www.nepalitimes.com/feed',                      world: false },
  { name: 'UN News',           host: 'news.un.org',            url: 'https://news.un.org/feed/subscribe/en/news/region/asia-pacific/feed/rss.xml', world: true },
  { name: 'DW',                host: 'dw.com',                 url: 'https://rss.dw.com/rdf/rss-en-asia',                    world: true },
  { name: 'CNA',               host: 'channelnewsasia.com',    url: 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511', world: true },
  { name: 'The Hindu',         host: 'thehindu.com',           url: 'https://www.thehindu.com/news/international/feeder/default.rss', world: true },
  { name: 'BBC News',           host: 'bbc.com',                url: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml',      world: true },
  { name: 'Al Jazeera',         host: 'aljazeera.com',          url: 'https://www.aljazeera.com/xml/rss/all.xml',             world: true },
  { name: 'CNN',                host: 'cnn.com',                url: 'http://rss.cnn.com/rss/edition_asia.rss',               world: true }
];
const NEPAL = /\bnepal(i|is|ese|s)?\b|kathmandu|himalay|everest/i;
/* A Google headline is kept only if it is about Nepal: the headline says so, or it comes from a Nepali
   outlet. (Google matches words anywhere in an article, so a landslide in California can slip in.) */
const NEPALI_OUTLET = /nepal|kathmandu|himalay|khabar|republica|setopati|ratopati|ekantipur|gorkhapatra|nagarik|annapurna|bipad|ndrrma|dhm\.gov\.np/i;
const isNepalStory = it => NEPAL.test(String(it.title || '')) || NEPALI_OUTLET.test(String(it.source || '') + ' ' + String(it.host || ''));
/* What the ticker is for: Nepal weather, disaster, infrastructure and relief. Three checks keep the rest out.
   1. A story from a world or sports page of a Nepali outlet is not a Nepal story unless its headline names Nepal
      (the Kathmandu Post files Sri Lanka's cyclone and the MH370 search under /world/).
   2. A headline that names another country and nothing in Nepal is about that country
      ("Paraguay storm kills 11", "UK to supply Storm Shadow missiles to Ukraine").
   3. War, crime, politics and sport are out even when a hazard word appears ("Storm Shadow missiles",
      "death toll from attacks"). */
const WORLD_PAGE = /\/(world|international|global|sports?|entertainment|lifestyle|opinion\/world)\//i;
const FOREIGN = /\b(sri lanka\w*|pakistan\w*|bangladesh\w*|bhutan\w*|myanmar|afghan\w*|ukrain\w*|russia\w*|britain|british|\buk\b|england|scotland|ireland|europe\w*|united states|america\w*|california|texas|florida|new york|canada|canadian|mexic\w*|brazil\w*|argentin\w*|paraguay\w*|peru\w*|chile\w*|colombia\w*|venezuela\w*|nigeria\w*|kenya\w*|sudan\w*|congo\w*|ethiopia\w*|somalia\w*|egypt\w*|israel\w*|gaza|palestin\w*|iran\w*|iraq\w*|syria\w*|lebanon|beirut|hezbollah|yemen\w*|saudi|turkey|türkiye|japan\w*|korea\w*|taiwan\w*|philippin\w*|filipino|indonesia\w*|malaysia\w*|thailand|vietnam\w*|cambodia\w*|australia\w*|new zealand|ecuador\w*|bolivia\w*|cuba\w*|haiti\w*|guatemala\w*|honduras|jamaica\w*|south africa\w*|mozambique|malawi|zimbabwe|zambia|tanzania|uganda|rwanda|ghana|cameroon|libya\w*|morocc\w*|algeria\w*|maldives|mongolia\w*|kazakh\w*|uzbek\w*|tajik\w*|kyrgyz\w*|singapore|laos|fiji|papua|portugal|portuguese|netherlands|dutch|belgium|switzerland|swiss|austria\w*|poland|polish|romania\w*|sweden|swedish|norway|norwegian|denmark|finland|iceland|france|french|germany|german|italy|italian|spain|spanish|greece|greek|mh370|hong kong|beijing|delhi|mumbai|kolkata|uttarakhand|himachal|sikkim|assam|kerala|bihar|uttar pradesh)\b/i;
const OFF_TOPIC = /\b(missiles?|weapons?|warplanes?|militants?|gunmen|terror\w*|shooting|bomb\w*|ceasefire|airstrikes?|attacks? (?:in|on|by)|election\w*|ballot|cricket|football|world cup|stock market|share market|box office)\b/i;
/* Something in Nepal named in the headline: the country, its districts, or the rivers and regions the
   outlets write about. Used only to keep a story that also names another country (India's aid to Nepal). */
let NEPAL_PLACE = null;
function nepalPlace() {
  if (NEPAL_PLACE) return NEPAL_PLACE;
  let names = [];
  try { names = require('./places').DISTRICTS.map(d => d.en.toLowerCase().replace(/[^a-z ]/g, '')).filter(n => n.length > 3); } catch (_) {}
  const extra = ['koshi', 'bhote ?koshi', 'karnali', 'gandaki', 'bagmati', 'narayani', 'rapti', 'mahakali', 'marsyangdi', 'trishuli',
    'melamchi', 'tarai', 'terai', 'madhesh', 'sudurpaschim', 'lumbini', 'pokhara', 'biratnagar', 'devighat', 'muglin', 'narayangadh',
    'rasuwagadhi', 'bipad', 'ndrrma', 'dhm'];
  NEPAL_PLACE = new RegExp('\\b(' + names.concat(extra).join('|') + ')\\b', 'i');
  return NEPAL_PLACE;
}
const namesNepal = t => NEPAL.test(t) || nepalPlace().test(t);
function onTopic(it) {
  const title = String(it.title || '');
  if (OFF_TOPIC.test(title)) return false;
  if (WORLD_PAGE.test(String(it.url || '')) && !NEPAL.test(title)) return false;
  if (FOREIGN.test(title) && !namesNepal(title)) return false;
  return true;
}
const HAZARD = /(deluge|flood|landslide|earthquake|quake|tremor|heavy rain|rainfall|monsoon|avalanche|disaster|ndrrma|\bdhm\b|weather|forecast|highway (?:blocked|closed)|road (?:blocked|closed)|rescue|relief|missing|death toll|storm|snowfall|cold wave|heatwave|glacier|drought|evacuat|inundat|swept away|bhotekoshi|budhi gandaki)/i;
const BAD_IMG = /(^data:|logo|favicon|sprite|placeholder|default[-_]?(image|og|share)|blank|1x1|spacer|avatar)/i;

const decode = s => String(s == null ? '' : s)
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#0?38;|&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

function parseFeed(xml, outlet) {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(m => {
    const b = m[1];
    const pick = re => { const x = b.match(re); return x ? decode(x[1]) : ''; };
    const title = pick(/<title[^>]*>([\s\S]*?)<\/title>/);
    const url = pick(/<link[^>]*>([\s\S]*?)<\/link>/) || (b.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const desc = pick(/<description[^>]*>([\s\S]*?)<\/description>/).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    let date = pick(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/) || pick(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/);
    let ts = date ? Date.parse(date) : NaN;
    if (isNaN(ts)) {                       // Kathmandu Post gives no date: it is in the address (/2026/12/03/)
      const d = url.match(/\/(20\d\d)\/(\d\d)\/(\d\d)\//);
      ts = d ? Date.UTC(+d[1], +d[2] - 1, +d[3], 6) : 0;
      date = ts ? new Date(ts).toUTCString() : '';
    }
    // a picture, when the feed carries one (largest media:thumbnail/content, or an enclosure)
    const imgs = [...b.matchAll(/<(?:media:thumbnail|media:content|enclosure)\b[^>]*?url="([^"]+)"[^>]*>/g)].map(x => decode(x[1]));
    let img = imgs.reverse().find(u => /^https:\/\//.test(u) && !BAD_IMG.test(u) && /\.(jpe?g|png|webp)|image/i.test(u)) || '';
    // BBC thumbnails are 240 px wide: ask for a bigger one
    img = img.replace(/\/standard\/240\//, '/standard/660/').replace(/\/ace\/standard\/\d+\//, '/ace/standard/660/');
    return { title, source: outlet.name, host: outlet.host, url, date, ts, desc, img };
  }).filter(x => x.title && /^https?:\/\//.test(x.url));
}

// The headline must name the hazard (a passing mention in the summary is not enough).
// World outlets must also name Nepal, in the headline or the summary.
const relevant = (it, outlet) =>
  HAZARD.test(it.title) && onTopic(it) && (!outlet.world || NEPAL.test(it.title + ' ' + it.desc));

async function fetchOutlet(o) {
  const r = await fetch(o.url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(o.name + ' ' + r.status);
  return parseFeed(await r.text(), o).filter(it => relevant(it, o));
}

/* The page's preview image and its site icon, from the <head>. */
async function pageMeta(url) {
  const out = { img: '', icon: '' };
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
    if (!r.ok) return out;
    const reader = r.body.getReader(); let html = '', n = 0;
    while (n < 250000) {
      const { done, value } = await reader.read(); if (done) break;
      html += Buffer.from(value).toString('utf8'); n += value.length;
      if (/<\/head>/i.test(html)) break;
    }
    try { reader.cancel(); } catch (_) {}
    const abs = u => { try { return new URL(decode(u), r.url).href; } catch (_) { return ''; } };
    const metas = html.match(/<meta\b[^>]*>/gi) || [];
    for (const name of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
      for (const m of metas) {
        const key = (m.match(/\b(?:property|name)=["']([^"']+)["']/i) || [])[1];
        const c = (m.match(/\bcontent=["']([^"']+)["']/i) || [])[1];
        if (key && key.toLowerCase() === name && c) { const u = abs(c); if (/^https:\/\//.test(u) && !BAD_IMG.test(u)) { out.img = u; break; } }
      }
      if (out.img) break;
    }
    const links = html.match(/<link\b[^>]*>/gi) || [];
    const rank = l => /apple-touch-icon/i.test(l) ? 0 : /rel=["'](?:shortcut )?icon["']/i.test(l) ? 1 : 9;
    const best = links.filter(l => rank(l) < 9).sort((a, b) => rank(a) - rank(b))[0];
    if (best) { const h = (best.match(/\bhref=["']([^"']+)["']/i) || [])[1]; if (h) out.icon = abs(h); }
  } catch (_) { /* leave empty */ }
  return out;
}

/* All outlets, merged, newest first. `known` = items from the previous snapshot,
   so a story already looked up is not fetched again. */
async function collectOutlets(known, opts) {
  const o = Object.assign({ perOutlet: 6, lookups: 24, pool: 4 }, opts);
  const prev = new Map((known || []).map(x => [x.url, x]));
  const lists = await Promise.allSettled(OUTLETS.map(fetchOutlet));
  let items = [];
  lists.forEach(l => { if (l.status === 'fulfilled') items = items.concat(l.value.sort((a, b) => b.ts - a.ts).slice(0, o.perOutlet)); });
  items.sort((a, b) => b.ts - a.ts);
  const todo = [];
  items.forEach(it => {
    const p = prev.get(it.url);
    if (!it.img && p && p.img) it.img = p.img;
    if (!it.img && !(p && p.tried)) todo.push(it);
    it.tried = true;
  });
  let i = 0;
  const work = async () => { while (i < todo.length && i < o.lookups) { const it = todo[i++]; it.img = (await pageMeta(it.url)).img; } };
  await Promise.all(Array.from({ length: o.pool }, work));
  items.forEach(it => { delete it.desc; });
  return items;
}

/* Outlets Google News names but we do not read directly: name -> site, so their
   card can still carry the right logo. */
const NAME_HOST = {
  'the guardian': 'theguardian.com', 'cnn': 'cnn.com', 'bbc news': 'bbc.com', 'bbc': 'bbc.com',
  'al jazeera': 'aljazeera.com', 'reuters': 'reuters.com', 'associated press': 'apnews.com', 'ap news': 'apnews.com',
  'the himalayan times': 'thehimalayantimes.com', 'republica': 'myrepublica.nagariknetwork.com',
  'my republica': 'myrepublica.nagariknetwork.com', 'the kathmandu post': 'kathmandupost.com',
  'onlinekhabar': 'onlinekhabar.com', 'onlinekhabar english': 'english.onlinekhabar.com',
  'setopati': 'setopati.com', 'ratopati': 'ratopati.com', 'ekantipur': 'ekantipur.com',
  'nepali times': 'nepalitimes.com', 'the rising nepal': 'risingnepaldaily.com', 'rising nepal daily': 'risingnepaldaily.com',
  'nepal news': 'nepalnews.com', 'new york times': 'nytimes.com', 'the new york times': 'nytimes.com',
  'the washington post': 'washingtonpost.com', 'dw': 'dw.com', 'dw.com': 'dw.com', 'france 24': 'france24.com',
  'the hindu': 'thehindu.com', 'hindustan times': 'hindustantimes.com', 'times of india': 'timesofindia.indiatimes.com',
  'the times of india': 'timesofindia.indiatimes.com', 'ndtv': 'ndtv.com', 'un news': 'news.un.org',
  'reliefweb': 'reliefweb.int', 'xinhua': 'xinhuanet.com', 'nbc news': 'nbcnews.com', 'sky news': 'news.sky.com'
};

/* Google items first get a site (when the name is known), then outlet items are
   merged over them. A story both carry is kept once, from the outlet's own feed,
   because that copy has the real address and the picture. */
const keyOf = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3).slice(0, 8).join(' ');
function mergeNews(google, outlets, cap) {
  cap = cap || 40;
  const seen = new Set(), own = [], rest = [];
  outlets.forEach(it => { const k = keyOf(it.title); if (k && !seen.has(k)) { seen.add(k); own.push(it); } });
  google.filter(it => isNepalStory(it) && onTopic(it)).forEach(it => {
    if (!it.host) it.host = NAME_HOST[String(it.source || '').toLowerCase()] || '';
    const k = keyOf(it.title); if (k && !seen.has(k)) { seen.add(k); rest.push(it); }
  });
  // every story with a real address and picture is kept; Google headlines fill what is left
  const room = Math.max(0, cap - own.length);
  return own.concat(rest.sort((a, b) => b.ts - a.ts).slice(0, room)).sort((a, b) => b.ts - a.ts);
}

/* Save each outlet's site icon once, as assets/logos/<host>.<ext>. Returns the
   hosts that are new. Missing icons are not an error: the card shows a letter. */
async function saveLogos(hosts, dir) {
  const fs = require('fs'), path = require('path');
  fs.mkdirSync(dir, { recursive: true });
  const made = [];
  for (const h of hosts) {
    if (!h || fs.readdirSync(dir).some(f => f.replace(/\.[a-z]+$/, '') === h)) continue;
    try {
      let icon = ''; try { icon = (await pageMeta('https://' + h + '/')).icon; } catch (_) {}
      // the page's own icon first, then the usual places; the first one that is a real image wins
      for (const src of [icon, 'https://' + h + '/apple-touch-icon.png', 'https://' + h + '/favicon.ico', 'https://www.' + h + '/favicon.ico'].filter(Boolean)) {
        try {
          const r = await fetch(src, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
          if (!r.ok) continue;
          const type = (r.headers.get('content-type') || '').split(';')[0];
          const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'image/webp': 'webp' }[type];
          const buf = Buffer.from(await r.arrayBuffer());
          if (!ext || buf.length < 100 || buf.length > 120000) continue;
          fs.writeFileSync(path.join(dir, h + '.' + ext), buf); made.push(h); break;
        } catch (_) { /* try the next place */ }
      }
    } catch (_) { /* no logo for this one */ }
  }
  // index.json: site -> logo file, for the page to look up
  const idx = {};
  fs.readdirSync(dir).filter(f => f !== 'index.json').forEach(f => { idx[f.replace(/\.[a-z]+$/, '')] = f; });
  const next = JSON.stringify(idx, null, 2) + '\n';
  let prev = ''; try { prev = fs.readFileSync(path.join(dir, 'index.json'), 'utf8'); } catch (_) {}
  if (prev !== next) { fs.writeFileSync(path.join(dir, 'index.json'), next); if (!made.length) made.push('(index)'); }
  return made;
}

module.exports = { OUTLETS, NAME_HOST, isNepalStory, onTopic, relevant, collectOutlets, mergeNews, saveLogos, pageMeta };
