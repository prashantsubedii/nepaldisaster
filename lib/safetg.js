'use strict';
/* =========================================================================
   "I'm safe" through the Telegram bot: messages whose number is proven.

   The website can't tell whether the person typing a number owns it. Telegram
   can: when someone taps a "Share my phone number" button (request_contact),
   Telegram sends that person's own number, and contact.user_id is their own
   Telegram id. We accept a contact only when contact.user_id equals the
   sender's id, in a private chat, so a forwarded or typed contact never counts.

   Flow, all in a private chat with the bot:
     /safe (or /start safe_en, safe_ne from the site)
       → "Share my phone number" button
     contact shared → number proven (lib/safe.claim) → three status buttons
     tap a status   → a verified message (lib/safe.ownerPost)
     /note <words>  → a note on the newest verified message
     /safe_pin 1234 → set a PIN (only the owner can, from here); /safe_pin off
     /safe_clear    → delete every message under the number
     /safe_forget   → this chat forgets the number
   And for family (lib/safewatch.js):
     /start w_<token> from the site → this chat hears about new messages
     /safe_unwatch  → stop all of those

   Stored, under safetg:<chat id>, for 30 days from last use: the keyed hash
   of the number (lib/safe.keyFor) and the language. Never the number itself.
   ========================================================================= */

const { cmd } = require('./kv');
const SAFE = require('./safe');
const S = require('./subs');
const W = require('./safewatch');

const LINK_TTL = 30 * 24 * 3600;
const SITE = 'nepaldisaster.com/safe';

const TXT = {
  en: {
    ask: 'To leave a message your family can trust, share your phone number with this bot. Telegram confirms it is yours. We keep only a coded form of it, never the number.',
    share: 'Share my phone number',
    notOwn: 'Please use the button to share your own number. A contact someone else sent does not count.',
    badNum: 'I could not read that number. Try again with the button.',
    proven: 'Number confirmed. How are you?',
    pinDropped: 'A PIN had been set on this number from the website. Nothing showed it was yours, so it is removed. Set your own with /safe_pin followed by 4 to 6 digits.',
    st: { safe: 'I\'m safe', safe_away: 'I\'m safe, staying somewhere else', help: 'I need help' },
    saved: 'Saved, marked as verified. Family can read it at ' + SITE + ' with your number.\n\nAdd a short note with /note, for example: /note At the school in Dhunche with Ama',
    helpNow: 'If you need help now, call 1234 (disaster hotline) or 100 (police) first. This message does not send anyone to you.',
    noted: 'Note added.',
    noNote: 'Leave a status first with /safe, then add a note with /note followed by your words.',
    pinSet: 'PIN set. Family now need your number and this PIN to read your messages.',
    pinOff: 'PIN removed. Anyone who knows your number can read your messages.',
    pinBad: 'A PIN is 4 to 6 digits, for example /safe_pin 4821. To remove it: /safe_pin off',
    cleared: 'All messages under your number are deleted.',
    forgot: 'This chat no longer knows your number. Send /safe to start again.',
    needLink: 'Send /safe first and share your number.',
    privateOnly: 'Send /safe to me in a private chat.',
    watching: end => 'Done. I will message you here when someone leaves an I\'m safe message under the number ending ' + end + '. For 30 days. Send /safe_unwatch to stop.',
    watchFull: 'Too many people already follow this number. Check nepaldisaster.com/safe yourself instead.',
    watchOld: 'That link has expired. Look the number up again at nepaldisaster.com/safe and tap Telegram again.',
    unwatched: n => n ? 'Stopped. You will get no more I\'m safe messages here.' : 'You were not following any number.',
    failed: 'Sorry, that did not work. Please try again later.'
  },
  ne: {
    ask: 'परिवारले भरोसा गर्न सक्ने सन्देश छोड्न आफ्नो फोन नम्बर यो बटसँग साझा गर्नुहोस्। टेलिग्रामले नम्बर तपाईंकै हो भनी पुष्टि गर्छ। हामी नम्बर आफैं राख्दैनौं, त्यसको सङ्केत मात्र राख्छौं।',
    share: 'मेरो फोन नम्बर साझा गर्नुहोस्',
    notOwn: 'बटन थिचेर आफ्नै नम्बर साझा गर्नुहोस्। अरूले पठाएको सम्पर्क मान्य हुँदैन।',
    badNum: 'नम्बर पढ्न सकिएन। बटन थिचेर फेरि प्रयास गर्नुहोस्।',
    proven: 'नम्बर पुष्टि भयो। तपाईं कस्तो हुनुहुन्छ?',
    pinDropped: 'यो नम्बरमा वेबसाइटबाट पिन राखिएको थियो। त्यो तपाईंकै हो भन्ने देखिएन, त्यसैले हटाइयो। आफ्नो पिन /safe_pin र ४ देखि ६ अङ्क लेखेर राख्नुहोस्।',
    st: { safe: 'म सुरक्षित छु', safe_away: 'म सुरक्षित छु, अर्कै ठाउँमा बसेको छु', help: 'मलाई सहयोग चाहियो' },
    saved: 'सुरक्षित भयो, पुष्टि भएको चिनोसहित। परिवारले ' + SITE + ' मा तपाईंको नम्बरबाट पढ्न सक्छन्।\n\n/note लेखेर छोटो टिप्पणी थप्नुहोस्, जस्तै: /note धुन्चेको स्कूलमा आमासँग छु',
    helpNow: 'अहिले नै सहयोग चाहिए पहिले १२३४ (विपद् हटलाइन) वा १०० (प्रहरी) मा फोन गर्नुहोस्। यो सन्देशले कसैलाई तपाईंकहाँ पठाउँदैन।',
    noted: 'टिप्पणी थपियो।',
    noNote: 'पहिले /safe बाट अवस्था छोड्नुहोस्, अनि /note र आफ्ना शब्द लेखेर टिप्पणी थप्नुहोस्।',
    pinSet: 'पिन राखियो। अब परिवारलाई तपाईंका सन्देश पढ्न नम्बर र यो पिन चाहिन्छ।',
    pinOff: 'पिन हटाइयो। तपाईंको नम्बर थाहा भएजो कोहीले सन्देश पढ्न सक्छ।',
    pinBad: 'पिन ४ देखि ६ अङ्कको हुन्छ, जस्तै /safe_pin 4821। हटाउन: /safe_pin off',
    cleared: 'तपाईंको नम्बरका सबै सन्देश मेटाइए।',
    forgot: 'यो च्याटले अब तपाईंको नम्बर सम्झँदैन। फेरि सुरु गर्न /safe पठाउनुहोस्।',
    needLink: 'पहिले /safe पठाएर आफ्नो नम्बर साझा गर्नुहोस्।',
    privateOnly: 'मलाई निजी च्याटमा /safe पठाउनुहोस्।',
    watching: end => 'भयो। ' + end + ' मा टुङ्गिने नम्बरमा कसैले "म सुरक्षित छु" सन्देश छोडेपछि म तपाईंलाई यहीँ खबर गर्छु। ३० दिनसम्म। रोक्न /safe_unwatch पठाउनुहोस्।',
    watchFull: 'यो नम्बर धेरै जनाले पहिल्यै पछ्याइरहेका छन्। nepaldisaster.com/safe मा आफैं हेर्नुहोस्।',
    watchOld: 'यो लिङ्कको समय सकियो। nepaldisaster.com/safe मा नम्बर फेरि हेरेर टेलिग्राम थिच्नुहोस्।',
    unwatched: n => n ? 'रोकियो। अब यहाँ "म सुरक्षित छु" सन्देश आउँदैनन्।' : 'तपाईंले कुनै नम्बर पछ्याउनुभएको थिएन।',
    failed: 'माफ गर्नुहोस्, भएन। केही बेरपछि फेरि प्रयास गर्नुहोस्।'
  }
};

// Button text → status, in both languages, so a tap works whatever language was set.
const BY_LABEL = {};
['en', 'ne'].forEach(l => Object.keys(TXT[l].st).forEach(k => { BY_LABEL[TXT[l].st[k]] = { status: k, lang: l }; }));

const CMD = /^\/(safe|note|safe_pin|safe_clear|safe_forget|safe_unwatch)(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i;
const START = /^\/start(?:@[A-Za-z0-9_]+)?\s+safe_(en|ne)$/;
const WATCH = /^\/start(?:@[A-Za-z0-9_]+)?\s+w_([0-9a-f]{24})$/;

/* Is this update for "I'm safe"? Anything else goes to the alerts bot. */
function wants(msg) {
  if (!msg || !msg.chat) return false;
  if (msg.contact) return msg.chat.type === 'private';
  const t = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (!t) return false;
  if (CMD.test(t) || START.test(t) || WATCH.test(t)) return true;
  return msg.chat.type === 'private' && Object.prototype.hasOwnProperty.call(BY_LABEL, t);
}

const linkKey = chat => 'safetg:' + S.tgId(chat);
async function getLink(chat) {
  const raw = await cmd(['GET', linkKey(chat)]);
  if (!raw) return null;
  try { const o = JSON.parse(raw); return o && typeof o.k === 'string' ? o : null; } catch (_) { return null; }
}
async function setLink(chat, o) { await cmd(['SET', linkKey(chat), JSON.stringify(o), 'EX', LINK_TTL]); }

const say = (chat, text, markup) => Object.assign({ method: 'sendMessage', chat_id: chat, text, disable_web_page_preview: true },
  markup ? { reply_markup: markup } : {});
const shareKb = L => ({ keyboard: [[{ text: TXT[L].share, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
const statusKb = L => ({ keyboard: Object.keys(TXT[L].st).map(k => [{ text: TXT[L].st[k] }]), resize_keyboard: true, one_time_keyboard: true });
const noKb = { remove_keyboard: true };

/* Returns the Bot API call to answer with. Throws if KV is down. */
async function handle(msg) {
  const chat = msg.chat.id;
  const priv = msg.chat.type === 'private';
  const link = priv ? await getLink(chat) : null;
  let L = (link && link.l) || 'en';
  const T = () => TXT[L];
  const text = typeof msg.text === 'string' ? msg.text.trim() : '';

  if (!priv) return say(chat, TXT.en.privateOnly + '\n' + TXT.ne.privateOnly);

  // A shared contact: accept only the sender's own number.
  if (msg.contact) {
    const c = msg.contact;
    if (!msg.from || c.user_id == null || String(c.user_id) !== String(msg.from.id)) return say(chat, T().notOwn, shareKb(L));
    const num = SAFE.normPhone('+' + String(c.phone_number || '').replace(/[^0-9]/g, ''));
    if (!num) return say(chat, T().badNum, shareKb(L));
    const key = SAFE.keyFor(num);
    const { pinDropped } = await SAFE.claim(key);
    await setLink(chat, { k: key, l: L });
    return say(chat, (pinDropped ? T().pinDropped + '\n\n' : '') + T().proven, statusKb(L));
  }

  // A status button.
  if (Object.prototype.hasOwnProperty.call(BY_LABEL, text)) {
    const b = BY_LABEL[text];
    L = b.lang;
    if (!link) return say(chat, T().ask, shareKb(L));
    await SAFE.ownerPost(link.k, b.status);
    await setLink(chat, { k: link.k, l: L });
    return say(chat, (b.status === 'help' ? T().helpNow + '\n\n' : '') + T().saved, noKb);
  }

  const w = WATCH.exec(text);
  if (w) {
    const r = await W.tgRedeem(w[1], chat);
    if (r && r !== 'full') { L = r.lang; return say(chat, T().watching(r.end), noKb); }
    return say(chat, r === 'full' ? T().watchFull : T().watchOld);
  }

  const st = START.exec(text);
  if (st) {
    L = st[1];
    if (link) { await setLink(chat, { k: link.k, l: L }); return say(chat, T().proven, statusKb(L)); }
    await setLink(chat, { k: '', l: L });
    return say(chat, T().ask, shareKb(L));
  }

  const m = CMD.exec(text);
  const c = m[1].toLowerCase(), arg = (m[2] || '').trim();
  if (c === 'safe_unwatch') return say(chat, T().unwatched(await W.tgStopAll(chat)));
  const linked = link && link.k;
  if (c === 'safe') return linked ? say(chat, T().proven, statusKb(L)) : say(chat, T().ask, shareKb(L));
  if (!linked) return say(chat, T().needLink, shareKb(L));
  if (c === 'note') return say(chat, (await SAFE.ownerNote(link.k, arg)) ? T().noted : T().noNote);
  if (c === 'safe_pin') {
    if (/^(off|none|remove)$/i.test(arg)) { await SAFE.ownerPin(link.k, null); return say(chat, T().pinOff); }
    const pin = arg.replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)));
    if (!SAFE.validPin(pin)) return say(chat, T().pinBad);
    await SAFE.ownerPin(link.k, pin);
    return say(chat, T().pinSet);
  }
  if (c === 'safe_clear') { await SAFE.ownerClear(link.k); return say(chat, T().cleared); }
  // safe_forget
  await cmd(['DEL', linkKey(chat)]);
  return say(chat, T().forgot, noKb);
}

module.exports = { wants, handle, TXT };
