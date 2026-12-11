/* =========================================================================
   people.html: "Find someone", one search over every list.

   One box searches the NDRRMA missing list and the NDRRMA rescued list together, so a family checks one
   place. The lists come from the same sources the Missing and Rescued pages use (_srcMissingRegistry and
   loadRescue in assets/app.js), and neither is downloaded until the reader searches. A phone number is not
   looked for in the lists (they hold none): it goes to the I'm safe look-up, where messages are kept under a
   number.

   Never shown: a phone number (seven or more digits in a row, in any field, are hidden), and the name, age or
   note of anyone the list gives as under 18 (only the place is shown). The words live in assets/app.js (ppl.*).
   ========================================================================= */
(function (root) {
  'use strict';
  var NE = '०१२३४५६७८९';
  var PAGE = 20;   // results shown at first, and added by each "Load more"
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

  // Seven or more digits close together read as a phone number and are hidden. A plain date (2026-08-29) stays.
  var RUN = /\+?[0-9०-९](?:[\s.\-()\/]{0,2}[0-9०-९]){6,}/g;
  function noPhones(s) {
    return str(s).replace(RUN, function (m) { return /^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}$/.test(ascii(m)) ? m : '•••'; });
  }

  // Search text, folded so common spelling differences still match: श/ष/स, ब/व, long and short इ and उ,
  // a vowel sign typed twice (धुुन्चे), Devanagari digits, case and punctuation.
  function fold(s) {
    s = ascii(s).toLowerCase();
    if (s.normalize) s = s.normalize('NFC');
    return s.replace(/[​-‍़]/g, '')
      .replace(/([ा-्])\1+/g, '$1')
      .replace(/[शष]/g, 'स').replace(/व/g, 'ब').replace(/ी/g, 'ि').replace(/ू/g, 'ु').replace(/ई/g, 'इ').replace(/ऊ/g, 'उ')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  }

  var JUNK = /^(male|female|other|m|f|n\/a|na|unknown|-+|—)$/i;
  function clean(v) { var x = str(v).trim().replace(/^(male|female)\s*[:：]\s*/i, ''); return JUNK.test(x) ? '' : x; }
  function pick(en, ne, L) { en = clean(en); ne = clean(ne); return L === 'ne' ? (ne || en) : (en || ne); }

  function ageOf(r) { var a = ascii(r.age).trim(); return /^\d{1,3}$/.test(a) ? +a : null; }
  function isMinor(r) { var a = ageOf(r); return a !== null && a < 18; }

  // One shape for both lists. asOf is the day the list was read, shown when an entry carries no date of its own.
  function rec(list, p, place, placeNe, note, d, kind, asOf) {
    var r = { list: list, name: str(p.name), name_ne: str(p.name_ne), age: p.age, place: str(place), place_ne: str(placeNe),
      note: str(note), date: d || asOf || '', when: d ? kind : 'asof' };
    r._n = fold(r.name + ' ' + r.name_ne);
    r._h = r._n + ' ' + fold(r.place + ' ' + r.place_ne + ' ' + r.note);
    return r;
  }
  function fromMissing(p, asOf) { return rec('m', p, p.location, p.location_ne, p.remarks, day(p.last_contact), 'contact', asOf); }
  function fromRescued(p, asOf) { return rec('r', p, p.location, p.location_ne, '', day(p.date), 'rescued', asOf); }

  // Every word must appear. Names that start with the search come first, then names that hold it, then the rest.
  function search(records, q) {
    var words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    var whole = words.join(' '), hits = [];
    records.forEach(function (r, i) {
      for (var k = 0; k < words.length; k++) if (r._h.indexOf(words[k]) < 0) return;
      var at = r._n.indexOf(whole);
      var rank = at === 0 ? 0 : at > 0 ? 1 : words.every(function (w) { return r._n.indexOf(w) >= 0; }) ? 2 : 3;
      hits.push({ r: r, rank: rank, i: i });
    });
    hits.sort(function (a, b) { return a.rank - b.rank || a.i - b.i; });
    return hits.map(function (h) { return h.r; });
  }

  // One result. tr(key) gives the words in the reader's language.
  function entry(r, L, tr) {
    var minor = isMinor(r), age = ageOf(r);
    var place = noPhones(pick(r.place, r.place_ne, L));
    var who = minor ? tr('ppl.minor') : (noPhones(pick(r.name, r.name_ne, L)) || tr('ppl.noname'));
    var where = [place || tr('ppl.noplace')];
    if (!minor && age !== null) where.push(tr('ppl.age').replace('{n}', nep(age, L)));
    var src = tr(r.list === 'm' ? 'ppl.src.m' : 'ppl.src.r');
    if (r.date) src += ' · ' + tr('ppl.d.' + r.when).replace('{d}', nep(r.date, L));
    return '<li class="ppl__hit ppl__hit--' + (r.list === 'm' ? 'missing' : 'rescued') + '" tabindex="-1">' +
      '<span class="ppl__tag">' + esc(tr(r.list === 'm' ? 'ppl.tag.m' : 'ppl.tag.r')) + '</span>' +
      '<p class="ppl__who">' + esc(who) + '</p>' +
      '<p class="ppl__where">' + esc(where.join(' · ')) + '</p>' +
      (!minor && r.note.trim() ? '<p class="ppl__rem">' + esc(noPhones(r.note)) + '</p>' : '') +
      '<p class="ppl__src">' + esc(src) + '</p></li>';
  }

  var core = { PAGE: PAGE, ascii: ascii, nep: nep, esc: esc, phoneOf: phoneOf, handoff: handoff, noPhones: noPhones, fold: fold,
    isMinor: isMinor, fromMissing: fromMissing, fromRescued: fromRescued, search: search, entry: entry };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.PeopleCore = core;

  /* ---- the page ---- */
  var doc = root.document;
  if (!doc) return;
  var form = doc.getElementById('pplForm'), input = doc.getElementById('pplQ'), out = doc.getElementById('pplOut');
  if (!form || !input || !out) return;
  var lang = function () { return doc.documentElement.getAttribute('lang') === 'ne' ? 'ne' : 'en'; };
  var tr = function (k) { return typeof t === 'function' ? t(k) : k; };
  var S = { q: '', show: PAGE, m: null, mSrc: null, mFail: false, r: null, rSrc: null, rFail: false, busy: false, waitLive: false };
  var timer = 0, seq = 0;

  function npt(ms) { return ms ? new Date(ms + 345 * 60000).toISOString().slice(0, 10) : ''; }
  function takeM() {
    var o = typeof OFFICIAL_MISSING !== 'undefined' ? OFFICIAL_MISSING : null;
    if (!o || !o.persons) return false;
    if (o !== S.mSrc) { var a = npt(o.fetched); S.mSrc = o; S.m = o.persons.map(function (p) { return fromMissing(p, a); }); }
    S.mFail = false;
    return true;
  }
  function takeR() {
    var d = typeof RESCUE !== 'undefined' ? RESCUE : null;
    if (!d || !d.persons) return false;
    if (d !== S.rSrc) { var a = day(d.fetched_at); S.rSrc = d; S.r = d.persons.map(function (p) { return fromRescued(p, a); }); }
    S.rFail = false;
    return true;
  }
  function loadM() {
    if (takeM()) return Promise.resolve();
    if (typeof _srcMissingRegistry !== 'function') { S.mFail = true; return Promise.resolve(); }
    return Promise.resolve(_srcMissingRegistry()).then(function () { if (!takeM()) S.mFail = true; }, function () { S.mFail = true; });
  }
  function loadR() {
    if (takeR()) return Promise.resolve();
    if (typeof loadRescue !== 'function') { if (!S.r) S.rFail = true; return Promise.resolve(); }
    return Promise.resolve(loadRescue()).then(function () {
      if (!takeR()) S.rFail = true;
      // The saved copy answers at once; when the official list arrives, the search runs on it again.
      var live = typeof _rescueLiveRun !== 'undefined' ? _rescueLiveRun : null;
      if (live && !S.waitLive && !(S.rSrc && S.rSrc.live)) {
        S.waitLive = true;
        Promise.resolve(live).then(function () { S.waitLive = false; if (takeR() && !S.busy) paint(); });
      }
    }, function () { if (!S.r) S.rFail = true; });
  }

  function run(submitted) {
    S.q = input.value; S.show = PAGE;
    var ph = phoneOf(S.q);
    if (ph && submitted) { root.location.href = handoff(ph); return; }
    if (ph || fold(S.q).length < 2) { S.busy = false; seq++; paint(); return; }
    var my = ++seq;
    S.busy = true; paint();
    Promise.all([loadM(), loadR()]).then(function () { if (my !== seq) return; S.busy = false; paint(); });
  }

  function paint(focusFrom) {
    var L = lang(), q = S.q, ph = phoneOf(q), f = fold(q), h = '';
    if (ph) {
      h = '<div class="ppl__phone"><p class="ppl__phh" role="status">' + esc(tr('ppl.phone.h')) + '</p>' +
        '<p class="ppl__msg">' + esc(tr('ppl.phone.p')) + '</p>' +
        '<a class="btn btn--primary ppl__go" href="' + esc(handoff(ph)) + '">' + esc(tr('ppl.phone.go')) + '</a></div>';
    } else if (f && f.length < 2) {
      h = '<p class="ppl__msg" role="status">' + esc(tr('ppl.short')) + '</p>';
    } else if (f && S.busy) {
      h = '<p class="ppl__msg" role="status">' + esc(tr('ppl.loading')) + '</p>';
    } else if (f) {
      var hits = search((S.m || []).concat(S.r || []), q);
      var nm = hits.filter(function (r) { return r.list === 'm'; }).length, nr = hits.length - nm;
      var shown = hits.slice(0, S.show), rest = hits.length - shown.length;
      h = '<p class="ppl__count" role="status">' + esc(tr('ppl.found').replace('{m}', nep(nm, L)).replace('{r}', nep(nr, L))) + '</p>';
      if (S.mFail) h += '<p class="ppl__msg ppl__msg--warn">' + esc(tr('ppl.fail.m')) + ' <button type="button" class="btn btn--ghost btn--sm" data-ppl-retry>' + esc(tr('ppl.retry')) + '</button></p>';
      if (S.rFail) h += '<p class="ppl__msg ppl__msg--warn">' + esc(tr('ppl.fail.r')) + ' <button type="button" class="btn btn--ghost btn--sm" data-ppl-retry>' + esc(tr('ppl.retry')) + '</button></p>';
      if (hits.length) h += '<ul class="ppl__hits">' + shown.map(function (r) { return entry(r, L, tr); }).join('') + '</ul>';
      else if (!(S.mFail && S.rFail)) h += '<p class="ppl__msg">' + esc(tr('ppl.none')) + '</p>';
      if (rest > 0) h += '<button type="button" class="btn btn--ghost ppl__more" data-ppl-more>' + esc(tr('ppl.more')) + ' (' + esc(nep(rest, L)) + ')</button>';
    }
    out.innerHTML = h;
    var more = out.querySelector('[data-ppl-more]');
    if (more) more.addEventListener('click', function () { var from = S.show; S.show += PAGE; paint(from); });
    Array.prototype.forEach.call(out.querySelectorAll('[data-ppl-retry]'), function (b) { b.addEventListener('click', function () { run(false); }); });
    // after "Load more", the first new result takes the focus so the reader carries on from there
    if (focusFrom != null) { var li = out.querySelectorAll('.ppl__hit')[focusFrom]; if (li && li.focus) li.focus(); }
  }

  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(false); }, 300); });
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); run(true); });
  if (typeof MutationObserver === 'function')
    new MutationObserver(function () { paint(); }).observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] });
})(typeof window !== 'undefined' ? window : this);
