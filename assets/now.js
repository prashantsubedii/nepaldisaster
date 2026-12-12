/* The home card's answer, early. The full site script (assets/app.js) is about 200 KB and a slow phone
   can take many seconds to get it, so this small file asks /now (a few hundred bytes, served from the
   CDN) and writes the answer into the waiting card first. app.js draws the card again from its own
   readings once it runs; until then it leaves this answer in place (renderHome, data-early).

   It only fills a card that still says "Checking the live feeds…". It shows a calm answer only when
   the readings are inside the same cutoffs app.js uses (rivers 3 h, district alerts 2 h), and it never
   writes "can't confirm": that answer needs what this phone last confirmed, which only app.js knows. */
(function () {
  var root = document.getElementById('nowRoot');
  if (!root || !window.fetch || !window.JSON) return;
  // Same rule as pickLang() in assets/app.js: ?lang= in the address, then the saved choice, then the
  // first Nepali or English entry in the phone's language list, then English.
  var lang = 'en', stored = null, langs = [], q = null, i, v;
  try { q = /(?:^|[?&])lang=(ne|en)(?:&|$)/.exec(location.search || ''); } catch (e) {}
  try { stored = localStorage.getItem('nd_lang'); } catch (e) {}
  try { langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language]; } catch (e) {}
  if (q) lang = q[1];
  else if (stored === 'ne' || stored === 'en') lang = stored;
  else for (i = 0; i < langs.length; i++) {
    v = String(langs[i] || '').toLowerCase();
    if (/^ne(-|$)/.test(v)) { lang = 'ne'; break; }
    if (/^en(-|$)/.test(v)) break;
  }
  var DIG = '०१२३४५६७८९';
  var n = function (s) { return lang === 'ne' ? String(s).replace(/[0-9]/g, function (x) { return DIG[x]; }) : String(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var EYE = { en: 'Nepal right now', ne: 'अहिलेको नेपाल' };
  var HELP = { en: 'Emergency numbers', ne: 'आपत्कालीन नम्बर' };
  var MAP = { en: 'Open live map', ne: 'प्रत्यक्ष नक्सा' };
  fetch('/now', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (a) {
    var card = root.querySelector('.now__card');
    if (!a || !card || !card.classList.contains('now--loading')) return;   // app.js got there first
    var lv = a.level, now = Date.now();
    if (lv !== 'danger' && lv !== 'warning' && lv !== 'calm') return;
    if (lv === 'calm' && (!a.rivers_at || !a.warn_at || now - a.rivers_at > 3 * 3600e3 || now - a.warn_at > 2 * 3600e3)) return;
    var t = a[lang] || a.en;
    if (!t || !t.h) return;
    card.className = 'now__card now--' + lv;
    card.setAttribute('data-early', '');
    card.innerHTML = '<p class="now__eye"><span>' + esc(EYE[lang]) + '</span></p>' +
      '<div class="now__head"><h1 id="nowH" class="now__h">' + esc(n(t.h)) + '</h1></div>' +
      (t.p ? '<p class="now__p">' + esc(n(t.p)) + '</p>' : '') +
      // calm: the map only (the header's Call button is on every page); warning or danger: emergency numbers
      (lv === 'calm' ? '<div class="now__cta"><a class="btn" href="alerts.html">' + esc(MAP[lang]) + '</a></div>'
        : '<div class="now__cta"><a class="btn" href="nepal-emergency-numbers.html" data-open-call>' + esc(HELP[lang]) + '</a></div>');
  }).catch(function () {});
})();
