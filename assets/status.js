/* Data status page (status.html): when each official source last answered.
   It asks /api/monitor and /api/warnings once for the copy the site already holds (fast), then once with
   ?refresh=1, which asks every source again, as the other pages do. It never polls the sources: after that
   it only redraws the ages every 30 seconds.
   The states use the same limits as the rest of the site (FEED_MAX and MON_SOURCE_OLD in assets/app.js):
   a copy is "working" for 30 minutes, then "late" up to each feed's cutoff, then "no recent data".
   tools/test_status.js checks these numbers still match app.js. Text is written in both languages and
   prepare.css shows the one the page is in, so the language button needs no redraw. */
(function () {
  'use strict';
  var root = document.getElementById('statusRoot');
  if (!root) return;

  var MIN = 60000, HOUR = 60 * MIN;
  var LIVE_MS = 30 * MIN;
  var CUTOFF = { rivers: 3 * HOUR, rain: 6 * HOUR, quakes: 24 * HOUR, warn: 2 * HOUR };
  var STATION_OLD = 3 * HOUR;   // lib/monitor.js OLD_MS: a station reading older than this is "old"

  var SOURCES = [
    { id: 'rivers', en: 'River levels', ne: 'नदीको सतह',
      by: ['Department of Hydrology and Meteorology, via the BIPAD Portal (NDRRMA)', 'जल तथा मौसम विज्ञान विभाग, BIPAD पोर्टल (राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण) मार्फत'] },
    { id: 'rain', en: 'Rainfall', ne: 'वर्षा',
      by: ['Department of Hydrology and Meteorology, via the BIPAD Portal (NDRRMA)', 'जल तथा मौसम विज्ञान विभाग, BIPAD पोर्टल (राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण) मार्फत'] },
    { id: 'quakes', en: 'Earthquakes', ne: 'भूकम्प',
      by: ['National Earthquake Monitoring and Research Centre (EMSC as backup)', 'राष्ट्रिय भूकम्प मापन तथा अनुसन्धान केन्द्र (जगेडामा EMSC)'] },
    { id: 'warn', en: 'District alerts and road closures', ne: 'जिल्ला सतर्कता र सडक अवरोध',
      by: ['BIPAD Portal (NDRRMA): DHM stations and Department of Roads notices', 'BIPAD पोर्टल (राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण): जल तथा मौसम विज्ञान विभागका स्टेसन र सडक विभागका सूचना'] }
  ];

  var NEP = '०१२३४५६७८९';
  function nd(s) { return String(s).replace(/[0-9]/g, function (d) { return NEP[+d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function b(en, ne) { return '<span lang="en">' + en + '</span><span lang="ne">' + ne + '</span>'; }

  /* ["4 min ago", "४ मिनेट अघि"]. Under a minute reads "just now". */
  function agoT(t, now) {
    var a = Math.max(0, now - t), m = Math.floor(a / MIN), h = Math.floor(a / HOUR), d = Math.floor(a / (24 * HOUR));
    if (m < 1) return ['just now', 'भर्खरै'];
    if (m < 60) return [m + ' min ago', nd(m) + ' मिनेट अघि'];
    if (h < 48) { var r = m - h * 60;
      return [h + ' h' + (r ? ' ' + r + ' min' : '') + ' ago', nd(h) + ' घण्टा' + (r ? ' ' + nd(r) + ' मिनेट' : '') + ' अघि']; }
    return [d + ' days ago', nd(d) + ' दिन अघि'];
  }
  /* A sentence with the age inside it: say(['Last answered ', '.'], ['पछिल्लो जवाफ ', ''], t, now). */
  function say(en, ne, t, now) { var g = agoT(t, now); return b(en[0] + g[0] + en[1], ne[0] + g[1] + ne[1]); }

  /* One source's state from its copy: ok, late or none. */
  function stateOf(src, id, now) {
    if (!src || !src.at) return 'none';
    var age = now - src.at;
    if (age > CUTOFF[id]) return 'none';
    return (src.stale || age > LIVE_MS) ? 'late' : 'ok';
  }

  var STATE = {
    ok: ['Working', 'चलिरहेको'],
    late: ['Late', 'ढिलो'],
    none: ['No recent data', 'हालको तथ्यांक छैन']
  };

  var data = { mon: null, warn: null, checked: 0, refreshed: false };

  function line(src, id, st, now) {
    var L = [];
    if (!src || !src.at) {
      L.push(b('Not reachable, and this site has no earlier copy.', 'सम्पर्क हुन सकेन, र यो साइटसँग पहिलेको प्रति पनि छैन।'));
      return L;
    }
    if (src.stale) L.push(say(['Did not answer just now. Its last answer came ', '.'], ['अहिले जवाफ आएन। पछिल्लो जवाफ ', ' आएको हो।'], src.at, now));
    else L.push(say(['Last answered ', '.'], ['पछिल्लो जवाफ ', ' आयो।'], src.at, now));
    if (st === 'none') L.push(b('That is past this feed\'s limit, so the site does not show these readings.', 'यो यस तथ्यांकको सीमाभन्दा पुरानो हो, त्यसैले साइटले यी तथ्यांक देखाउँदैन।'));
    if (id === 'rivers' || id === 'rain') {
      var items = src.items || [], total = items.length;
      var fresh = items.filter(function (x) { return x && x.t && now - x.t <= STATION_OLD; });
      if (total) {
        L.push(b(fresh.length + ' of ' + total + ' stations reported in the last 3 hours.',
                 nd(total) + ' मध्ये ' + nd(fresh.length) + ' स्टेसनले पछिल्लो ३ घण्टामा तथ्यांक पठाए।'));
        var newest = fresh.reduce(function (m, x) { return Math.max(m, x.t); }, 0) || items.reduce(function (m, x) { return Math.max(m, x.t || 0); }, 0);
        if (newest) L.push(say(['The newest station reading came in ', '.'], ['सबैभन्दा नयाँ स्टेसन तथ्यांक ', ' आयो।'], newest, now));
      }
    }
    if (id === 'quakes' && src.backup) L.push(b('Using the backup, EMSC: the Nepal centre could not be reached.', 'जगेडा EMSC प्रयोग हुँदैछ: नेपालको केन्द्रसँग सम्पर्क हुन सकेन।'));
    if (id === 'warn') {
      var n = src.count || 0, h = src.window_hours || 24;
      L.push(b(n + ' district' + (n === 1 ? '' : 's') + ' with an alert in the last ' + h + ' hours.',
               'पछिल्लो ' + nd(h) + ' घण्टामा ' + nd(n) + ' जिल्लामा सतर्कता।'));
    }
    return L;
  }

  function pick(id) {
    if (id === 'warn') {
      // A failed fetch with no kept copy answers error: 'unavailable' and empty lists: that is no data, not zero
      // alerts. A kept copy that the source did not renew comes back with stale: true instead.
      var w = data.warn;
      return (!w || w.error) ? null : w;
    }
    var m = data.mon && data.mon[id];
    if (!m || (m.error && !m.at)) return null;
    return m;
  }

  function draw() {
    var now = Date.now(), counts = { ok: 0, late: 0, none: 0 };
    var rows = SOURCES.map(function (s) {
      var src = pick(s.id), st = stateOf(src, s.id, now);
      counts[st]++;
      return '<li class="status-row status-row--' + st + '"><div class="status-row__head"><b>' + b(s.en, s.ne) +
        '</b><span class="status-tag status-tag--' + st + '"><span class="status-dot" aria-hidden="true"></span>' +
        b(STATE[st][0], STATE[st][1]) + '</span></div><small class="status-row__by">' + b(esc(s.by[0]), esc(s.by[1])) + '</small>' +
        '<ul class="status-row__lines">' + line(src, s.id, st, now).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></li>';
    }).join('');
    var sum;
    if (!data.mon && !data.warn) sum = b('Checking each source…', 'हरेक स्रोत जाँच्दै…');
    else if (counts.ok === SOURCES.length) sum = b('All ' + SOURCES.length + ' sources answered in the last 30 minutes. A source may be on its backup; see below.', 'सबै ' + nd(SOURCES.length) + ' स्रोतले पछिल्लो ३० मिनेटभित्र जवाफ दिए।');
    else sum = b(counts.ok + ' of ' + SOURCES.length + ' sources answered in the last 30 minutes.', nd(SOURCES.length) + ' मध्ये ' + nd(counts.ok) + ' स्रोतले पछिल्लो ३० मिनेटभित्र जवाफ दिए।');
    var when = !data.checked ? '' : '<p class="status-when">' + (data.refreshed
      ? say(['Every source was asked again ', '.'], ['हरेक स्रोतलाई ', ' फेरि सोधियो।'], data.checked, now)
      : b('Showing the copy this site already holds. Asking every source again…', 'यो साइटसँग भएको प्रति देखाउँदै। हरेक स्रोतलाई फेरि सोध्दै…')) + '</p>';
    root.innerHTML = '<p class="status-sum">' + sum + '</p>' + when + '<ul class="status-list">' + rows + '</ul>';
  }

  function get(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function load(refresh) {
    var q = refresh ? '?refresh=1' : '';
    return Promise.all([get('/api/monitor' + q), get('/api/warnings' + q)]).then(function (r) {
      if (r[0]) data.mon = r[0];
      if (r[1]) data.warn = r[1];
      data.checked = Date.now();
      if (refresh) data.refreshed = true;
      draw();
    });
  }

  draw();
  load(false).then(function () { return load(true); });
  setInterval(draw, 30000);
})();
