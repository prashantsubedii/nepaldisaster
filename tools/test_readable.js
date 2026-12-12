// Run: node tools/test_readable.js
// Checks the "easier to read" change (changes/layout-readable.md), for older readers and weak eyes:
// no readable text below 14px, grey text and card edges bright enough in both themes, the theme follows the
// device when nothing is saved, the headline strip stands still, and phones get a light/dark switch in the menu.
// Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { TAB_OF } = require('./frame');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

const STYLE = read('assets/style.css'), AUGUST = read('assets/august.css'), PREPARE = read('assets/prepare.css');
const app = read('assets/app.js'), augustJs = read('assets/august.js');
const pages = Object.keys(TAB_OF);

/* ---------- type size ---------- */
// A size in rem (16px = 1rem). clamp() counts by its smallest value. Sizes in em or % are relative and skipped.
function rem(v) {
  v = v.trim();
  const c = v.match(/^clamp\(\s*([^,]+),/); if (c) return rem(c[1]);
  const m = v.match(/^(\d*\.?\d+)(rem|px)$/); if (!m) return null;
  return m[2] === 'px' ? +m[1] / 16 : +m[1];
}
function smallSizes(css) {
  const out = [];
  const lines = css.split('\n');
  lines.forEach((line, i) => {
    // The value stops at ; } ! or a quote, so the same scan reads a stylesheet, a style="..." attribute and CSS
    // written inside a JavaScript string.
    const decl = /(?:^|[;{\s"'`])font-size:\s*([^;}!"'`]+)/g, short = /(?:^|[;{\s"'`])font:\s*(?:\d{3}\s+|normal\s+|bold\s+|italic\s+)*([\d.]+(?:rem|px))/g;
    for (const re of [decl, short]) {
      let m; while ((m = re.exec(line))) {
        const r = rem(m[1]);
        if (r !== null && r < 0.875 && !/readable-allow:/.test(line)) out.push((i + 1) + ': ' + line.trim().slice(0, 120));
      }
    }
  });
  return out;
}

test('no readable text below 0.875rem (14px) in the site stylesheets, except the justified allowlist', () => {
  for (const [name, css] of [['style.css', STYLE], ['august.css', AUGUST], ['prepare.css', PREPARE]]) {
    const small = smallSizes(css);
    assert.deepStrictEqual(small, [], name + ' has text below 14px:\n  ' + small.join('\n  '));
  }
});

// Every page, script and server file that can put text on screen: inline style="font-size:...", <style> blocks,
// and CSS or style attributes built in JavaScript strings.
const SOURCES = [
  ...fs.readdirSync(root).filter(f => f.endsWith('.html')),
  ...['assets', 'lib', 'api'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f)),
];
test('no text below 14px in page markup or in scripts (inline styles, <style> blocks, CSS in strings)', () => {
  assert.ok(SOURCES.includes('relief.html') && SOURCES.includes('assets/app.js') && SOURCES.includes('lib/lite.js'), 'the scan covers pages, scripts and lib');
  for (const f of SOURCES) {
    const small = smallSizes(read(f));
    assert.deepStrictEqual(small, [], f + ' has text below 14px:\n  ' + small.join('\n  '));
  }
});

test('words drawn in SVG are 14px, or 12px for labels on a chart (owner stats page) or on the map', () => {
  for (const f of SOURCES) read(f).split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/font-size="(\d*\.?\d+)(?:px)?"/g)) {
      const min = f === 'assets/admin.js' ? 12 : 14;
      assert.ok(+m[1] >= min, f + ':' + (i + 1) + ' font-size="' + m[1] + '" is below ' + min);
    }
  });
});

test('the allowlist stays short: only text drawn on the map, the map credit and the thumbnail mark', () => {
  const allowed = STYLE.split('\n').filter(l => /readable-allow:/.test(l));
  assert.ok(allowed.length <= 5, allowed.length + ' allowlisted sizes');
  for (const l of allowed) {
    assert.ok(/mlab--dist|mlab--city|leaflet-control-attribution|pic--row \.pic__file/.test(l), 'unexpected allowlist entry: ' + l.trim().slice(0, 80));
    const r = rem((l.match(/font-size:\s*([^;}!]+)/) || [])[1] || '');
    assert.ok(r !== null && r >= 0.75, 'even allowlisted text is at least 12px: ' + l.trim().slice(0, 80));
  }
});

test('the phone tab bar labels are 14px too', () => {
  const rule = STYLE.match(/\.hx__tabs a, \.hx__tabs button\{[^}]*\}/)[0];
  assert.ok(/font-size: 0\.875rem/.test(rule), rule);
});

/* ---------- colour tokens ---------- */
const lum = hex => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(full.substr(i, 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
};
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Every leaf rule, with the at-rules around it: [{ sel, at, body }].
function rules(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [], stack = [];
  let i = 0, start = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '{') { stack.push({ head: css.slice(start, i).trim(), at: i }); start = i + 1; }
    else if (ch === '}') {
      const open = stack.pop();
      if (open && !open.head.startsWith('@')) out.push({ sel: open.head, at: stack.map(s => s.head).join(' '), body: css.slice(open.at + 1, i) });
      start = i + 1;
    }
    i++;
  }
  return out;
}
const DARK_MEDIA = /prefers-color-scheme:\s*dark/;
// The token values a theme ends up with: style.css, then august.css (it loads later), last one wins.
function theme(which) {
  const t = {};
  for (const css of [STYLE, AUGUST]) for (const r of rules(css)) {
    const sels = r.sel.split(',').map(s => s.trim());
    const hit = which === 'light' ? sels.includes(':root') && !r.at
      : which === 'dark' ? sels.includes(':root[data-theme="dark"]') && !r.at
      : sels.includes(':root:not([data-theme="light"])') && DARK_MEDIA.test(r.at);
    if (!hit) continue;
    for (const m of r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) t[m[1]] = m[2].trim();
  }
  return t;
}
const LIGHT = theme('light');
const DARK = Object.assign({}, LIGHT, theme('dark'));
const DARK_DEVICE = Object.assign({}, LIGHT, theme('darkMedia'));
const val = (t, k, depth = 0) => {
  const v = t[k]; assert.ok(v, k + ' is not set');
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) { assert.ok(depth < 5, k + ' refers in a loop'); return val(t, ref[1], depth + 1); }
  assert.ok(/^#[0-9a-fA-F]{3,6}$/.test(v), k + ' is ' + v + ', not a hex colour');
  return v;
};
const ratio = (t, fg, bg) => contrast(val(t, fg), val(t, bg));

test('--faint is at least 5:1 on the page (paper) and on cards (paper-2), in both themes', () => {
  for (const [name, t] of [['light', LIGHT], ['dark', DARK], ['dark (device setting)', DARK_DEVICE]])
    for (const bg of ['--paper', '--paper-2']) {
      const r = ratio(t, '--faint', bg);
      assert.ok(r >= 5, name + ': --faint ' + val(t, '--faint') + ' on ' + bg + ' ' + val(t, bg) + ' is ' + r.toFixed(2));
    }
});

test('--muted is at least 7:1 on cards in dark, and at least 4.5:1 everywhere', () => {
  for (const t of [DARK, DARK_DEVICE]) assert.ok(ratio(t, '--muted', '--paper-2') >= 7, 'dark --muted ' + ratio(t, '--muted', '--paper-2').toFixed(2));
  for (const t of [LIGHT, DARK, DARK_DEVICE]) for (const bg of ['--paper', '--paper-2', '--paper-3'])
    assert.ok(ratio(t, '--muted', bg) >= 4.5, '--muted on ' + bg + ' ' + ratio(t, '--muted', bg).toFixed(2));
});

test('card edges show in dark: --line at least 1.6:1 on cards, --line-strong clearly stronger', () => {
  for (const t of [DARK, DARK_DEVICE]) {
    const line = ratio(t, '--line', '--paper-2'), strong = ratio(t, '--line-strong', '--paper-2');
    assert.ok(line >= 1.6, '--line ' + val(t, '--line') + ' on paper-2 is ' + line.toFixed(2));
    assert.ok(ratio(t, '--rule', '--paper-2') >= 1.6, '--rule on paper-2 ' + ratio(t, '--rule', '--paper-2').toFixed(2));
    assert.ok(strong >= line + 0.5, '--line-strong ' + strong.toFixed(2) + ' vs --line ' + line.toFixed(2));
  }
});

test('the two places that define dark colours agree', () => {
  const d = theme('dark'), m = theme('darkMedia');
  for (const k of ['--paper', '--paper-2', '--paper-3', '--ink', '--ink-2', '--muted', '--faint', '--rule', '--rule-2', '--line', '--line-strong',
    '--sev-safe-t', '--sev-warn-t', '--sev-crit-t', '--sev-adv-t'])
    assert.strictEqual(m[k], d[k], k + ': data-theme="dark" has ' + d[k] + ', the device-setting block has ' + m[k]);
});

test('coloured figures and status words are at least 4.5:1 on cards in both themes', () => {
  for (const [name, t] of [['light', LIGHT], ['dark', DARK], ['dark (device setting)', DARK_DEVICE]])
    for (const k of ['--sev-safe-t', '--sev-warn-t', '--sev-crit-t', '--sev-adv-t']) {
      const r = ratio(t, k, '--paper-2');
      assert.ok(r >= 4.5, name + ': ' + k + ' ' + val(t, k) + ' is ' + r.toFixed(2));
    }
  for (const k of ['normal', 'warning', 'danger', 'rain'])
    assert.ok(new RegExp('\\.tile--' + k + ' \\.tile__v\\{ color: var\\(--sev-[a-z]+-t\\); \\}').test(STYLE), 'the ' + k + ' reading uses a text colour token');
});

// Every rule in the site stylesheets that colours text with a severity token. Text takes the --sev-*-t tokens, which
// are checked on the page and on cards in every theme. The raw --sev-* fills are only allowed
// as text inside the map popup, which is always Leaflet's white box, and there they must reach 4.5:1 on white.
test('every rule that colours text with a severity token reads at 4.5:1 or more', () => {
  const POPUP = /^\.mpop/;
  let seen = 0;
  for (const [name, css] of [['style.css', STYLE], ['august.css', AUGUST], ['prepare.css', PREPARE]]) for (const r of rules(css)) {
    for (const m of r.body.matchAll(/(?:^|[;\s])color:\s*var\((--sev-[a-z]+(-t)?)\)/g)) {
      seen++;
      const tok = m[1], where = name + ' ' + r.sel;
      for (const [tn, t] of [['light', LIGHT], ['dark', DARK], ['dark (device setting)', DARK_DEVICE]]) {
        if (m[2]) {
          for (const bg of ['--paper', '--paper-2']) {
            const c = ratio(t, tok, bg);
            assert.ok(c >= 4.5, where + ': ' + tok + ' on ' + bg + ' in ' + tn + ' is ' + c.toFixed(2));
          }
        } else {
          assert.ok(r.sel.split(',').every(x => POPUP.test(x.trim())), where + ' colours text with ' + tok + ': use ' + tok + '-t');
          const c = contrast(val(t, tok), '#FFFFFF');
          assert.ok(c >= 4.5, where + ': ' + tok + ' on the white popup in ' + tn + ' is ' + c.toFixed(2));
        }
      }
    }
  }
  assert.ok(seen >= 10, 'found ' + seen + ' rules');
});

test('the text-only page (/lite) badges read at 4.5:1 or more in light and dark', () => {
  const lite = read('lib/lite.js');
  const tokens = str => Object.fromEntries([...str.matchAll(/(--[\w-]+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
  const light = tokens(lite.match(/':root\{([^}]*)'\s*\+\s*'([^}]*)\}'/).slice(1).join(''));
  const dark = Object.assign({}, light, tokens(lite.match(/@media\(prefers-color-scheme:dark\)\{:root\{([^}]*)'\s*\+\s*'([^}]*)\}\}/).slice(1).join('')));
  const used = [...lite.matchAll(/\.b-[a-z]+\{color:var\((--sev-[a-z]+)\)\}/g)].map(m => m[1]);
  assert.ok(used.length >= 3, 'badge colours found');
  for (const [tn, t] of [['light', light], ['dark', dark]]) for (const k of used) for (const bg of ['--b-bg', '--paper']) {
    const c = contrast(t[k], t[bg]);
    assert.ok(c >= 4.5, 'lite ' + tn + ': ' + k + ' ' + t[k] + ' on ' + bg + ' is ' + c.toFixed(2));
  }
});

test('the light status card: map outline and button edges at least 3:1; footer small print at least 7:1', () => {
  const r = rules(AUGUST).find(x => x.sel === ':root[data-theme="light"] .now__card:not(.now--warning):not(.now--danger)');
  const tok = k => r.body.match(new RegExp(k + ':var\\((--[\\w-]+)\\)'))[1];
  for (const k of ['--agc-land-edge', '--agc-btn']) {
    for (const bg of ['--paper-2', '--paper-3']) assert.ok(ratio(LIGHT, tok(k), bg) >= 3, k + ' on ' + bg + ' ' + ratio(LIGHT, tok(k), bg).toFixed(2));
  }
  const dark = rules(AUGUST).find(x => x.sel === '.now__card').body;
  const hex = k => dark.match(new RegExp(k + ':(#[0-9a-fA-F]{6})'))[1];
  assert.ok(contrast(hex('--agc-land-edge'), '#151a23') >= 3, 'dark card map outline ' + contrast(hex('--agc-land-edge'), '#151a23').toFixed(2));
  const slate = [...STYLE.matchAll(/--slate:\s*(#[0-9A-Fa-f]{6})/g)].map(m => m[1]);
  assert.ok(slate.length >= 2, 'footer backgrounds found');
  for (const bg of slate) assert.ok(contrast(LIGHT['--foot-ink-3'], bg) >= 7, '--foot-ink-3 ' + LIGHT['--foot-ink-3'] + ' on ' + bg + ' ' + contrast(LIGHT['--foot-ink-3'], bg).toFixed(2));
});

/* ---------- light or dark ---------- */
function themeCode() {
  const a = app.indexOf('const THEME_KEY'), b = app.indexOf('function applyTheme');
  assert.ok(a >= 0 && b > a, 'theme code found in app.js');
  return app.slice(a, b).replace('const THEME_KEY', 'var THEME_KEY');
}
function fakeEnv(saved, deviceDark) {
  const store = saved == null ? {} : { nd_theme: saved };
  const attrs = {};
  return {
    window: { matchMedia: q => ({ matches: /dark/.test(q) && deviceDark }) },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } },
    attrs, store,
  };
}
const CASES = [
  [null, true, 'dark'], [null, false, 'light'],
  ['light', true, 'light'], ['dark', false, 'dark'],
  ['system', true, 'dark'], ['system', false, 'light'], ['nonsense', true, 'dark'],
];

test('storedTheme(): a saved choice wins; with nothing saved it follows the device', () => {
  for (const [saved, dev, want] of CASES) {
    const env = fakeEnv(saved, dev);
    const ctx = { window: env.window, localStorage: env.localStorage };
    vm.createContext(ctx); vm.runInContext(themeCode(), ctx);
    assert.strictEqual(vm.runInContext('storedTheme()', ctx), want, 'saved ' + saved + ', device ' + (dev ? 'dark' : 'light'));
  }
});

test('the switch still works where the browser refuses to save (private mode): the choice is kept for the visit', () => {
  const env = fakeEnv(null, false);
  const ctx = { window: env.window, document: { documentElement: { setAttribute() {} }, querySelector: () => null, getElementById: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() { throw new Error('QuotaExceededError'); } }, t: k => k };
  vm.createContext(ctx);
  const a = app.indexOf('function applyTheme'), b = app.indexOf('function updateThemeBtn');
  vm.runInContext(themeCode() + app.slice(a, b) + 'function updateThemeBtn(){}', ctx);
  assert.strictEqual(vm.runInContext('storedTheme()', ctx), 'light');
  vm.runInContext('toggleTheme()', ctx);
  assert.strictEqual(vm.runInContext('storedTheme()', ctx), 'dark', 'first tap');
  vm.runInContext('toggleTheme()', ctx);
  assert.strictEqual(vm.runInContext('storedTheme()', ctx), 'light', 'second tap');
});

test('assets/theme.js applies the same rule on <html> before the first paint', () => {
  const code = read('assets/theme.js');
  for (const [saved, dev, want] of CASES) {
    if (saved === 'system') continue;   // only app.js migrates the old "system" value; theme.js then just follows the device
    const env = fakeEnv(saved, dev);
    const ctx = { window: env.window, localStorage: env.localStorage, document: env.document };
    vm.createContext(ctx); vm.runInContext(code, ctx);
    assert.strictEqual(env.attrs['data-theme'], want, 'saved ' + saved + ', device ' + (dev ? 'dark' : 'light'));
  }
  const env = fakeEnv(null, true);
  const ctx = { window: env.window, localStorage: { getItem() { throw new Error('blocked'); } }, document: env.document };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  assert.strictEqual(env.attrs['data-theme'], 'dark', 'still follows the device when storage is blocked');
});

test('no page forces dark: no hard-coded data-theme on <html>, and theme.js loads in <head> before the stylesheet', () => {
  for (const f of fs.readdirSync(root).filter(x => x.endsWith('.html'))) {
    const html = read(f);
    const tag = html.match(/<html[^>]*>/)[0];
    assert.ok(!/data-theme=/.test(tag), f + ': ' + tag);
  }
  for (const p of pages) {
    const html = read(p), head = html.slice(0, html.indexOf('</head>'));
    const s = head.indexOf('<script src="assets/theme.js"></script>'), css = head.search(/<link rel="stylesheet" href="assets\/style\.css/);
    assert.ok(s > 0, p + ': loads assets/theme.js in <head>');
    assert.ok(s < css, p + ': theme.js comes before style.css');
    assert.ok(head.indexOf('Content-Security-Policy') < s, p + ': after the security policy');
    const ext = head.search(/<(?:link rel="stylesheet"|script) [^>]*(?:href|src)="https?:/);
    assert.ok(ext < 0 || s < ext, p + ': theme.js comes before any file from another site, so it never waits on one');
  }
  assert.ok(read('sw.js').includes("'/assets/theme.js'"), 'the offline copy keeps theme.js');
});

/* ---------- the headline strip ---------- */
test('the LIVE strip has no CSS animation and no looping second copy; it glides from script, still for less motion', () => {
  const agt = rules(AUGUST).filter(r => /\.agt/.test(r.sel));
  assert.ok(agt.length > 0, 'strip rules found');
  for (const r of agt) assert.ok(!/animation|transition/.test(r.body), r.sel + ' still moves: ' + r.body.trim());
  assert.ok(!/@keyframes\s+agrun/.test(AUGUST), 'the scrolling keyframes are gone');
  assert.ok(/\.agt__v\{[^}]*overflow-x:\s*auto/.test(AUGUST), 'the row can be swiped sideways');
  const strip = augustJs.slice(augustJs.indexOf('function strip()'), augustJs.indexOf('function riverMap()'));
  assert.ok(!/aria-hidden|--agt-s|tabindex="-1"/.test(strip), 'no hidden duplicate for a loop');
  assert.ok(/<a href="\$\{esc\(safeUrl\(g\.url\)\)\}"/.test(strip), 'each headline is a link to its story');
  const glide = augustJs.slice(augustJs.indexOf('function glide('), augustJs.indexOf('function riverMap()'));
  assert.ok(/prefers-reduced-motion: reduce/.test(augustJs) && /if\(tick\|\|still\(\)\) return;/.test(glide), 'no motion for a reader who asked for less');
  assert.ok(/mouseenter/.test(glide) && /focusin/.test(glide) && /touchstart/.test(glide), 'it holds still under the pointer, on focus and after a touch');
});

test('reduced motion still turns animation off everywhere', () => {
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]{0,200}animation-duration: \.001ms !important;/.test(STYLE));
  assert.ok(/@media \(prefers-reduced-motion:reduce\)\{ \.agj\{ animation:none; \} \}/.test(AUGUST), 'the Just in card');
});

/* ---------- labels ---------- */
// The headings that keep capitals by agreement are listed in DESIGN_RULES.md ("Heading exception"); the status card
// headline is the home page's title, and the wordmark is the logo. Nothing else may be in capitals or spaced out.
const RULES_MD = read('DESIGN_RULES.md');
const CAPS_OK = new Set([...RULES_MD.match(/\*\*Heading exception[^\n]*/)[0].matchAll(/`([^`]+)`/g)].map(m => m[1]).filter(x => /^\./.test(x)));
test('DESIGN_RULES.md lists the headings that keep capitals', () => {
  for (const k of ['.pagehead h1', '.sec-head h2', '.acc__t', '.now__h']) assert.ok(CAPS_OK.has(k), k);
});
test('labels and buttons are not capitals or spaced out; only page titles and section titles keep their capitals', () => {
  const heading = x => CAPS_OK.has(x) || CAPS_OK.has(x.replace(/^\.now--calm /, ''));
  for (const [name, css] of [['style.css', STYLE], ['august.css', AUGUST], ['prepare.css', PREPARE]]) for (const r of rules(css)) {
    const sels = r.sel.split(',').map(x => x.trim());
    if (/text-transform:\s*uppercase/.test(r.body))
      for (const x of sels) assert.ok(heading(x) || (name === 'style.css' && x === '.brand__name'), name + ': capitals on ' + x);
    const ls = r.body.match(/letter-spacing:\s*\+?(\d*\.?\d+)em/);
    if (ls && +ls[1] > 0)
      assert.ok(+ls[1] <= 0.01 && sels.every(heading), name + ': letter-spacing ' + ls[1] + 'em on ' + r.sel);
  }
  // In Nepali the headings are not turned into capitals.
  for (const x of CAPS_OK) {
    if (!/[a-z]/.test(x) || x === '.hcard h2') continue;   // .hcard h2 is listed but no longer styled
    const ne = [...rules(STYLE), ...rules(AUGUST)].some(r => /text-transform:\s*none/.test(r.body) &&
      r.sel.split(',').map(y => y.trim()).includes('html[lang="ne"] ' + x));
    assert.ok(ne, 'no Nepali override for ' + x);
  }
  assert.ok(!/class="agt__tag">LIVE</.test(augustJs), 'the strip label is in sentence case');
});

/* ---------- light status card ---------- */
test('the home status card is light in light mode, except while it shows a warning or danger', () => {
  const r = rules(AUGUST).find(x => x.sel === ':root[data-theme="light"] .now__card:not(.now--warning):not(.now--danger)');
  assert.ok(r, 'light card rule');
  assert.ok(/--agc-bg:var\(--paper-2\)/.test(r.body) && /--agc-ink:var\(--ink\)/.test(r.body), r.body);
  assert.ok(/background:var\(--agc-bg\) !important/.test(AUGUST), 'the card takes its background from the variable');
  const card = rules(AUGUST).find(x => x.sel === '.now__card, .now__card.now--calm');
  assert.ok(card && !/#fff|--ag-ink-2/.test(card.body), 'no fixed dark colours on the card itself');
});

/* ---------- theme switch in the phone menu ---------- */
test('the phone menu has a real light/dark button, at least 48px tall, shown where the header button is hidden', () => {
  for (const p of pages) {
    const menu = read(p).match(/<div class="hx__menu" id="hxMore" hidden>[\s\S]*?(?=\s*<div class="hx__tools">)/)[0];
    const b = menu.match(/<button class="hx__themesw" type="button" data-theme-switch[^>]*>[\s\S]*?<\/button>/);
    assert.ok(b, p + ': theme switch in the menu');
    assert.ok(/<span data-theme-label>[^<]+<\/span>/.test(b[0]), p + ': has words, not only an icon');
  }
  const btn = STYLE.match(/\.hx__themesw\{[^}]*\}/)[0];
  const h = btn.match(/min-height:\s*(\d+)px/);
  assert.ok(h && +h[1] >= 48, 'min-height ' + (h && h[1]));
  assert.ok(/@media \(max-width: 560px\)\{\s*\.hx__theme\{ display: block; \}[\s\S]*?\.hx__icon#themeBtn\{ display: none; \}/.test(STYLE),
    'shown on phones, in the same rule that hides the header button');
  assert.ok(/^\.hx__theme\{ display: none; \}/m.test(STYLE), 'hidden on wider screens, where the header button is');
});

test('the switch has English and Nepali words, is wired to toggleTheme() and updated by updateThemeBtn()', () => {
  const DEV = /[\u0900-\u097F]/;
  for (const k of ['theme.sw.light', 'theme.sw.dark']) {
    const vals = [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]+)"', 'g'))].map(m => m[1]);
    assert.strictEqual(vals.length, 2, k + ': one English and one Nepali string');
    assert.ok(vals.some(v => !DEV.test(v)) && vals.some(v => DEV.test(v)), k + ': ' + vals.join(' / '));
  }
  assert.ok(/\$\$\("\[data-theme-switch\]"\)\.forEach\(sw=>sw\.addEventListener\("click", toggleTheme\)\)/.test(app), 'wired to toggleTheme');
  const upd = app.slice(app.indexOf('function updateThemeBtn'), app.indexOf('applyTheme();', app.indexOf('function updateThemeBtn')));
  assert.ok(/data-theme-switch/.test(upd) && /t\("theme\.sw\." \+ to\)/.test(upd), 'updateThemeBtn writes the label');

  // run updateThemeBtn() against a fake page: the words say what a tap does, in the reader's language
  const label = { textContent: '' }, sw = { dataset: {}, querySelector: () => label };
  for (const [lang, saved, want] of [['en', 'light', 'Switch to dark colours'], ['en', 'dark', 'Switch to light colours'], ['ne', 'light', 'अँध्यारो रङमा बदल्नुहोस्'], ['ne', 'dark', 'उज्यालो रङमा बदल्नुहोस्']]) {
    const env = fakeEnv(saved, false);
    const I18N = { en: {}, ne: {} };
    for (const m of app.matchAll(/"(theme\.sw\.(?:light|dark))":"([^"]+)"/g)) I18N[/[\u0900-\u097F]/.test(m[2]) ? 'ne' : 'en'][m[1]] = m[2];
    const ctx = { window: env.window, localStorage: env.localStorage, I18N, LANG: lang,
      document: { getElementById: () => null, querySelectorAll: () => [sw] } };
    vm.createContext(ctx);
    vm.runInContext(themeCode() + '\nvar t = k => (I18N[LANG] && I18N[LANG][k]) || k;\n' + upd, ctx);
    vm.runInContext('updateThemeBtn()', ctx);
    assert.strictEqual(label.textContent, want, lang + ' ' + saved);
    assert.strictEqual(sw.dataset.mode, saved);
  }
});

if (!process.exitCode) console.log('readable: all ' + passed + ' checks passed');
