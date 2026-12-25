// Run: node tools/frame.js           rewrites the shared frame (header, tab bar, menu, footer page list) on every page
//      node tools/frame.js --check   changes nothing; exits 1 and names the pages whose frame is out of date
//
// Why: the header, the phone tab bar, the "More" menu and the footer's page list were copied by hand into 17 pages
// and had drifted apart (one page's menu lacked the safety guides). Now they come from this one file. Edit the
// lists below, run this, and commit the pages it changed. tools/test_frame.js runs --check.
//
// The frame (layout step 2): five tabs (Now, Map, Roads, People, Learn), the reader's saved district in the
// header, a Call button that lists the emergency numbers and works before any script loads, and a footer that
// lists every page.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const check = process.argv.includes('--check');

// Which tab each page belongs to. A page here gets the frame; 404 and the admin page do not.
const TAB_OF = {
  'index.html': 'now', 'weather.html': 'now', 'news.html': 'now', 'get-alerts.html': 'now',
  'flood-details.html': 'now', 'nepal-floods.html': 'now', 'stats.html': 'now', 'nepal-disaster.html': 'now',
  'alerts.html': 'map',
  'highway-updates.html': 'roads',
  'people.html': 'people', 'safe.html': 'people', 'missing.html': 'people', 'rescue.html': 'people', 'relief.html': 'people',
  'prepare.html': 'learn', 'history.html': 'learn', 'districts.html': 'learn',
  // Topic pages for the four things people search for most (changes/seo-search-pages-v2.md).
  'nepal-flood-warning.html': 'now',
  'nepal-earthquake.html': 'learn', 'nepal-landslide.html': 'learn', 'nepal-emergency-numbers.html': 'learn',
  'about-developer.html': null,
  'privacy.html': null,
  'status.html': null,
};
// The 77 district pages (district/<name>.html, written by tools/districts.js) get the same frame, lit on Now:
// each opens with its district's live status. Their "Keep going" list is their own (neighbouring districts),
// so this file leaves that block alone on them and tools/districts.js writes it.
const DISTRICT_DIR = 'district';
const isDistrict = page => page.startsWith(DISTRICT_DIR + '/');
const tabOf = page => (page in TAB_OF ? TAB_OF[page] : isDistrict(page) ? 'now' : undefined);
function districtPages() {
  const dir = path.join(root, DISTRICT_DIR);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort().map(f => DISTRICT_DIR + '/' + f) : [];
}

const SVG = inner => '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
const ICON = {
  now: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  roads: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  learn: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
};
const CHEV = '<svg class="hx__chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

const TABS = [
  { id: 'now', href: 'index.html', key: 'hx.now', en: 'Now' },
  { id: 'map', href: 'alerts.html', key: 'hx.map', en: 'Map' },
  { id: 'roads', href: 'highway-updates.html', key: 'hx.roads', en: 'Roads' },
  // The People tab opens the People hub (step 4). Learn opens the safety guides until Learn (step 8) exists.
  { id: 'people', href: 'people.html', key: 'hx.people', en: 'People' },
  { id: 'learn', href: 'prepare.html', key: 'hx.learn', en: 'Learn' },
];

// Same numbers and order as HELPLINES.national in assets/app.js (tools/test_frame.js checks this).
const CALLS = [
  ['1234', 'hx.c.1234', 'Disaster hotline'], ['100', 'hx.c.100', 'Police'], ['101', 'hx.c.101', 'Fire brigade'],
  ['102', 'hx.c.102', 'Ambulance'], ['103', 'hx.c.103', 'Traffic police'], ['1114', 'hx.c.1114', 'Armed Police Force'],
  ['1115', 'hx.c.1115', 'Health helpline'],
];

// The menu (desktop "More", phone menu button) and the footer list share these groups.
const P = (href, key, en, sKey, sEn) => ({ href, key, en, sKey, sEn });
const GROUPS = [
  { key: 'hx.now', en: 'Now', menuKey: 'hx.latest', menuEn: 'Warnings and floods', pages: [
    P('index.html', 'nav.home', 'Home', 'hx.home.s', "Warnings now, your district and today's weather"),
    P('weather.html', 'hx.weather.full', 'Weather and rain warning', 'nav.wx.fc.s', '5-day forecast · DHM warning · live wind'),
    P('get-alerts.html', 'hx.getal', 'Get warnings', 'hx.getal.s', 'Sign up for warnings for your district or river'),
    P('nepal-flood-warning.html', 'hx.flw', 'Flood warnings', 'hx.flw.s', 'River levels now and what to do in a flood'),
    P('flood-details.html', 'hx.bg', 'Budhi Gandaki flood report', 'hx.bg.s', '11 Oct 2026 · full report and safety'),
    P('nepal-floods.html', 'nav.fl.ov', 'Flood overview', 'nav.fl.ov.s', 'Cause, timeline & affected districts'),
    P('stats.html', 'nav.fl.stats', 'Situation details', 'nav.stats.s', 'Deaths, missing, rescued — official figures'),
    P('news.html', 'nav.news', 'Live news', 'hx.news.s', 'Latest reports from Nepali news sites'),
    P('nepal-disaster.html', 'hx.ndinfo', 'Nepal disaster information', 'hx.ndinfo.s', 'Helplines, warnings and relief in one place'),
  ] },
  { key: 'hx.map', en: 'Map', pages: [P('alerts.html', 'nav.alerts', 'Alert map', 'nav.alerts.s', 'Every warned district, plotted automatically')] },
  { key: 'hx.roads', en: 'Roads', pages: [P('highway-updates.html', 'nav.highway', 'Highway updates', 'nav.highway.s', 'Which highways are closed or blocked now')] },
  { key: 'hx.people', en: 'People', menuKey: 'hx.people', menuEn: 'People', pages: [
    P('people.html', 'hx.ppl', 'Find someone', 'hx.ppl.s', 'Search the missing and rescued lists at once'),
    P('safe.html', 'hx.safe', "I'm safe", 'hx.safe.s', 'Tell your family you are safe, or look for someone'),
    P('missing.html', 'nav.missing', 'Missing persons', 'nav.missing.s', 'Search the list · how to report'),
    P('rescue.html', 'nav.rescue', 'Rescued', 'nav.rescue.s', 'Named NDRRMA rescue registry'),
    P('relief.html', 'nav.relief', 'Relief fund', 'nav.relief.s', 'Donate to the PM Disaster Relief Fund'),
  ] },
  { key: 'hx.learn', en: 'Learn', menuKey: 'hx.ref', menuEn: 'Reference', pages: [
    P('prepare.html', 'hx.prep', 'Safety guides', 'hx.prep.s', 'Earthquake, landslide, flood and a go bag · works offline'),
    P('nepal-earthquake.html', 'hx.eq', 'Earthquakes in Nepal', 'hx.eq.s', 'The latest quakes and what to do'),
    P('nepal-landslide.html', 'hx.ls', 'Landslides', 'hx.ls.s', 'Warning signs, rain and road closures'),
    P('nepal-emergency-numbers.html', 'hx.nums', 'Emergency numbers', 'hx.nums.s', 'Police, ambulance, fire and the disaster hotline'),
    P('history.html', 'nav.history', 'History', 'hx.hist.s', 'Past floods, landslides and earthquakes'),
    P('districts.html', 'hx.dists', 'All 77 districts', 'hx.dists.s', 'Rivers and warnings for each district'),
    P('/lite', 'hx.lite', 'Text-only page', 'hx.lite.s', 'Loads on a weak signal'),
    P('about-developer.html', 'hx.team', 'About the team', 'hx.team.s', 'Who builds this and where the data comes from'),
    P('privacy.html', 'hx.priv', 'Privacy', 'hx.priv.s', 'What this site keeps, and for how long'),
    P('status.html', 'hx.status', 'Data status', 'hx.status.s', 'When each official source last answered'),
  ] },
];
// Pages the menu lists (the three tab pages are left out: the tabs already reach them).
const MENU_SKIP = new Set(['index.html', 'alerts.html', 'highway-updates.html', 'nepal-disaster.html']);

// One small icon in front of each page in the menu, so it reads at a glance (it replaced the home page's
// "Find what you need" grid, which repeated the menu). tools/test_frame.js checks every menu page has one.
const MENU_ICON = {
  'flood-details.html': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  'nepal-floods.html': '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  'stats.html': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  'news.html': '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  'weather.html': '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/>',
  'get-alerts.html': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'nepal-flood-warning.html': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  'people.html': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'safe.html': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
  'missing.html': ICON.people,
  'rescue.html': '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/><circle cx="12" cy="12" r="4"/>',
  'relief.html': '<path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16"/><path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 15 6 6"/><path d="M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.73 2.73 0 0 0 16 4a2.78 2.78 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z"/>',
  'prepare.html': '<path d="M12 11v4"/><path d="M14 13h-4"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M18 6v14"/><path d="M6 6v14"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  'nepal-earthquake.html': '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  'nepal-landslide.html': '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  'nepal-emergency-numbers.html': ICON.phone,
  'history.html': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  'districts.html': ICON.pin,
  '/lite': '<path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8" opacity=".35"/><path d="M17 20V8" opacity=".35"/>',
  'about-developer.html': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  'privacy.html': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'status.html': '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
};

const cur = (href, page) => (href === page ? ' aria-current="page"' : '');
// The tab is lit for every page in its section; aria-current only on the tab's own page.
const lit = (tab, page) => (tabOf(page) === tab.id && tab.href !== page ? ' data-current="true"' : '');

function nav(page) {
  const inTabs = tabOf(page) != null;
  return '<nav class="hx__nav" aria-label="Primary">' +
    TABS.map(t => '<a href="' + t.href + '"' + cur(t.href, page) + lit(t, page) + ' data-i18n="' + t.key + '">' + t.en + '</a>').join('') +
    '<button class="hx__morebtn" type="button" data-more aria-expanded="false" aria-controls="hxMore" aria-haspopup="true"' + (inTabs ? '' : ' data-current="true"') + '><span data-i18n="hx.more">More</span>' + CHEV + '</button></nav>';
}

function menu(page) {
  // Warnings first, then the guides, then finding people.
  const ORDER = ['hx.now', 'hx.learn', 'hx.people'];
  const cols = ORDER.map(k => GROUPS.find(g => g.key === k)).map(g => {
    const items = g.pages.filter(p => !MENU_SKIP.has(p.href)).map(p =>
      '<li><a class="hx__mi" href="' + p.href + '"' + cur(p.href, page) + '>' + SVG(MENU_ICON[p.href]) + '<span><b data-i18n="' + p.key + '">' + p.en + '</b>' +
      (p.sKey ? '<small data-i18n="' + p.sKey + '">' + p.sEn + '</small>' : '') + '</span></a></li>').join('');
    return '<div class="hx__col"><p class="hx__h" data-i18n="' + g.menuKey + '">' + g.menuEn + '</p><ul>' + items + '</ul></div>';
  }).join('\n        ');
  // On a phone the menu starts with the main pages: there is no bar at the bottom.
  const main = '<div class="hx__col hx__main"><ul>' + TABS.map(t => '<li><a class="hx__mi hx__top" href="' + t.href + '"' + cur(t.href, page) + '>' + SVG(ICON[t.id]) + '<span><b data-i18n="' + t.key + '">' + t.en + '</b></span></a></li>').join('') + '</ul></div>';
  return '<div class="hx__menu" id="hxMore" hidden>\n      <div class="wrap hx__menu-in">\n        ' + main + '\n        ' + cols + '\n        ' + themeSwitch() + '\n      </div>\n    </div>';
}

// Light or dark colours, inside the phone menu: on phones the header has no room for the sun/moon button.
// A real button, 48px tall. assets/app.js wires it to toggleTheme() and writes its words
// (theme.sw.light / theme.sw.dark, in English and Nepali) in updateThemeBtn(); the words here are the
// fallback before the script runs. CSS shows it only where the header button is hidden.
const SUN = '<svg class="ico-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.2 12H2M22 12h-2.2M6.1 6.1 4.6 4.6M19.4 19.4l-1.5-1.5M17.9 6.1l1.5-1.5M4.6 19.4l1.5-1.5"/></svg>';
const MOON = '<svg class="ico-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 14.3A8.5 8.5 0 1 1 9.7 3.5a6.8 6.8 0 0 0 10.8 10.8Z"/></svg>';
function themeSwitch() {
  return '<div class="hx__theme"><button class="hx__themesw" type="button" data-theme-switch data-mode="light">' + SUN + MOON +
    '<span data-theme-label>Switch to dark colours</span></button></div>';
}

function tools() {
  const calls = CALLS.map(([n, k, en]) =>
    '<li><a href="tel:' + n + '"><span class="hxcall__n mono" data-num="' + n + '">' + n + '</span><span data-i18n="' + k + '">' + en + '</span></a></li>').join('');
  return '<div class="hx__tools">\n' +
    '      <span class="hx__time mono" data-clock-hm title="Nepal time">--:-- NPT</span>\n' +
    '      <a class="hxdist" href="index.html#district" data-hxdist>' + SVG(ICON.pin) + '<span class="hxdist__n" data-hxdist-name>Your district</span></a>\n' +
    '      <button class="hx__lang" id="langBtn" type="button" lang="ne">नेपाली</button>\n' +
    '      <details class="hxcall" data-hxcall><summary class="hxcall__btn">' + SVG(ICON.phone) + '<span data-i18n="hx.call">Call</span></summary>' +
    '<ul class="hxcall__list" aria-labelledby="hxcallH"><li class="hxcall__h" id="hxcallH" data-i18n="hx.call.h">Tap a number to call</li>' + calls + '</ul></details>\n' +
    '      <button class="hx__icon" id="themeBtn" type="button" data-mode="light"><svg class="ico-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.2 12H2M22 12h-2.2M6.1 6.1 4.6 4.6M19.4 19.4l-1.5-1.5M17.9 6.1l1.5-1.5M4.6 19.4l1.5-1.5"/></svg><svg class="ico-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.3A8.5 8.5 0 1 1 9.7 3.5a6.8 6.8 0 0 0 10.8 10.8Z"/></svg></button>\n' +
    '      <button class="hx__alerts" id="bell" type="button" aria-label="Warnings" data-i18n-aria="notif.h"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="hx__alerts-l" data-i18n="notif.h">Warnings</span><span class="hx__count mono" id="bellBadge" hidden>0</span></button>\n' +
    '      <button class="hx__icon hx__menubtn" type="button" data-more aria-expanded="false" aria-controls="hxMore" aria-haspopup="true" data-i18n-aria="hx.menu" aria-label="Menu">' + SVG(ICON.menu) + '</button>\n' +
    '    </div>';
}

function tabs(page) {
  return '<nav class="hx__tabs" aria-label="Sections">' +
    TABS.map(t => '<a href="' + t.href + '"' + cur(t.href, page) + lit(t, page) + '>' + SVG(ICON[t.id]) + '<span data-i18n="' + t.key + '">' + t.en + '</span></a>').join('') +
    '</nav>';
}

// The one address for questions, corrections and security reports (also in /.well-known/security.txt and SECURITY.md).
const CONTACT = 'mailnepaldisaster@gmail.com';

function footPages(page) {
  return '<nav class="foot__pages" aria-labelledby="footPagesH"><details class="fold fold--foot" data-fold="foot"><summary id="footPagesH" data-i18n="foot.pages">Every page</summary><div class="foot__groups">' +
    GROUPS.map(g => '<div><p class="foot__g" data-i18n="' + g.key + '">' + g.en + '</p>' +
      g.pages.map(p => '<a href="' + p.href + '"' + cur(p.href, page) + ' data-i18n="' + p.key + '">' + p.en + '</a>').join('') + '</div>').join('') +
    '</div></details><div class="foot__contact"><span data-i18n="foot.contact">Questions, corrections or a security problem:</span> ' +
    '<a href="mailto:' + CONTACT + '">' + CONTACT + '</a></div></nav>';
}

// "Keep going": five to seven next pages at the end of each page, picked by topic.
// Most useful first. Titles and one-line reasons come from GROUPS, so they stay in step with the menu.
const KEEP = {
  // The menu and the tabs reach every page; Home's list carries the next steps most people take from it.
  'index.html': ['get-alerts.html', 'prepare.html', 'nepal-floods.html', 'stats.html', '/lite'],
  'weather.html': ['alerts.html', 'get-alerts.html', 'highway-updates.html', 'prepare.html', 'nepal-floods.html', 'history.html'],
  'news.html': ['stats.html', 'nepal-floods.html', 'missing.html', 'rescue.html', 'relief.html', 'alerts.html'],
  'get-alerts.html': ['weather.html', 'alerts.html', 'prepare.html', 'safe.html', '/lite'],
  'flood-details.html': ['safe.html', 'nepal-floods.html', 'stats.html', 'missing.html', 'rescue.html', 'relief.html', 'prepare.html'],
  'nepal-floods.html': ['safe.html', 'stats.html', 'missing.html', 'rescue.html', 'relief.html', 'highway-updates.html', 'flood-details.html'],
  'stats.html': ['nepal-floods.html', 'missing.html', 'rescue.html', 'safe.html', 'relief.html', 'news.html', 'history.html'],
  'nepal-disaster.html': ['alerts.html', 'get-alerts.html', 'safe.html', 'prepare.html', 'relief.html', 'history.html'],
  'alerts.html': ['weather.html', 'get-alerts.html', 'highway-updates.html', 'safe.html', 'prepare.html', 'nepal-floods.html'],
  'highway-updates.html': ['alerts.html', 'weather.html', 'get-alerts.html', 'safe.html', 'prepare.html'],
  // The People hub already links I'm safe, both lists and the relief fund in its own cards,
  // so its list carries the pages those cards leave out.
  'people.html': ['stats.html', 'nepal-floods.html', 'get-alerts.html', 'prepare.html', 'news.html', '/lite'],
  'safe.html': ['people.html', 'missing.html', 'rescue.html', 'relief.html', 'get-alerts.html', 'prepare.html'],
  'missing.html': ['people.html', 'safe.html', 'rescue.html', 'stats.html', 'relief.html', 'nepal-floods.html'],
  'rescue.html': ['people.html', 'missing.html', 'safe.html', 'stats.html', 'relief.html', 'nepal-floods.html'],
  'relief.html': ['stats.html', 'nepal-floods.html', 'people.html', 'missing.html', 'rescue.html', 'news.html'],
  'prepare.html': ['get-alerts.html', 'weather.html', 'alerts.html', 'safe.html', 'history.html', '/lite'],
  'history.html': ['prepare.html', 'nepal-floods.html', 'flood-details.html', 'stats.html', 'get-alerts.html'],
  'districts.html': ['alerts.html', 'get-alerts.html', 'highway-updates.html', 'safe.html', 'prepare.html', 'history.html'],
  'about-developer.html': ['index.html', 'prepare.html', 'get-alerts.html', 'nepal-disaster.html', '/lite'],
  'privacy.html': ['safe.html', 'get-alerts.html', 'about-developer.html', 'prepare.html', 'index.html'],
  'status.html': ['alerts.html', 'index.html', 'get-alerts.html', 'about-developer.html', '/lite'],
  'nepal-flood-warning.html': ['highway-updates.html', 'safe.html', 'nepal-floods.html', 'people.html', 'history.html'],
  'nepal-earthquake.html': ['nepal-emergency-numbers.html', 'prepare.html', 'safe.html', 'alerts.html', 'history.html', 'get-alerts.html'],
  'nepal-landslide.html': ['weather.html', 'highway-updates.html', 'alerts.html', 'get-alerts.html', 'nepal-emergency-numbers.html', 'prepare.html'],
  'nepal-emergency-numbers.html': ['safe.html', 'people.html', 'prepare.html', 'nepal-earthquake.html', 'nepal-flood-warning.html', '/lite'],
};
const PAGE = {};
for (const g of GROUPS) for (const p of g.pages) PAGE[p.href] = p;

function keep(page) {
  const li = (KEEP[page] || []).map(href => {
    const p = PAGE[href];
    if (!p) throw new Error(page + ': keep link to unknown page ' + href);
    return '<li><a href="' + p.href + '"><b data-i18n="' + p.key + '">' + p.en + '</b>' +
      (p.sKey ? '<small data-i18n="' + p.sKey + '">' + p.sEn + '</small>' : '') + '</a></li>';
  });
  // Three next steps in view; the others under an arrow.
  const list = a => '<ul class="keep__list">' + a.join('') + '</ul>';
  const items = list(li.slice(0, 3)) + (li.length > 3 ? '<details class="fold" data-fold="keep"><summary data-i18n="keep.more">More pages</summary>' + list(li.slice(3)) + '</details>' : '');
  return '<section class="keep" aria-labelledby="keepH"><div class="wrap"><h2 class="keep__h" id="keepH" data-i18n="keep.h">Keep going</h2>' + items + '</div></section>\n</main>';
}

// Each block is found by its opening tag, so running this again replaces what it wrote last time.
const BLOCKS = [
  ['nav', /<nav class="hx__nav"[\s\S]*?<\/nav>/, nav],
  ['menu', /<div class="hx__menu" id="hxMore" hidden>[\s\S]*?(?=\s*<div class="hx__tools">)/, menu],
  // ends at the </div> that sits just before the row's own </div> and </header>, whatever the indent
  ['tools', /<div class="hx__tools">[\s\S]*?<\/div>(?=\s*<\/div>\s*<\/header>)/, tools],
  ['tabs', /<nav class="hx__tabs"[\s\S]*?<\/nav>/, tabs],
  // the old hand-written "Sections" column, or the list this file wrote
  // the Keep going section this file wrote last time, if any, and the page's one </main>
  // (the section holds no other section, so the match stops at its own </section>)
  ['keep', /(?:<section class="keep"(?:(?!<\/section>)[\s\S])*<\/section>\s*)?<\/main>/, keep],
  ['footer', /<div>\s*<h4 data-i18n="foot.sections">[\s\S]*?<\/div>|<nav class="foot__pages"[\s\S]*?<\/div><\/nav>/, footPages],
];

// opts.keep === false leaves the Keep going section as the page wrote it (the district pages write their own).
function frame(html, page, opts) {
  // Keep going must sit right before </main>; anything added after it would otherwise get a second copy.
  const keeps = (html.match(/<section class="keep"/g) || []).length;
  if (keeps > 1 || (keeps === 1 && !/<section class="keep"(?:(?!<\/section>)[\s\S])*<\/section>\s*<\/main>/.test(html)))
    throw new Error(page + ': the Keep going section must be the last thing before </main>');
  let out = html;
  for (const [name, re, make] of BLOCKS) {
    if (name === 'keep' && opts && opts.keep === false) continue;
    const hits = out.match(new RegExp(re.source, 'g')) || [];
    if (hits.length !== 1) throw new Error(page + ': expected one ' + name + ' block, found ' + hits.length);
    out = out.replace(re, () => make(page));
  }
  return out;
}

if (require.main === module) {
  const stale = [];
  for (const page of Object.keys(TAB_OF)) {
    const file = path.join(root, page);
    const html = fs.readFileSync(file, 'utf8');
    const next = frame(html, page);
    if (next !== html) { stale.push(page); if (!check) fs.writeFileSync(file, next); }
  }
  const dists = districtPages();
  for (const page of dists) {
    const file = path.join(root, page);
    const html = fs.readFileSync(file, 'utf8');
    const next = frame(html, page, { keep: false });
    if (next !== html) { stale.push(page); if (!check) fs.writeFileSync(file, next); }
  }
  const total = Object.keys(TAB_OF).length + dists.length;
  if (check) {
    if (stale.length) { console.error('frame: out of date on ' + stale.join(', ') + '. Run node tools/frame.js'); process.exit(1); }
    console.log('frame: all ' + total + ' pages match');
  } else console.log('frame: rewrote ' + stale.length + ' of ' + total + ' pages');
}

module.exports = { TAB_OF, TABS, CALLS, GROUPS, KEEP, MENU_ICON, MENU_SKIP, CONTACT, DISTRICT_DIR, districtPages, tabOf, frame, themeSwitch };
