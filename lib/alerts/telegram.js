'use strict';
/* POST /api/telegram — the Telegram bot's webhook.

   Telegram calls this for every message sent to the bot. The request must
   carry the X-Telegram-Bot-Api-Secret-Token header set when the webhook was
   registered (docs/how-to/set-up-alerts.md); anything else is dropped.
   The reply goes back in the response body as a Bot API method call, so
   answering a command needs no second request to Telegram.

   Stored per chat: the chat id, the topics followed and the language. Never
   the person's name, username or phone number, which Telegram also sends.

   "I'm safe" messages (/safe, a shared contact, the status buttons) go to
   lib/safetg.js instead. It keeps only a keyed hash of a shared number. */

const crypto = require('crypto');
const { pipeline } = require('../kv');
const S = require('../subs');
const TG = require('../telegram');
const SAFETG = require('../safetg');

const PER_MINUTE = 20;

function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).end(); return; }
  const cfg = TG.config();
  if (!cfg || !same(req.headers['x-telegram-bot-api-secret-token'] || '', cfg.secret)) { res.status(401).end(); return; }

  let u = req.body;
  if (typeof u === 'string') { try { u = JSON.parse(u); } catch (_) { u = {}; } }
  const msg = u && (u.message || u.edited_message);
  const chat = msg && msg.chat;
  // Answer only text commands in private chats and groups, plus what "I'm safe"
  // needs (a shared contact, a status button); ignore channels, stickers, joins.
  const safe = SAFETG.wants(msg);
  if (!chat || !['private', 'group', 'supergroup'].includes(chat.type) || (!safe && (typeof msg.text !== 'string' || msg.text[0] !== '/'))) {
    res.status(200).json({ ok: true }); return;
  }
  const id = S.tgId(chat.id);
  try {
    const rk = 'rl:tg:' + id + ':' + new Date().toISOString().slice(0, 16);
    const [hits] = await pipeline([['INCR', rk], ['EXPIRE', rk, 120]]);
    if (!(hits <= PER_MINUTE)) { res.status(200).json({ ok: true }); return; }

    if (safe) { res.status(200).json(await SAFETG.handle(msg)); return; }

    const sub = await S.get(id);
    const out = TG.handle(msg.text, sub);
    if (out.remove) { if (sub) await S.remove(id); }
    // Keep a record with no topics only to remember a language choice; /stop deletes it.
    else if (out.topics.length || sub || out.lang !== 'en') await S.save(id, { t: 'tg', chat: chat.id, lang: out.lang }, out.topics);
    res.status(200).json({ method: 'sendMessage', chat_id: chat.id, text: out.reply, disable_web_page_preview: true });
  } catch (_) {
    // KV down: tell the person rather than silently dropping their sign-up.
    res.status(200).json({ method: 'sendMessage', chat_id: chat.id, text: 'Sorry, sign-up is not working right now. Please try again later. / माफ गर्नुहोस्, अहिले दर्ता हुन सकेन। केही बेरपछि फेरि प्रयास गर्नुहोस्।' });
  }
};
