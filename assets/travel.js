/* =========================================================================
   Official warnings on a route, for "Check my route" on highway-updates.html
   (the block itself is drawn by assets/app.js, beside the road list it shares
   its data with). Given the districts a route passes through, it lists the
   official warnings out in those districts, with one plain line on what to do.

   Data: /api/warnings (DHM river and rain stations and Department of Roads
   notices, through the BIPAD Portal) and road headlines from /api/highways.
   A district counts as a whole: a warning anywhere in it counts for the road.
   It never says a road is open or safe. When the warnings feed does not
   answer, it says it cannot check, never "no warnings".

   The checking logic (check, nightIn) runs in Node too, for tools/test_travel.js.
   ========================================================================= */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDTravel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Roads people ask about most (their headline words feed the news match in "Check my route"), with the districts each passes through in order
     (keys as in assets/geo/nepal-map.json) and place names that news headlines use. */
  var ROUTES = [
    { id: 'ktm-pkr', en: 'Kathmandu – Pokhara (Prithvi Highway)', ne: 'काठमाडौं – पोखरा (पृथ्वी राजमार्ग)',
      d: ['kathmandu', 'dhading', 'chitwan', 'tanahu', 'kaski'], k: ['Prithvi', 'Mugling', 'Krishnabhir', 'Naubise', 'Malekhu', 'Benighat', 'Dumre', 'Damauli'] },
    { id: 'ktm-ngd', en: 'Kathmandu – Narayangadh (via Mugling)', ne: 'काठमाडौं – नारायणगढ (मुग्लिन हुँदै)',
      d: ['kathmandu', 'dhading', 'chitwan'], k: ['Prithvi', 'Mugling', 'Krishnabhir', 'Narayangadh', 'Jalbire', 'Naubise', 'Malekhu'] },
    { id: 'ktm-brg', en: 'Kathmandu – Birgunj (via Mugling and Hetauda)', ne: 'काठमाडौं – वीरगन्ज (मुग्लिन र हेटौंडा हुँदै)',
      d: ['kathmandu', 'dhading', 'chitwan', 'makwanpur', 'bara', 'parsa'], k: ['Prithvi', 'Mugling', 'Krishnabhir', 'Narayangadh', 'Hetauda', 'Pathlaiya', 'Birgunj'] },
    { id: 'kanti', en: 'Kathmandu – Hetauda (Kanti Lokpath)', ne: 'काठमाडौं – हेटौंडा (कान्ति लोकपथ)',
      d: ['lalitpur', 'makwanpur'], k: ['Kanti', 'Lokpath', 'Hetauda', 'Bhainse'] },
    { id: 'bp', en: 'Kathmandu – Bardibas (BP Highway, via Sindhuli)', ne: 'काठमाडौं – बर्दिबास (बीपी राजमार्ग, सिन्धुली हुँदै)',
      d: ['kathmandu', 'bhaktapur', 'kavrepalanchok', 'sindhuli', 'mahottari'], k: ['BP Highway', 'B.P. Highway', 'Sindhuli', 'Bardibas', 'Dhulikhel', 'Khurkot', 'Mamti'] },
    { id: 'araniko', en: 'Kathmandu – Kodari (Araniko Highway)', ne: 'काठमाडौं – कोदारी (अरनिको राजमार्ग)',
      d: ['kathmandu', 'bhaktapur', 'kavrepalanchok', 'sindhupalchok'], k: ['Araniko', 'Kodari', 'Tatopani', 'Barhabise', 'Dolalghat'] },
    { id: 'rasuwa', en: 'Kathmandu – Rasuwagadhi (Pasang Lhamu Highway)', ne: 'काठमाडौं – रसुवागढी (पासाङल्हामु राजमार्ग)',
      d: ['kathmandu', 'nuwakot', 'rasuwa'], k: ['Pasang Lhamu', 'Rasuwagadhi', 'Betrawati', 'Syafrubesi', 'Trishuli'] },
    { id: 'siddhartha', en: 'Butwal – Pokhara (Siddhartha Highway)', ne: 'बुटवल – पोखरा (सिद्धार्थ राजमार्ग)',
      d: ['rupandehi', 'palpa', 'syangja', 'kaski'], k: ['Siddhartha', 'Butwal', 'Tansen', 'Syangja', 'Waling'] },
    { id: 'beni', en: 'Pokhara – Beni (via Kushma and Baglung)', ne: 'पोखरा – बेनी (कुश्मा र बागलुङ हुँदै)',
      d: ['kaski', 'parbat', 'baglung', 'myagdi'], k: ['Beni', 'Baglung', 'Kushma', 'Nayapul'] },
    { id: 'ew-east', en: 'Bardibas – Kakarbhitta (East–West Highway)', ne: 'बर्दिबास – काँकडभिट्टा (पूर्व–पश्चिम राजमार्ग)',
      d: ['mahottari', 'dhanusa', 'siraha', 'saptari', 'sunsari', 'morang', 'jhapa'], k: ['East-West', 'East–West', 'Mahendra', 'Bardibas', 'Itahari', 'Kakarbhitta', 'Kakadbhitta'] },
    { id: 'ew-mid', en: 'Narayangadh – Butwal (East–West Highway)', ne: 'नारायणगढ – बुटवल (पूर्व–पश्चिम राजमार्ग)',
      d: ['chitwan', 'nawalparasieast', 'nawalparasiwest', 'rupandehi'], k: ['East-West', 'East–West', 'Mahendra', 'Daunne', 'Bardaghat', 'Narayangadh', 'Butwal'] },
    { id: 'ew-west', en: 'Butwal – Mahendranagar (East–West Highway)', ne: 'बुटवल – महेन्द्रनगर (पूर्व–पश्चिम राजमार्ग)',
      d: ['rupandehi', 'kapilbastu', 'dang', 'banke', 'bardiya', 'kailali', 'kanchanpur'], k: ['East-West', 'East–West', 'Mahendra', 'Lamahi', 'Kohalpur', 'Chisapani', 'Attariya', 'Mahendranagar'] },
    { id: 'karnali', en: 'Kohalpur – Jumla (Ratna and Karnali highways)', ne: 'कोहलपुर – जुम्ला (रत्न र कर्णाली राजमार्ग)',
      d: ['banke', 'surkhet', 'dailekh', 'kalikot', 'jumla'], k: ['Karnali Highway', 'Ratna Highway', 'Jumla', 'Kalikot', 'Surkhet', 'Kohalpur'] },
    { id: 'koshi', en: 'Dharan – Hile (Koshi Highway)', ne: 'धरान – हिले (कोशी राजमार्ग)',
      d: ['sunsari', 'dhankuta'], k: ['Koshi Highway', 'Dharan', 'Dhankuta', 'Hile'] }
  ];

  /* Names as the site's map file has them (tools/test_travel.js checks they match lib/places.js). */
  var NAMES = {
    baglung: ["Baglung", "बागलुङ"],
    banke: ["Banke", "बाँके"],
    bara: ["Bara", "बारा"],
    bardiya: ["Bardiya", "बर्दिया"],
    bhaktapur: ["Bhaktapur", "भक्तपुर"],
    chitwan: ["Chitwan", "चितवन"],
    dailekh: ["Dailekh", "दैलेख"],
    dang: ["Dang", "दाङ"],
    dhading: ["Dhading", "धादिङ्ग"],
    dhankuta: ["Dhankuta", "धनकुटा"],
    dhanusa: ["Dhanusa", "धनुषा"],
    jhapa: ["Jhapa", "झापा"],
    jumla: ["Jumla", "जुम्ला"],
    kailali: ["Kailali", "कैलाली"],
    kalikot: ["Kalikot", "कालिकोट"],
    kanchanpur: ["Kanchanpur", "कन्चनपुर"],
    kapilbastu: ["Kapilbastu", "कपिलवस्तु"],
    kaski: ["Kaski", "कास्की"],
    kathmandu: ["Kathmandu", "काठमाण्डौ"],
    kavrepalanchok: ["Kavrepalanchok", "काभ्रेपलाञ्चोक"],
    lalitpur: ["Lalitpur", "ललितपुर"],
    mahottari: ["Mahottari", "महोत्तरी"],
    makwanpur: ["Makwanpur", "मकवानपुर"],
    morang: ["Morang", "मोरङ्ग"],
    myagdi: ["Myagdi", "म्याग्दी"],
    nawalparasieast: ["Nawalparasi East", "नवलपरासी (बर्दघाट सुस्ता पूर्व)"],
    nawalparasiwest: ["Nawalparasi West", "नवलपरासी (बर्दघाट सुस्ता पश्चिम)"],
    nuwakot: ["Nuwakot", "नुवाकोट"],
    palpa: ["Palpa", "पाल्पा"],
    parbat: ["Parbat", "पर्वत"],
    parsa: ["Parsa", "पर्सा"],
    rasuwa: ["Rasuwa", "रसुवा"],
    rupandehi: ["Rupandehi", "रुपन्देही"],
    saptari: ["Saptari", "सप्तरी"],
    sindhuli: ["Sindhuli", "सिन्धुली"],
    sindhupalchok: ["Sindhupalchok", "सिन्धुपाल्चोक"],
    siraha: ["Siraha", "सिराहा"],
    sunsari: ["Sunsari", "सुनसरी"],
    surkhet: ["Surkhet", "सुर्खेत"],
    syangja: ["Syangja", "स्याङ्गजा"],
    tanahu: ["Tanahu", "तनहुँ"]
  };

  /* Same normalisation and BIPAD spellings as lib/places.js. */
  function key(name) { return String(name || '').toLowerCase().replace(/[^a-z]/g, ''); }
  var ALIASES = {
    chitawan: 'chitwan', makawanpur: 'makwanpur', kabhrepalanchok: 'kavrepalanchok',
    kavre: 'kavrepalanchok', dhanusha: 'dhanusa', tanahun: 'tanahu', sindhupalchowk: 'sindhupalchok',
    kapilvastu: 'kapilbastu', nawalpur: 'nawalparasieast', parasi: 'nawalparasiwest',
    nawalparasibardaghatsustaeast: 'nawalparasieast', nawalparasibardaghatsustawest: 'nawalparasiwest'
  };
  function districtKey(name) { var k = key(name); return ALIASES[k] || k; }

  /* Nepal is UTC+5:45 all year. Night here is 6 pm to 6 am. */
  function nepalHour(now) { var d = new Date(now + (5 * 60 + 45) * 60000); return d.getUTCHours(); }
  function nightIn(now) { var h = nepalHour(now); return h >= 18 || h < 6; }

  var DAY = 86400000;
  function wordIn(title, words) {
    var low = String(title || '').toLowerCase();
    return words.some(function (w) { return low.indexOf(w.toLowerCase()) >= 0; });
  }

  /* route: one of ROUTES. warnings: the /api/warnings payload (or null).
     news: the /api/highways payload (or null). when: 'now' | 'tonight'. */
  function check(route, warnings, news, when, now) {
    var night = when === 'tonight' || nightIn(now);
    var out = { night: night, hits: [], roads: [], news: [], at: 0, windowH: 0 };
    if (!warnings || warnings.error || !Array.isArray(warnings.districts)) { out.verdict = 'unknown'; return out; }
    out.at = warnings.at || 0; out.windowH = warnings.window_hours || 0;
    var onRoute = {}; route.d.forEach(function (k, i) { onRoute[k] = i + 1; });
    warnings.districts.forEach(function (d) {
      var k = districtKey(d.name);
      if (!onRoute[k]) return;
      out.hits.push({ key: k, name: (NAMES[k] || [d.name])[0], ne: (NAMES[k] || [])[1] || d.ne || d.name, river: d.river || 0, rain: d.rain || 0, road: d.road || 0, crit: d.crit || 0, ts: d.ts || 0, order: onRoute[k] });
    });
    out.hits.sort(function (a, b) { return a.order - b.order; });
    (warnings.roads || []).forEach(function (r) { if (onRoute[districtKey(r.district)]) out.roads.push(r); });
    var items = news && Array.isArray(news.items) ? news.items : [];
    out.news = items.filter(function (n) { return n.ts && now - n.ts < 2 * DAY && now - n.ts > -3600000 && wordIn(n.title, route.k); }).slice(0, 3);

    var anyRoad = out.roads.length > 0 || out.hits.some(function (h) { return h.road > 0; });
    var anyCrit = out.hits.some(function (h) { return h.crit > 0; });
    if (anyRoad) out.verdict = 'road';
    else if (out.hits.length && (night || anyCrit)) out.verdict = 'wait';
    else if (out.hits.length) out.verdict = 'careful';
    else out.verdict = 'clear';
    return out;
  }

  var T = {
    en: {
      v: {
        unknown: 'We can’t check this road right now.',
        road: 'A road notice is up on this route. Call the traffic police on 103 to check it is open before you set off.',
        wait: 'Better to wait for daylight.',
        careful: 'Warnings are out on this route. Check with the traffic police on 103 before you set off.',
        clear: 'No official warnings on this route right now.'
      },
      why: {
        unknown: 'The warnings feed did not answer, or you are offline. Call the traffic police on 103 before you set off.',
        wait: 'Warnings are out on this route, and landslides and rising rivers are hard to see in the dark. If you must go, call 103 first.',
        waitDay: 'A river on this route is above its danger level. If you must go, call 103 first.',
        clear: 'Not every landslide is reported, so this does not mean the road is open. If unsure, call 103.'
      },
      night: 'If you can, wait for daylight too.',
      hitsH: 'Warnings in districts on this road',
      kinds: function (h) {
        var a = [];
        if (h.crit) a.push('river above danger level');
        else if (h.river) a.push('river above warning level');
        if (h.rain) a.push('heavy rain');
        if (h.road) a.push('road notice');
        return a.join(', ');
      },
      roadsH: 'Department of Roads notices',
      newsH: 'In the news in the last 2 days (not checked by us)',
      asof: function (t, w) { return 'Official warnings as of ' + t + ', covering the last ' + w + ' hours. Source: DHM and the Department of Roads, through the BIPAD Portal.'; },
      whole: 'A warning anywhere in a district counts for the whole district.',
      call: 'Call 103'
    },
    ne: {
      v: {
        unknown: 'अहिले यो बाटो जाँच्न सकिएन।',
        road: 'यो बाटोमा सडक सूचना जारी छ। निस्कनुअघि बाटो खुला छ कि छैन ट्राफिक प्रहरीको १०३ मा फोन गरेर सोध्नुहोस्।',
        wait: 'उज्यालो नभएसम्म पर्खनु राम्रो।',
        careful: 'यो बाटोमा चेतावनी जारी छ। निस्कनुअघि ट्राफिक प्रहरीको १०३ मा सोध्नुहोस्।',
        clear: 'यो बाटोमा अहिले कुनै आधिकारिक चेतावनी छैन।'
      },
      why: {
        unknown: 'चेतावनीको स्रोतले जवाफ दिएन, वा इन्टरनेट छैन। निस्कनुअघि ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।',
        wait: 'यो बाटोमा चेतावनी जारी छ, र अँध्यारोमा पहिरो र बढेको खोला देख्न गाह्रो हुन्छ। जानैपर्ने भए पहिले १०३ मा फोन गर्नुहोस्।',
        waitDay: 'यो बाटोको एउटा नदी खतराको तहभन्दा माथि छ। जानैपर्ने भए पहिले १०३ मा फोन गर्नुहोस्।',
        clear: 'सबै पहिरोको सूचना आउँदैन, त्यसैले यसको अर्थ बाटो खुला छ भन्ने होइन। शंका भए १०३ मा फोन गर्नुहोस्।'
      },
      night: 'सकेसम्म उज्यालो नभएसम्म पनि पर्खनुहोस्।',
      hitsH: 'यो बाटोका जिल्लामा जारी चेतावनी',
      kinds: function (h) {
        var a = [];
        if (h.crit) a.push('नदी खतराको तहभन्दा माथि');
        else if (h.river) a.push('नदी चेतावनीको तहभन्दा माथि');
        if (h.rain) a.push('भारी वर्षा');
        if (h.road) a.push('सडक सूचना');
        return a.join(', ');
      },
      roadsH: 'सडक विभागका सूचना',
      newsH: 'पछिल्ला २ दिनका समाचार (हामीले जाँचेका होइनौं)',
      asof: function (t, w) { return t + ' सम्मका आधिकारिक चेतावनी, पछिल्ला ' + w + ' घण्टाका। स्रोत: जल तथा मौसम विज्ञान विभाग र सडक विभाग, बिपद पोर्टलमार्फत।'; },
      whole: 'जिल्लाको कुनै ठाउँमा चेतावनी भए पूरै जिल्लालाई गनिन्छ।',
      call: '१०३ मा फोन गर्नुहोस्'
    }
  };

  return { ROUTES: ROUTES, NAMES: NAMES, check: check, nightIn: nightIn, districtKey: districtKey, T: T };
});
