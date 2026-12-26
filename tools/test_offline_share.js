// Run: node tools/test_offline_share.js
// Checks layout step 10. The offline page (offline.html): the emergency numbers are written into the page as
// tap-to-call links with 1234 first, in English and Nepali, with no inline scripts, a "try again" link and links only to
// pages sw.js really keeps. The service worker (sw.js): keeps offline.html, and shows it only when a page can't
// load and was never saved; a page that loads, even slowly, or a server's error page is shown as it is, and
// scripts, styles and live feeds are untouched. The "Share this page" box (assets/app.js initPageShare): on the
// pages people send to family, with the phone's share sheet or copy, WhatsApp, Viber and SMS, sharing the
// page's title and plain address. Every new word has English and Nepali. Plain node, no dependencies.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0, failed = 0;
const pending = [];
const test = (name, fn) => {
  const done = () => { passed++; }, bad = e => { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.stack || e)); process.exitCode = 1; };
  try { const r = fn(); if (r && r.then) pending.push(r.then(done, bad)); else done(); } catch (e) { bad(e); }
};

const off = read('offline.html'), sw = read('sw.js'), app = read('assets/app.js');
const DEV = /[ऀ-ॿ]/;
const text = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const PAGES = eval(sw.match(/const PAGES = (\[[^\]]*\]);/)[1]);

/* ---------- the offline page ---------- */
test('offline.html has the emergency numbers as tap-to-call links, 1234 first', () => {
  const tels = [...off.matchAll(/href="tel:(\d+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(tels, ['1234', '100', '101', '102', '1114', '1115']);
  for (const n of tels) assert.ok(new RegExp('href="tel:' + n + '"><b>' + n + '</b>').test(off), n + ' is written on the link');
});

test('the numbers carry the same words as the safety guides, in English and Nepali', () => {
  // prepare.html's list (1234 is worded as on the header's Call button: hx.c.1234 in app.js)
  const sec = read('prepare.html').match(/<ul class="prep-nums">[\s\S]*?<\/ul>/)[0];
  for (const li of sec.match(/<li>[\s\S]*?<\/li>/g)) {
    const tel = li.match(/tel:(\d+)/)[1];
    const mine = off.match(new RegExp('<li><a class="num" href="tel:' + tel + '">[\\s\\S]*?</li>'))[0];
    for (const m of li.matchAll(/<span lang="(en|ne)">([^<]+)<\/span>/g)) {
      if (/^[0-9०-९]+$/.test(m[2])) continue;
      assert.ok(mine.includes(m[2]), tel + ': "' + m[2] + '" as in prepare.html');
    }
  }
  const hot = off.match(/<li><a class="num" href="tel:1234">[\s\S]*?<\/li>/)[0];
  const words = k => [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
  for (const w of words('hx.c.1234')) assert.ok(hot.includes(w), '1234: ' + w);
});

test('the offline page needs no script to be read: only theme.js, kept by sw.js, and nothing inline', () => {
  assert.deepStrictEqual(off.match(/<script[^>]*>[\s\S]*?<\/script>/gi), ['<script src="/assets/theme.js"></script>']);
  assert.ok(sw.includes("'/assets/theme.js'"), 'theme.js is kept for offline');
  assert.ok(!/\son[a-z]+=/i.test(off), 'no inline handlers');
  const csp = off.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.ok(/default-src 'none'/.test(csp) && /script-src 'self';/.test(csp), csp);
});

test('the style block matches the hash in the page policy (update the hash after editing the style)', () => {
  const css = off.match(/<style>([\s\S]*?)<\/style>/)[1];
  const h = crypto.createHash('sha256').update(css, 'utf8').digest('base64');
  assert.ok(off.includes("style-src 'sha256-" + h + "'"), 'expected sha256-' + h);
  assert.strictEqual((off.match(/<style/g) || []).length, 1, 'one style block');
  assert.ok(!/style="/.test(off), 'no style attributes (the hash does not allow them)');
});

test('it says the reader is offline, and has a try again link, in English and Nepali', () => {
  const t = text(off);
  assert.ok(t.includes('You are offline') && t.includes('तपाईं अफलाइन हुनुहुन्छ'));
  const again = off.match(/<a class="again" href="">([\s\S]*?)<\/a>/);
  assert.ok(again, 'try again reloads the same address');
  assert.ok(again[1].includes('Try again') && DEV.test(again[1]));
});

test('every English line on the offline page has its Nepali beside it', () => {
  const body = off.slice(off.indexOf('<main>'), off.indexOf('</main>'));
  for (const el of body.match(/<(h1|h2|p|li)[^>]*>[\s\S]*?<\/\1>/g)) {
    const t = text(el);
    if (t === 'NepalDisaster.com') continue;
    const ne = el.startsWith('<p lang="ne"'), pair = el.startsWith('<p>') && body.includes(el + '\n  <p lang="ne">');
    assert.ok(ne || pair || DEV.test(t), 'no Nepali: ' + t);
  }
  const en = body.match(/<p>[^<]+<\/p>/g) || [];
  for (const p of en) assert.ok(body.includes(p + '\n  <p lang="ne">'), 'Nepali under: ' + text(p));
});

test('the pages it links to are ones sw.js keeps, by absolute address (it is shown at any address)', () => {
  const links = [...off.matchAll(/<a [^>]*href="([^"]*)"/g)].map(m => m[1]).filter(h => !/^tel:/.test(h) && h !== '');
  assert.ok(links.length >= 3, 'some saved pages are listed');
  assert.ok(links.includes('/prepare'), 'the safety guides');
  for (const h of links) {
    assert.ok(h.startsWith('/'), h + ' is absolute');
    assert.ok(PAGES.includes(h) && h !== '/offline', h + ' is kept by sw.js');
  }
  assert.ok(!off.includes('/lite'), '/lite is never kept, so it is not offered');
});

test('the offline page stays out of the frame and the sitemap, and is not indexed', () => {
  const { TAB_OF } = require('./frame');
  assert.ok(!('offline.html' in TAB_OF));
  assert.ok(/const EXCLUDE = new Set\(\[[^\]]*'offline\.html'/.test(read('tools/build_seo.js')));
  assert.ok(!read('sitemap.xml').includes('/offline<'));
  assert.ok(off.includes('<meta name="robots" content="noindex" />'));
});

/* ---------- the service worker ---------- */
function runSW(fetchImpl, saved) {
  const listeners = {};
  const store = {};
  const keyOf = k => (typeof k === 'string' ? k : new URL(k.url).pathname);
  const cache = name => (store[name] = store[name] || new Map(), {
    match: async k => store[name].get(keyOf(k)),
    put: async (k, r) => { store[name].set(keyOf(k), r); },
    keys: async () => [...store[name].keys()],
    delete: async k => store[name].delete(keyOf(k)),
  });
  const caches = {
    open: async n => cache(n),
    match: async k => { for (const n of Object.keys(store)) { const r = store[n].get(keyOf(k)); if (r) return r; } },
    keys: async () => Object.keys(store),
    delete: async n => delete store[n],
  };
  const ctx = {
    self: { addEventListener: (t, f) => { listeners[t] = f; }, location: { origin: 'https://www.nepaldisaster.com' } },
    caches, fetch: fetchImpl, URL, Promise, Error, Response: { error: () => ({ type: 'error' }) },
    setTimeout: fn => { Promise.resolve().then(fn); return 0; },   // the 4-second wait runs out at once
  };
  vm.createContext(ctx);
  vm.runInContext(sw, ctx);
  const shell = /const VERSION = '([^']+)'/.exec(sw)[1] + '-shell';
  for (const [k, v] of Object.entries(saved || {})) cache(shell).put(k, v);
  const go = (url, mode) => {
    const ev = { request: { url: 'https://www.nepaldisaster.com' + url, method: 'GET', mode: mode || 'navigate' }, respondWith(p) { this.p = p; } };
    listeners.fetch(ev);
    return ev.p;
  };
  return { listeners, go, store, shell };
}
const res = (body, extra) => Object.assign({ ok: true, status: 200, redirected: false, body, clone() { return this; } }, extra);
const OFFLINE = res('offline page'), HOME = res('home page'), PREP = res('saved guides');
const noSignal = () => Promise.reject(new TypeError('Failed to fetch'));
const later = r => () => new Promise(ok => setTimeout(() => ok(r), 5));

test('sw.js keeps offline.html with the pages, and its cache version moved on', () => {
  assert.ok(PAGES.includes('/offline'));
  const v = /const VERSION = 'nd-v(\d+)'/.exec(sw);
  assert.ok(v && +v[1] >= 3, 'the version was bumped so the new page is saved');
  assert.ok(fs.existsSync(path.join(root, 'offline.html')));
});

test('with no signal, a page that was never saved opens the offline page', async () => {
  const { go } = runSW(noSignal, { '/offline': OFFLINE, '/': HOME });
  assert.strictEqual(await go('/district/gorkha'), OFFLINE);
  assert.strictEqual(await go('/nepal-floods'), OFFLINE);
});

test('with no signal, a saved page opens from the phone, not the offline page', async () => {
  const { go } = runSW(noSignal, { '/offline': OFFLINE, '/': HOME, '/prepare': PREP });
  assert.strictEqual(await go('/prepare'), PREP);
  assert.strictEqual(await go('/prepare.html'), PREP);
});

test('a page that loads is shown, even an error page from the server, and never swapped for the offline page', async () => {
  const page = res('fresh page');
  assert.strictEqual(await runSW(() => Promise.resolve(page), { '/offline': OFFLINE }).go('/stats'), page);
  const gone = res('not found', { ok: false, status: 404 });
  assert.strictEqual(await runSW(() => Promise.resolve(gone), { '/offline': OFFLINE }).go('/no-such-page'), gone);
});

test('a slow page that was never saved is waited for, not replaced by the offline page', async () => {
  const page = res('slow page');
  const s = runSW(later(page), { '/offline': OFFLINE });
  assert.strictEqual(await s.go('/nepal-floods'), page);
  await new Promise(r => setTimeout(r, 10));
  assert.strictEqual(s.store[s.shell].get('/nepal-floods'), page, 'and it is saved for next time');
});

test('without a saved offline page it falls back to the saved home page, as before', async () => {
  assert.strictEqual(await runSW(noSignal, { '/': HOME }).go('/weather-x'), HOME);
  assert.strictEqual((await runSW(noSignal, {}).go('/weather-x')).type, 'error');
});

test('only page navigations get the offline page: scripts, styles and live feeds are untouched', async () => {
  const s = runSW(noSignal, { '/offline': OFFLINE, '/': HOME });
  await assert.rejects(s.go('/assets/app.js', 'no-cors'), 'a script with no signal and no copy still fails');
  assert.strictEqual(s.go('/api/news?feed=now', 'navigate'), undefined, '/api goes straight to the network');
  assert.strictEqual(s.go('/lite', 'navigate'), undefined, '/lite goes straight to the network');
  assert.strictEqual(s.go('/assets/live_data.json', 'cors'), undefined, 'live figures go straight to the network');
});

test('the notification handlers are still there', () => {
  const { listeners } = runSW(noSignal);
  for (const t of ['install', 'activate', 'fetch', 'push', 'notificationclick', 'pushsubscriptionchange']) assert.ok(listeners[t], t);
});

/* ---------- share this page ---------- */
const block = app.slice(app.indexOf('/* SHARE THIS PAGE'), app.indexOf('if(document.readyState!=="loading") initPageShare();'));
const SHARE = ['flood-details', 'nepal-floods', 'stats', 'prepare', 'highway-updates', 'safe', 'people'];

function runShare(page, opts) {
  opts = opts || {};
  const I18N = { en: {}, ne: {} };
  const lang = opts.lang || 'en';
  const shared = [], copied = [];
  let inserted = null, handler = null, before = null;
  const html = read(page + '.html');
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const title = text(html.match(/<title>([^<]*)<\/title>/)[1]).replace(/&#39;/g, "'");
  const box = {
    attrs: {}, innerHTML: '', className: '', id: '',
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, f) { handler = f; },
    querySelector: () => ({ hidden: true }),
  };
  const keep = html.includes('<section class="keep"') ? { keep: true } : null;
  const main = { insertBefore(el, ref) { inserted = el; before = ref; }, appendChild(el) { inserted = el; } };
  const sel = s => (s === 'main' ? main : s === 'main > section.keep' ? keep : s === '#pageShare' ? null : null);
  const ctx = {
    I18N, LANG: lang, $: sel,
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    _dcCopy: s => copied.push(s),
    navigator: opts.share ? { share: o => { shared.push(o); return Promise.resolve(); } } : {},
    location: { pathname: opts.path || '/' + page, origin: 'https://www.nepaldisaster.com' },
    document: { title, createElement: () => box, querySelector: s => (s === 'link[rel="canonical"]' && canon ? { href: canon } : null) },
  };
  vm.createContext(ctx);
  vm.runInContext(block + ';var t=k=>(I18N[LANG]&&I18N[LANG][k])||I18N.en[k]||k;' +
    'Object.assign(I18N.en,{"rl.share":"Share","rl.sms.send":"Send as SMS"});Object.assign(I18N.ne,{"rl.share":"सेयर गर्नुहोस्","rl.sms.send":"एसएमएस पठाउनुहोस्"});' +
    'initPageShare();', ctx);
  return { box: inserted, before, keep, canon, title, click: k => handler({ target: { closest: () => ({ dataset: { pshare: k } }) } }), shared, copied };
}

test('the share box is on the pages people send to family', () => {
  const list = eval(block.match(/const SHARE_PAGES=(\[[^\]]*\]);/)[1]);
  assert.deepStrictEqual(list, SHARE);
  for (const p of SHARE) {
    const html = read(p + '.html');
    assert.ok(html.includes('<script src="assets/app.js"'), p + ' loads app.js');
    const s = runShare(p);
    assert.ok(s.box && s.box.id === 'pageShare', p + ': box added');
    assert.strictEqual(s.before, s.keep, p + ': just above "Keep going"');
    assert.ok(s.box.innerHTML.includes('data-i18n="psh.h">Share this page<'), p + ': heading');
  }
  for (const p of ['index.html', 'alerts.html', 'news.html']) assert.strictEqual(runShare(p.replace('.html', '')).box, null, p + ' has none');
  assert.ok(runShare('stats', { path: '/stats.html' }).box, 'also at the .html address');
});

test('without a share sheet: copy link, WhatsApp, Viber and SMS, each with the title and the plain address', () => {
  for (const p of SHARE) {
    const s = runShare(p);
    assert.ok(s.canon && /^https:\/\/www\.nepaldisaster\.com\/[a-z-]+$/.test(s.canon), p + ': canonical');
    const msg = encodeURIComponent(s.title.split(' | ')[0].trim() + '\n' + s.canon).replace(/'/g, '&#39;');
    const h = s.box.innerHTML;
    assert.ok(!h.includes('data-pshare="share"'), 'no share button without a share sheet');
    assert.ok(/<span class="pshare__more">/.test(h), 'the other ways are shown');
    assert.ok(h.includes('href="https://wa.me/?text=' + msg + '"'), p + ': WhatsApp');
    assert.ok(h.includes('href="viber://forward?text=' + msg + '"'), p + ': Viber');
    assert.ok(h.includes('href="sms:?&amp;body=' + msg + '"'), p + ': SMS');
    assert.ok(!msg.includes('NepalDisaster.com%20') && !/%3F|%23/.test(msg), 'short: no site suffix, no query or hash');
    s.click('copy');
    assert.deepStrictEqual(s.copied, [s.canon], p + ': copies the plain address');
  }
});

test('with a share sheet: one Share button opens it, other ways stay hidden until it fails', async () => {
  const s = runShare('safe', { share: true, path: '/safe' });
  const h = s.box.innerHTML;
  assert.ok(h.includes('data-pshare="share" data-i18n="rl.share">Share<'));
  assert.ok(h.includes('<span class="pshare__more" hidden>'));
  assert.ok(h.includes('data-pshare="copy"'), 'copy link stays');
  s.click('share');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.shared[0])), { title: s.title.split(' | ')[0].trim(), text: s.title.split(' | ')[0].trim(), url: 'https://www.nepaldisaster.com/safe' });
});

test('Nepali: the box is written in Nepali when the reader chose Nepali', () => {
  const h = runShare('prepare', { lang: 'ne' }).box.innerHTML;
  assert.ok(h.includes('यो पृष्ठ सेयर गर्नुहोस्') && h.includes('लिङ्क कपी गर्नुहोस्') && h.includes('एसएमएस पठाउनुहोस्'));
});

test('every new word has English and Nepali, and the reused ones exist in both', () => {
  const vals = k => [...app.matchAll(new RegExp('"' + k.replace(/\./g, '\\.') + '":"([^"]*)"', 'g'))].map(m => m[1]);
  const keys = [...new Set([...block.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]))];
  assert.deepStrictEqual(keys.sort(), ['psh.copy', 'psh.h', 'psh.p', 'rl.share', 'rl.sms.send']);
  for (const k of keys) {
    const v = vals(k);
    assert.ok(v.some(x => x && !DEV.test(x)), k + ': English');
    assert.ok(v.some(x => DEV.test(x)), k + ': Nepali');
  }
});

test('the share code stays out of the home, district and highway code', () => {
  assert.ok(!/function (renderHome|_dc\w*|_hw\w*|renderHighways)\b/.test(block), 'no home, district or highway function in the block');
  assert.ok(app.indexOf('/* SHARE THIS PAGE') < app.lastIndexOf('function renderHighways'), 'not at the end of the file');
  assert.ok(!fs.readdirSync(path.join(root, 'api')).some(f => /share|offline/i.test(f)), 'no new serverless function');
});

Promise.all(pending).then(() => {
  if (!failed) console.log('offline-share: all ' + passed + ' checks passed');
});
