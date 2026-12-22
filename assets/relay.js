/* =========================================================================
   Relay kit: turn one district warning into words other people can pass on.
   Used by the district card in the browser (window.NDRelay) and by
   tools/test_relay.js in Node, so the texts are tested where they are built.

   Why: in Nepal's floods the warnings that saved people mostly reached them
   through someone else: a neighbour's call, a ward chair, a local FM station,
   a loudspeaker. Most villages are reached by voice and by plain SMS, not by
   a website. So each warning gives three things to pass on:
     sms()     one text message that works on any phone with no internet:
               English fits one SMS (160 GSM-7 characters); Nepali, which
               phones send as Unicode, fits two (134 characters).
     script()  words to read aloud on radio, a loudspeaker or a phone call.
     notice()  the parts of a notice to print and put up.
   Every text names the level (danger or warning), the district, the reading
   time and the source, so a forwarded copy can be checked and is not mistaken
   for a newer one. Nothing here is sent anywhere: the person passing it on
   chooses where it goes.
   ========================================================================= */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDRelay = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NP_DIGITS = '०१२३४५६७८९';
  function npDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return NP_DIGITS[+d]; }); }

  var MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ne: ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर']
  };

  /* Nepal time (UTC+05:45, no daylight saving), whatever the phone's own clock zone. */
  function npt(ms) {
    var d = new Date(ms + (5 * 60 + 45) * 60000), p = function (x) { return String(x).padStart(2, '0'); };
    return { day: d.getUTCDate(), mon: d.getUTCMonth(), hm: p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) };
  }
  function when(ms, lang) {
    var t = npt(ms);
    return lang === 'ne'
      ? MONTHS.ne[t.mon] + ' ' + npDigits(t.day) + ', ' + npDigits(t.hm)
      : t.day + ' ' + MONTHS.en[t.mon] + ' ' + t.hm;
  }

  /* SMS length. Phones send a message as GSM-7 (160 characters, 153 a part when split) unless it
     holds any other character, then as UCS-2 (70, or 67 a part). Devanagari is always UCS-2. */
  var GSM7 = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
  function segments(text) {
    var s = String(text || '');
    if (GSM7.test(s)) {
      var n = 0;
      for (var i = 0; i < s.length; i++) n += /[\^{}\\[~\]|€]/.test(s[i]) ? 2 : 1;
      return { chars: s.length, unicode: false, parts: n <= 160 ? 1 : Math.ceil(n / 153) };
    }
    var u = Array.from(s).reduce(function (a, c) { return a + (c.codePointAt(0) > 0xFFFF ? 2 : 1); }, 0);
    return { chars: s.length, unicode: true, parts: u <= 70 ? 1 : Math.ceil(u / 67) };
  }
  var MAX_PARTS = { en: 1, ne: 2 };

  /* What the warning is about, shortest first fact. kind: own | up | near | alert | rain. */
  var WHAT = {
    en: {
      danger: { own: 'river above danger level', up: 'river upstream above danger level', near: 'nearby river above danger level',
                alert: 'critical official alert', rain: 'rain at danger level' },
      warning: { own: 'river above warning level', up: 'river upstream above warning level', near: 'nearby river above warning level',
                 alert: 'official river or rain alert', rain: 'rain at warning level' }
    },
    ne: {
      danger: { own: 'नदी खतरा तहमाथि', up: 'माथिल्लो भेगको नदी खतरा तहमाथि', near: 'नजिकको नदी खतरा तहमाथि',
                alert: 'गम्भीर आधिकारिक सूचना', rain: 'वर्षा खतरा तहमा' },
      warning: { own: 'नदी चेतावनी तहमाथि', up: 'माथिल्लो भेगको नदी चेतावनी तहमाथि', near: 'नजिकको नदी चेतावनी तहमाथि',
                 alert: 'नदी वा वर्षाको आधिकारिक सूचना', rain: 'वर्षा चेतावनी तहमा' }
    }
  };
  var LEVEL = { en: { danger: 'Danger', warning: 'Warning' }, ne: { danger: 'खतरा', warning: 'चेतावनी' } };
  var ACT = {
    en: { danger: ['Move to higher ground now, away from rivers.', 'Move to higher ground now.'],
          warning: ['Stay away from riverbanks and plan your way to higher ground.', 'Stay away from rivers.'] },
    ne: { danger: ['अहिले नै नदीबाट टाढा अग्लो ठाउँमा जानुहोस्।', 'अहिले नै अग्लो ठाउँमा जानुहोस्।'],
          warning: ['नदी किनारबाट टाढा रहनुहोस्, अग्लो ठाउँमा जाने बाटो तय गर्नुहोस्।', 'नदीबाट टाढा रहनुहोस्।'] }
  };
  var SITE = 'nepaldisaster.com';

  function norm(o) {
    var lang = o.lang === 'ne' ? 'ne' : 'en', level = o.level === 'danger' ? 'danger' : 'warning';
    var kind = WHAT.en[level][o.kind] ? o.kind : 'alert';
    return { lang: lang, level: level, kind: kind, district: String(o.district || '').trim(),
             station: String(o.station || '').trim(), at: +o.at || Date.now() };
  }

  /* One text message. Tries the fullest wording first and drops parts until it fits the limit,
     least useful first: this site's name, then the longer action, then the station name, then the
     longer description, then the source name. Level, district, an action, 1234 and the time always stay. */
  var SHORT = { en: { danger: 'danger level', warning: 'warning level' }, ne: { danger: 'खतरा तहमा', warning: 'चेतावनी तहमा' } };
  function sms(o) {
    var x = norm(o), L = x.lang, w = WHAT[L][x.level][x.kind], acts = ACT[L][x.level];
    var head = LEVEL[L][x.level] + ', ' + x.district + ': ';
    var stamps = L === 'ne' ? ['बिपद पोर्टल ' + when(x.at, 'ne'), when(x.at, 'ne')] : ['BIPAD/DHM ' + when(x.at, 'en'), when(x.at, 'en')];
    var help = L === 'ne' ? 'सहयोग: १२३४।' : 'Help: 1234.';
    var end = L === 'ne' ? '।' : '.';
    var hasSt = !!(x.station && L === 'en' && (x.kind === 'own' || x.kind === 'up' || x.kind === 'near'));
    var whats = [{ t: SHORT[L][x.level], cost: 16 }, { t: w, cost: hasSt ? 4 : 0 }];
    if (hasSt) whats.push({ t: x.station + (x.kind === 'up' ? ' (upstream)' : '') + ' above ' + x.level + ' level', cost: 0 });
    var tries = [];
    whats.forEach(function (wt) {
      stamps.forEach(function (st, si) {
        acts.forEach(function (a, ai) {
          var base = head + wt.t + end + ' ' + a + ' ' + help + ' ' + st, cost = wt.cost + si * 8 + ai * 2;
          tries.push({ s: base + end + ' ' + SITE, cost: cost }, { s: base, cost: cost + 1 });
        });
      });
    });
    tries.sort(function (a, b) { return a.cost - b.cost; });
    tries = tries.map(function (x) { return x.s; });
    for (var i = 0; i < tries.length; i++) if (segments(tries[i]).parts <= MAX_PARTS[L]) return tries[i];
    return tries[tries.length - 1];
  }

  /* Words to read aloud: plain sentences, the most important first, the time and source said out loud.
     reasons and actions arrive already in the reader's language (the card's own sentences). */
  var SAY = {
    en: {
      open: function (d) { return 'Attention, everyone in ' + d + '.'; },
      what: function (lv, d, t) { return 'This is a ' + (lv === 'danger' ? 'danger message' : 'warning') + ' for ' + d + ', from official river and rain readings at ' + t + '.'; },
      todo: 'What to do:',
      help: 'The disaster hotline is 1234, open 24 hours. For police, call 100.',
      src: 'Source: the Department of Hydrology and Meteorology, through the BIPAD portal of the National Disaster Risk Reduction and Management Authority.',
      again: 'Things can change fast. Listen for a newer message.'
    },
    ne: {
      open: function (d) { return 'ध्यान दिनुहोस्, ' + d + 'का सबै जना।'; },
      what: function (lv, d, t) { return 'यो ' + d + 'का लागि ' + (lv === 'danger' ? 'खतराको सूचना' : 'चेतावनी') + ' हो, ' + t + ' बजेको आधिकारिक नदी र वर्षा मापनअनुसार।'; },
      todo: 'अब के गर्ने:',
      help: 'विपद् हटलाइन १२३४ हो, २४ घण्टा खुला रहन्छ। प्रहरीका लागि १०० मा फोन गर्नुहोस्।',
      src: 'स्रोत: जल तथा मौसम विज्ञान विभाग, राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरणको बिपद पोर्टलमार्फत।',
      again: 'अवस्था छिट्टै बदलिन सक्छ। नयाँ सूचना सुन्नुहोस्।'
    }
  };
  function sentence(s, L) {
    s = String(s || '').trim();
    if (!s) return '';
    return /[.!?।]$/.test(s) ? s : s + (L === 'ne' ? '।' : '.');
  }
  function spoken(ms, lang) {
    var t = npt(ms);
    return lang === 'ne' ? MONTHS.ne[t.mon] + ' ' + npDigits(t.day) + ', ' + npDigits(t.hm)
                         : t.hm + ' Nepal time on ' + t.day + ' ' + MONTHS.en[t.mon];
  }
  function script(o) {
    var x = norm(o), L = x.lang, S = SAY[L];
    var reasons = (o.reasons || []).slice(0, 3).map(function (r) { return sentence(r, L); }).filter(Boolean);
    var acts = (o.actions || []).slice(0, 3).map(function (a) { return sentence(a, L); }).filter(Boolean);
    var out = [S.open(x.district), S.what(x.level, x.district, spoken(x.at, L))];
    if (reasons.length) out.push(reasons.join(' '));
    if (acts.length) out.push(S.todo + ' ' + acts.join(' '));
    out.push(S.help, S.src, S.again);
    return out;
  }

  /* The parts of a printed notice. The page lays them out; this keeps the words in one place. */
  var NOTE = {
    en: { made: 'Readings from', check: 'Printed from ' + SITE + '. Check there, or call 1234, for a newer message.', call: 'Disaster hotline, 24 hours' },
    ne: { made: 'मापन समय', check: SITE + ' बाट छापिएको। नयाँ सूचनाका लागि त्यहाँ हेर्नुहोस् वा १२३४ मा फोन गर्नुहोस्।', call: 'विपद् हटलाइन, २४ घण्टा' }
  };
  function notice(o) {
    var x = norm(o), L = x.lang;
    return {
      level: LEVEL[L][x.level], district: x.district,
      what: (o.reasons || []).slice(0, 3).map(function (r) { return sentence(r, L); }).filter(Boolean),
      actions: (o.actions || []).slice(0, 3).map(function (a) { return sentence(a, L); }).filter(Boolean),
      time: NOTE[L].made + ' ' + when(x.at, L) + (L === 'ne' ? ' (नेपाल समय)' : ' Nepal time'),
      hotline: L === 'ne' ? '१२३४' : '1234', hotlineNote: NOTE[L].call,
      source: SAY[L].src, check: NOTE[L].check
    };
  }

  return { sms: sms, script: script, notice: notice, segments: segments, when: when, MAX_PARTS: MAX_PARTS };
});
