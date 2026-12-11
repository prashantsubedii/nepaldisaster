// Run: node tools/test_event.js
// Checks the shared event page layout (changes/layout-event.md): flood-details.html, nepal-floods.html and
// stats.html (the August flood's figures) use the same parts in the same order, the status tag says Active or Past
// in words, the call buttons and figures come from what the site already publishes, every new word has English and
// Nepali, and the search-facing head (title, canonical, description, structured data) is unchanged.
// Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { CALLS } = require('./frame');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

const app = read('assets/app.js'), STYLE = read('assets/style.css');

// What search engines see. These pages get search traffic, so the layout change must leave them exactly as they were.
const PAGES = {
  'flood-details.html': {
    title: 'Budhi Gandaki Flood — Full Report &amp; Safety | NepalDisaster.com',
    canonical: 'https://www.nepaldisaster.com/flood-details',
    status: 'Active', event: 'bg',
    nav: ['#overview', '#figures', '#what-happened', '#sources'],
  },
  'nepal-floods.html': {
    title: 'Nepal Floods 2026 — Live Updates, Death Toll &amp; Missing Persons | NepalDisaster.com',
    canonical: 'https://www.nepaldisaster.com/nepal-floods',
    status: 'Past', event: 'aug',
    nav: ['#overview', 'stats.html', '#what-happened', '#sources'],
  },
  'stats.html': {
    title: 'Nepal Flood Death Toll &amp; Casualty Figures — 2026 Situation Data | NepalDisaster.com',
    canonical: 'https://www.nepaldisaster.com/stats',
    status: 'Past', event: 'aug',
    nav: ['nepal-floods.html', 'stats.html', 'nepal-floods.html#what-happened', '#sources'],
  },
};
const PARTS = ['ev__head', 'ev__now', 'ev__figs', 'ev__nav', 'ev__src'];

const mainOf = html => html.slice(html.indexOf('<main id="main">'), html.indexOf('</main>'));
// The markup of the element that carries class `cls`, up to its closing tag (sections and navs do not nest here).
function part(html, cls) {
  const m = html.match(new RegExp('<(section|nav)\\b[^>]*class="[^"]*\\b' + cls + '\\b[^"]*"[^>]*>'));
  assert.ok(m, 'no element with class ' + cls);
  const end = html.indexOf('</' + m[1] + '>', m.index);
  return html.slice(m.index, end);
}
const textOf = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Dictionary strings: every "key":"value" pair in app.js. A key used by the pages needs one English and one Nepali.
const DEV = /[ऀ-ॿ]/;
function strings(key) {
  const re = new RegExp('"' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":"([^"]*)"', 'g');
  return [...app.matchAll(re)].map(m => m[1]);
}

for (const [page, want] of Object.entries(PAGES)) {
  const html = read(page), head = html.slice(0, html.indexOf('</head>')), main = mainOf(html);

  test(page + ': title and canonical are unchanged', () => {
    assert.strictEqual((head.match(/<title>([^<]*)<\/title>/) || [])[1], want.title);
    const canon = [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(canon, [want.canonical]);
  });

  test(page + ': meta description and structured data are still there', () => {
    assert.ok(/<meta name="description" content="[^"]{60,}"/.test(head), 'meta description');
    for (const m of head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(m[1]);
      const page = (data['@graph'] || []).find(x => x['@type'] === 'WebPage');
      if (page) assert.strictEqual(page.url, want.canonical, 'WebPage url');
    }
    assert.ok(!/<script type="application\/ld\+json">/.test(main), 'no structured data moved into the body');
  });

  test(page + ': uses every part of the event layout, in order, with the sources last', () => {
    let at = -1;
    for (const p of PARTS) {
      const i = main.search(new RegExp('class="[^"]*\\b' + p + '\\b'));
      assert.ok(i > at, p + ' is missing or out of order');
      at = i;
    }
    assert.ok(main.indexOf('<h1') > main.search(/class="[^"]*\bev__head\b/) && main.indexOf('<h1') < main.search(/class="[^"]*\bev__now\b/), 'the page title is in the event header');
    assert.strictEqual((html.match(/<h1\b/g) || []).length, 1, 'one page title');
    const after = main.slice(main.search(/class="[^"]*\bev__src\b/));
    assert.ok(!/<section\b(?![^>]*class="keep")/.test(after.slice(after.indexOf('</section>'))), 'only "Keep going" follows the sources');
  });

  test(page + ': the status tag says ' + want.status + ' in words, in English and Nepali', () => {
    const tag = part(html, 'ev__head').match(/<span class="ev__tag ([^"]*)"[^>]*data-i18n="([^"]+)"[^>]*>([^<]*)<\/span>/);
    assert.ok(tag, 'status tag');
    assert.strictEqual(tag[3].trim(), want.status);
    assert.ok(tag[1].includes('ev__tag--' + want.status.toLowerCase()), tag[1]);
    assert.strictEqual(tag[2], 'ev.st.' + want.status.toLowerCase());
    assert.ok(/<time datetime="\d{4}-\d{2}-\d{2}"/.test(part(html, 'ev__head')), 'a date');
    assert.ok(/class="ev__where"[^>]*>[^<]{5,}</.test(part(html, 'ev__head')), 'a place');
  });

  test(page + ': "What to do now" has 2 to 4 short lines and call buttons, Police 100 first, using the site\'s numbers', () => {
    const now = part(html, 'ev__now');
    const lines = now.slice(now.indexOf('<ul class="ev__do">'), now.indexOf('</ul>', now.indexOf('<ul class="ev__do">'))).match(/<li\b/g) || [];
    assert.ok(lines.length >= 2 && lines.length <= 4, lines.length + ' lines');
    const tels = [...now.matchAll(/href="tel:(\d+)"/g)].map(m => m[1]);
    assert.strictEqual(tels[0], '100', 'Police 100 comes first');
    const known = CALLS.map(c => c[0]);
    for (const n of tels) assert.ok(known.includes(n), 'tel:' + n + ' is not one of the site\'s emergency numbers');
  });

  test(page + ': key figures each have a label, with a source and an "as of" date under them', () => {
    const figs = part(html, 'ev__figs');
    const items = [...figs.matchAll(/<li class="ev__fig"><span class="ev__n mono" data-num="([^"]+)">([^<]+)<\/span><span class="ev__l" data-i18n="[^"]+">([^<]+)<\/span><\/li>/g)];
    assert.ok(items.length >= 3, items.length + ' figures');
    for (const m of items) assert.strictEqual(m[1], m[2], 'data-num matches the figure shown');
    const meta = figs.match(/<p class="ev__meta">([\s\S]*?)<\/p>/);
    assert.ok(meta && /Source/.test(textOf(meta[1])) && /As of \d{1,2} [A-Z][a-z]+ 2026/.test(textOf(meta[1])), 'source and date line');
    // The figures are the ones the site already publishes, never new ones.
    if (want.event === 'aug') {
      const desc = head.match(/<meta name="description" content="([^"]+)"/)[1];
      for (const m of items) assert.ok(desc.includes(m[2]), m[2] + ' is not in the published figures: ' + desc);
    } else {
      const stats = app.slice(app.indexOf('let STATS = ['), app.indexOf('];', app.indexOf('let STATS = [')));
      for (const m of items) assert.ok(stats.includes('n:"' + m[2] + '"'), m[2] + ' is not one of the Budhi Gandaki figures in STATS');
    }
  });

  test(page + ': the section nav is four plain links: Overview, Figures, What happened, Sources', () => {
    const nav = part(html, 'ev__nav');
    const links = [...nav.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(links, want.nav);
    for (const href of links.filter(h => h.startsWith('#'))) assert.ok(html.includes('id="' + href.slice(1) + '"'), href + ' has a target on the page');
    assert.ok(/data-i18n-aria="ev\.nav\.h"/.test(nav), 'the nav is named for screen readers');
  });

  test(page + ': every word in the event parts has an English and a Nepali string', () => {
    const used = new Set();
    for (const p of PARTS) for (const m of part(html, p).matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) used.add(m[1]);
    assert.ok(used.size >= 10, used.size + ' keys');
    for (const k of used) {
      const vals = strings(k);
      assert.ok(vals.some(v => !DEV.test(v)), k + ': no English string');
      assert.ok(vals.some(v => DEV.test(v)), k + ': no Nepali string');
    }
  });

  test(page + ': nothing in the event parts is below 14px or set in capitals inline', () => {
    for (const p of PARTS) assert.ok(!/style="/.test(part(html, p)), p + ' has an inline style');
  });
}

test('each page keeps its own content', () => {
  const fd = read('flood-details.html'), nf = read('nepal-floods.html'), st = read('stats.html');
  assert.ok(fd.includes('id="rainWarnRoot"') && fd.includes('id="sitCounts"') && fd.includes('data-i18n="fdet.note"'), 'flood-details: event card, current situation, note');
  assert.strictEqual((part(fd, 'ev__src').match(/<li><a href="https:/g) || []).length, 4, 'flood-details: the four news sources');
  for (const q of ['What caused the 2026 Nepal floods?', 'Which districts were affected?', 'How to donate to Nepal flood relief?',
    'How to find a missing person in Nepal floods?', 'Is NepalDisaster.com an official government site?', 'Where to call in case of emergency?'])
    assert.ok(nf.includes('<h3>' + q + '</h3>'), 'nepal-floods FAQ: ' + q);
  for (const id of ['hlNational', 'hlDistrict', 'newsGrid']) assert.ok(nf.includes('id="' + id + '"'), 'nepal-floods: #' + id);
  assert.ok(nf.includes('1,451 confirmed (NDRRMA, 20 Sept, Nepal side)'), 'nepal-floods: the current figures list');
  assert.ok(nf.includes('id="what-happened"') && nf.includes('The glacier collapse'), 'nepal-floods: what happened');
  assert.ok(st.includes('id="statsRoot"') && st.includes('id="rainWarnRoot" data-compact-when-stale'), 'stats: detailed figures and the warning card');
  assert.ok(!/<div class="pagehead">/.test(st), 'stats: the old page head (which named the wrong event) is gone');
});

test('the event layout is styled in style.css with ev-prefixed classes, phone first', () => {
  const block = STYLE.slice(STYLE.indexOf('Part 31: Event pages'));
  assert.ok(block.length > 200, 'Part 31 found');
  for (const p of PARTS) assert.ok(new RegExp('\\.' + p + '\\b').test(block), '.' + p + ' is styled');
  assert.ok(/@media \(min-width: 700px\)/.test(block) && !/@media \(max-width/.test(block), 'phone layout first, widened from 700px');
  assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(block), 'tokens only, no raw colours');
  assert.ok(!/text-transform:\s*uppercase|box-shadow|gradient/.test(block), 'no capitals, shadows or gradients');
  for (const m of block.matchAll(/font-weight:\s*(\d+)/g)) assert.ok(['400', '500'].includes(m[1]), 'weight ' + m[1]);
});

test('the Budhi Gandaki status says Past once the site stops treating the event as active', () => {
  const fn = app.slice(app.indexOf('function renderEvStatus'), app.indexOf('\n}\n', app.indexOf('function renderEvStatus')) + 2);
  assert.ok(/renderEvStatus\(\)/.test(app.slice(app.indexOf('function renderAll'), app.indexOf('function renderAll') + 800)), 'called from renderAll');
  for (const [active, stale, want] of [[true, false, 'Active'], [true, true, 'Past'], [false, false, 'Past']]) {
    const cls = new Set(['ev__tag', 'ev__tag--active']), attrs = {};
    const el = { textContent: 'Active', setAttribute: (k, v) => { attrs[k] = v; }, classList: { toggle: (c, on) => { on ? cls.add(c) : cls.delete(c); } } };
    const ctx = { RAINWARN: { active }, RAINWARN_STALE: stale, $$: () => [el], t: k => ({ 'ev.st.active': 'Active', 'ev.st.past': 'Past' })[k] };
    vm.createContext(ctx); vm.runInContext(fn + 'renderEvStatus();', ctx);
    assert.strictEqual(el.textContent, want);
    assert.strictEqual(attrs['data-i18n'], 'ev.st.' + want.toLowerCase(), 'keeps the right key for a language switch');
    assert.ok(cls.has('ev__tag--' + want.toLowerCase()) && !cls.has('ev__tag--' + (want === 'Past' ? 'active' : 'past')), [...cls].join(' '));
  }
});

if (!process.exitCode) console.log('event: all ' + passed + ' checks passed');
