// Run: node tools/test_districts.js
// Checks the district pages (changes/layout-districts.md): one page per district, 77 in all, written by
// tools/districts.js from one template and one data file; each in the same frame as every other page, with its
// own title, description and canonical address; only the national helplines the site already uses, as tel: links;
// links that work from the district/ folder; listed in the sitemap; and no new server function.
// Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { frame, TAB_OF, DISTRICT_DIR, districtPages } = require('./frame');
const D = require('./districts');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

const app = read('assets/app.js');
const SITE = 'https://www.nepaldisaster.com';
const DEV = /[ऀ-ॿ]/;
const NAMES = D.FEATS.map(f => f.properties.n);
const pages = NAMES.map(n => ({ n, f: D.FEATS.find(x => x.properties.n === n), file: DISTRICT_DIR + '/' + D.slug(n) + '.html' }));
const html = p => read(p.file);
const mainOf = h => h.slice(h.indexOf('<main id="main">'), h.indexOf('</main>'));
const NATIONAL = (() => {
  const a = app.indexOf('const HELPLINES'), o = app.indexOf('{', a), b = app.indexOf('};', o) + 1;
  const ctx = {}; vm.createContext(ctx); return vm.runInContext('(' + app.slice(o, b) + ')', ctx).national.map(h => h.tel);
})();
const DC_CALL = JSON.parse(app.match(/const DC_CALL=(\[[^\]]*\]);/)[1]);

test('77 districts, one page each, with distinct addresses and nothing else in district/', () => {
  assert.strictEqual(NAMES.length, 77);
  assert.strictEqual(new Set(pages.map(p => p.file)).size, 77, 'two districts share an address');
  for (const p of pages) assert.ok(fs.existsSync(path.join(root, p.file)), p.file + ' is missing');
  assert.deepStrictEqual(districtPages(), pages.map(p => p.file).sort(), 'district/ holds exactly the 77 pages');
});

test('the pages and the list on districts.html are what tools/districts.js writes (--check passes)', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'districts.js'), '--check'], { stdio: 'pipe' });
  const { out } = D.build();
  for (const [file, want] of out) assert.strictEqual(read(file), want, file + ' differs from the generator');
});

test('every page wears the shared frame: menu, header tools, five tabs with Now lit, footer, one district chip', () => {
  for (const p of pages) {
    const h = html(p);
    assert.strictEqual(frame(h, p.file, { keep: false }), h, p.file + ' is not framed; run node tools/frame.js');
    assert.ok(/<nav class="hx__nav" aria-label="Primary"><a href="index\.html" data-current="true"/.test(h), p.file + ': header nav with Now lit');
    const tabs = h.match(/<nav class="hx__tabs"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(tabs && (tabs[1].match(/<a /g) || []).length === 5, p.file + ': five tabs');
    assert.ok(/<a href="index\.html" data-current="true"><svg/.test(tabs[1]), p.file + ': the Now tab is lit');
    assert.ok(h.includes('<nav class="foot__pages"') && h.includes('<div class="hx__menu" id="hxMore" hidden>'), p.file + ': footer and menu');
    assert.strictEqual((h.match(/data-hxdist>/g) || []).length, 1, p.file + ': one district chip');
    assert.strictEqual((h.match(/<main id="main">/g) || []).length, 1);
    assert.ok(h.includes('<section class="keep"'), p.file + ': Keep going');
  }
});

test('each page has its own title, description, canonical address, Nepali name and province', () => {
  const titles = new Set(), descs = new Set();
  for (const p of pages) {
    const h = html(p), P = p.f.properties, url = SITE + '/' + DISTRICT_DIR + '/' + D.slug(p.n);
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
    assert.strictEqual(title, p.n + ' district: floods, landslides and alerts | NepalDisaster.com');
    titles.add(title);
    const desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    assert.ok(desc.length >= 80 && desc.length <= 300 && desc.includes(p.n), p.file + ': description ' + desc.length + ' chars');
    descs.add(desc);
    assert.ok(h.includes('<link rel="canonical" href="' + url + '" />'), p.file + ': canonical');
    assert.ok(h.includes('<meta property="og:url" content="' + url + '"'), p.file + ': og:url');
    assert.ok(/<h1 id="dpH" data-ne="[^"]*">[^<]*<\/h1>/.test(h) && h.includes('>' + p.n + ' district</h1>'), p.file + ': h1');
    assert.ok(P.ne && h.includes(P.ne), p.file + ': Nepali name');
    assert.ok(/<span data-ne="[^"]+ प्रदेश">[A-Za-z]+ Province<\/span>/.test(h), p.file + ': province');
    const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.strictEqual(ld['@graph'][0].url, url);
    assert.strictEqual(ld['@graph'][1].itemListElement.length, 3, 'breadcrumb Home > All 77 districts > district');
  }
  assert.strictEqual(titles.size, 77); assert.strictEqual(descs.size, 77);
});

test('who to call: the district card\'s national numbers as tel: links, and no other number anywhere on the page', () => {
  assert.deepStrictEqual(DC_CALL, ['1234', '100', '102', '1114', '101']);
  for (const p of pages) {
    const h = html(p), m = mainOf(h);
    const tels = [...m.matchAll(/href="tel:([^"]+)"/g)].map(x => x[1]);
    assert.deepStrictEqual(tels, DC_CALL, p.file + ': ' + tels.join(','));
    for (const t of [...h.matchAll(/href="tel:([^"]+)"/g)].map(x => x[1])) assert.ok(NATIONAL.includes(t), p.file + ': tel:' + t + ' is not a national helpline');
    // no phone-like number in the page's own words (outlines and structured data left out)
    const words = m.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
    const phone = words.match(/(?:\+?977[-\s]?)?\b0?\d{1,3}[-\s]?\d{5,8}\b/);
    assert.ok(!phone, p.file + ': phone-like number "' + (phone && phone[0]) + '"');
    assert.ok(/data-i18n="dc\.call\.1234"/.test(m) && /[Ee]mergency [Oo]peration [Cc]entre, 24 hours/.test(m), p.file + ': 1234 in the card\'s words');
    // the Kathmandu Valley's 1234 goes to the National EOC, as on the district card
    assert.strictEqual(/National Emergency Operation Centre/.test(m), ['Kathmandu', 'Lalitpur', 'Bhaktapur'].includes(p.n), p.file + ': valley wording');
  }
});

test('every link works from the district/ folder: the page sets <base href="/">, and each address is a real page', () => {
  const exists = href => {
    const f = href.replace(/[?#].*$/, '').replace(/^\//, '');
    if (f === '' || f === 'lite') return true;   // the home page and the /lite route (vercel.json)
    return [f, f + '.html'].some(x => fs.existsSync(path.join(root, x)) && fs.statSync(path.join(root, x)).isFile());
  };
  for (const p of pages) {
    const h = html(p);
    assert.ok(h.includes('<base href="/">'), p.file + ': base');
    assert.ok(!/href="#/.test(h), p.file + ': a bare #anchor would point at the home page under <base href="/">');
    for (const [, href] of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|tel:|mailto:|data:)/.test(href)) continue;
      assert.ok(exists(href), p.file + ': ' + href + ' leads nowhere');
    }
  }
});

test('Keep going lists the neighbouring districts (shared borders, both ways), then the guides and the list', () => {
  let total = 0;
  for (const p of pages) {
    const nb = D.neighbours(p.f);
    assert.ok(nb.length >= 1, p.n + ' has no neighbour');
    total += nb.length;
    for (const g of nb) assert.ok(D.neighbours(g).includes(p.f), p.n + ' and ' + g.properties.n + ' disagree');
    const keep = html(p).match(/<section class="keep"[\s\S]*?<\/section>/)[0];
    for (const g of nb) assert.ok(keep.includes('href="district/' + D.slug(g.properties.n) + '"'), p.n + ': ' + g.properties.n);
    assert.ok(keep.includes('href="prepare.html"') && keep.includes('href="districts.html"'));
  }
  const nb = n => D.neighbours(D.FEATS.find(f => f.properties.n === n)).map(f => f.properties.n);
  assert.deepStrictEqual(nb('Gorkha'), ['Chitwan', 'Dhading', 'Lamjung', 'Manang', 'Tanahu']);
  assert.deepStrictEqual(nb('Jhapa'), ['Ilam', 'Morang']);
  assert.ok(total / 77 > 3 && total / 77 < 7);
});

test('sections with nothing sourced are left out: roads only from highways.json, past events only from the data file', () => {
  const data = JSON.parse(read('tools/district-data.json'));
  for (const e of data.events) {
    assert.ok(e.href && fs.existsSync(path.join(root, e.href)), 'event page ' + e.href);
    assert.ok(e.source || e.history || e.line, 'each event says where it comes from');
    for (const n of Object.keys(e.districts)) assert.ok(NAMES.includes(n), 'unknown district ' + n);
    if (e.history) assert.ok(app.includes('{id:"' + e.history + '"'), 'HISTORY has ' + e.history);
  }
  let roads = 0, past = 0;
  for (const p of pages) {
    const h = html(p), r = D.roads(p.n).length > 0, ev = D.eventsFor(p.n).length > 0;
    assert.strictEqual(h.includes('id="roads"'), r, p.file + ': roads section');
    assert.strictEqual(h.includes('id="past"'), ev, p.file + ': past events section');
    if (r) { roads++; assert.ok(!/status|closed|open/i.test(h.match(/<ul class="dp__rows">[\s\S]*?<\/ul>/)[0]), p.file + ': no road status copied (it goes stale)'); }
    if (ev) past++;
    assert.ok(!/risky months|जोखिमपूर्ण महिना/i.test(h), p.file + ': no risky months without a source');
  }
  assert.ok(roads >= 10 && roads <= 40, roads + ' pages with roads');
  assert.ok(past >= 5 && past <= 20, past + ' pages with past events');
});

test('opening a page never sets the reader\'s district; only the button does', () => {
  const sec = app.slice(app.indexOf('function _dcSlug'), app.indexOf('function wireDistrictPage'));
  assert.ok(sec.length > 500 && !/_dcStore\(|localStorage/.test(sec), 'renderDistrictPage and helpers do not save');
  const wire = app.slice(app.indexOf('function wireDistrictPage'), app.indexOf('\n}\n', app.indexOf('function wireDistrictPage')));
  assert.ok(/addEventListener\("click",\(\)=>\{ _dcStore\(root\.dataset\.district\)/.test(wire), 'the button saves through _dcStore');
  assert.ok(/if\(\$\("#monitorRoot"\) \|\| \$\("#nowRoot"\) \|\| \$\("#dpRoot"\)\)/.test(app), 'district pages read the same monitor feed');
});

test('the browser and the generator give a district the same address', () => {
  const src = app.match(/function _dcSlug\(n\)\{[^\n]*\}/)[0];
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
  for (const n of NAMES) assert.strictEqual(ctx._dcSlug(n), D.slug(n), n);
  assert.ok(/class="dcard__more" href="district\/\$\{esc\(_dcSlug\(f\.properties\.n\)\)\}"/.test(app), 'the home card links to the district page');
});

test('every new word has English and Nepali, and every data-ne holds Nepali', () => {
  const keys = [...new Set([...app.matchAll(/"(dp\.[a-z.]+|hx\.dists(?:\.s)?)":"/g)].map(m => m[1]))];
  assert.ok(keys.length >= 15, keys.length + ' keys');
  for (const k of keys) {
    const vals = [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
    assert.ok(vals.some(v => !DEV.test(v)) && vals.some(v => DEV.test(v)), k + ' needs English and Nepali');
  }
  for (const p of pages.concat([{ file: 'districts.html' }])) {
    for (const [, v] of read(p.file).matchAll(/data-ne="([^"]*)"/g)) {
      // the other-language line under the h1 holds the English name, by design
      if (!DEV.test(v)) assert.ok(NAMES.includes(v), p.file + ': data-ne without Nepali: ' + v);
    }
  }
});

test('districts.html lists all 77 by province, sits in the menu and footer, and every page is in the sitemap', () => {
  const idx = read('districts.html');
  const links = [...idx.matchAll(/<li><a href="district\/([a-z0-9-]+)">/g)].map(m => m[1]);
  assert.deepStrictEqual(links.slice().sort(), NAMES.map(D.slug).sort());
  assert.strictEqual((idx.match(/class="dp__prov"/g) || []).length, 7);
  assert.ok(idx.includes('<link rel="canonical" href="' + SITE + '/districts" />'));
  assert.strictEqual(TAB_OF['districts.html'], 'learn');
  for (const page of Object.keys(TAB_OF)) assert.ok(/<a href="districts\.html"(?: aria-current="page")? data-i18n="hx\.dists">/.test(read(page)), page + ' footer lists the districts page');
  const sm = read('sitemap.xml');
  assert.ok(sm.includes('<loc>' + SITE + '/districts</loc>'));
  for (const p of pages) assert.ok(sm.includes('<loc>' + SITE + '/' + DISTRICT_DIR + '/' + D.slug(p.n) + '</loc>'), 'sitemap lacks ' + p.n);
  assert.ok(/DISTRICT_DIR = 'district'/.test(read('tools/build_seo.js')), 'the hourly sitemap job keeps them');
});

test('no new server function: api/ is unchanged and at most 12 functions', () => {
  const fns = fs.readdirSync(path.join(root, 'api')).filter(f => /\.(js|mjs|cjs|ts)$/.test(f) && !f.startsWith('_'));
  assert.ok(fns.length <= 12, fns.length + ' functions');
  let added = '';
  try {
    const base = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
    added = execFileSync('git', ['diff', '--name-only', '--diff-filter=A', base, '--', 'api'], { cwd: root, encoding: 'utf8' }).trim()
      + execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'api'], { cwd: root, encoding: 'utf8' }).trim();
  } catch (_) { /* no git history here: the count above still holds */ }
  assert.strictEqual(added, '', 'new files in api/: ' + added);
  assert.ok(!/\/api\//.test(read('tools/districts.js').replace(/\/api\/(monitor|warnings)/g, '')), 'the generator calls no server');
});

test('the styles are phone-first and readable: tap targets of 44px or more, no text under 14px', () => {
  const css = read('assets/style.css'), part = css.slice(css.indexOf('Part 32: District pages'));
  assert.ok(part.length > 1000, 'Part 32 is in the stylesheet');
  for (const sel of ['.dp__back', '.dp__save', '.dp__more a', '.dp__chips a', '.dp__index a']) {
    const rule = part.match(new RegExp(sel.replace(/\./g, '\\.') + '\\{[^}]*\\}'));
    assert.ok(rule && /min-height: (4[4-9]|5\d)px/.test(rule[0]), sel + ' is at least 44px tall');
  }
  for (const [, v] of part.matchAll(/font-size: ([\d.]+)rem/g)) assert.ok(+v >= 0.875, 'font-size ' + v + 'rem');
  assert.ok(!/box-shadow|gradient|text-transform: ?uppercase|font-weight: ?[6-9]00/.test(part), 'design rules');
});

test('every district page has the 24-hour river chart: its box after the live status, and chart.js before app.js', () => {
  const dir = path.join(root, 'district');
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const r = html.indexOf('id="dpRoot"'), c = html.indexOf('<div class="dp__chart" id="dpChart" hidden></div>');
    assert.ok(r > 0 && c > r, f + ': chart box after #dpRoot');
    const ch = html.indexOf('<script src="assets/chart.js"></script>'), a = html.indexOf('<script src="assets/app.js"></script>');
    assert.ok(ch > 0 && ch < a, f + ': chart.js loads before app.js');
  }
  // Drawn with every refresh of the district status, from the same history as the map page's station chart.
  assert.ok(/renderDistrictPage\(\);[^\n]*\n\s*renderDistrictChart\(\);/.test(app));
  const fn = app.slice(app.indexOf('async function renderDistrictChart'), app.indexOf('const MON_SOURCE_OLD'));
  assert.ok(fn.includes('_monLoadHist("river",st.id,24)') && fn.includes('NDChart.river('));
  assert.ok(fn.includes('D.own[0]:D.near[0]') && fn.includes('"dp.ch.near"'), 'a nearest station is labelled as nearest');
  for (const k of ['dp.ch.h', 'dp.ch.near', 'dp.ch.more'])
    assert.strictEqual((app.match(new RegExp('"' + k.replace(/\./g, '\\.') + '":"(?!dp\\.)', 'g')) || []).length, 2, k + ' in English and Nepali');
});

if (!process.exitCode) console.log('districts: all ' + passed + ' checks passed');
