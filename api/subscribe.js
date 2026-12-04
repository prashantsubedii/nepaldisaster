'use strict';
/* /api/subscribe — browser (web push) alert sign-up.

   GET                                → what is switched on: the VAPID public
                                        key, the Telegram bot's name, and the
                                        77 districts to choose from
   POST { action:"save", subscription, topics, lang }   → follow up to 5 topics
   POST { action:"status", endpoint } → the topics this browser follows
   POST { action:"remove", endpoint } → forget this browser entirely

   The push endpoint is a long unguessable URL that only this browser and its
   push service know, so holding it is what proves "this is my sign-up".
   Same-site check and a per-IP limit keep scripts from filling the store;
   the IP is used only as a short-lived counter key, never stored with a
   subscription. */

const { pipeline } = require('../lib/kv');
const { clientIp } = require('../lib/auth');
const S = require('../lib/subs');
const R = require('../lib/alertrules');
const P = require('../lib/places');
const WP = require('../lib/webpush');
const TG = require('../lib/telegram');

const PER_MINUTE = 10;

function sameSite(req) {
  const o = String(req.headers.origin || '');
  if (!o) return req.headers['sec-fetch-site'] === 'same-origin';
  try {
    const h = new URL(o).hostname;
    return h === 'nepaldisaster.com' || h.endsWith('.nepaldisaster.com') || h.endsWith('.vercel.app') || h === 'localhost';
  } catch (_) { return false; }
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const push = WP.config(), tg = TG.config();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    res.status(200).json({
      push: push ? { publicKey: push.publicKey } : null,
      telegram: tg && tg.username ? { bot: tg.username } : null,
      maxTopics: S.MAX_TOPICS,
      districts: P.DISTRICTS.map(d => ({ key: d.key, en: d.en, ne: d.ne }))
    });
    return;
  }
  if (req.method !== 'POST') { res.status(405).end(); return; }
  if (!sameSite(req)) { res.status(403).json({ error: 'forbidden' }); return; }
  if (!WP.config()) { res.status(503).json({ error: 'push not configured' }); return; }

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { b = null; } }
  if (!b || typeof b !== 'object') { res.status(400).json({ error: 'bad request' }); return; }

  try {
    const rk = 'rl:sub:' + clientIp(req) + ':' + new Date().toISOString().slice(0, 16);
    const [hits] = await pipeline([['INCR', rk], ['EXPIRE', rk, 120]]);
    if (!(hits <= PER_MINUTE)) { res.status(429).json({ error: 'slow down' }); return; }

    if (b.action === 'save') {
      const sub = b.subscription || {};
      if (!WP.validEndpoint(sub.endpoint) || !WP.validKeys(sub.keys)) { res.status(400).json({ error: 'bad subscription' }); return; }
      const topics = Array.isArray(b.topics) ? b.topics.map(String).filter(R.topicOk) : [];
      if (!topics.length) { res.status(400).json({ error: 'choose a district or river station' }); return; }
      if (topics.length > S.MAX_TOPICS) { res.status(400).json({ error: 'too many' }); return; }
      const id = S.pushId(sub.endpoint);
      const rec = await S.save(id, {
        t: 'push', endpoint: sub.endpoint,
        keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) },
        lang: b.lang === 'ne' ? 'ne' : 'en'
      }, topics);
      res.status(200).json({ ok: true, topics: rec.topics });
      return;
    }
    if (b.action === 'status' || b.action === 'remove') {
      if (!WP.validEndpoint(b.endpoint)) { res.status(400).json({ error: 'bad endpoint' }); return; }
      const id = S.pushId(b.endpoint);
      if (b.action === 'remove') { await S.remove(id); res.status(200).json({ ok: true, topics: [] }); return; }
      const rec = await S.get(id);
      const mine = rec && rec.endpoint === b.endpoint;
      res.status(200).json({ ok: true, topics: (mine && rec.topics) || [], lang: (mine && rec.lang) || null });
      return;
    }
    res.status(400).json({ error: 'bad action' });
  } catch (_) {
    res.status(503).json({ error: 'unavailable' });
  }
};
