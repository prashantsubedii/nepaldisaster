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

   ?d=<district> narrows the page to one district: its river stations and the ones upstream, its
   alerts, road notices and heavy rain, worked out the same way as the home page's district card.
   The district comes from a plain <select> in a form, so it works with no scripts; the address can
   be bookmarked to open the same district next time.

   ?lang=ne gives the page in Nepali. The service worker never keeps a copy of it (it holds live
   figures), so an old page is never shown as today's. */

const warnings = require('../api/warnings');
const monitor = require('../api/monitor');
const updates = require('./updates');
const P = require('./places');
const RIV = require('../assets/river-net.js');
const MAP = require('../assets/geo/nepal-map.json');
let UPD_EN = {};
try { UPD_EN = (require('../assets/updates_en.json').items) || {}; } catch (_) {}

const WAIT = 9000;              // give the sources this long, then render what we have
const NPT = (5 * 60 + 45) * 60000;
const RIV_MAX = 3 * 3600e3, WARN_MAX = 2 * 3600e3;   // older than this is never read as calm: same as FEED_MAX in assets/app.js
const UP_KM = 120, NEAR_KM = 40;  // same as the home page's district card (assets/app.js, DC_UP_KM / DC_NEAR_KM)

/* District outlines from the map file the site already ships, keyed like lib/places.js. */
const FEAT = new Map(((MAP.districts && MAP.districts.features) || [])
  .filter(f => f.properties && f.properties.n).map(f => [P.key(f.properties.n), f]));
const rings = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
/* Even-odd test over every ring, so holes count as outside. */
function inside(f, lat, lng) {
  let c = false;
  rings(f.geometry).forEach(poly => poly.forEach(ring => {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
    }
  }));
  return c;
}
function km(a, b, c, d) { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; }
const RANK = { danger: 3, warning: 2, normal: 1, unknown: 0 };
const sameDist = (name, k) => { const x = P.findDistrict(name); return !!x && x.key === k; };

/* Everything the page says about one district. Same rules as _dcData in assets/app.js: stations in the
   district; "upstream" = on the same river as one of them or on a river that flows into it
   (assets/river-net.js), further north, within 120 km (an estimate, and the page says so); a district with no station of its own gets the stations within 40 km, labelled as nearby. */
function districtData(f, rivers, rain, W) {
  const p = f.properties, lp = p.lp || [0, 0], k = P.key(p.n);
  const rv = (rivers || []).filter(r => isFinite(r.lat) && isFinite(r.lng));
  const dist = r => km(lp[0], lp[1], r.lat, r.lng);
  const own = rv.filter(r => inside(f, r.lat, r.lng)), ownIds = new Set(own.map(r => r.id));
  const onRiver = RIV.upstreamOf(own);
  const south = own.length ? Math.min.apply(null, own.map(r => r.lat)) : lp[0];
  const up = own.length ? rv.filter(r => !ownIds.has(r.id) && onRiver(r) && r.lat > south && dist(r) <= UP_KM) : [];
  const near = own.length ? [] : rv.filter(r => dist(r) <= NEAR_KM);
  const tag = (a, w) => a.map(r => Object.assign({ where: w }, r));
  const stations = tag(own, 'in').concat(tag(up, 'up'), tag(near, 'near'))
    .sort((a, b) => (RANK[b.status] || 0) - (RANK[a.status] || 0) || dist(a) - dist(b));
  const wet = (rain || []).filter(r => isFinite(r.lat) && isFinite(r.lng) && (r.status === 'danger' || r.status === 'warning') && inside(f, r.lat, r.lng));
  const wd = W ? (W.districts || []).find(x => sameDist(x.name, k)) || null : null;
  const roads = W ? (W.roads || []).filter(x => sameDist(x.district, k)) : [];
  return { stations, wet, wd, roads };
}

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
    danger: 'Danger', warning: 'Warning', calm: 'No official warning', unknown: 'Unknown',
    normal: 'Normal',
    pick: 'Your district', pickAll: 'All of Nepal', pickGo: 'Show',
    'dh.danger': d => 'Danger in or upstream of ' + d,
    'dh.warning': d => 'Warning for ' + d,
    'dh.calm': d => 'No active warnings for ' + d,
    'dh.unknown': d => "We can't confirm the situation in " + d + ' right now',
    'dp.calm': (n, d, h, s) => (n ? (n === 1 ? 'The 1 ' + (s ? 'reporting ' : '') + 'river station' : 'All ' + n + (s ? ' reporting' : '') + ' river stations') + ' in and upstream of ' + d + (n === 1 ? ' is' : ' are') + ' below warning level' :
      'No river station reports from in or near ' + d) + ', and DHM has issued no alert for ' + d + ' in the last ' + h + ' hours.',
    dRivers: d => 'Rivers in and upstream of ' + d, dRivNone: d => 'No river station reports from in or near ' + d + '.',
    where: { in: 'in the district', up: 'upstream', near: 'nearby' },
    upNote: 'Upstream means stations on the same river, or on a river that flows into it, further north and within 120 km. It is an estimate.',
    dAlert: 'DHM alerts', dAlertLine: (r, n, o) => 'Active alerts: ' + [r && r + ' river', n && n + ' rain', o && o + ' road'].filter(Boolean).join(', ') + '.',
    dRoads: 'Road closure notices', dRain: 'Heavy rain',
    bookmark: d => 'Bookmark this page to open ' + d + ' next time.',
    rest: 'Rest of Nepal', restAll: 'See all of Nepal →',
    quiet: 'Nothing to report right now: ', quietSep: ', ', quietEnd: '.',
    q: { rivers: 'no rivers above warning level', dists: 'no district alerts', roads: 'no road closure notices', quakes: 'no earthquakes in the last 3 days',
      dRivers: 'no river stations nearby', dAlert: 'no DHM alerts', dRoads: 'no road closure notices' },
    roadTip: 'A road can be blocked before a notice is published: call 103.',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    'h.danger.riv': n => n === 1 ? '1 river above danger level' : n + ' rivers above danger level',
    'h.danger.dist': n => n === 1 ? 'Critical alert in 1 district' : 'Critical alerts in ' + n + ' districts',
    'h.warn.riv': n => n === 1 ? '1 river above warning level' : n + ' rivers above warning level',
    'h.warn.dist': n => n === 1 ? 'Alert in 1 district' : 'Alerts in ' + n + ' districts',
    'do.danger': 'If you are near these rivers, move to higher ground now and follow local authorities.',
    'do.warn': 'Stay away from riverbanks and keep checking for your area.',
    'h.calm': 'No active disaster warnings',
    'p.calm': (n, h) => 'All ' + n + ' reporting river stations are below their warning level, and DHM has issued no district alerts in the last ' + h + ' hours. Roads in the hills can still close for landslide work.',
    silent: n => n === 1 ? '1 other station is not reporting. No reading does not mean safe.' : n + ' other stations are not reporting. No reading does not mean safe.',
    dsilent: n => n === 1 ? '1 river station for this district is not reporting. No reading does not mean safe.' : n + ' river stations for this district are not reporting. No reading does not mean safe.',
    'h.unknown': "We can't confirm the situation right now",
    'p.unknown': "Our live feeds can't be reached. This does not mean all is clear. Check bipadportal.gov.np. In an emergency, call 1234 or 100.",
    rivOld: a => 'The newest river reading is from ' + a + '.',
    warnOld: a => 'The newest district alert data is from ' + a + '.',
    notClear: 'This does not mean all is clear. Check bipadportal.gov.np. In an emergency, call 1234 or 100.',
    asof: (t, a) => 'Figures from ' + t + ' Nepal time (' + a + ')',
    old: 'These figures are more than 3 hours old. Treat them with care.',
    ago: m => m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago',
    rivers: 'Rivers above warning level',
    level: (l, d) => 'Level ' + l + ' m, danger mark ' + d + ' m',
    rising: 'rising', falling: 'falling', steady: 'steady',
    dists: 'District alerts',
    dcount: (r, n, o) => [r && r + ' river', n && n + ' rain', o && o + ' road'].filter(Boolean).join(', '),
    roads: 'Road closure notices',
    rain: 'Heavy rain', rainLine: (h1, h24) => (h24 != null ? h24 + ' mm in 24 h' : '') + (h1 != null ? (h24 != null ? ', ' : '') + h1 + ' mm in the last hour' : ''),
    quakes: 'Earthquakes, last 3 days',
    mag: m => 'Magnitude ' + m,
    upd: 'Latest from NDRRMA', updNe: '(in Nepali)',
    help: 'Emergency helplines', helpNote: 'Toll-free, 24 hours. If a line is busy, dial 100 or 102.',
    srcUnavail: "Can't be reached right now.",
    src: 'Sources: DHM river and rain stations and district alerts via the BIPAD Portal (NDRRMA), National Earthquake Monitoring and Research Centre, NDRRMA notices.',
    about: 'An independent civic information service, not an official government site. Verify with official sources before acting.',
    call: 'Call for help', callSee: 'All numbers',
    lines: [['1234', 'Disaster hotline', "Goes to your district's emergency operation centre"], ['100', 'Nepal Police', 'Emergency'], ['101', 'Fire brigade', 'Fire and rescue'], ['102', 'Ambulance', 'Medical transport'],
      ['1114', 'Armed Police Force', 'Disaster response'], ['1115', 'Health Helpline', 'Health emergency and information'], ['103', 'Traffic police', 'Road status before you travel']]
  },
  ne: {
    title: 'नेपाल विपद् अवस्था: हल्का पेज',
    lite: 'हल्का पेज', full: 'नक्सासहितको पूरा साइट →', other: 'English', otherHref: '/lite',
    danger: 'खतरा', warning: 'चेतावनी', calm: 'आधिकारिक चेतावनी छैन', unknown: 'अज्ञात',
    normal: 'सामान्य',
    pick: 'तपाईंको जिल्ला', pickAll: 'सम्पूर्ण नेपाल', pickGo: 'हेर्नुहोस्',
    'dh.danger': d => d + ' वा माथिल्लो भेगमा खतरा',
    'dh.warning': d => d + ' का लागि चेतावनी',
    'dh.calm': d => d + ' का लागि कुनै सक्रिय चेतावनी छैन',
    'dh.unknown': d => 'अहिले ' + d + ' को अवस्था पुष्टि गर्न सकिएन',
    'dp.calm': (n, d, h, s) => (n ? d + ' र माथिल्लो भेगका ' + (s ? 'मापन गरिरहेका ' : '') + n + ' नदी केन्द्र चेतावनी तहमुनि छन्' : d + ' भित्र वा नजिकबाट कुनै नदी केन्द्रको तथ्यांक छैन') +
      ', र पछिल्लो ' + h + ' घण्टामा DHM ले ' + d + ' का लागि कुनै सूचना जारी गरेको छैन।',
    dRivers: d => d + ' र माथिल्लो भेगका नदी', dRivNone: d => d + ' भित्र वा नजिकबाट कुनै नदी केन्द्रको तथ्यांक छैन।',
    where: { in: 'जिल्लाभित्र', up: 'माथिल्लो भेग', near: 'नजिकै' },
    upNote: 'माथिल्लो भेग भनेको उही नदी वा त्यसमा मिसिने नदीमा, उत्तरतर्फ, १२० कि.मि. भित्रका केन्द्र हो। यो अनुमान मात्र हो।',
    dAlert: 'DHM सूचना', dAlertLine: (r, n, o) => 'सक्रिय सूचना: ' + [r && 'नदी ' + r, n && 'वर्षा ' + n, o && 'सडक ' + o].filter(Boolean).join(', ') + '।',
    dRoads: 'सडक बन्दको सूचना', dRain: 'भारी वर्षा',
    bookmark: d => 'अर्को पटक ' + d + ' सिधै खोल्न यो पेज बुकमार्क गर्नुहोस्।',
    rest: 'बाँकी नेपाल', restAll: 'सम्पूर्ण नेपाल हेर्नुहोस् →',
    quiet: 'अहिले भन्नुपर्ने केही छैन: ', quietSep: ', ', quietEnd: '।',
    q: { rivers: 'चेतावनी तहमाथि कुनै नदी छैन', dists: 'कुनै जिल्ला सूचना छैन', roads: 'सडक बन्दको कुनै सूचना छैन', quakes: 'पछिल्ला ३ दिनमा भूकम्प छैन',
      dRivers: 'नजिक कुनै नदी केन्द्र छैन', dAlert: 'DHM को कुनै सूचना छैन', dRoads: 'सडक बन्दको कुनै सूचना छैन' },
    roadTip: 'सूचना आउनुअघि नै सडक अवरुद्ध हुन सक्छ: १०३ मा फोन गर्नुहोस्।',
    months: ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'],
    'h.danger.riv': n => n + ' नदी खतरा तहमाथि',
    'h.danger.dist': n => n + ' जिल्लामा गम्भीर सूचना',
    'h.warn.riv': n => n + ' नदी चेतावनी तहमाथि',
    'h.warn.dist': n => n + ' जिल्लामा सूचना',
    'do.danger': 'यी नदी नजिक हुनुहुन्छ भने तुरुन्त अग्लो स्थानमा जानुहोस् र स्थानीय निकायको निर्देशन मान्नुहोस्।',
    'do.warn': 'नदी किनारबाट टाढा रहनुहोस् र आफ्नो क्षेत्रको अवस्था हेरिरहनुहोस्।',
    'h.calm': 'कुनै सक्रिय विपद् चेतावनी छैन',
    'p.calm': (n, h) => 'मापन गरिरहेका सबै ' + n + ' नदी केन्द्र चेतावनी तहमुनि छन्, र पछिल्लो ' + h + ' घण्टामा DHM ले कुनै जिल्ला सूचना जारी गरेको छैन। पहाडी सडक पहिरो हटाउने कामका लागि अझै बन्द हुन सक्छन्।',
    silent: n => 'अन्य ' + n + ' केन्द्रबाट मापन आइरहेको छैन। मापन नआउनुको अर्थ सुरक्षित भन्ने होइन।',
    dsilent: n => 'यो जिल्लासँग जोडिएका ' + n + ' नदी केन्द्रबाट मापन आइरहेको छैन। मापन नआउनुको अर्थ सुरक्षित भन्ने होइन।',
    'h.unknown': 'अहिले अवस्था पुष्टि गर्न सकिएन',
    rivOld: a => 'नदीको पछिल्लो मापन ' + a + 'को हो।',
    warnOld: a => 'जिल्ला सूचनाको पछिल्लो डाटा ' + a + 'को हो।',
    notClear: 'यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।',
    'p.unknown': 'हाम्रा प्रत्यक्ष स्रोतमा पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।',
    asof: (t, a) => 'नेपाल समय ' + t + ' को तथ्यांक (' + a + ')',
    old: 'यी तथ्यांक ३ घण्टाभन्दा पुराना छन्। सावधानीपूर्वक हेर्नुहोस्।',
    ago: m => m < 1 ? 'भर्खरै' : m < 60 ? m + ' मिनेट अघि' : m < 2880 ? Math.round(m / 60) + ' घण्टा अघि' : Math.round(m / 1440) + ' दिन अघि',
    rivers: 'चेतावनी तहमाथिका नदी',
    level: (l, d) => 'सतह ' + l + ' मि., खतरा तह ' + d + ' मि.',
    rising: 'बढ्दै', falling: 'घट्दै', steady: 'स्थिर',
    dists: 'जिल्ला सूचना',
    dcount: (r, n, o) => [r && 'नदी ' + r, n && 'वर्षा ' + n, o && 'सडक ' + o].filter(Boolean).join(', '),
    roads: 'सडक बन्दको सूचना',
    rain: 'भारी वर्षा', rainLine: (h1, h24) => (h24 != null ? '२४ घण्टामा ' + h24 + ' मि.मि.' : '') + (h1 != null ? (h24 != null ? ', ' : '') + 'पछिल्लो घण्टामा ' + h1 + ' मि.मि.' : ''),
    quakes: 'भूकम्प, पछिल्ला ३ दिन',
    mag: m => 'म्याग्निच्युड ' + m,
    upd: 'NDRRMA बाट पछिल्लो', updNe: '',
    help: 'आपत्कालीन हेल्पलाइन', helpNote: 'निःशुल्क, २४ घण्टा। लाइन व्यस्त भए १०० वा १०२ मा फोन गर्नुहोस्।',
    srcUnavail: 'अहिले पुग्न सकिएन।',
    src: 'स्रोत: BIPAD पोर्टल (NDRRMA) मार्फत DHM का नदी र वर्षा केन्द्र तथा जिल्ला सूचना, राष्ट्रिय भूकम्प मापन तथा अनुसन्धान केन्द्र, NDRRMA का सूचना।',
    about: 'स्वतन्त्र नागरिक सूचना सेवा, सरकारी आधिकारिक साइट होइन। कदम चाल्नुअघि आधिकारिक स्रोतसँग रुजु गर्नुहोस्।',
    call: 'सहयोगका लागि फोन', callSee: 'सबै नम्बर',
    lines: [['1234', 'विपद् हटलाइन', 'तपाईंको जिल्लाको आपत्कालीन कार्य सञ्चालन केन्द्रमा जान्छ'], ['100', 'नेपाल प्रहरी', 'आपत्काल'], ['101', 'दमकल', 'आगलागी र उद्धार'], ['102', 'एम्बुलेन्स', 'चिकित्सा यातायात'],
      ['1114', 'सशस्त्र प्रहरी बल', 'विपद् प्रतिकार्य'], ['1115', 'स्वास्थ्य हेल्पलाइन', 'स्वास्थ्य आपत्काल र जानकारी'], ['103', 'ट्राफिक प्रहरी', 'यात्राअघि सडकको अवस्था']]
  }
};

const DIG = '०१२३४५६७८९';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* A page section. An empty one that answered (nothing to report) is folded into one "nothing to report"
   line instead of a heading that says "None"; a source that can't be reached keeps its own section, so
   silence is never mistaken for all clear. New sections (travel, alert severity) slot in the same way. */
const sec = (title, body, quiet) => ({ title, body, quiet });

/* The answer for the whole country: same rule as the home card in assets/app.js (_homeState). */
function nationalText(L, rv, W, dRiv, wRiv, dCrit, dCount, hours, silent) {
  let level, h, p;
  if (dRiv.length || dCrit) level = 'danger';
  else if (wRiv.length || dCount) level = 'warning';
  else if (rv && rv.length && W) level = 'calm';
  else level = 'unknown';
  if (level === 'danger') { h = dRiv.length ? L['h.danger.riv'](dRiv.length) : L['h.danger.dist'](dCrit); p = L['do.danger']; }
  else if (level === 'warning') { h = wRiv.length ? L['h.warn.riv'](wRiv.length) : L['h.warn.dist'](dCount); p = L['do.warn']; }
  else if (level === 'calm') { h = L['h.calm']; p = L['p.calm'](rv.length, hours) + (silent ? ' ' + L.silent(silent) : ''); }
  else { h = L['h.unknown']; p = L['p.unknown']; }
  return { level, h, p };
}

/* GET /now (rewritten to /api/news?feed=now) → just the home card's answer, in both languages, as a few hundred
   bytes of JSON. assets/now.js shows it on the home page while the big script is still downloading, so a slow
   phone gets the answer in seconds instead of waiting for the whole site. The full script then draws the card
   again from its own readings. Digits stay 0-9 here; the page turns them into Nepali digits. */
function answer(d) {
  const mon = d.monitor || {}, W = d.warnings && !d.warnings.error ? d.warnings : null;
  const rivSrc = mon.rivers && !mon.rivers.error ? mon.rivers : null;
  const rv = rivSrc ? (rivSrc.items || []).filter(r => !r.old) : null;
  const dRiv = (rv || []).filter(r => r.status === 'danger'), wRiv = (rv || []).filter(r => r.status === 'warning');
  const dCrit = W ? (W.critical || 0) : 0, dCount = W ? (W.count || 0) : 0, hours = W ? (W.window_hours || 24) : 72;
  const silent = rivSrc ? (rivSrc.items || []).filter(r => r.old).length : 0;
  const en = nationalText(T.en, rv, W, dRiv, wRiv, dCrit, dCount, hours, silent), ne = nationalText(T.ne, rv, W, dRiv, wRiv, dCrit, dCount, hours, silent);
  return {
    level: en.level, rivers_at: (rivSrc && rivSrc.at) || 0, warn_at: (W && W.at) || 0,
    en: { h: en.h, p: en.p }, ne: { h: ne.h, p: ne.p }
  };
}

async function now(req, res) {
  const [w, m] = await Promise.all([call(warnings), call(monitor)]);
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.status(200).json(answer({ warnings: w, monitor: m }));
}

function render(d, lang, now, dkey) {
  const L = T[lang] || T.en, ne = lang === 'ne';
  // Nepali digits in Nepali, everywhere but the phone numbers themselves (tel: links keep 0-9).
  const n = v => ne ? String(v).replace(/[0-9]/g, x => DIG[x]) : String(v);
  const hhmm = ms => { const x = new Date(ms + NPT); return n(String(x.getUTCHours()).padStart(2, '0') + ':' + String(x.getUTCMinutes()).padStart(2, '0')); };
  // "4 Dec", never "4/12", which reads as April 12 to half the world.
  const day = ms => { const x = new Date(ms + NPT); return n(x.getUTCDate()) + ' ' + L.months[x.getUTCMonth()]; };
  const ago = ms => n(L.ago(Math.max(0, Math.round((now - ms) / 60000))));
  const F = dkey ? FEAT.get(dkey) : null;
  const dName = F ? (ne && F.properties.ne ? F.properties.ne : F.properties.n) : '';
  const q = '?' + [F && 'd=' + dkey, ne && 'lang=ne'].filter(Boolean).join('&');
  const self = '/lite' + (q.length > 1 ? q : '');

  const mon = d.monitor || {}, W = d.warnings && !d.warnings.error ? d.warnings : null;
  const rivSrc = mon.rivers && !mon.rivers.error ? mon.rivers : null;
  const rv = rivSrc ? (rivSrc.items || []).filter(r => !r.old) : null;
  const dRiv = (rv || []).filter(r => r.status === 'danger'), wRiv = (rv || []).filter(r => r.status === 'warning');
  const dCrit = W ? (W.critical || 0) : 0, dCount = W ? (W.count || 0) : 0, hours = W ? (W.window_hours || 24) : 72;
  const rainSrc = mon.rain && !mon.rain.error ? mon.rain : null;
  const rainOk = rainSrc ? (rainSrc.items || []).filter(r => !r.old) : [];

  /* Calm needs both feeds, both recent, and a reading under 3 hours old from the gauges it speaks for.
     Otherwise the page says how old the newest figures are. */
  const rivAll = rivSrc ? rivSrc.items || [] : [], newest = a => ago(Math.max(0, ...a.map(r => r.t || 0)));
  const rivNow = a => now - rivSrc.at <= RIV_MAX && a.some(r => !r.old), warnNow = !!W && now - W.at <= WARN_MAX;
  const sure = a => a.length > 0 && rivNow(a) && warnNow;
  const why = a => !W || !a.length ? L['p.unknown'] : (rivNow(a) ? L.warnOld(ago(W.at)) : L.rivOld(newest(a))) + ' ' + L.notClear;

  const national = nationalText(L, sure(rivAll) ? rv : null, W, dRiv, wRiv, dCrit, dCount, hours, rivAll.filter(r => r.old).length);
  const { level: nLevel, h: nH } = national, nP = nLevel === 'unknown' ? why(rivAll) : national.p;

  const note = s => '<p class="m">' + esc(s) + '</p>', unreach = note(L.srcUnavail);
  // An empty section: folded into "nothing to report" only when the figures behind it are recent.
  const noRiv = (title, a, q) => a.length && !rivNow(a) ? sec(title, note(L.rivOld(newest(a))), '') : sec(title, '', q);
  const noWarn = (title, q) => warnNow ? sec(title, '', q) : sec(title, note(L.warnOld(ago(W.at))), '');
  const badge = s => '<span class="b b-' + (s === 'normal' ? 'calm' : s) + '">' + esc(L[s] || L.unknown) + '</span>';
  const rivLi = (r, w) => '<li><b>' + esc(r.name) + '</b> ' + badge(r.status) + (r.trend ? ' ' + esc(L[r.trend] || '') : '') +
    ((w || (r.level != null && r.danger != null)) ? '<br><span class="m">' + [w && esc(w), r.level != null && r.danger != null && esc(n(L.level(r.level, r.danger)))].filter(Boolean).join(' · ') + '</span>' : '') + '</li>';
  const roadLi = x => '<li><b>' + esc(x.place || x.station) + ', ' + esc(x.district) + '</b>' + (x.reason ? '<br><span class="m">' + esc(x.reason.slice(0, 160)) + '</span>' : '') + '</li>';
  const rainLi = r => '<li><b>' + esc(r.name) + '</b> ' + badge(r.status) + '<br><span class="m">' + esc(n(L.rainLine(r.h1, r.h24))) + '</span></li>';
  const ul = a => '<ul>' + a.join('') + '</ul>';

  let level = nLevel, h = nH, p = nP;
  const S = [];
  if (F) {
    // One district
    const D = districtData(F, rv, rainOk, W);
    const at = w => districtData(F, rivAll, [], null).stations.filter(r => r.where === w);
    const gauges = [at('in'), at('near'), rivAll].find(a => a.length) || [];
    const st = s => D.stations.filter(r => r.status === s);
    const wdW = D.wd && !D.wd.crit && (D.wd.river || D.wd.rain);
    if (st('danger').length || (D.wd && D.wd.crit) || D.wet.some(r => r.status === 'danger')) level = 'danger';
    else if (st('warning').length || wdW || D.wet.length) level = 'warning';
    else if (sure(gauges)) level = 'calm';
    else level = 'unknown';
    // This district's stations that sent nothing: counted, so "below warning level" is not read as every station.
    const silent = districtData(F, rivAll, [], null).stations.filter(r => r.old).length;
    h = L['dh.' + level](dName);
    p = level === 'danger' ? L['do.danger'] : level === 'warning' ? L['do.warn'] : level === 'calm' ? L['dp.calm'](D.stations.length, dName, hours, silent) + (silent ? ' ' + L.dsilent(silent) : '') : why(gauges);
    S.push(!rv ? sec(L.dRivers(dName), unreach, '') : D.stations.length ? sec(L.dRivers(dName),
      ul(D.stations.slice(0, 12).map(r => rivLi(r, L.where[r.where]))) + (D.stations.some(r => r.where === 'up') ? note(L.upNote) : ''), '') :
      noRiv(L.dRivers(dName), gauges, L.q.dRivers));
    if (D.wet.length) S.push(sec(L.dRain, ul(D.wet.slice(0, 6).map(rainLi))));
    S.push(!W ? sec(L.dAlert, unreach, '') : D.wd && (D.wd.river || D.wd.rain || D.wd.road) ? sec(L.dAlert, '<p>' + esc(n(L.dAlertLine(D.wd.river, D.wd.rain, D.wd.road))) + '</p>', '') : noWarn(L.dAlert, L.q.dAlert));
    S.push(!W ? sec(L.dRoads, unreach, '') : D.roads.length ? sec(L.dRoads, ul(D.roads.slice(0, 10).map(roadLi)), '') : noWarn(L.dRoads, L.q.dRoads));
    // The rest of the country in one line, so a district page never hides a national emergency.
    S.push(sec(L.rest, '<p>' + badge(nLevel) + ' ' + esc(n(nH)) + '</p><p><a href="/lite' + (ne ? '?lang=ne' : '') + '">' + esc(L.restAll) + '</a></p>'));
  } else {
    // Whole country
    const riv = dRiv.concat(wRiv).slice(0, 15).map(r => rivLi(r));
    S.push(!rivSrc ? sec(L.rivers, unreach, '') : riv.length ? sec(L.rivers, ul(riv), '') : noRiv(L.rivers, rivAll, L.q.rivers));
    const dl = W ? (W.districts || []).slice(0, 20).map(x => '<li><b>' + esc(ne && x.ne ? x.ne : x.name) + '</b> ' + badge(x.crit ? 'danger' : 'warning') +
      '<br><span class="m">' + esc(n(L.dcount(x.river, x.rain, x.road))) + '</span></li>') : [];
    S.push(!W ? sec(L.dists, unreach, '') : dl.length ? sec(L.dists, ul(dl), '') : noWarn(L.dists, L.q.dists));
    const rd = W ? (W.roads || []).slice(0, 10).map(roadLi) : [];
    S.push(!W ? sec(L.roads, unreach, '') : rd.length ? sec(L.roads, ul(rd), '') : noWarn(L.roads, L.q.roads));
    const wet = rainOk.filter(r => r.status === 'danger' || r.status === 'warning')
      .sort((a, b) => (b.status === 'danger') - (a.status === 'danger') || (b.h24 || 0) - (a.h24 || 0)).slice(0, 10);
    if (wet.length) S.push(sec(L.rain, ul(wet.map(rainLi))));
  }
  h = ne ? n(h) : h; p = ne ? n(p) : p;

  // Earthquakes in the last 3 days (national: a quake is felt well beyond its district)
  const qSrc = mon.quakes && !mon.quakes.error ? mon.quakes : null;
  const qs = qSrc ? (qSrc.items || []).filter(x => x.t && now - x.t < 3 * 864e5).slice(0, 6) : [];
  S.push(sec(L.quakes, !qSrc ? unreach : qs.length ? ul(qs.map(x => '<li><b>' + esc(n(L.mag(x.mag))) + '</b>, ' + esc(x.place) +
    '<br><span class="m">' + day(x.t) + ', ' + hhmm(x.t) + ' (' + ago(x.t) + ')</span></li>')) : '', qSrc && !qs.length && !qSrc.backup ? L.q.quakes : ''));
  if (qSrc && qSrc.backup) S[S.length - 1].body += '<p class="m">' + esc(ne ? 'स्रोत: EMSC (वैकल्पिक)। साना भूकम्प छुट्न सक्छन्।' : 'From EMSC (backup source). Small quakes may be missing.') + '</p>';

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
  if (uHtml) S.push(sec(L.upd, '<ul>' + uHtml + '</ul>'));

  const quiet = S.filter(x => !x.body && x.quiet).map(x => x.quiet);
  const quietHtml = quiet.length ? '<p class="quiet">' + esc(n(L.quiet + quiet.join(L.quietSep) + L.quietEnd)) +
    (quiet.includes(L.q.roads) || quiet.includes(L.q.dRoads) ? ' <span class="m">' + esc(n(L.roadTip)) + '</span>' : '') + '</p>' : '';
  const body = S.filter(x => x.body).map(x => '<h2>' + esc(x.title) + '</h2>' + x.body).join('');

  const ats = [rivSrc && rivSrc.at, W && W.at].filter(Boolean);
  const at = ats.length ? Math.min.apply(null, ats) : 0;
  // The first three numbers sit right under the status, so a phone on weak signal never has to scroll to call.
  const callRow = '<p class="call"><b>' + esc(L.call) + ':</b> ' + ['1234', '100', '102'].map(k => L.lines.find(x => x[0] === k)).filter(Boolean).map(x => '<a href="tel:' + x[0] + '"><b>' + esc(n(x[0])) + '</b> ' +
    esc(x[1]) + '</a>').join(' · ') + ' · <a href="#help">' + esc(L.callSee) + '</a></p>';
  const help = L.lines.map(x => '<li><a href="tel:' + x[0] + '"><b>' + esc(n(x[0])) + '</b></a> ' + esc(x[1]) + ' <span class="m">' + esc(x[2]) + '</span></li>').join('');
  const opts = P.DISTRICTS.slice().sort((a, b) => ne ? a.ne.localeCompare(b.ne, 'ne') : a.en.localeCompare(b.en))
    .filter(x => FEAT.has(x.key))
    .map(x => '<option value="' + x.key + '"' + (x.key === dkey && F ? ' selected' : '') + '>' + esc(ne ? x.ne : x.en) + '</option>').join('');
  const otherQ = [F && 'd=' + dkey, !ne && 'lang=ne'].filter(Boolean).join('&');

  return '<!doctype html><html lang="' + (ne ? 'ne' : 'en') + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc((F ? dName + ': ' : '') + L.title) + '</title>' +
    '<meta name="description" content="' + esc(h) + '"><link rel="canonical" href="https://nepaldisaster.com' + esc(self) + '">' +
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
    '.b{display:inline-block;font-size:.875rem;font-weight:500;border:1px solid currentColor;border-radius:999px;padding:0 8px;background:var(--b-bg)}' +
    '.b-danger{color:var(--sev-crit)}.b-warning{color:var(--sev-warn)}.b-calm{color:var(--sev-safe)}.b-unknown{color:var(--muted)}' +
    'form{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}label{font-weight:500}' +
    'select,button{font:inherit;color:var(--ink);background:var(--paper-2);border:1px solid var(--rule);border-radius:8px;padding:8px 12px;min-height:44px}' +
    'select{flex:1 1 12rem}button{border-color:var(--ink)}.quiet{margin-top:16px}' +
    '.call{margin-top:12px}.call a{display:inline-block;min-height:44px;line-height:44px;padding:0 2px}' +
    '.help a{display:inline-block;min-width:3.5rem;padding:4px 0;text-decoration:none}footer{margin-top:24px;padding-top:12px;border-top:1px solid var(--rule)}' +
    '</style></head><body><main>' +
    '<header><span><b>NepalDisaster.com</b> <span class="m">' + esc(L.lite) + '</span></span>' +
    '<a href="/lite' + (otherQ ? '?' + otherQ : '') + '" lang="' + (ne ? 'en' : 'ne') + '">' + esc(L.other) + '</a></header>' +
    '<div class="now"><span class="b b-' + level + '">' + esc(L[level]) + '</span><h1>' + esc(h) + '</h1><p>' + esc(p) + '</p>' +
    (at ? '<p class="m">' + esc(L.asof(day(at) + ', ' + hhmm(at), ago(at))) + '</p>' + (now - at > 3 * 3600e3 ? '<p><b>' + esc(L.old) + '</b></p>' : '') : '') +
    (F ? '<p class="m">' + esc(L.bookmark(dName)) + '</p>' : '') +
    '</div>' + callRow +
    '<form action="/lite" method="get"><label for="d">' + esc(L.pick) + '</label><select id="d" name="d"><option value="">' + esc(L.pickAll) + '</option>' + opts + '</select>' +
    (ne ? '<input type="hidden" name="lang" value="ne">' : '') + '<button type="submit">' + esc(L.pickGo) + '</button></form>' +
    quietHtml + body +
    '<h2 id="help">' + esc(L.help) + '</h2><ul class="help">' + help + '</ul><p class="m">' + esc(L.helpNote) + '</p>' +
    '<footer><p><a href="/' + (ne ? '?lang=ne' : '') + '">' + esc(L.full) + '</a></p><p class="m">' + esc(L.src) + '</p><p class="m">' + esc(L.about) + '</p></footer>' +
    '</main></body></html>';
}

async function handler(req, res) {
  const lang = req.query && req.query.lang === 'ne' ? 'ne' : 'en';
  const raw = req.query && typeof req.query.d === 'string' ? P.key(req.query.d) : '';
  const dkey = FEAT.has(raw) ? raw : raw.length >= 4 ? ((P.findDistrict(raw) || {}).key || '') : '';
  let [w, m, u] = await Promise.all([call(warnings), call(monitor), call(updates)]);
  // This page has no script to ask again. If nobody has opened the site for hours, the saved copies are too old to
  // say anything, so ask the sources once; if they don't answer in time, the old copy stays.
  const late = (x, max) => !!x && !!x.at && Date.now() - x.at > max;
  if (late(w, WARN_MAX) || late(m && m.rivers, RIV_MAX)) {
    const [w2, m2] = await Promise.all([late(w, WARN_MAX) ? call(warnings, { refresh: '1' }) : w, late(m && m.rivers, RIV_MAX) ? call(monitor, { refresh: '1' }) : m]);
    w = w2 || w; m = m2 || m;
  }
  const html = render({ warnings: w, monitor: m, updates: u }, lang, Date.now(), FEAT.has(dkey) ? dkey : '');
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
module.exports.answer = answer;
module.exports.now = now;
