// Run: node tools/districts.js           writes the 77 district pages (district/<name>.html) and the list on districts.html
//      node tools/districts.js --check   changes nothing; exits 1 and names the pages that are out of date
//
// One page per district, for the family abroad asking "is my district OK", and for whoever searches
// "<district> flood". Every page comes from ONE template (tools/district-template.html) and ONE data file
// (tools/district-data.json, the past events), plus files the site already ships:
//   - names (English and Nepali), provinces, shapes:  assets/geo/nepal-map.json
//   - neighbouring districts: worked out here from the shapes (districts that share a border)
//   - main roads: assets/highways.json, the routes whose name, highway or contact names the district
//   - helplines: HELPLINES and the district card's wording in assets/app.js (no other number is ever written)
//   - every word, English and Nepali: the dictionary in assets/app.js
// The live part (status now, rivers watched, downstream districts) is drawn in the browser by assets/app.js
// from the feeds every page already reads; nothing here needs a server function.
// Sections with nothing sourced for a district are left out for it. Run this after changing any of those files,
// then node tools/frame.js --check. tools/test_districts.js runs --check.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { frame, DISTRICT_DIR } = require('./frame');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const check = process.argv.includes('--check');

const SITE = 'https://www.nepaldisaster.com';
const MAP = JSON.parse(read('assets/geo/nepal-map.json'));
const HW = JSON.parse(read('assets/highways.json'));
const DATA = JSON.parse(read('tools/district-data.json'));
const TEMPLATE = read('tools/district-template.html');
const app = read('assets/app.js');

/* ---------- words and numbers from assets/app.js ---------- */
const DEV = /[ऀ-ॿ]/;
// A dictionary key's English and Nepali strings ("key":"value" pairs; the Nepali one is the one in Devanagari).
function str(key) {
  // a dictionary entry starts a line or follows { or , (not code such as t(x?"a":"b"))
  const re = new RegExp('(?:^|[{,\\s])"' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":"([^"]*)"', 'gm');
  const vals = [...app.matchAll(re)].map(m => m[1]);
  const en = vals.find(v => !DEV.test(v)), ne = vals.find(v => DEV.test(v));
  if (en == null || ne == null) throw new Error('assets/app.js has no English and Nepali string for ' + key);
  return { en, ne };
}
// A top-level `const NAME = ...;` from app.js, evaluated on its own.
function constant(name, open, close) {
  const a = app.indexOf('const ' + name);
  if (a < 0) throw new Error('assets/app.js: const ' + name + ' not found');
  const o = app.indexOf(open, a), b = app.indexOf(close, o) + 1;   // up to and with the first character of close
  const ctx = {}; vm.createContext(ctx);
  return vm.runInContext('(' + app.slice(o, b) + ')', ctx);
}
const HELPLINES = constant('HELPLINES', '{', '};');
const HISTORY = constant('HISTORY', '[', '];');
const DC_PROV = constant('DC_PROV', '{', '};');
const DC_CALL = constant('DC_CALL', '[', '];');
const DC_VALLEY = new Set(constant('DC_VALLEY', '[', ']'));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
const NE_DIGIT = '०१२३४५६७८९';
const neDigits = s => String(s).replace(/[0-9]/g, d => NE_DIGIT[d]);
// Same as _dcSlug in assets/app.js (tools/test_districts.js checks they agree).
const slug = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// Same key as the text-only page's ?d= (lib/lite.js) and the card's _dcKey.
const liteKey = n => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
// Dates as the site writes them: "27 Sept 2026" / "२७ सेप्टेम्बर २०२६".
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const MON_NE = ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'];
function dateWords(d) {   // d: "26 Aug 2026" or an ISO date
  let day, mon, year;
  const m = String(d).match(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/);
  if (m) { day = +m[1]; mon = MON_EN.findIndex(x => m[2].startsWith(x.slice(0, 3))); year = m[3]; }
  else { const x = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!x) throw new Error('bad date ' + d); year = x[1]; mon = +x[2] - 1; day = +x[3]; }
  if (mon < 0) throw new Error('bad month in ' + d);
  return { en: day + ' ' + MON_EN[mon] + ' ' + year, ne: neDigits(day) + ' ' + MON_NE[mon] + ' ' + neDigits(year) };
}
// An element whose words switch with the language: English in the page, Nepali in data-ne (assets/app.js, _dpSwap).
const bi = (tag, o, attrs) => '<' + tag + (attrs ? ' ' + attrs : '') + ' data-ne="' + esc(o.ne) + '">' + esc(o.en) + '</' + tag + '>';
const i18n = (tag, key, attrs) => '<' + tag + (attrs ? ' ' + attrs : '') + ' data-i18n="' + key + '">' + esc(str(key).en) + '</' + tag + '>';

/* ---------- districts, neighbours, roads, events ---------- */
const FEATS = MAP.districts.features.filter(f => f.properties && f.properties.n);
const rings = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const vertexSet = f => { const s = new Set(); rings(f.geometry).forEach(p => p.forEach(r => r.forEach(([x, y]) => s.add(x + ',' + y)))); return s; };
const VERTS = new Map(FEATS.map(f => [f, vertexSet(f)]));
// Two districts are neighbours when their outlines share at least two points, which is a stretch of border, not a
// corner. The outlines come from one map, so a shared border has the very same points on both sides.
function neighbours(f) {
  const mine = VERTS.get(f);
  return FEATS.filter(g => {
    if (g === f) return false;
    let n = 0; for (const k of VERTS.get(g)) if (mine.has(k) && ++n >= 2) return true;
    return false;
  }).sort((a, b) => a.properties.n.localeCompare(b.properties.n));
}

const ROUTES = HW.provinces.flatMap(p => p.routes || []);
// A route belongs to a district when its name, its highway or its contact office names the district. The words
// of the notice itself are not used: they mention other places ("buses entering Kathmandu").
function roads(name) {
  const re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  return ROUTES.filter(r => re.test([r.name, r.highway, r.contact].join(' ')));
}

function eventsFor(name) {
  return DATA.events.filter(e => e.districts && name in e.districts).map(e => {
    let title, small = [];
    if (e.history) {
      const h = HISTORY.find(x => x.id === e.history);
      if (!h) throw new Error('tools/district-data.json: no HISTORY entry ' + e.history);
      title = h.title;
      small.push({ en: h.year, ne: neDigits(h.year) }, h.desc);
    } else {
      title = str(e.title);
      if (e.when) small.push(dateWords(e.when));
      if (e.line) small.push(str(e.line));
    }
    const role = e.districts[name];
    if (role) small.push(str(role));
    return { href: e.href, title, small: { en: small.map(x => x.en).join(' · '), ne: small.map(x => x.ne).join(' · ') } };
  });
}

/* ---------- the outline: the district in the districts around it (decoration; everything is said in words) ---------- */
function outline(f, near) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  rings(f.geometry).forEach(p => p[0].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  const px = Math.max(0.04, (x1 - x0) * 0.25), py = Math.max(0.04, (y1 - y0) * 0.25);
  x0 -= px; x1 += px; y0 -= py; y1 += py;
  const W = 320, H = 200, k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
  const s = Math.min(W / ((x1 - x0) * k), H / (y1 - y0)), ox = (W - (x1 - x0) * k * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  const P = (x, y) => (ox + (x - x0) * k * s).toFixed(1) + ' ' + (oy + (y1 - y) * s).toFixed(1);
  const d = g => rings(g).map(poly => poly.map(r => 'M' + r.map(([x, y]) => P(x, y)).join('L') + 'Z').join('')).join('');
  return '<svg class="dcm dp__svg" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' +
    near.map(g => '<path class="dcm__n" d="' + d(g.geometry) + '"/>').join('') + '<path class="dcm__d" d="' + d(f.geometry) + '"/></svg>';
}

/* ---------- one page ---------- */
function page(f) {
  const P = f.properties, en = P.n, ne = P.ne || P.n, sl = slug(en), file = DISTRICT_DIR + '/' + sl + '.html', url = SITE + '/' + DISTRICT_DIR + '/' + sl;
  const prov = DC_PROV[P.p];
  if (!prov) throw new Error(en + ': no province ' + P.p);
  const provWords = { en: fill(str('dp.prov').en, { p: prov.en }), ne: fill(str('dp.prov').ne, { p: prov.ne }) };
  const nameD = { en: fill(str('dp.h').en, { d: en }), ne: fill(str('dp.h').ne, { d: ne }) };
  const near = neighbours(f), rd = roads(en), ev = eventsFor(en);
  const parts = [];

  // 1. header: the district, its Nepali name and province, the outline, and the button that makes it the reader's own
  parts.push('<section class="dp__head" aria-labelledby="dpH"><div class="wrap dp__head-in">\n' +
    '  <div class="dp__id">\n' +
    '    <a class="dp__back" href="districts.html">← ' + i18n('span', 'dp.all') + '</a>\n' +
    '    ' + bi('h1', nameD, 'id="dpH"') + '\n' +
    '    <p class="dp__sub">' + bi('span', { en: ne, ne: en }) + ' · ' + bi('span', provWords) + '</p>\n' +
    '    <button type="button" class="btn btn--sm dp__save" data-dp-save hidden>' + esc(str('dp.save').en) + '</button>\n' +
    '  </div>\n' +
    '  <div class="dp__map">' + outline(f, near) + '</div>\n' +
    '</div></section>');

  // 2. status now and the rivers watched: drawn by assets/app.js (renderDistrictPage) from the live feeds
  parts.push('<section class="dp__sec" id="now" aria-labelledby="dpNowH"><div class="wrap">\n' +
    '  ' + i18n('h2', 'sit.h', 'class="dp__h2" id="dpNowH"') + '\n' +
    '  <div class="dp__now" id="dpRoot" data-district="' + esc(en) + '" aria-live="polite">' + i18n('p', 'mon.loading', 'class="dcard__note"') + '</div>\n' +
    '  <div class="dp__chart" id="dpChart" hidden></div>\n' +
    '  <p class="dp__more"><a href="/lite?d=' + liteKey(en) + '">' + i18n('span', 'hx.lite') + ' · ' + i18n('span', 'hx.lite.s') + ' →</a></p>\n' +
    '</div></section>');

  // 3. who to call: the district card's numbers, in its order and words (1234 goes to this district's operation centre)
  const valley = DC_VALLEY.has(liteKey(en));
  const calls = DC_CALL.map(tel => {
    let nm, desc;
    if (tel === '1234') {
      const d = str(valley ? 'dc.call.1234.v' : 'dc.call.1234.d');
      nm = i18n('span', 'dc.call.1234', 'class="dccall__n"');
      desc = bi('span', { en: fill(d.en, { d: en }), ne: fill(d.ne, { d: ne }) }, 'class="dccall__d"');
    } else {
      const h = HELPLINES.national.find(x => x.tel === tel);
      if (!h) throw new Error('no helpline ' + tel + ' in HELPLINES');
      nm = bi('span', h.name, 'class="dccall__n"'); desc = bi('span', h.desc, 'class="dccall__d"');
    }
    return '<li><a class="dccall" href="tel:' + tel + '"><span class="dccall__t">' + nm + desc + '</span><span class="dccall__tel mono" data-num="' + tel + '">' + tel + '</span></a></li>';
  }).join('');
  parts.push('<section class="dp__sec" id="call" aria-labelledby="dpCallH"><div class="wrap">\n' +
    '  ' + i18n('h2', 'dc.s.call', 'class="dp__h2" id="dpCallH"') + '\n' +
    '  <ul class="dccalls dp__calls">' + calls + '</ul>\n' +
    '</div></section>');

  // 4. main roads: only where the Roads page lists a route that names the district
  if (rd.length) {
    const on = dateWords(HW.updated_at), note = str('dp.roads.note');
    parts.push('<section class="dp__sec" id="roads" aria-labelledby="dpRoadsH"><div class="wrap">\n' +
      '  ' + i18n('h2', 'dp.roads.h', 'class="dp__h2" id="dpRoadsH"') + '\n' +
      '  ' + bi('p', { en: fill(note.en, { d: en, on: on.en }), ne: fill(note.ne, { d: ne, on: on.ne }) }, 'class="dp__note"') + '\n' +
      '  <ul class="dp__rows">' + rd.map(r => '<li><b>' + esc(r.name) + '</b><span>' + esc(r.highway) + '</span></li>').join('') + '</ul>\n' +
      '  <p class="dp__more"><a href="highway-updates.html">' + i18n('span', 'nav.highway') + ' →</a></p>\n' +
      '</div></section>');
  }

  // 5. past events: only events the site already publishes, where their page names the district
  if (ev.length) {
    parts.push('<section class="dp__sec" id="past" aria-labelledby="dpPastH"><div class="wrap">\n' +
      '  ' + i18n('h2', 'home.past.h', 'class="dp__h2" id="dpPastH"') + '\n' +
      '  <ul class="keep__list dp__list">' + ev.map(e => '<li><a href="' + e.href + '">' + bi('b', e.title) + bi('small', e.small) + '</a></li>').join('') + '</ul>\n' +
      '</div></section>');
  }

  // 6. people from the district: the national lists (they take a district name in the search)
  const pp = str('dp.ppl.p'), ph = str('dp.ppl.h');
  const ppl = [['people.html', 'hx.ppl', 'hx.ppl.s'], ['safe.html', 'hx.safe', 'hx.safe.s'], ['missing.html', 'nav.missing', 'nav.missing.s'], ['rescue.html', 'nav.rescue', 'nav.rescue.s']]
    .map(([href, k, ks]) => '<li><a href="' + href + '">' + i18n('b', k) + i18n('small', ks) + '</a></li>').join('');
  parts.push('<section class="dp__sec" id="people" aria-labelledby="dpPplH"><div class="wrap">\n' +
    '  ' + bi('h2', { en: fill(ph.en, { d: en }), ne: fill(ph.ne, { d: ne }) }, 'class="dp__h2" id="dpPplH"') + '\n' +
    '  ' + bi('p', { en: fill(pp.en, { d: en }), ne: fill(pp.ne, { d: ne }) }, 'class="dp__note"') + '\n' +
    '  <ul class="keep__list dp__list">' + ppl + '</ul>\n' +
    '</div></section>');

  // 7. keep going: the neighbouring districts (shared borders), the safety guides and the list of all districts
  const keep = near.map(g => '<li><a href="' + DISTRICT_DIR + '/' + slug(g.properties.n) + '">' + bi('b', { en: g.properties.n, ne: g.properties.ne || g.properties.n }) + i18n('small', 'dp.nb') + '</a></li>').join('') +
    '<li><a href="prepare.html">' + i18n('b', 'hx.prep') + i18n('small', 'hx.prep.s') + '</a></li>' +
    '<li><a href="districts.html">' + i18n('b', 'dp.all') + i18n('small', 'hx.dists.s') + '</a></li>';
  parts.push('<section class="keep" aria-labelledby="keepH"><div class="wrap">' + i18n('h2', 'keep.h', 'class="keep__h" id="keepH"') + '<ul class="keep__list">' + keep + '</ul></div></section>');

  const main = '<main id="main">\n' + parts.join('\n') + '\n</main>';
  const title = en + ' district: floods, landslides and alerts | NepalDisaster.com';
  const ogtitle = en + ' district (' + ne + '): floods, landslides and alerts';
  const what = ['Live river and rain warnings', 'the rivers watched upstream'].concat(rd.length ? ['main roads'] : [], ev.length ? ['past disasters'] : []);
  const desc = 'Is ' + en + ' district (' + ne + ', ' + provWords.en + ') OK right now? ' +
    what.join(', ') + ' and who to call in ' + en + ', in English and Nepali.';
  const ld = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebPage', '@id': url + '#webpage', url, name: en + ' district: floods, landslides and alerts', description: desc,
        isPartOf: { '@id': SITE + '/#website' }, inLanguage: 'en', publisher: { '@id': SITE + '/#organization' },
        about: { '@type': 'AdministrativeArea', name: en + ' District', alternateName: ne, containedInPlace: { '@type': 'AdministrativeArea', name: provWords.en + ', Nepal' } } },
      { '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'All 77 districts', item: SITE + '/districts' },
        { '@type': 'ListItem', position: 3, name: en + ' district', item: url }] },
    ],
  };
  const V = {
    title: esc(title), desc: esc(desc), url, ogtitle: esc(ogtitle), place: esc(en + ', Nepal'), path: DISTRICT_DIR + '/' + sl,
    keywords: esc([en + ' flood', en + ' landslide', en + ' district', en + ' river level', ne].join(', ')),
    ld: JSON.stringify(ld).replace(/</g, '\\u003c'), main,
  };
  const html = TEMPLATE.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in V)) throw new Error('template: no value for ' + k); return V[k]; });
  return { file, html: frame(html, file, { keep: false }), sections: { roads: rd.length > 0, past: ev.length > 0 }, neighbours: near.length };
}

/* ---------- the list of all 77 on districts.html ---------- */
function indexList() {
  const byP = {};
  for (const f of FEATS) (byP[f.properties.p] = byP[f.properties.p] || []).push(f);
  const prov = str('dp.prov');
  return Object.keys(byP).sort().map(p => {
    const id = 'prov' + p, P = DC_PROV[p];
    const items = byP[p].sort((a, b) => a.properties.n.localeCompare(b.properties.n)).map(f =>
      '<li><a href="' + DISTRICT_DIR + '/' + slug(f.properties.n) + '"><b>' + esc(f.properties.n) + '</b><small lang="ne">' + esc(f.properties.ne || f.properties.n) + '</small></a></li>').join('');
    return '<section class="dp__prov" aria-labelledby="' + id + '">' + bi('h2', { en: fill(prov.en, { p: P.en }), ne: fill(prov.ne, { p: P.ne }) }, 'class="dp__h2" id="' + id + '"') +
      '<ul class="dp__index">' + items + '</ul></section>';
  }).join('\n');
}
const LIST_RE = /(<!-- districts:list \(written by tools\/districts\.js\) -->\n)[\s\S]*?(<!-- \/districts:list -->)/;

function build() {
  const out = new Map();
  const pages = FEATS.map(page);
  for (const p of pages) out.set(p.file, p.html);
  const idx = read('districts.html');
  if (!LIST_RE.test(idx)) throw new Error('districts.html: the districts:list markers are missing');
  out.set('districts.html', frame(idx.replace(LIST_RE, (m, a, b) => a + indexList() + '\n' + b), 'districts.html'));
  return { out, pages };
}

if (require.main === module) {
  const { out, pages } = build();
  const stale = [];
  for (const [file, html] of out) {
    const abs = path.join(root, file);
    const have = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    if (have !== html) { stale.push(file); if (!check) { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, html); } }
  }
  // a page for a district that is no longer in the map
  const dir = path.join(root, DISTRICT_DIR);
  const extra = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => !out.has(DISTRICT_DIR + '/' + f)) : [];
  for (const f of extra) { stale.push(DISTRICT_DIR + '/' + f); if (!check) fs.unlinkSync(path.join(dir, f)); }
  const n = pages.length, roadsN = pages.filter(p => p.sections.roads).length, pastN = pages.filter(p => p.sections.past).length;
  if (check) {
    if (stale.length) { console.error('districts: out of date: ' + stale.slice(0, 10).join(', ') + (stale.length > 10 ? ' and ' + (stale.length - 10) + ' more' : '') + '. Run node tools/districts.js'); process.exit(1); }
    console.log('districts: all ' + n + ' pages and the list match (main roads on ' + roadsN + ', past events on ' + pastN + ')');
  } else console.log('districts: wrote ' + stale.length + ' files; ' + n + ' pages (main roads on ' + roadsN + ', past events on ' + pastN + ')');
}

module.exports = { build, slug, neighbours, roads, eventsFor, FEATS, str };
