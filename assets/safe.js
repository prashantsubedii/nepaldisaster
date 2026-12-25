/* =========================================================================
   safe.html: "I'm safe" messages kept under a phone number.

   After a disaster, the person in trouble leaves one short message under
   their own number; family anywhere look it up with that number. Talks to
   /api/safe (lib/safe.js). The district list comes from /api/subscribe's
   GET, which the alert sign-up page already uses. The page follows the
   site's language (the <html lang> attribute assets/app.js sets).
   ========================================================================= */
(function () {
  'use strict';
  var root = document.getElementById('safeApp');
  if (!root) return;

  var T = {
    en: {
      eye: 'After a disaster', h: 'I\'m safe',
      p: 'Leave a short message under your phone number. Family anywhere can look it up with that number. When phone lines are jammed, one message saves many calls.',
      leaveH: 'Leave a message', findH: 'Look someone up', howH: 'How it works',
      phone: 'Your phone number', phoneHint: 'The number your family knows, for example 98XXXXXXXX.',
      status: 'How are you?',
      st: { safe: 'I\'m safe', safe_away: 'I\'m safe, staying somewhere else', help: 'I need help' },
      helpNow: 'If you need help now, call 1234 (disaster hotline) or 100 (police) first. This page does not send anyone to you.',
      call1234: 'Call 1234 · Disaster hotline', call100: 'Call 100 · Police',
      district: 'Where you are (optional)', chooseD: 'Choose a district',
      note: 'Short note (optional)', notePh: 'For example: At the school in Dhunche with Ama.',
      left: function (n) { return n + ' characters left'; },
      pin: 'PIN (optional, 4 to 6 digits)',
      pinHint: 'With a PIN, only people you tell it to can read or add messages. Without one, anyone who knows your number can. Set it with your first message; after that, only the number\'s confirmed owner can change it, on Telegram.',
      send: 'Leave message',
      saved: 'Saved. Anyone who knows your number can now read it. Tell your family to look it up on nepaldisaster.com/safe. It shows as not verified, because this website can\'t confirm the number is yours.',
      savedPin: 'Saved. Anyone who knows your number and PIN can now read it. Tell your family to look it up on nepaldisaster.com/safe. It shows as not verified, because this website can\'t confirm the number is yours.',
      tgH: 'Leave a verified message with Telegram',
      tgP: 'Share your number with our Telegram bot and Telegram confirms it is yours. Your message then shows as verified, and nobody else can lock your number with a PIN.',
      tgBtn: 'Open in Telegram',
      ver: 'Verified: sent from this number\'s Telegram',
      unver: 'Not verified: anyone who knows this number could have written this',
      watchH: 'Tell me when they post',
      watchP: 'We\'ll let you know when a new message is left under this number, for the next 30 days. The notice says the status and whether it is verified.',
      watchPush: 'Notify this browser', watchTg: 'Notify me on Telegram',
      watchOn: 'Done. This browser will show a notice when a new message is left under this number.',
      watchTgGo: 'Open Telegram to finish', watchTgP: 'Tap Start in Telegram. This link works for 15 minutes.',
      watchDenied: 'Notifications are blocked for this site. Allow them in your browser settings, or use Telegram.',
      watchFull: 'Too many people already follow this number. Check back here instead.',
      ownerNote: 'This number\'s owner has confirmed it on Telegram. Trust the verified messages; the others were left on this website and could be from anyone.',
      pinSkipped: 'Saved. This number already had messages without a PIN, so no PIN was set.',
      smsH: 'No internet? Send a text instead',
      smsP: 'This opens your text messages with the same words, ready for you to choose who gets it.',
      smsBtn: 'Write a text message',
      smsBody: function (s, d, n) { return [s + '.', d ? (d + '.') : '', n].filter(Boolean).join(' '); },
      theirPhone: 'Their phone number', theirPin: 'PIN, if they set one', find: 'Look up',
      none: 'No message under this number yet. Check the number and try again later. Messages are kept for 30 days.',
      msgsFor: function (n) { return 'Messages for ' + n; },
      del: 'Delete these messages', deleted: 'Deleted.',
      pinNeeded: 'This number has a PIN. Ask them or their family for it.',
      pinWrong: 'That PIN is wrong.', pinLocked: 'Too many wrong PINs for this number. Try again in an hour.',
      pinFormat: 'A PIN is 4 to 6 digits.',
      badPhone: 'That doesn\'t look like a phone number. A Nepal mobile number has 10 digits and starts with 9.',
      slow: 'Too many tries from this connection. Wait a while and try again.',
      failed: 'That didn\'t work. Check your connection and try again.',
      working: 'Working…', npt: 'Nepal time',
      r: [
        'Messages are kept for 30 days, then deleted. Each number keeps its 10 newest messages.',
        'We don\'t keep the phone number itself, only a coded form of it. There is no list and no search: a message can be found only with the exact number.',
        'Without a PIN, write only what you are happy for anyone who knows your number to read.',
        'The website can\'t check who owns a number, so messages left here show as not verified. Messages sent through our Telegram bot show as verified, because Telegram confirms the number belongs to the sender. If a message matters, call them too when the lines come back.',
        'This is not the official missing persons list. To report someone missing, call Police on 100 or the Nepal Red Cross family tracing service.',
        'The idea comes from Japan\'s disaster message board (171), used after every big earthquake there.'
      ]
    },
    ne: {
      eye: 'विपद्पछि', h: 'म सुरक्षित छु',
      p: 'आफ्नो फोन नम्बरमा छोटो सन्देश छोड्नुहोस्। परिवार जहाँ भए पनि त्यही नम्बरबाट हेर्न सक्छन्। फोन लाइन जाम हुँदा एउटा सन्देशले धेरै फोन बचाउँछ।',
      leaveH: 'सन्देश छोड्नुहोस्', findH: 'कसैको सन्देश हेर्नुहोस्', howH: 'यो कसरी चल्छ',
      phone: 'तपाईंको फोन नम्बर', phoneHint: 'परिवारलाई थाहा भएको नम्बर, जस्तै ९८XXXXXXXX।',
      status: 'तपाईं कस्तो हुनुहुन्छ?',
      st: { safe: 'म सुरक्षित छु', safe_away: 'म सुरक्षित छु, अर्कै ठाउँमा बसेको छु', help: 'मलाई सहयोग चाहियो' },
      helpNow: 'अहिले नै सहयोग चाहिए पहिले १२३४ (विपद् हटलाइन) वा १०० (प्रहरी) मा फोन गर्नुहोस्। यो पेजले कसैलाई तपाईंकहाँ पठाउँदैन।',
      call1234: '१२३४ · विपद् हटलाइनमा फोन', call100: '१०० · प्रहरीमा फोन',
      district: 'तपाईं कहाँ हुनुहुन्छ (ऐच्छिक)', chooseD: 'जिल्ला छान्नुहोस्',
      note: 'छोटो टिप्पणी (ऐच्छिक)', notePh: 'जस्तै: धुन्चेको स्कूलमा आमासँग छु।',
      left: function (n) { return n + ' अक्षर बाँकी'; },
      pin: 'पिन (ऐच्छिक, ४ देखि ६ अङ्क)',
      pinHint: 'पिन राखे, तपाईंले भनेका मानिसले मात्र सन्देश पढ्न वा थप्न सक्छन्। पिन नराखे तपाईंको नम्बर थाहा भएजो कोहीले पढ्न सक्छ। पिन पहिलो सन्देशसँगै राख्नुपर्छ, त्यसपछि नम्बरको पुष्टि भएको धनीले मात्र टेलिग्राममा बदल्न सक्छ।',
      send: 'सन्देश छोड्नुहोस्',
      saved: 'सुरक्षित भयो। तपाईंको नम्बर थाहा भएजो कोहीले अब पढ्न सक्छ। परिवारलाई nepaldisaster.com/safe मा हेर्न भन्नुहोस्। यो वेबसाइटले नम्बर तपाईंकै हो भनी पुष्टि गर्न नसक्ने भएकाले सन्देश "पुष्टि नभएको" देखिन्छ।',
      savedPin: 'सुरक्षित भयो। तपाईंको नम्बर र पिन थाहा भएकाले अब पढ्न सक्छन्। परिवारलाई nepaldisaster.com/safe मा हेर्न भन्नुहोस्। यो वेबसाइटले नम्बर तपाईंकै हो भनी पुष्टि गर्न नसक्ने भएकाले सन्देश "पुष्टि नभएको" देखिन्छ।',
      tgH: 'टेलिग्रामबाट पुष्टि भएको सन्देश छोड्नुहोस्',
      tgP: 'हाम्रो टेलिग्राम बटसँग आफ्नो नम्बर साझा गर्नुहोस्, टेलिग्रामले त्यो तपाईंकै हो भनी पुष्टि गर्छ। त्यसपछि तपाईंको सन्देश पुष्टि भएको देखिन्छ, र अरू कसैले तपाईंको नम्बरमा पिन लगाएर रोक्न सक्दैन।',
      tgBtn: 'टेलिग्राममा खोल्नुहोस्',
      ver: 'पुष्टि भएको: यही नम्बरको टेलिग्रामबाट पठाइएको',
      unver: 'पुष्टि नभएको: यो नम्बर थाहा भएजो कोहीले लेखेको हुन सक्छ',
      watchH: 'सन्देश आएपछि मलाई खबर गर्नुहोस्',
      watchP: 'आउँदो ३० दिनभित्र यो नम्बरमा नयाँ सन्देश छोडिए हामी खबर गर्छौं। खबरमा अवस्था र सन्देश पुष्टि भएको हो कि होइन भन्ने हुन्छ।',
      watchPush: 'यो ब्राउजरमा खबर गर्नुहोस्', watchTg: 'टेलिग्राममा खबर गर्नुहोस्',
      watchOn: 'भयो। यो नम्बरमा नयाँ सन्देश आएपछि यो ब्राउजरमा सूचना देखिनेछ।',
      watchTgGo: 'टेलिग्राम खोलेर पूरा गर्नुहोस्', watchTgP: 'टेलिग्राममा Start थिच्नुहोस्। यो लिङ्क १५ मिनेटसम्म चल्छ।',
      watchDenied: 'यो साइटका सूचना ब्राउजरमा बन्द छन्। ब्राउजर सेटिङमा खोल्नुहोस्, वा टेलिग्राम प्रयोग गर्नुहोस्।',
      watchFull: 'यो नम्बर धेरै जनाले पहिल्यै पछ्याइरहेका छन्। यहीँ फेरि हेर्नुहोस्।',
      ownerNote: 'यो नम्बरको धनीले टेलिग्राममा नम्बर पुष्टि गर्नुभएको छ। पुष्टि भएका सन्देशमा भरोसा गर्नुहोस्; अरू यो वेबसाइटमा छोडिएका हुन् र जो कोहीका हुन सक्छन्।',
      pinSkipped: 'सुरक्षित भयो। यो नम्बरमा पहिल्यै पिनबिनाका सन्देश थिए, त्यसैले पिन राखिएन।',
      smsH: 'इन्टरनेट छैन? एसएमएस पठाउनुहोस्',
      smsP: 'यसले उही शब्दसहित तपाईंको एसएमएस खोल्छ, कसलाई पठाउने तपाईं आफैं छान्नुहोस्।',
      smsBtn: 'एसएमएस लेख्नुहोस्',
      smsBody: function (s, d, n) { return [s + '।', d ? (d + '।') : '', n].filter(Boolean).join(' '); },
      theirPhone: 'उहाँको फोन नम्बर', theirPin: 'पिन, राखेको भए', find: 'हेर्नुहोस्',
      none: 'यो नम्बरमा अहिलेसम्म सन्देश छैन। नम्बर जाँचेर केही बेरपछि फेरि हेर्नुहोस्। सन्देश ३० दिनसम्म रहन्छन्।',
      msgsFor: function (n) { return n + ' का सन्देश'; },
      del: 'यी सन्देश मेटाउनुहोस्', deleted: 'मेटाइयो।',
      pinNeeded: 'यो नम्बरमा पिन छ। उहाँ वा उहाँको परिवारसँग सोध्नुहोस्।',
      pinWrong: 'पिन मिलेन।', pinLocked: 'यो नम्बरमा धेरै पटक गलत पिन हालियो। एक घण्टापछि प्रयास गर्नुहोस्।',
      pinFormat: 'पिन ४ देखि ६ अङ्कको हुन्छ।',
      badPhone: 'यो फोन नम्बर जस्तो देखिएन। नेपालको मोबाइल नम्बर ९ बाट सुरु हुने १० अङ्कको हुन्छ।',
      slow: 'यो इन्टरनेटबाट धेरै पटक प्रयास भयो। केही बेर पर्खेर फेरि गर्नुहोस्।',
      failed: 'भएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।',
      working: 'हुँदैछ…', npt: 'नेपाल समय',
      r: [
        'सन्देश ३० दिनसम्म रहन्छन्, त्यसपछि मेटिन्छन्। हरेक नम्बरमा पछिल्ला १० सन्देश रहन्छन्।',
        'हामी फोन नम्बर आफैं राख्दैनौं, त्यसको सङ्केत मात्र राख्छौं। कुनै सूची वा खोज छैन: ठ्याक्कै नम्बर थाहा भएमा मात्र सन्देश भेटिन्छ।',
        'पिन नराखे, तपाईंको नम्बर थाहा पाउने जोसुकैले पढ्न सक्छ। त्यस्तै कुरा मात्र लेख्नुहोस्।',
        'वेबसाइटले नम्बर कसको हो भनी जाँच्न सक्दैन, त्यसैले यहाँ छोडिएका सन्देश "पुष्टि नभएको" देखिन्छन्। हाम्रो टेलिग्राम बटबाट पठाइएका सन्देश "पुष्टि भएको" देखिन्छन्, किनकि टेलिग्रामले नम्बर पठाउनेकै हो भनी पुष्टि गर्छ। सन्देश महत्त्वपूर्ण भए लाइन खुलेपछि फोन पनि गर्नुहोस्।',
        'यो बेपत्ता व्यक्तिको आधिकारिक सूची होइन। कोही बेपत्ता भएको खबर गर्न प्रहरी १०० वा नेपाल रेडक्रसको पारिवारिक खोज सेवामा सम्पर्क गर्नुहोस्।',
        'यो विचार जापानको विपद् सन्देश बोर्ड (१७१) बाट लिइएको हो, जुन त्यहाँ हरेक ठूलो भूकम्पपछि चल्छ।'
      ]
    }
  };
  var NOTE_MAX = 100;
  var lang = function () { return document.documentElement.getAttribute('lang') === 'ne' ? 'ne' : 'en'; };
  var t = function (k) { return T[lang()][k]; };
  var npDigits = function (s) { return lang() === 'ne' ? String(s).replace(/[0-9]/g, function (d) { return '०१२३४५६७८९'[d]; }) : String(s); };
  var el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (ev) { e.addEventListener(ev, attrs.on[ev]); });
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  };
  // Digits typed in Devanagari count as digits.
  var asciiDigits = function (s) { return String(s || '').replace(/[०-९]/g, function (d) { return String('०१२३४५६७८९'.indexOf(d)); }); };

  var districts = [];
  // The district this phone chose on the home page (assets/app.js keeps it as "nd.district", the map file's
  // English name), as the key /api/subscribe lists. Only a starting value: the reader can change or clear it.
  function savedDistrict() {
    var n = '';
    try { n = localStorage.getItem('nd.district') || ''; } catch (e) { n = ''; }
    return String(n).toLowerCase().replace(/[^a-z]/g, '');
  }
  var tgBot = '';   // the Telegram bot's @name, from /api/subscribe when the bot is set up
  var pushKey = '';   // the site's web push key, from /api/subscribe when push is set up
  var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var W = { looked: null, msg: '', kind: '', busy: false, tgLink: '' };   // "tell me when they post"
  // Form state survives a language switch (render() rebuilds the page).
  var S = {
    phone: '', status: 'safe', district: '', note: '', pin: '',
    msg: '', msgKind: '', busy: false,
    qPhone: '', qPin: '', result: null, qMsg: '', qKind: '', qBusy: false, canDelete: false
  };
  // A number handed over from the People page (safe.html#look=98XXXXXXXX) is looked up at once: the reader already
  // pressed Search there. Only the number: a PIN is never read from the address. The number is then taken out of
  // the address bar, so it doesn't stay in the browser's history.
  var handed = (String(location.hash).match(/^#look=([0-9]{7,15})$/) || [])[1] || '';
  if (handed) {
    S.qPhone = handed;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
  }

  function api(body) {
    return fetch('/api/safe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; }); });
  }
  function errText(j) {
    var e = j && j.error;
    if (e === 'phone') return t('badPhone');
    if (e === 'pin needed') return t('pinNeeded');
    if (e === 'pin wrong') return t('pinWrong');
    if (e === 'pin locked') return t('pinLocked');
    if (e === 'pin format') return t('pinFormat');
    if (e === 'slow down') return t('slow');
    return t('failed');
  }
  function dName(key) {
    var d = districts.filter(function (x) { return x.key === key; })[0];
    return d ? (lang() === 'ne' ? d.ne : d.en) : '';
  }
  function when(ms) {
    var o = { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false };
    var s;
    try { s = new Intl.DateTimeFormat(lang() === 'ne' ? 'ne-NP' : 'en-GB', o).format(new Date(ms)); }
    catch (_) { s = new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; }
    return npDigits(s) + ' ' + t('npt');
  }

  // Don't ask the server about an empty or half-typed number.
  function hasNumber(v) { return asciiDigits(v).replace(/[^0-9]/g, '').length >= 7; }

  function leave() {
    var pin = asciiDigits(S.pin).trim();
    if (pin && !/^[0-9]{4,6}$/.test(pin)) { S.msg = t('pinFormat'); S.msgKind = 'warn'; render(); return; }
    if (!hasNumber(S.phone)) { S.msg = t('badPhone'); S.msgKind = 'warn'; render(); return; }
    S.busy = true; S.msg = t('working'); S.msgKind = ''; render();
    api({ action: 'post', phone: asciiDigits(S.phone), status: S.status, district: S.district || undefined, note: S.note || undefined, pin: pin || undefined })
      .then(function (j) {
        if (j.ok) { S.msg = pin && !j.pin ? t('pinSkipped') : (j.pin ? t('savedPin') : t('saved')); S.msgKind = 'ok'; S.note = ''; }
        else { S.msg = errText(j); S.msgKind = 'warn'; }
      })
      .catch(function () { S.msg = t('failed'); S.msgKind = 'warn'; })
      .then(function () { S.busy = false; render(); });
  }
  function look() {
    var pin = asciiDigits(S.qPin).trim();
    if (pin && !/^[0-9]{4,6}$/.test(pin)) { S.qMsg = t('pinFormat'); S.qKind = 'warn'; S.result = null; render(); return; }
    if (!hasNumber(S.qPhone)) { S.qMsg = t('badPhone'); S.qKind = 'warn'; S.result = null; render(); return; }
    S.qBusy = true; S.qMsg = t('working'); S.qKind = ''; S.result = null; render();
    api({ action: 'read', phone: asciiDigits(S.qPhone), pin: pin || undefined })
      .then(function (j) {
        if (j.ok) {
          S.result = { phone: S.qPhone.trim(), msgs: j.msgs || [], owner: !!j.owner };
          W.looked = { phone: asciiDigits(S.qPhone), pin: pin || undefined }; W.msg = ''; W.tgLink = '';
          S.canDelete = !!(j.pin && pin && j.msgs && j.msgs.length);
          S.qMsg = j.found ? '' : t('none'); S.qKind = '';
        } else { S.qMsg = errText(j); S.qKind = 'warn'; }
      })
      .catch(function () { S.qMsg = t('failed'); S.qKind = 'warn'; })
      .then(function () { S.qBusy = false; render(); });
  }
  function del() {
    var pin = asciiDigits(S.qPin).trim();
    S.qBusy = true; render();
    api({ action: 'delete', phone: asciiDigits(S.qPhone), pin: pin })
      .then(function (j) {
        if (j.ok) { S.result = null; S.canDelete = false; S.qMsg = t('deleted'); S.qKind = 'ok'; }
        else { S.qMsg = errText(j); S.qKind = 'warn'; }
      })
      .catch(function () { S.qMsg = t('failed'); S.qKind = 'warn'; })
      .then(function () { S.qBusy = false; render(); });
  }

  function keyBytes(b64) {
    var b = b64.replace(/-/g, '+').replace(/_/g, '/'); b += '='.repeat((4 - b.length % 4) % 4);
    return Uint8Array.from(atob(b), function (c) { return c.charCodeAt(0); });
  }
  function watchDone(j) {
    if (j.ok) return;
    throw new Error(j.error === 'full' ? 'full' : (j.error || 'failed'));
  }
  function watchErr(e) {
    var m = e && e.message;
    W.msg = m === 'denied' ? t('watchDenied') : m === 'full' ? t('watchFull') : t('failed'); W.kind = 'warn';
  }
  function watchPush() {
    if (!W.looked) return;
    W.busy = true; W.msg = t('working'); W.kind = ''; render();
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error('denied');
      return navigator.serviceWorker.register('/sw.js').then(function () { return navigator.serviceWorker.ready; });
    }).then(function (r) {
      return r.pushManager.getSubscription().then(function (s) {
        return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pushKey) });
      });
    }).then(function (sub) {
      return api({ action: 'watch', via: 'push', phone: W.looked.phone, pin: W.looked.pin, subscription: sub.toJSON(), lang: lang() });
    }).then(function (j) { watchDone(j); W.msg = t('watchOn'); W.kind = 'ok'; })
      .catch(watchErr)
      .then(function () { W.busy = false; render(); });
  }
  function watchTg() {
    if (!W.looked) return;
    W.busy = true; W.msg = t('working'); W.kind = ''; render();
    api({ action: 'watch', via: 'telegram', phone: W.looked.phone, pin: W.looked.pin, lang: lang() })
      .then(function (j) {
        watchDone(j);
        if (!/^[0-9a-f]{24}$/.test(j.token || '')) throw new Error('failed');
        W.tgLink = 'https://t.me/' + tgBot + '?start=w_' + j.token; W.msg = t('watchTgP'); W.kind = '';
      })
      .catch(watchErr)
      .then(function () { W.busy = false; render(); });
  }

  function smsHref() {
    var body = t('smsBody')(t('st')[S.status], dName(S.district), S.note.trim());
    // ?&body= opens the text app with no recipient on both Android and iPhone.
    return 'sms:?&body=' + encodeURIComponent(body);
  }

  function field(id, label, input, hint) {
    return el('div', { class: 'field' }, [el('label', { for: id, text: label }), input, hint ? el('p', { class: 'asu__note safe__hint', text: hint }) : null]);
  }

  function render() {
    Array.prototype.forEach.call(document.querySelectorAll('.pagehead [data-t]'), function (e) { e.textContent = t(e.getAttribute('data-t')); });
    root.textContent = '';
    var L = lang();

    // 1. Leave a message
    var phone = el('input', { id: 'safePhone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', maxlength: '24', value: S.phone,
      on: { input: function (e) { S.phone = e.target.value; } } });
    var statuses = el('div', { class: 'safe__opts', role: 'radiogroup', 'aria-labelledby': 'safeStatusL' }, Object.keys(T.en.st).map(function (k) {
      var r = el('input', { type: 'radio', name: 'safeStatus', value: k, id: 'safeSt_' + k,
        on: { change: function () { S.status = k; render(); } } });
      r.checked = S.status === k;
      return el('label', { class: 'safe__opt', for: 'safeSt_' + k }, [r, el('span', { text: t('st')[k] })]);
    }));
    var sel = el('select', { id: 'safeDistrict', on: { change: function (e) { S.district = e.target.value; render(); } } },
      [el('option', { value: '', text: t('chooseD') })].concat(districts.slice().sort(function (a, b) {
        return (L === 'ne' ? a.ne : a.en).localeCompare(L === 'ne' ? b.ne : b.en, L);
      }).map(function (d) { var o = el('option', { value: d.key, text: L === 'ne' ? d.ne : d.en }); o.selected = d.key === S.district; return o; })));
    var count = el('p', { class: 'asu__note safe__hint', 'aria-live': 'polite', text: t('left')(npDigits(NOTE_MAX - Array.from(S.note).length)) });
    var note = el('textarea', { id: 'safeNote', rows: '2', maxlength: String(NOTE_MAX), placeholder: t('notePh'),
      on: { input: function (e) { S.note = e.target.value; count.textContent = t('left')(npDigits(NOTE_MAX - Array.from(S.note).length)); sms.setAttribute('href', smsHref()); } } });
    note.value = S.note;
    var pin = el('input', { id: 'safePin', type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', value: S.pin,
      on: { input: function (e) { S.pin = e.target.value; } } });
    var send = el('button', { type: 'button', class: 'btn btn--primary', text: t('send'), on: { click: leave } });
    send.disabled = S.busy;
    var sms = el('a', { class: 'btn btn--ghost', href: smsHref(), text: t('smsBtn') });

    root.appendChild(el('section', { class: 'panel asu__panel' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('leaveH') })]),
      el('div', { class: 'panel__b' }, [
        field('safePhone', t('phone'), phone, t('phoneHint')),
        el('div', { class: 'field' }, [el('p', { class: 'safe__label', id: 'safeStatusL', text: t('status') }), statuses,
          S.status === 'help' ? el('div', { class: 'safe__help', role: 'note' }, [el('p', { text: t('helpNow') }),
            el('p', { class: 'safe__calls' }, [el('a', { class: 'btn btn--primary btn--sm', href: 'tel:1234', text: t('call1234') }),
              el('a', { class: 'btn btn--sm', href: 'tel:100', text: t('call100') })])]) : null]),
        field('safeDistrict', t('district'), sel),
        el('div', { class: 'field' }, [el('label', { for: 'safeNote', text: t('note') }), note, count]),
        field('safePin', t('pin'), pin, t('pinHint')),
        el('div', { class: 'asu__inline' }, [send]),
        S.msg ? el('p', { class: 'asu__msg' + (S.msgKind ? ' asu__msg--' + S.msgKind : ''), role: 'status', text: S.msg }) : null,
        tgBot ? el('h3', { class: 'asu__h', text: t('tgH') }) : null,
        tgBot ? el('p', { class: 'asu__note', text: t('tgP') }) : null,
        tgBot ? el('div', { class: 'asu__inline' }, [el('a', { class: 'btn btn--ghost', rel: 'noopener', target: '_blank',
          href: 'https://t.me/' + tgBot + '?start=safe_' + L, text: t('tgBtn') })]) : null,
        el('h3', { class: 'asu__h', text: t('smsH') }),
        el('p', { class: 'asu__note', text: t('smsP') }),
        el('div', { class: 'asu__inline' }, [sms])
      ])
    ]));

    // 2. Look someone up (safe.html#find lands here)
    var qPhone = el('input', { id: 'safeQPhone', type: 'tel', inputmode: 'tel', autocomplete: 'off', maxlength: '24', value: S.qPhone,
      on: { input: function (e) { S.qPhone = e.target.value; }, keydown: function (e) { if (e.key === 'Enter') look(); } } });
    var qPin = el('input', { id: 'safeQPin', type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', value: S.qPin,
      on: { input: function (e) { S.qPin = e.target.value; }, keydown: function (e) { if (e.key === 'Enter') look(); } } });
    var find = el('button', { type: 'button', class: 'btn btn--primary', text: t('find'), on: { click: look } });
    find.disabled = S.qBusy;
    var out = [];
    if (S.result && S.result.msgs.length) {
      out.push(el('h3', { class: 'asu__h', text: t('msgsFor')(npDigits(S.result.phone)) }));
      out.push(el('ul', { class: 'safe__msgs' }, S.result.msgs.map(function (m) {
        var st = t('st')[m.status] || m.status;
        return el('li', { class: 'safe__m safe__m--' + (m.status === 'help' ? 'help' : 'ok') }, [
          el('p', { class: 'safe__mst', text: st }),
          el('p', { class: 'safe__mmeta', text: [when(m.t), m.district ? dName(m.district) : ''].filter(Boolean).join(' · ') }),
          m.note ? el('p', { class: 'safe__mnote', text: m.note }) : null,
          el('p', { class: 'safe__mv vbadge' + (m.verified ? '' : ' un'), text: m.verified ? t('ver') : t('unver') })
        ]);
      })));
      if (S.result.owner && S.result.msgs.some(function (m) { return !m.verified; })) out.push(el('p', { class: 'asu__note', role: 'note', text: t('ownerNote') }));
      if (S.canDelete) {
        var d = el('button', { type: 'button', class: 'btn btn--ghost btn--sm', text: t('del'), on: { click: del } });
        d.disabled = S.qBusy;
        out.push(el('div', { class: 'asu__inline safe__del' }, [d]));
      }
    }
    if (S.qMsg) out.push(el('p', { class: 'asu__msg' + (S.qKind ? ' asu__msg--' + S.qKind : ''), role: 'status', text: S.qMsg }));
    var offerPush = canPush && !!pushKey, offerTg = !!tgBot;
    if (S.result && (offerPush || offerTg)) {
      var wb = [];
      if (offerPush) { var bp = el('button', { type: 'button', class: 'btn btn--ghost', text: t('watchPush'), on: { click: watchPush } }); bp.disabled = W.busy; wb.push(bp); }
      if (offerTg) { var bt = el('button', { type: 'button', class: 'btn btn--ghost', text: t('watchTg'), on: { click: watchTg } }); bt.disabled = W.busy; wb.push(bt); }
      out.push(el('h3', { class: 'asu__h', text: t('watchH') }));
      out.push(el('p', { class: 'asu__note', text: t('watchP') }));
      out.push(el('div', { class: 'asu__inline' }, wb));
      if (W.tgLink) out.push(el('div', { class: 'asu__inline' }, [el('a', { class: 'btn btn--primary', href: W.tgLink, rel: 'noopener', target: '_blank', text: t('watchTgGo') })]));
      if (W.msg) out.push(el('p', { class: 'asu__msg' + (W.kind ? ' asu__msg--' + W.kind : ''), role: 'status', text: W.msg }));
    }

    root.appendChild(el('section', { class: 'panel asu__panel', id: 'find' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('findH') })]),
      el('div', { class: 'panel__b' }, [
        field('safeQPhone', t('theirPhone'), qPhone),
        field('safeQPin', t('theirPin'), qPin),
        el('div', { class: 'asu__inline' }, [find])
      ].concat(out))
    ]));

    // 3. How it works
    root.appendChild(el('section', { class: 'panel asu__panel asu__panel--wide' }, [
      el('div', { class: 'panel__h' }, [el('h2', { text: t('howH') })]),
      el('div', { class: 'panel__b' }, [el('ul', { class: 'asu__rules' }, t('r').map(function (x) { return el('li', { text: x }); }))])
    ]));
  }

  render();
  if (location.hash === '#find') { var f = document.getElementById('find'); if (f) f.scrollIntoView(); }
  if (handed) look();
  if (handed) { var qBox = document.getElementById('safeQPhone'); if (qBox && qBox.scrollIntoView) qBox.scrollIntoView({ block: 'center' }); }
  fetch('/api/subscribe').then(function (r) { return r.json(); }).then(function (j) {
    districts = (j && j.districts) || [];
    var mine = savedDistrict();
    if (!S.district && !S.busy && districts.some(function (d) { return d.key === mine; })) S.district = mine;
    var b = j && j.telegram && j.telegram.bot;
    tgBot = typeof b === 'string' && /^[A-Za-z0-9_]{5,32}$/.test(b) ? b : '';
    var pk = j && j.push && j.push.publicKey;
    pushKey = typeof pk === 'string' && /^[A-Za-z0-9_-]{80,100}$/.test(pk) ? pk : '';
    render();
  }).catch(function () {});
  new MutationObserver(function () { if (!S.busy && !S.qBusy && !W.busy) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
