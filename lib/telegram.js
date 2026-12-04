'use strict';
/* =========================================================================
   Telegram bot: sending, and the commands people can type.

   Environment (never committed):
     TELEGRAM_BOT_TOKEN       — from @BotFather
     TELEGRAM_WEBHOOK_SECRET  — any long random string; Telegram echoes it
                                back on every webhook call so /api/telegram can
                                tell real updates from forged ones
     TELEGRAM_BOT_USERNAME    — the bot's public @name, without the @ (used
                                for the "Open in Telegram" link)
   ========================================================================= */

const P = require('./places');
const R = require('./alertrules');

function config() {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  const username = String(process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
  if (!token || !secret) return null;
  return { token, secret, username };
}

/* Returns { ok, gone, retryAfter }. gone: the person blocked the bot or the
   chat no longer exists, so the caller should forget the subscription. */
async function send(chatId, text, cfg) {
  cfg = cfg || config();
  if (!cfg) throw new Error('telegram not configured');
  const r = await fetch('https://api.telegram.org/bot' + cfg.token + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0, 4000), disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10000)
  });
  let j = {};
  try { j = await r.json(); } catch (_) {}
  const desc = String(j.description || '');
  return {
    ok: r.ok && j.ok === true,
    gone: r.status === 403 || (r.status === 400 && /chat not found|user is deactivated/i.test(desc)),
    retryAfter: r.status === 429 ? Number((j.parameters && j.parameters.retry_after) || 30) : 0,
    status: r.status
  };
}

/* ---- commands ---- */
const SITE = 'https://www.nepaldisaster.com';

const TXT = {
  en: {
    help: 'This bot sends you official flood and heavy-rain warnings for the districts or river stations you choose. Warnings come from DHM via the BIPAD Portal (NDRRMA). It never sends an "all clear".\n\n' +
      '/safe: leave an "I\'m safe" message your family can trust (' + SITE + '/safe)\n/district Sindhuli: follow a district\n/river 123: follow a river station (find its number at ' + SITE + '/get-alerts)\n/list: what you follow\n/remove Sindhuli: stop one\n/stop: stop everything\n/nepali: नेपालीमा',
    added: n => 'You will get warnings for ' + n + '.',
    already: n => 'You already follow ' + n + '.',
    full: 'You can follow up to ' + 5 + ' places. Remove one first with /remove.',
    noDistrict: 'I could not find that district. Type it as it is spelled on the map, for example /district Sindhuli.',
    noStation: 'Send the station number, for example /river 123. Find it at ' + SITE + '/get-alerts.',
    list: items => items.length ? 'You follow:\n' + items.join('\n') : 'You follow nothing yet. Try /district Sindhuli.',
    removed: n => 'Stopped warnings for ' + n + '.',
    notFollowing: 'You do not follow that.',
    stopped: 'Done. You will get no more messages from this bot. Send /start to come back.',
    lang: 'Messages will be in English.',
    station: id => 'river station ' + id,
    unknown: 'I did not understand that. Send /help to see what I can do.'
  },
  ne: {
    help: 'यो बटले तपाईंले छान्नुभएका जिल्ला वा नदी केन्द्रका लागि बाढी र भारी वर्षाको आधिकारिक चेतावनी पठाउँछ। चेतावनी जल तथा मौसम विज्ञान विभागको हो, बिपद पोर्टल (राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण) मार्फत। यसले "सबै ठीक छ" भन्ने सन्देश कहिल्यै पठाउँदैन।\n\n' +
      '/safe: परिवारले भरोसा गर्न सक्ने "म सुरक्षित छु" सन्देश छोड्नुहोस् (' + SITE + '/safe)\n/district Sindhuli: जिल्ला थप्नुहोस्\n/river 123: नदी केन्द्र थप्नुहोस् (नम्बर ' + SITE + '/get-alerts मा)\n/list: तपाईंले पछ्याएका ठाउँ\n/remove Sindhuli: एउटा हटाउनुहोस्\n/stop: सबै बन्द\n/english: in English',
    added: n => n + 'का चेतावनी तपाईंलाई आउनेछन्।',
    already: n => 'तपाईंले ' + n + ' पहिले नै पछ्याउनुभएको छ।',
    full: 'बढीमा ५ ठाउँ पछ्याउन सकिन्छ। पहिले /remove ले एउटा हटाउनुहोस्।',
    noDistrict: 'त्यो जिल्ला भेटिएन। नक्सामा जस्तै लेख्नुहोस्, जस्तै /district Sindhuli वा /district सिन्धुली।',
    noStation: 'केन्द्रको नम्बर पठाउनुहोस्, जस्तै /river 123। नम्बर ' + SITE + '/get-alerts मा छ।',
    list: items => items.length ? 'तपाईंले पछ्याउनुभएका:\n' + items.join('\n') : 'अहिलेसम्म केही छैन। /district Sindhuli प्रयोग गर्नुहोस्।',
    removed: n => n + 'का चेतावनी बन्द गरियो।',
    notFollowing: 'तपाईंले त्यो पछ्याउनुभएको छैन।',
    stopped: 'भयो। यो बटबाट अब कुनै सन्देश आउने छैन। फेरि सुरु गर्न /start पठाउनुहोस्।',
    lang: 'सन्देशहरू अब नेपालीमा आउनेछन्।',
    station: id => 'नदी केन्द्र ' + id,
    unknown: 'बुझिनँ। के गर्न सकिन्छ हेर्न /help पठाउनुहोस्।'
  }
};

function topicName(topic, lang) {
  if (topic[0] === 'd') { const d = P.BY_KEY.get(topic.slice(2)); return d ? (lang === 'ne' ? d.ne : d.en) : topic; }
  return TXT[lang].station(topic.slice(2));
}

/* District from free text: English ("Sindhuli", "nawalparasi west") or Nepali ("सिन्धुली"). */
function districtFromText(s) {
  const raw = String(s || '').trim();
  if (!raw) return null;
  const ne = P.DISTRICTS.find(d => d.ne === raw);
  if (ne) return ne;
  const k = P.key(raw);
  if (k.length < 3) return null;
  return P.findDistrict(raw);   // also takes BIPAD spellings like "Chitawan"
}

/* "/start ne_d_sindhuli" deep links from the site: <lang>_<d|r>_<value>. */
function parseStart(payload) {
  const m = /^(en|ne)_(d|r)_([a-z0-9]{1,40})$/.exec(String(payload || ''));
  if (!m) return null;
  const topic = m[2] + ':' + m[3];
  return R.topicOk(topic) ? { lang: m[1], topic } : null;
}

/* Pure command handler. `sub` is the stored record or null. Returns
   { reply, topics, lang, remove } — the caller stores the result. */
function handle(text, sub) {
  const lang0 = (sub && sub.lang) || 'en';
  let topics = ((sub && sub.topics) || []).slice();
  let lang = lang0;
  const m = /^\/([a-z_]+)(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i.exec(String(text || '').trim());
  if (!m) return { reply: TXT[lang].unknown, topics, lang };
  const c = m[1].toLowerCase(), arg = (m[2] || '').trim().slice(0, 60);
  const T = () => TXT[lang];
  const add = topic => {
    const name = topicName(topic, lang);
    if (topics.includes(topic)) return T().already(name);
    if (topics.length >= 5) return T().full;
    topics.push(topic);
    return T().added(name);
  };
  switch (c) {
    case 'start': {
      const s = parseStart(arg);
      if (s) { lang = s.lang; return { reply: add(s.topic) + '\n\n' + T().help, topics, lang }; }
      return { reply: TXT.en.help + '\n\n' + TXT.ne.help, topics, lang };
    }
    case 'help': return { reply: T().help, topics, lang };
    case 'district': case 'jilla': {
      const d = districtFromText(arg);
      return { reply: d ? add('d:' + d.key) : T().noDistrict, topics, lang };
    }
    case 'river': case 'station': {
      const id = arg.replace(/[^0-9]/g, '');
      return { reply: R.topicOk('r:' + id) ? add('r:' + id) : T().noStation, topics, lang };
    }
    case 'list': return { reply: T().list(topics.map(t => '• ' + topicName(t, lang))), topics, lang };
    case 'remove': {
      const d = districtFromText(arg);
      const id = arg.replace(/[^0-9]/g, '');
      const t = d ? 'd:' + d.key : (id ? 'r:' + id : '');
      if (!t || !topics.includes(t)) return { reply: T().notFollowing, topics, lang };
      topics = topics.filter(x => x !== t);
      return { reply: T().removed(topicName(t, lang)), topics, lang };
    }
    case 'stop': return { reply: T().stopped, topics: [], lang, remove: true };
    case 'nepali': lang = 'ne'; return { reply: TXT.ne.lang, topics, lang };
    case 'english': lang = 'en'; return { reply: TXT.en.lang, topics, lang };
    default: return { reply: T().unknown, topics, lang };
  }
}

module.exports = { config, send, handle, parseStart, districtFromText, topicName };
