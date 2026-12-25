/* =========================================================================
   get-alerts.html: choose districts or river stations, then get official
   warnings as browser notifications or from the Telegram bot.

   Talks to /api/subscribe (see api/subscribe.js). Nothing here decides when
   a warning goes out: that is api/notify.js and lib/alertrules.js, from DHM
   levels only. The page follows the site's language (the <html lang>
   attribute assets/app.js sets) and re-renders when it changes.
   ========================================================================= */
(function () {
  'use strict';
  var root = document.getElementById('alertsSignup');
  if (!root) return;

  var T = {
    en: {
      eye: 'Official warnings · DHM via BIPAD', h: 'Get warnings',
      p: 'Choose your district or a river station. You get a message only when an official warning or danger level is crossed there.',
      pick: 'What to follow', how: 'How to get them', what: 'What we send',
      district: 'District', chooseD: 'Choose a district', addD: 'Add district',
      station: 'River station', searchS: 'Type a river or place, e.g. Narayani', loadingS: 'Loading stations…',
      noS: 'No station matches.', failS: 'Could not load river stations. Try again later.',
      list: 'Your list', empty: 'Nothing chosen yet. Add a district or a river station.',
      remove: 'Remove', full: 'You can follow up to 5 places.',
      stationN: function (n, id) { return n + ' (station ' + id + ')'; },
      st: { danger: 'Danger', warning: 'Warning', normal: 'Normal', unknown: 'No reading' },
      pushH: 'Notifications on this device',
      pushP: 'Works in Chrome, Edge and Firefox on Android and computers. On iPhone, add this site to your Home Screen first, then open it from there.',
      on: 'Turn on notifications', save: 'Save my list', off: 'Turn off on this device',
      pushOn: function (n) { return 'On. This device gets warnings for ' + n + ' place' + (n === 1 ? '' : 's') + '.'; },
      pushOff: 'Off on this device.', denied: 'Notifications are blocked for this site. Allow them in your browser settings, then try again.',
      unsupported: 'This browser cannot receive notifications from websites.',
      notReady: 'Notifications are not switched on for the site yet.',
      needPick: 'Choose at least one district or river station first.',
      working: 'Working…', failed: 'That did not work. Check your connection and try again.',
      tgH: 'Telegram', tgP: 'Open the bot and press Start. You can also type /district Sindhuli or /river 123 there. Send /stop to end.',
      tgFollow: function (n) { return 'Follow ' + n + ' in Telegram'; },
      w1: 'A message only when an official warning or danger level is crossed for a place you follow: DHM river and rain stations, published through the BIPAD Portal (NDRRMA).',
      w2: 'No "all clear" is ever sent. No message does not mean it is safe.',
      w3: 'At most one message every few minutes and 10 a day.',
      w4: 'We keep only this device\'s notification address or your Telegram chat number, and what you follow. No name, phone number or location.',
      w5: 'Each message starts with what to do. Messages can arrive late, so always follow local authorities. Disaster hotline 1234, Police 100.'
    },
    ne: {
      eye: 'आधिकारिक चेतावनी · जल तथा मौसम विज्ञान विभाग, विपद् पोर्टल', h: 'चेतावनी पाउनुहोस्',
      p: 'आफ्नो जिल्ला वा नदी केन्द्र छान्नुहोस्। त्यहाँ आधिकारिक चेतावनी वा खतराको तह पार भएमा मात्र सन्देश आउँछ।',
      pick: 'के पछ्याउने', how: 'कसरी पाउने', what: 'हामी के पठाउँछौं',
      district: 'जिल्ला', chooseD: 'जिल्ला छान्नुहोस्', addD: 'जिल्ला थप्नुहोस्',
      station: 'नदी केन्द्र', searchS: 'नदी वा ठाउँको नाम लेख्नुहोस्, जस्तै Narayani', loadingS: 'केन्द्रहरू खुल्दैछन्…',
      noS: 'कुनै केन्द्र मिलेन।', failS: 'नदी केन्द्रहरू खुलेनन्। केही बेरपछि प्रयास गर्नुहोस्।',
      list: 'तपाईंको सूची', empty: 'अहिलेसम्म केही छानिएको छैन। जिल्ला वा नदी केन्द्र थप्नुहोस्।',
      remove: 'हटाउनुहोस्', full: 'बढीमा ५ ठाउँ पछ्याउन सकिन्छ।',
      stationN: function (n, id) { return n + ' (केन्द्र ' + id + ')'; },
      st: { danger: 'खतरा', warning: 'चेतावनी', normal: 'सामान्य', unknown: 'पठन छैन' },
      pushH: 'यो उपकरणमा सूचना',
      pushP: 'एन्ड्रोइड र कम्प्युटरको Chrome, Edge र Firefox मा चल्छ। आईफोनमा पहिले यो साइट Home Screen मा थप्नुहोस्, अनि त्यहींबाट खोल्नुहोस्।',
      on: 'सूचना सुरु गर्नुहोस्', save: 'सूची सुरक्षित गर्नुहोस्', off: 'यो उपकरणमा बन्द गर्नुहोस्',
      pushOn: function (n) { return 'सुरु छ। यो उपकरणमा ' + n + ' ठाउँको चेतावनी आउनेछ।'; },
      pushOff: 'यो उपकरणमा बन्द छ।', denied: 'यो साइटका सूचना ब्राउजरमा रोकिएका छन्। ब्राउजर सेटिङमा अनुमति दिएर फेरि प्रयास गर्नुहोस्।',
      unsupported: 'यो ब्राउजरमा वेबसाइटबाट सूचना आउन सक्दैन।',
      notReady: 'साइटमा सूचना अहिलेसम्म सुरु गरिएको छैन।',
      needPick: 'पहिले कम्तीमा एउटा जिल्ला वा नदी केन्द्र छान्नुहोस्।',
      working: 'हुँदैछ…', failed: 'भएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।',
      tgH: 'टेलिग्राम', tgP: 'बट खोलेर Start थिच्नुहोस्। त्यहाँ /district Sindhuli वा /river 123 पनि लेख्न सक्नुहुन्छ। बन्द गर्न /stop पठाउनुहोस्।',
      tgFollow: function (n) { return n + ' टेलिग्राममा पछ्याउनुहोस्'; },
      w1: 'तपाईंले पछ्याएको ठाउँमा आधिकारिक चेतावनी वा खतराको तह पार भएमा मात्र सन्देश आउँछ: जल तथा मौसम विज्ञान विभागका नदी र वर्षा केन्द्र, विपद् पोर्टल (राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण) मार्फत।',
      w2: '"सबै ठीक छ" भन्ने सन्देश कहिल्यै पठाइँदैन। सन्देश नआउनुको अर्थ सुरक्षित छ भन्ने होइन।',
      w3: 'केही मिनेटमा बढीमा एक र दिनमा बढीमा १० सन्देश।',
      w4: 'हामी यो उपकरणको सूचना ठेगाना वा तपाईंको टेलिग्राम च्याट नम्बर र तपाईंले पछ्याएका ठाउँ मात्र राख्छौं। नाम, फोन नम्बर वा स्थान राखिँदैन।',
      w5: 'हरेक सन्देश के गर्ने भन्ने कुराबाट सुरु हुन्छ। सन्देश ढिलो आउन सक्छ, त्यसैले सधैं स्थानीय प्रशासनको निर्देशन मान्नुहोस्। विपद् हटलाइन १२३४, प्रहरी १००।'
    }
  };
  var MAX = 5;
  var lang = function () { return document.documentElement.getAttribute('lang') === 'ne' ? 'ne' : 'en'; };
  var t = function (k) { return T[lang()][k]; };
  var el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { e.addEventListener(ev, attrs.on[ev]); });
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  };

  var cfg = null, stations = null, stationsState = 'idle', query = '';
  var chosen = [];        // ['d:sindhuli', 'r:123']
  var pushSub = null, pushMsg = '', pushMsgKind = '', busy = false;

  function load() { try { var a = JSON.parse(localStorage.getItem('nd_alert_topics') || '[]'); return Array.isArray(a) ? a.filter(validTopic).slice(0, MAX) : []; } catch (_) { return []; } }
  function keep() { try { localStorage.setItem('nd_alert_topics', JSON.stringify(chosen)); } catch (_) {} }
  function validTopic(x) { return /^(d:[a-z]{2,40}|r:[1-9][0-9]{0,6})$/.test(String(x)); }

  function districtOf(key) { return cfg && cfg.districts.filter(function (d) { return d.key === key; })[0]; }
  function stationOf(id) { return stations && stations.filter(function (s) { return String(s.id) === String(id); })[0]; }
  function nameOf(topic) {
    if (topic.charAt(0) === 'd') { var d = districtOf(topic.slice(2)); return d ? (lang() === 'ne' ? d.ne : d.en) : topic.slice(2); }
    var s = stationOf(topic.slice(2));
    return t('stationN')(s ? s.name : (lang() === 'ne' ? 'नदी' : 'River'), topic.slice(2));
  }
  function add(topic) {
    if (!validTopic(topic) || chosen.indexOf(topic) >= 0) return;
    if (chosen.length >= MAX) { pushMsg = t('full'); pushMsgKind = 'warn'; render(); return; }
    chosen.push(topic); keep(); render();
  }
  function drop(topic) { chosen = chosen.filter(function (x) { return x !== topic; }); keep(); render(); }

  // "Kosi" finds Koshi, नारायणी finds Narayani, and a town finds the stations in its district.
  var RIVER_NE = { 'नारायणी': 'narayani', 'कोशी': 'koshi', 'कोसी': 'koshi', 'गण्डकी': 'gandaki', 'कर्णाली': 'karnali', 'बागमती': 'bagmati',
    'राप्ती': 'rapti', 'महाकाली': 'mahakali', 'सेती': 'seti', 'त्रिशूली': 'trishuli', 'मर्स्याङ्दी': 'marsyangdi', 'तमोर': 'tamor',
    'अरुण': 'arun', 'कमला': 'kamala', 'मेची': 'mechi', 'कन्काई': 'kankai', 'बबई': 'babai', 'भोटेकोशी': 'bhote' };
  function norm(v) { return String(v || '').normalize('NFC').toLowerCase().replace(/sh/g, 's').replace(/\s+/g, ' ').trim(); }
  function riverHits(q) {
    var ne = q.length >= 3 && Object.keys(RIVER_NE).filter(function (k) { return k.indexOf(q) === 0; })[0];
    var want = norm(ne ? RIVER_NE[ne] : q);
    var hits = stations.filter(function (s) { return norm(s.name + ' ' + (s.basin || '')).indexOf(want) >= 0; });
    if (hits.length || want.length < 3 || typeof DIST_TOWNS === 'undefined') return hits;
    var town = DIST_TOWNS.filter(function (x) { return norm(x[1]).indexOf(want) === 0 || norm(x[2]).indexOf(want) === 0; })[0];
    var f = _dcFind(town ? town[0] : q);
    if (!f && !_dcList().length) _loadGeo().then(function () { if (_dcList().length) render(); });
    return f ? stations.filter(function (s) { return _dcIn(f, s.lat, s.lng); }) : [];
  }

  function loadStations() {
    if (stationsState !== 'idle') return;
    stationsState = 'loading'; render();
    fetch('/api/monitor').then(function (r) { return r.json(); }).then(function (j) {
      stations = ((j && j.rivers && j.rivers.items) || []).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
      stationsState = stations.length ? 'ok' : 'failed'; render();
    }).catch(function () { stationsState = 'failed'; render(); });
  }

  /* ---- web push ---- */
  var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function keyBytes(b64) {
    var b = b64.replace(/-/g, '+').replace(/_/g, '/'); b += '='.repeat((4 - b.length % 4) % 4);
    return Uint8Array.from(atob(b), function (c) { return c.charCodeAt(0); });
  }
  function post(body) {
    return fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); });
  }
  function reg() { return navigator.serviceWorker.register('/sw.js').then(function () { return navigator.serviceWorker.ready; }); }

  function turnOn() {
    if (!chosen.length) { pushMsg = t('needPick'); pushMsgKind = 'warn'; render(); return; }
    busy = true; pushMsg = t('working'); pushMsgKind = ''; render();
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error('denied');
      return reg();
    }).then(function (r) {
      return r.pushManager.getSubscription().then(function (s) {
        return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(cfg.push.publicKey) });
      });
    }).then(function (s) {
      pushSub = s;
      return post({ action: 'save', subscription: s.toJSON(), topics: chosen, lang: lang() });
    }).then(function (j) {
      pushMsg = t('pushOn')(j.topics.length); pushMsgKind = 'ok';
    }).catch(function (e) {
      pushMsg = e && e.message === 'denied' ? t('denied') : t('failed'); pushMsgKind = 'warn';
    }).then(function () { busy = false; render(); });
  }
  function turnOff() {
    if (!pushSub) return;
    busy = true; pushMsg = t('working'); pushMsgKind = ''; render();
    var ep = pushSub.endpoint;
    post({ action: 'remove', endpoint: ep }).catch(function () {}).then(function () { return pushSub.unsubscribe(); })
      .then(function () { pushSub = null; pushMsg = t('pushOff'); pushMsgKind = ''; })
      .catch(function () { pushMsg = t('failed'); pushMsgKind = 'warn'; })
      .then(function () { busy = false; render(); });
  }
  function checkExisting() {
    if (!canPush || !cfg || !cfg.push) return;
    navigator.serviceWorker.getRegistration('/').then(function (r) { return r && r.pushManager.getSubscription(); }).then(function (s) {
      if (!s) return;
      pushSub = s;
      return post({ action: 'status', endpoint: s.endpoint }).then(function (j) {
        if (j.topics && j.topics.length) { chosen = j.topics.filter(validTopic).slice(0, MAX); keep(); pushMsg = t('pushOn')(chosen.length); pushMsgKind = 'ok'; }
        render();
      });
    }).catch(function () {});
  }

  /* ---- render ---- */
  function badge(status) {
    var s = status === 'danger' || status === 'warning' || status === 'normal' ? status : 'unknown';
    return el('span', { class: 'asu__st asu__st--' + s, text: t('st')[s] });
  }

  function render() {
    var L = lang();
    Array.prototype.forEach.call(document.querySelectorAll('.pagehead [data-t]'), function (e) { e.textContent = t(e.getAttribute('data-t')); });
    root.textContent = '';
    if (!cfg) return;

    // 1. What to follow
    var sel = el('select', { id: 'asuDistrict' }, [el('option', { value: '', text: t('chooseD') })].concat(
      cfg.districts.slice().sort(function (a, b) { return (L === 'ne' ? a.ne : a.en).localeCompare(L === 'ne' ? b.ne : b.en, L === 'ne' ? 'ne' : 'en'); })
        .map(function (d) { return el('option', { value: d.key, text: L === 'ne' ? d.ne : d.en }); })));
    var addBtn = el('button', { type: 'button', class: 'btn btn--ghost', text: t('addD'), on: { click: function () { if (sel.value) add('d:' + sel.value); else sel.focus(); } } });
    try { var saved = localStorage.getItem('nd.district'); if (saved && cfg.districts.some(function (d) { return d.key === saved; })) sel.value = saved; } catch (_) {}

    var search = el('input', { id: 'asuStation', type: 'search', placeholder: t('searchS'), autocomplete: 'off', value: query,
      on: { focus: loadStations, input: function (e) { query = e.target.value; renderMatches(); } } });
    var matches = el('div', { class: 'asu__matches', 'aria-live': 'polite' });
    function renderMatches() {
      matches.textContent = '';
      if (stationsState === 'loading') { matches.appendChild(el('p', { class: 'asu__note', text: t('loadingS') })); return; }
      if (stationsState === 'failed') { matches.appendChild(el('p', { class: 'asu__note', text: t('failS') })); return; }
      var q = query.trim().toLowerCase();
      if (!stations || q.length < 2) return;
      var hits = riverHits(q).slice(0, 8);
      if (!hits.length) { matches.appendChild(el('p', { class: 'asu__note', text: t('noS') })); return; }
      hits.forEach(function (s) {
        matches.appendChild(el('div', { class: 'asu__row' }, [
          el('span', { class: 'asu__name', text: s.name + (s.basin ? ' · ' + s.basin : '') }), badge(s.old ? 'unknown' : s.status),
          el('button', { type: 'button', class: 'btn btn--ghost btn--sm', text: '+', 'aria-label': t('stationN')(s.name, s.id),
            on: { click: function () { add('r:' + s.id); } } })
        ]));
      });
    }
    renderMatches();

    var list = el('div', { class: 'asu__list' });
    if (!chosen.length) list.appendChild(el('p', { class: 'asu__note', text: t('empty') }));
    chosen.forEach(function (tp) {
      list.appendChild(el('div', { class: 'asu__row' }, [
        el('span', { class: 'asu__name', text: nameOf(tp) }),
        el('button', { type: 'button', class: 'btn btn--ghost btn--sm', text: t('remove'), on: { click: function () { drop(tp); } } })
      ]));
    });

    root.appendChild(el('section', { class: 'panel asu__panel' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('pick') })]),
      el('div', { class: 'panel__b' }, [
        el('div', { class: 'field' }, [el('label', { for: 'asuDistrict', text: t('district') }), el('div', { class: 'asu__inline' }, [sel, addBtn])]),
        el('div', { class: 'field' }, [el('label', { for: 'asuStation', text: t('station') }), search, matches]),
        el('h3', { class: 'asu__h', text: t('list') + ' (' + (L === 'ne' ? String(chosen.length + '/' + MAX).replace(/[0-9]/g, function (d) { return '०१२३४५६७८९'[d]; }) : chosen.length + '/' + MAX) + ')' }), list
      ])
    ]));

    // 2. How to get them
    var pushBody = [el('p', { class: 'asu__note', text: t('pushP') })];
    if (!cfg.push) pushBody.push(el('p', { class: 'asu__note', text: t('notReady') }));
    else if (!canPush) pushBody.push(el('p', { class: 'asu__note', text: t('unsupported') }));
    else {
      var row = el('div', { class: 'asu__inline' }, [
        el('button', { type: 'button', class: 'btn btn--primary', text: pushSub ? t('save') : t('on'), on: { click: turnOn } }),
        pushSub ? el('button', { type: 'button', class: 'btn btn--ghost', text: t('off'), on: { click: turnOff } }) : null
      ]);
      if (busy) Array.prototype.forEach.call(row.querySelectorAll('button'), function (b) { b.disabled = true; });
      pushBody.push(row);
    }
    if (pushMsg) pushBody.push(el('p', { class: 'asu__msg' + (pushMsgKind ? ' asu__msg--' + pushMsgKind : ''), role: 'status', text: pushMsg }));

    // Telegram shows only once the bot is switched on; until then the page
    // offers just the one way that works.
    var tgBody = [];
    if (cfg.telegram) {
      tgBody.push(el('h3', { class: 'asu__h', text: t('tgH') }), el('p', { class: 'asu__note', text: t('tgP') }));
      var base = 'https://t.me/' + encodeURIComponent(cfg.telegram.bot);
      var links = chosen.length ? chosen.map(function (tp) {
        return el('a', { class: 'asu__tg', href: base + '?start=' + L + '_' + tp.replace(':', '_'), target: '_blank', rel: 'noopener', text: t('tgFollow')(nameOf(tp)) + ' ↗' });
      }) : [el('a', { class: 'asu__tg', href: base, target: '_blank', rel: 'noopener', text: '@' + cfg.telegram.bot + ' ↗' })];
      tgBody = tgBody.concat(links);
    }

    root.appendChild(el('section', { class: 'panel asu__panel' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('how') })]),
      el('div', { class: 'panel__b' }, [el('h3', { class: 'asu__h', text: t('pushH') })].concat(pushBody, tgBody))
    ]));

    // 3. What we send
    root.appendChild(el('section', { class: 'panel asu__panel asu__panel--wide' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('what') })]),
      el('div', { class: 'panel__b' }, [el('ul', { class: 'asu__rules' }, ['w1', 'w2', 'w3', 'w4', 'w5'].map(function (k) { return el('li', { text: k === 'w4' && !cfg.telegram ? t(k).replace(' or your Telegram chat number', '').replace(' वा तपाईंको टेलिग्राम च्याट नम्बर', '') : t(k) }); }))])
    ]));
  }

  /* ---- start ---- */
  chosen = load();
  var qs = new URLSearchParams(location.search);
  fetch('/api/subscribe').then(function (r) { return r.json(); }).then(function (j) {
    cfg = j;
    var d = String(qs.get('district') || '').toLowerCase().replace(/[^a-z]/g, '');
    if (d && districtOf(d)) add('d:' + d);
    var s = String(qs.get('station') || '');
    if (/^[1-9][0-9]{0,6}$/.test(s)) { add('r:' + s); loadStations(); }
    else if (chosen.some(function (x) { return x.charAt(0) === 'r'; })) loadStations();
    render(); checkExisting();
  }).catch(function () {
    root.textContent = '';
    root.appendChild(el('p', { class: 'asu__note', text: t('failed') }));
  });
  new MutationObserver(function () { if (!busy) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
