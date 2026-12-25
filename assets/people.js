/* =========================================================================
   people.html: "Find someone", one search over every list.

   One box searches the NDRRMA missing list and the NDRRMA rescued list, so a family checks one place.
   - The missing list is the one liveRefresh() in assets/app.js already fetches on every page (_srcMissingRegistry,
     kept in OFFICIAL_MISSING). The search reuses it when it is there. When it is not there yet, the search asks
     _srcMissingRegistry, which hands back the fetch already on its way rather than starting a second one.
   - The rescued list is the saved copy, assets/rescues.json (loadRescueSaved in assets/app.js), downloaded the
     first time the reader searches. The hub never starts the 2 MB live list; under the rescued results it links to
     rescue.html for the latest full list.
   Each list shows its results as soon as it arrives, without waiting for the other. A list that fails, or takes
   longer than 15 seconds, gets a line saying so with a Retry button; the other list's results stay. Results already
   on screen are not redrawn until the reader searches again or presses Retry.

   A phone number is not looked for in the lists: it goes to the I'm safe look-up, where messages are kept under a
   number. Never shown: a phone number (seven or more digits close together, in any field, are hidden and left out
   of the search), and anyone the list gives as under 18 (each list says only how many children match). The words
   live in assets/app.js (ppl.*).
   ========================================================================= */
(function (root) {
  'use strict';
  var NE = '०१२३४५६७८९';
  var PAGE = 20;     // results shown at first, and added by each "Load more"
  var WAIT = 15000;  // how long the hub waits for one list before offering Retry
  function str(v) { return v == null ? '' : String(v); }
  // Digits typed in Devanagari count as digits.
  function ascii(s) { return str(s).replace(/[०-९]/g, function (d) { return String(NE.indexOf(d)); }); }
  function nep(s, L) { return L === 'ne' ? str(s).replace(/[0-9]/g, function (d) { return NE[d]; }) : str(s); }
  function esc(s) {
    return str(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function day(s) { var a = ascii(s).trim(); return /^\d{4}-\d{2}-\d{2}/.test(a) ? a.slice(0, 10) : ''; }

  // A search that is only a phone number (digits with spaces, dashes or a leading +) goes to I'm safe.
  function phoneOf(q) {
    var s = ascii(q).trim();
    if (!/^\+?[0-9][0-9\s\-().]*$/.test(s)) return '';
    var d = s.replace(/\D/g, '');
    return d.length >= 7 && d.length <= 15 ? d : '';
  }
  // The number goes after #, so it never reaches the server's logs; safe.html fills its look-up box with it.
  function handoff(d) { return 'safe.html#look=' + d; }

  // Seven or more digits, with up to three spaces, dashes, dots, slashes or brackets between them ("9841 - 234567"),
  // read as a phone number and are hidden. A plain date (2026-08-29) stays.
  var RUN = /\+?[0-9०-९](?:[\s.\-()\/]{0,3}[0-9०-९]){6,}/g;
  var DATE = /^(?:19|20)\d\d[-\/.](?:0?[1-9]|1[0-2])[-\/.](?:0?[1-9]|[12]\d|3[01])$/;
  function noPhones(s) {
    return str(s).replace(RUN, function (m) { return DATE.test(ascii(m)) ? m : '•••'; });
  }

  // Search text, folded so common spelling differences still match: श/ष/स, ब/व, long and short इ and उ,
  // a vowel sign typed twice (धुुन्चे), the nasal sound written as ं or as a half ङ ञ ण न म (तामांग, तामाङ,
  // तामाङ्ग; सन्तोष, संतोष), Devanagari digits, case and punctuation.
  function fold(s) {
    s = ascii(s).toLowerCase();
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(/[​-‍़]/g, '')
      .replace(/([ा-्])\1+/g, '$1')
      .replace(/[ङञणनम]्(?=[क-ह])/g, 'ं')           // a half nasal before a consonant is ं
      .replace(/ङ(?![ा-्ँ-ः])/g, 'ं')   // ङ with no vowel sign is ं
      .replace(/ंग(?![ऀ-ॿ])/g, 'ं')               // and ंग at the end of a word is the same sound
      .replace(/[शष]/g, 'स').replace(/व/g, 'ब').replace(/ी/g, 'ि').replace(/ू/g, 'ु').replace(/ई/g, 'इ').replace(/ऊ/g, 'उ')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  }

  var JUNK = /^(male|female|other|m|f|n\/a|na|unknown|-+|—)$/i;
  function clean(v) { var x = str(v).trim().replace(/^(male|female)\s*[:：]\s*/i, ''); return JUNK.test(x) ? '' : x; }
  function pick(en, ne, L) { en = clean(en); ne = clean(ne); return L === 'ne' ? (ne || en) : (en || ne); }

  // The first number in the age field, in either script: "15", "15 years", "१५ वर्ष", "15.5".
  function hasAge(r) { return r.age != null && str(r.age).trim() !== ''; }
  function ageOf(r) { var m = hasAge(r) && ascii(r.age).match(/[0-9]+(?:\.[0-9]+)?/); return m ? +m[0] : null; }
  // No age field: an adult. An age field with no number in it: a child, to be safe.
  function isMinor(r) { if (!hasAge(r)) return false; var a = ageOf(r); return a === null || a < 18; }

  // One shape for both lists. asOf is the day the list was read, shown when an entry carries no date of its own.
  // Phone numbers are taken out before the text goes into the search, so typing digits can never confirm one.
  function rec(list, p, place, placeNe, note, d, kind, asOf) {
    var r = { list: list, name: str(p.name), name_ne: str(p.name_ne), age: p.age, place: str(place), place_ne: str(placeNe),
      note: str(note), date: d || asOf || '', when: d ? kind : 'asof' };
    r.minor = isMinor(r);
    r._n = fold(noPhones(r.name + ' ' + r.name_ne));
    r._h = r._n + ' ' + fold(noPhones(r.place + ' ' + r.place_ne + ' ' + r.note));
    return r;
  }
  // The missing-list mapping in assets/app.js carries no place today; location is read in case it ever does.
  function fromMissing(p, asOf) { return rec('m', p, p.location, p.location_ne, p.remarks, day(p.last_contact), 'contact', asOf); }
  function fromRescued(p, asOf) { return rec('r', p, p.location, p.location_ne, '', day(p.date), 'rescued', asOf); }

  // Every word must appear. Names that start with the search come first, then names that hold it, then the rest.
  function search(records, q) {
    var words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    var whole = words.join(' '), hits = [];
    (records || []).forEach(function (r, i) {
      for (var k = 0; k < words.length; k++) if (r._h.indexOf(words[k]) < 0) return;
      var at = r._n.indexOf(whole);
      var rank = at === 0 ? 0 : at > 0 ? 1 : words.every(function (w) { return r._n.indexOf(w) >= 0; }) ? 2 : 3;
      hits.push({ r: r, rank: rank, i: i });
    });
    hits.sort(function (a, b) { return a.rank - b.rank || a.i - b.i; });
    return hits.map(function (h) { return h.r; });
  }

  // One result. tr(key) gives the words in the reader's language. A child is never an entry.
  function entry(r, L, tr) {
    if (r.minor) return '';
    var age = ageOf(r);
    var place = noPhones(pick(r.place, r.place_ne, L));
    var who = noPhones(pick(r.name, r.name_ne, L)) || tr('ppl.noname');
    // The missing list has no place field; the place, when known, is in the note shown below. So "Place not given"
    // only when there is no note either.
    var where = place ? [place] : r.note.trim() ? [] : [tr('ppl.noplace')];
    if (age !== null) where.push(tr('ppl.age').replace('{n}', nep(age, L)));
    var src = tr(r.list === 'm' ? 'ppl.src.m' : 'ppl.src.r');
    if (r.date) src += ' · ' + tr('ppl.d.' + r.when).replace('{d}', nep(r.date, L));
    return '<li class="ppl__hit ppl__hit--' + (r.list === 'm' ? 'missing' : 'rescued') + '" tabindex="-1">' +
      '<span class="ppl__tag">' + esc(tr(r.list === 'm' ? 'ppl.tag.m' : 'ppl.tag.r')) + '</span>' +
      '<p class="ppl__who">' + esc(who) + '</p>' +
      (where.length ? '<p class="ppl__where">' + esc(where.join(' · ')) + '</p>' : '') +
      (r.note.trim() ? '<p class="ppl__rem">' + esc(noPhones(r.note)) + '</p>' : '') +
      '<p class="ppl__src">' + esc(src) + '</p></li>';
  }

  // The link to the latest full rescued list, which the hub itself never downloads.
  function latest(tr) {
    var at = typeof RESCUE !== 'undefined' && RESCUE && RESCUE.fetched_at ? String(RESCUE.fetched_at).slice(0, 10) : '';
    return '<p class="ppl__msg">' + (at ? esc(tr('ppl.saved.r').replace('{d}', at)) + ' ' : '') + '<a href="rescue.html">' + esc(tr('ppl.latest.r')) + '</a></p>';
  }

  // Under the missing list: this is NDRRMA's online list, not the separate list of 3,915 people recommended to be
  // declared dead after the Rasuwa-Bhotekoshi flood, which is a PDF the search does not cover.
  var DEAD_PDF = 'https://ndrrma.gov.np/mediafiles/website/popup/documents/Rasuwa_Bhotekoshi_Compressed.pdf';
  function scope(tr) {
    return '<p class="ppl__msg ppl__scope">' + esc(tr('ppl.scope.m')) + ' <a href="' + DEAD_PDF +
      '" target="_blank" rel="noopener">' + esc(tr('ppl.scope.go')) + '</a></p>';
  }

  // One list's results: how many match, the adults twenty at a time, and one line counting the children.
  function listHtml(list, hits, L, tr, show) {
    var adults = hits.filter(function (r) { return !r.minor; }), kids = hits.length - adults.length;
    var shown = adults.slice(0, show), rest = adults.length - shown.length;
    var h = '<p class="ppl__count" role="status">' + esc(tr(list === 'm' ? 'ppl.found.m' : 'ppl.found.r').replace('{n}', nep(hits.length, L))) + '</p>';
    if (shown.length) h += '<ul class="ppl__hits">' + shown.map(function (r) { return entry(r, L, tr); }).join('') + '</ul>';
    if (rest > 0) h += '<button type="button" class="btn btn--ghost ppl__more" data-ppl-more>' + esc(tr('ppl.more')) + ' (' + esc(nep(rest, L)) + ')</button>';
    if (kids) h += '<p class="ppl__msg ppl__kids">' + esc(kids === 1 ? tr('ppl.kid1') : tr('ppl.kids').replace('{n}', nep(kids, L))) + '</p>';
    if (!hits.length) h += '<p class="ppl__msg">' + esc(tr(list === 'm' ? 'ppl.none.m' : 'ppl.none.r') + ' ' + tr('ppl.none')) + '</p>';
    if (list === 'm') h += scope(tr);
    if (list === 'r') h += '<p class="ppl__msg">' + esc(tr('ppl.nokids')) + '</p>' + latest(tr);
    return h;
  }

  var core = { PAGE: PAGE, WAIT: WAIT, ascii: ascii, nep: nep, esc: esc, phoneOf: phoneOf, handoff: handoff, noPhones: noPhones,
    fold: fold, ageOf: ageOf, isMinor: isMinor, fromMissing: fromMissing, fromRescued: fromRescued, search: search, entry: entry,
    listHtml: listHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.PeopleCore = core;

  /* ---- the page ---- */
  var doc = root.document;
  if (!doc) return;
  var form = doc.getElementById('pplForm'), input = doc.getElementById('pplQ'), out = doc.getElementById('pplOut');
  if (!form || !input || !out) return;
  var lang = function () { return doc.documentElement.getAttribute('lang') === 'ne' ? 'ne' : 'en'; };
  var tr = function (k) { return typeof t === 'function' ? t(k) : k; };
  function list(k) { return { k: k, recs: null, src: null, run: null, st: '', hits: null, show: PAGE, el: null, tok: 0 }; }
  var LISTS = { m: list('m'), r: list('r') };
  var S = { q: '', seq: 0, lists: false };
  var timer = 0;

  function npt(ms) { return ms ? new Date(ms + 345 * 60000).toISOString().slice(0, 10) : ''; }
  // Take a list that is already in memory (the missing list liveRefresh fetched, or the rescued saved copy).
  function take(k) {
    var L = LISTS[k];
    if (k === 'm') {
      var o = typeof OFFICIAL_MISSING !== 'undefined' ? OFFICIAL_MISSING : null;
      if (!o || !o.persons) return false;
      if (o !== L.src) { var a = npt(o.fetched); L.src = o; L.recs = o.persons.map(function (p) { return fromMissing(p, a); }); }
      return true;
    }
    var d = typeof RESCUE !== 'undefined' ? RESCUE : null;
    if (!d || !d.persons) return false;
    if (d !== L.src) { var b = day(d.fetched_at); L.src = d; L.recs = d.persons.map(function (p) { return fromRescued(p, b); }); }
    return true;
  }
  // One download per list at a time: a search typed, or Retry pressed, while a list is on its way waits on the same
  // promise. It is let go once it settles, so a Retry after a failure asks again.
  function start(k) {
    var L = LISTS[k];
    if (!L.run) {
      var fn = k === 'm' ? (typeof _srcMissingRegistry === 'function' ? _srcMissingRegistry : null)
                         : (typeof loadRescueSaved === 'function' ? loadRescueSaved : null);
      var p = fn ? Promise.resolve().then(function () { return fn(); }) : Promise.reject(new Error('no source'));
      var letGo = function () { if (L.run === p) L.run = null; };
      L.run = p;
      p.then(letGo, letGo);
    }
    return L.run;
  }
  // Resolves true once the list is in memory, false when it failed or took longer than WAIT.
  function load(k) {
    if (take(k)) return Promise.resolve(true);
    var p = start(k);
    return new Promise(function (done) {
      var tm = setTimeout(function () { done(false); }, WAIT);
      p.then(function () { clearTimeout(tm); done(take(k)); }, function () { clearTimeout(tm); done(false); });
    });
  }

  // Load one list and show its results when it arrives. Only this list's own box is drawn.
  function fill(k) {
    var L = LISTS[k], my = S.seq, tok = ++L.tok;
    L.st = 'load'; L.hits = null; L.show = PAGE;
    paintList(k);
    load(k).then(function (ok) {
      if (my !== S.seq || tok !== L.tok) return;   // a newer search or Retry took over
      L.st = ok ? 'ok' : 'fail';
      L.hits = ok ? search(L.recs, S.q) : null;
      paintList(k);
    });
  }

  function run(submitted) {
    S.q = input.value;
    var ph = phoneOf(S.q);
    if (ph && submitted) { root.location.href = handoff(ph); return; }
    S.seq++;
    if (ph || fold(S.q).length < 2) { S.lists = false; LISTS.m.el = LISTS.r.el = null; paintMsg(); return; }
    S.lists = true;
    out.innerHTML = '';
    ['m', 'r'].forEach(function (k) {
      var el = doc.createElement('div');
      el.className = 'ppl__list ppl__list--' + (k === 'm' ? 'missing' : 'rescued');
      out.appendChild(el);
      LISTS[k].el = el;
    });
    fill('m'); fill('r');
  }

  // The answer when the box holds a phone number, too little, or nothing.
  function paintMsg() {
    var q = S.q, ph = phoneOf(q), f = fold(q), h = '';
    if (ph) {
      h = '<div class="ppl__phone"><p class="ppl__phh" role="status">' + esc(tr('ppl.phone.h')) + '</p>' +
        '<p class="ppl__msg">' + esc(tr('ppl.phone.p')) + '</p>' +
        '<a class="btn btn--primary ppl__go" href="' + esc(handoff(ph)) + '">' + esc(tr('ppl.phone.go')) + '</a></div>';
    } else if (f && f.length < 2) {
      h = '<p class="ppl__msg" role="status">' + esc(tr('ppl.short')) + '</p>';
    }
    out.innerHTML = h;
  }

  function paintList(k, focusFrom) {
    var L = LISTS[k], el = L.el;
    if (!el) return;
    var lg = lang(), h;
    if (L.st === 'load') h = '<p class="ppl__msg" role="status">' + esc(tr(k === 'm' ? 'ppl.loading.m' : 'ppl.loading.r')) + '</p>';
    else if (L.st === 'fail') h = '<p class="ppl__msg ppl__msg--warn" role="status">' + esc(tr(k === 'm' ? 'ppl.fail.m' : 'ppl.fail.r')) +
      ' <button type="button" class="btn btn--ghost btn--sm" data-ppl-retry>' + esc(tr('ppl.retry')) + '</button></p>' + (k === 'r' ? latest(tr) : '');
    else h = listHtml(k, L.hits || [], lg, tr, L.show);
    el.innerHTML = h;
    var more = el.querySelector('[data-ppl-more]');
    if (more) more.addEventListener('click', function () { var from = L.show; L.show += PAGE; paintList(k, from); });
    var retry = el.querySelector('[data-ppl-retry]');
    if (retry) retry.addEventListener('click', function () { fill(k); });
    // after "Load more", the first new result takes the focus so the reader carries on from there
    if (focusFrom != null) { var li = el.querySelectorAll('.ppl__hit')[focusFrom]; if (li && li.focus) li.focus(); }
  }

  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(false); }, 300); });
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); run(true); });
  // The reader switched language: the same results, in the other language.
  if (typeof MutationObserver === 'function')
    new MutationObserver(function () { if (S.lists) { paintList('m'); paintList('r'); } else paintMsg(); })
      .observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] });
})(typeof window !== 'undefined' ? window : this);
