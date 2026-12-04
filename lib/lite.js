'use strict';
/* GET /lite (rewritten to /api/news?feed=lite) → the whole situation on one plain page.

   For weak signal and old phones. Built on the server as plain HTML, so the phone gets everything in
   one small response: no scripts, no web fonts, no pictures, no map. One response, well under 30 KB.
   It reads the same server copies the full site uses (district warnings, river and rain stations,
   earthquakes, NDRRMA notices), so it never says anything the full site would not, and it keeps the
   same rules: every figure shows its source and age, and a source that cannot be reached is said to
   be unreachable, never shown as "all clear".

   This lives in lib/ and is served by api/news.js, not by a function of its own: Vercel's free plan
   allows 12 serverless functions and the site already has 12.

   ?lang=ne gives the page in Nepali. The service worker never keeps a copy of it (it holds live
   figures), so an old page is never shown as today's. */

const warnings = require('../api/warnings');
const monitor = require('../api/monitor');
const updates = require('./updates');
let UPD_EN = {};
try { UPD_EN = (require('../assets/updates_en.json').items) || {}; } catch (_) {}

const WAIT = 9000;              // give the sources this long, then render what we have
const NPT = (5 * 60 + 45) * 60000;

/* Call one of the site's own handlers in-process and take its JSON. */
function call(handler, query) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    const res = { setHeader() {}, status() { return res; }, json: finish, end: () => finish(null), send: () => finish(null) };
    setTimeout(() => finish(null), WAIT);
    Promise.resolve().then(() => handler({ query: query || {} }, res)).catch(() => finish(null));
  });
}

const T = {
  en: {
    title: 'Nepal disaster situation: lite page',
    lite: 'Lite page', full: 'Full site with map →', other: 'नेपाली', otherHref: '/lite?lang=ne',
    danger: 'Danger', warning: 'Warning', calm: 'Calm', unknown: 'Unknown',
    'h.danger.riv': n => n === 1 ? '1 river above danger level' : n + ' rivers above danger level',
    'h.danger.dist': n => n === 1 ? 'Critical alert in 1 district' : 'Critical alerts in ' + n + ' districts',
    'h.warn.riv': n => n === 1 ? '1 river above warning level' : n + ' rivers above warning level',
    'h.warn.dist': n => n === 1 ? 'Alert in 1 district' : 'Alerts in ' + n + ' districts',
    'do.danger': 'If you are near these rivers, move to higher ground now and follow local authorities.',
    'do.warn': 'Stay away from riverbanks and keep checking for your area.',
    'h.calm': 'No active disaster warnings',
    'p.calm': (n, h) => 'All ' + n + ' reporting river stations are below their warning level, and DHM has issued no district alerts in the last ' + h + ' hours. Roads in the hills can still close for landslide work.',
    'h.unknown': "We can't confirm the situation right now",
    'p.unknown': "Our live feeds can't be reached. This does not mean all is clear. Check bipadportal.gov.np, or call 100 in an emergency.",
    asof: (t, a) => 'Figures from ' + t + ' Nepal time (' + a + ')',
    old: 'These figures are more than 3 hours old. Treat them with care.',
    ago: m => m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago',
    rivers: 'Rivers above warning level', rivNone: 'None. Every reporting river station is below its warning level.',
    level: (l, d) => 'Level ' + l + ' m, danger mark ' + d + ' m',
    rising: 'rising', falling: 'falling', steady: 'steady',
    dists: 'District alerts', distNone: 'None in the last {h} hours.',
    dcount: (r, n, o) => [r && r + ' river', n && n + ' rain', o && o + ' road'].filter(Boolean).join(', '),
    roads: 'Road closure notices', roadNone: 'No notices. A road can be blocked before a notice is published: call 103.',
    rain: 'Heavy rain', rainLine: (h1, h24) => (h24 != null ? h24 + ' mm in 24 h' : '') + (h1 != null ? (h24 != null ? ', ' : '') + h1 + ' mm in the last hour' : ''),
    quakes: 'Earthquakes, last 3 days', quakeNone: 'None recorded in the last 3 days.',
    mag: m => 'Magnitude ' + m,
    upd: 'Latest from NDRRMA', updNe: '(in Nepali)',
    help: 'Emergency helplines', helpNote: 'Toll-free, 24 hours. If a line is busy, dial 100 or 102.',
    srcUnavail: "Can't be reached right now.",
    src: 'Sources: DHM river and rain stations and district alerts via the BIPAD Portal (NDRRMA), National Earthquake Monitoring and Research Centre, NDRRMA notices.',
    about: 'An independent civic information service, not an official government site. Verify with official sources before acting.',
    lines: [['100', 'Nepal Police', 'Emergency'], ['101', 'Fire brigade', 'Fire and rescue'], ['102', 'Ambulance', 'Medical transport'],
      ['1114', 'Armed Police Force', 'Disaster response'], ['1115', 'Health Helpline', 'Health emergency and information'], ['103', 'Traffic police', 'Road status before you travel']]
  },
  ne: {
    title: 'नेपाल विपद् अवस्था: हल्का पेज',
    lite: 'हल्का पेज', full: 'नक्सासहितको पूरा साइट →', other: 'English', otherHref: '/lite',
    danger: 'खतरा', warning: 'चेतावनी', calm: 'शान्त', unknown: 'अज्ञात',
    'h.danger.riv': n => n + ' नदी खतरा तहमाथि',
    'h.danger.dist': n => n + ' जिल्लामा गम्भीर सूचना',
    'h.warn.riv': n => n + ' नदी चेतावनी तहमाथि',
    'h.warn.dist': n => n + ' जिल्लामा सूचना',
    'do.danger': 'यी नदी नजिक हुनुहुन्छ भने तुरुन्त अग्लो स्थानमा जानुहोस् र स्थानीय निकायको निर्देशन मान्नुहोस्।',
    'do.warn': 'नदी किनारबाट टाढा रहनुहोस् र आफ्नो क्षेत्रको अवस्था हेरिरहनुहोस्।',
    'h.calm': 'कुनै सक्रिय विपद् चेतावनी छैन',
    'p.calm': (n, h) => 'मापन गरिरहेका सबै ' + n + ' नदी केन्द्र चेतावनी तहमुनि छन्, र पछिल्लो ' + h + ' घण्टामा DHM ले कुनै जिल्ला सूचना जारी गरेको छैन। पहाडी सडक पहिरो हटाउने कामका लागि अझै बन्द हुन सक्छन्।',
    'h.unknown': 'अहिले अवस्था पुष्टि गर्न सकिएन',
    'p.unknown': 'हाम्रा प्रत्यक्ष स्रोतमा पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १०० मा फोन गर्नुहोस्।',
    asof: (t, a) => 'नेपाल समय ' + t + ' को तथ्यांक (' + a + ')',
    old: 'यी तथ्यांक ३ घण्टाभन्दा पुराना छन्। सावधानीपूर्वक हेर्नुहोस्।',
    ago: m => m < 1 ? 'भर्खरै' : m < 60 ? m + ' मिनेट अघि' : m < 1440 ? Math.round(m / 60) + ' घण्टा अघि' : Math.round(m / 1440) + ' दिन अघि',
    rivers: 'चेतावनी तहमाथिका नदी', rivNone: 'छैन। मापन गरिरहेका सबै नदी केन्द्र चेतावनी तहमुनि छन्।',
    level: (l, d) => 'सतह ' + l + ' मि., खतरा तह ' + d + ' मि.',
    rising: 'बढ्दै', falling: 'घट्दै', steady: 'स्थिर',
    dists: 'जिल्ला सूचना', distNone: 'पछिल्लो {h} घण्टामा छैन।',
    dcount: (r, n, o) => [r && 'नदी ' + r, n && 'वर्षा ' + n, o && 'सडक ' + o].filter(Boolean).join(', '),
    roads: 'सडक बन्दको सूचना', roadNone: 'कुनै सूचना छैन। सूचना आउनुअघि नै सडक अवरुद्ध हुन सक्छ: १०३ मा फोन गर्नुहोस्।',
    rain: 'भारी वर्षा', rainLine: (h1, h24) => (h24 != null ? '२४ घण्टामा ' + h24 + ' मि.मि.' : '') + (h1 != null ? (h24 != null ? ', ' : '') + 'पछिल्लो घण्टामा ' + h1 + ' मि.मि.' : ''),
    quakes: 'भूकम्प, पछिल्ला ३ दिन', quakeNone: 'पछिल्ला ३ दिनमा कुनै भूकम्प रेकर्ड भएको छैन।',
    mag: m => 'म्याग्निच्युड ' + m,
    upd: 'NDRRMA बाट पछिल्लो', updNe: '',
    help: 'आपत्कालीन हेल्पलाइन', helpNote: 'निःशुल्क, २४ घण्टा। लाइन व्यस्त भए १०० वा १०२ मा फोन गर्नुहोस्।',
    srcUnavail: 'अहिले पुग्न सकिएन।',
    src: 'स्रोत: BIPAD पोर्टल (NDRRMA) मार्फत DHM का नदी र वर्षा केन्द्र तथा जिल्ला सूचना, राष्ट्रिय भूकम्प मापन तथा अनुसन्धान केन्द्र, NDRRMA का सूचना।',
    about: 'स्वतन्त्र नागरिक सूचना सेवा, सरकारी आधिकारिक साइट होइन। कदम चाल्नुअघि आधिकारिक स्रोतसँग रुजु गर्नुहोस्।',
    lines: [['100', 'नेपाल प्रहरी', 'आपत्काल'], ['101', 'दमकल', 'आगलागी र उद्धार'], ['102', 'एम्बुलेन्स', 'चिकित्सा यातायात'],
      ['1114', 'सशस्त्र प्रहरी बल', 'विपद् प्रतिकार्य'], ['1115', 'स्वास्थ्य हेल्पलाइन', 'स्वास्थ्य आपत्काल र जानकारी'], ['103', 'ट्राफिक प्रहरी', 'यात्राअघि सडकको अवस्था']]
  }
};

const DIG = '०१२३४५६७८९';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render(d, lang, now) {
  const L = T[lang] || T.en, ne = lang === 'ne';
  // Nepali digits in Nepali, everywhere but the phone numbers themselves (tel: links keep 0-9).
  const n = v => ne ? String(v).replace(/[0-9]/g, x => DIG[x]) : String(v);
  const hhmm = ms => { const x = new Date(ms + NPT); return n(String(x.getUTCHours()).padStart(2, '0') + ':' + String(x.getUTCMinutes()).padStart(2, '0')); };
  const day = ms => { const x = new Date(ms + NPT); return n(x.getUTCDate() + '/' + (x.getUTCMonth() + 1)); };
  const ago = ms => n(L.ago(Math.max(0, Math.round((now - ms) / 60000))));

  const mon = d.monitor || {}, W = d.warnings && !d.warnings.error ? d.warnings : null;
  const rivSrc = mon.rivers && !mon.rivers.error ? mon.rivers : null;
  const rv = rivSrc ? (rivSrc.items || []).filter(r => !r.old) : null;
  const dRiv = (rv || []).filter(r => r.status === 'danger'), wRiv = (rv || []).filter(r => r.status === 'warning');
  const dCrit = W ? (W.critical || 0) : 0, dCount = W ? (W.count || 0) : 0, hours = W ? (W.window_hours || 24) : 72;

  let level;   // same rule as the home card in assets/app.js (_homeState)
  if (dRiv.length || dCrit) level = 'danger';
  else if (wRiv.length || dCount) level = 'warning';
  else if (rv && rv.length && W) level = 'calm';
  else level = 'unknown';

  let h, p;
  if (level === 'danger') { h = dRiv.length ? L['h.danger.riv'](dRiv.length) : L['h.danger.dist'](dCrit); p = L['do.danger']; }
  else if (level === 'warning') { h = wRiv.length ? L['h.warn.riv'](wRiv.length) : L['h.warn.dist'](dCount); p = L['do.warn']; }
  else if (level === 'calm') { h = L['h.calm']; p = L['p.calm'](rv.length, hours); }
  else { h = L['h.unknown']; p = L['p.unknown']; }
  h = ne ? n(h) : h; p = ne ? n(p) : p;

  const ats = [rivSrc && rivSrc.at, W && W.at].filter(Boolean);
  const at = ats.length ? Math.min.apply(null, ats) : 0;
  const unreach = '<p class="m">' + esc(L.srcUnavail) + '</p>';

  // Rivers above warning, worst first
  const riv = dRiv.concat(wRiv).slice(0, 15).map(r => '<li><b>' + esc(r.name) + '</b> <span class="b b-' + r.status + '">' + esc(L[r.status]) + '</span>' +
    (r.trend ? ' ' + esc(L[r.trend] || '') : '') +
    (r.level != null && r.danger != null ? '<br><span class="m">' + esc(n(L.level(r.level, r.danger))) + '</span>' : '') + '</li>').join('');
  const rivHtml = !rivSrc ? unreach : riv ? '<ul>' + riv + '</ul>' : '<p>' + esc(L.rivNone) + '</p>';

  // District alerts
  const dl = W ? (W.districts || []).slice(0, 20).map(x => '<li><b>' + esc(ne && x.ne ? x.ne : x.name) + '</b> ' +
    '<span class="b b-' + (x.crit ? 'danger' : 'warning') + '">' + esc(x.crit ? L.danger : L.warning) + '</span><br><span class="m">' +
    esc(n(L.dcount(x.river, x.rain, x.road))) + '</span></li>').join('') : '';
  const distHtml = !W ? unreach : dl ? '<ul>' + dl + '</ul>' : '<p>' + esc(n(L.distNone.replace('{h}', hours))) + '</p>';

  // Roads
  const rd = W ? (W.roads || []).slice(0, 10).map(x => '<li><b>' + esc(x.place || x.station) + ', ' + esc(x.district) + '</b>' +
    (x.reason ? '<br><span class="m">' + esc(x.reason.slice(0, 160)) + '</span>' : '') + '</li>').join('') : '';
  const roadHtml = !W ? unreach : rd ? '<ul>' + rd + '</ul>' : '<p>' + esc(n(L.roadNone)) + '</p>';

  // Heavy rain (only shown when a station is over its mark)
  const rainSrc = mon.rain && !mon.rain.error ? mon.rain : null;
  const wet = rainSrc ? (rainSrc.items || []).filter(r => !r.old && (r.status === 'danger' || r.status === 'warning'))
    .sort((a, b) => (b.status === 'danger') - (a.status === 'danger') || (b.h24 || 0) - (a.h24 || 0)).slice(0, 10) : [];
  const rainHtml = wet.length ? '<h2>' + esc(L.rain) + '</h2><ul>' + wet.map(r => '<li><b>' + esc(r.name) + '</b> <span class="b b-' + r.status + '">' +
    esc(L[r.status]) + '</span><br><span class="m">' + esc(n(L.rainLine(r.h1, r.h24))) + '</span></li>').join('') + '</ul>' : '';

  // Earthquakes in the last 3 days
  const qSrc = mon.quakes && !mon.quakes.error ? mon.quakes : null;
  const qs = qSrc ? (qSrc.items || []).filter(q => q.t && now - q.t < 3 * 864e5).slice(0, 6) : [];
  const qHtml = !qSrc ? unreach : qs.length ? '<ul>' + qs.map(q => '<li><b>' + esc(n(L.mag(q.mag))) + '</b>, ' + esc(q.place) +
    '<br><span class="m">' + day(q.t) + ' ' + hhmm(q.t) + ' (' + ago(q.t) + ')</span></li>').join('') + '</ul>' : '<p>' + esc(L.quakeNone) + '</p>';

  // Newest NDRRMA notices (English wording only from the reviewed list; otherwise the Nepali title, labelled)
  const ui = (d.updates && d.updates.items) || [];
  const uHtml = ui.slice(0, 3).map(it => {
    const en = UPD_EN[it.id] || Object.values(UPD_EN).find(e => e && e.match && String(it.title_ne || '').includes(e.match));
    const t = ne ? it.title_ne : (en && en.title) || it.title_en || it.title_ne;
    const neOnly = !ne && !(en && en.title) && !it.title_en;
    const url = /^https:\/\/ndrrma\.gov\.np\//.test(it.url || '') ? it.url : '';
    return '<li>' + (url ? '<a href="' + esc(url) + '">' + esc(t) + ' ↗</a>' : esc(t)) + (neOnly ? ' <span class="m">' + esc(L.updNe) + '</span>' : '') +
      (it.date ? '<br><span class="m">' + esc(n(it.date)) + '</span>' : '') + '</li>';
  }).join('');

  const help = L.lines.map(x => '<li><a href="tel:' + x[0] + '"><b>' + esc(n(x[0])) + '</b></a> ' + esc(x[1]) + ' <span class="m">' + esc(x[2]) + '</span></li>').join('');

  return '<!doctype html><html lang="' + (ne ? 'ne' : 'en') + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(L.title) + '</title>' +
    '<meta name="description" content="' + esc(h) + '"><link rel="canonical" href="https://nepaldisaster.com/lite' + (ne ? '?lang=ne' : '') + '">' +
    '<style>' +
    ':root{--paper:#F4F5F7;--paper-2:#FFFFFF;--ink:#0E1218;--muted:#5F6874;--rule:#E3E6EB;--accent:#C8102E;' +
    '--sev-crit:#B42318;--sev-warn:#93370D;--sev-safe:#067647;--b-bg:#FFFFFF}' +
    '@media(prefers-color-scheme:dark){:root{--paper:#0E1218;--paper-2:#161B22;--ink:#E8EAED;--muted:#A3ABB5;--rule:#2A313B;' +
    '--accent:#FF6B81;--sev-crit:#FF8A80;--sev-warn:#FDB022;--sev-safe:#47CD89;--b-bg:#161B22}}' +
    'body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Devanagari",sans-serif}' +
    'main{max-width:40rem;margin:0 auto;padding:12px 16px 32px}a{color:var(--accent)}' +
    'header{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--rule)}' +
    'header b{font-weight:500}h1{font-size:1.25rem;font-weight:500;line-height:1.35;margin:12px 0 4px}' +
    'h2{font-size:1rem;font-weight:500;margin:24px 0 4px;padding-top:12px;border-top:1px solid var(--rule)}' +
    'b{font-weight:500}p{margin:4px 0}ul{list-style:none;margin:0;padding:0}li{padding:8px 0;border-bottom:1px solid var(--rule)}' +
    'li:last-child{border-bottom:0}.m{color:var(--muted);font-size:.875rem}.now{background:var(--paper-2);border:1px solid var(--rule);border-radius:12px;padding:12px 16px;margin-top:12px}' +
    '.b{display:inline-block;font-size:.75rem;font-weight:500;border:1px solid currentColor;border-radius:999px;padding:0 8px;background:var(--b-bg)}' +
    '.b-danger{color:var(--sev-crit)}.b-warning{color:var(--sev-warn)}.b-calm{color:var(--sev-safe)}.b-unknown{color:var(--muted)}' +
    '.help a{display:inline-block;min-width:3.5rem;padding:4px 0;text-decoration:none}footer{margin-top:24px;padding-top:12px;border-top:1px solid var(--rule)}' +
    '</style></head><body><main>' +
    '<header><span><b>NepalDisaster.com</b> <span class="m">' + esc(L.lite) + '</span></span>' +
    '<a href="' + L.otherHref + '" lang="' + (ne ? 'en' : 'ne') + '">' + esc(L.other) + '</a></header>' +
    '<div class="now"><span class="b b-' + level + '">' + esc(L[level]) + '</span><h1>' + esc(h) + '</h1><p>' + esc(p) + '</p>' +
    (at ? '<p class="m">' + esc(L.asof(day(at) + ' ' + hhmm(at), ago(at))) + '</p>' + (now - at > 3 * 3600e3 ? '<p><b>' + esc(L.old) + '</b></p>' : '') : '') +
    '</div>' +
    '<h2>' + esc(L.rivers) + '</h2>' + rivHtml +
    '<h2>' + esc(L.dists) + '</h2>' + distHtml +
    '<h2>' + esc(L.roads) + '</h2>' + roadHtml +
    rainHtml +
    '<h2>' + esc(L.quakes) + '</h2>' + qHtml +
    (uHtml ? '<h2>' + esc(L.upd) + '</h2><ul>' + uHtml + '</ul>' : '') +
    '<h2 id="help">' + esc(L.help) + '</h2><ul class="help">' + help + '</ul><p class="m">' + esc(L.helpNote) + '</p>' +
    '<footer><p><a href="/' + (ne ? '?lang=ne' : '') + '">' + esc(L.full) + '</a></p><p class="m">' + esc(L.src) + '</p><p class="m">' + esc(L.about) + '</p></footer>' +
    '</main></body></html>';
}

async function handler(req, res) {
  const lang = req.query && req.query.lang === 'ne' ? 'ne' : 'en';
  const [w, m, u] = await Promise.all([call(warnings), call(monitor), call(updates)]);
  const html = render({ warnings: w, monitor: m, updates: u }, lang, Date.now());
  // The CDN keeps a copy for 30 s and serves it while it builds the next one, so a phone never waits on the
  // government sources. Browsers keep none, so an old page is never shown as today's.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'index, follow');
  res.setHeader('Content-Language', lang);
  res.status(200).send(html);
}

module.exports = handler;
module.exports.render = render;
