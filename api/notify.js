'use strict';
/* GET|POST /api/notify — sends alert messages to subscribers. Not public.

   Called every 5 minutes by .github/workflows/alerts.yml (or by Vercel Cron on
   a paid plan) with "Authorization: Bearer <CRON_SECRET>". Add ?dry=1 to see
   what it would send without sending anything or changing any state.

   One run:
   1. Takes a 55-second lock so two runs never send the same warning twice.
   2. Looks only at topics someone follows (topics:active).
   3. Reads the official sources: the BIPAD alert feed for district topics,
      DHM river stations (the /api/monitor cache when fresh) for station topics.
      A source that fails is skipped for this run: its topics keep their state
      and nobody is told anything, least of all "all clear".
   4. lib/alertrules.decide() says which topics have RISEN since subscribers
      were last told. Each subscriber gets at most one message per run (several
      topics are combined) and at most DAILY_CAP a day.
   5. Subscriptions the push service or Telegram says are gone are deleted. */

const crypto = require('crypto');
const { cmd, pipeline } = require('../lib/kv');
const W = require('../assets/warn-normalize.js');
const M = require('../lib/monitor');
const S = require('../lib/subs');
const R = require('../lib/alertrules');
const WP = require('../lib/webpush');
const TG = require('../lib/telegram');

const LOCK = 'notify:lock';
const STATE_TTL = 7 * 24 * 3600;
const DAILY_CAP = 10;            // messages per subscriber per day
const CONCURRENCY = 20;
const BUDGET_MS = 45 * 1000;     // stop sending well inside the function's 60 s limit
const RIVER_CACHE = 'cache:monitor:rivers:v1';
const RIVER_FRESH = 6 * 60 * 1000;
const UA = { 'User-Agent': 'nepaldisaster.com/1.0 (alerts)', Accept: 'application/json' };

function authorised(req) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret) return false;
  const got = Buffer.from(String(req.headers.authorization || ''));
  const want = Buffer.from('Bearer ' + secret);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

async function loadAlerts() {
  const r = await fetch(W.BIPAD_ALERTS, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('bipad ' + r.status);
  const j = await r.json();
  if (!j || !Array.isArray(j.results)) throw new Error('bipad shape');
  return j.results;
}

async function loadRivers(now) {
  try {
    const c = await cmd(['GET', RIVER_CACHE]);
    if (c) { const j = JSON.parse(c); if (j && j.at && now - j.at < RIVER_FRESH && Array.isArray(j.items) && j.items.length) return j.items; }
  } catch (_) { /* fall through to BIPAD */ }
  const r = await fetch(M.BIPAD_RIVER, { headers: UA, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('bipad river ' + r.status);
  const items = M.parseRivers(((await r.json()) || {}).results, now);
  if (!items.length) throw new Error('empty');   // empty is a fault, not an all-clear
  return items;
}

/* Several topics for one person in one run → one message. Danger first. */
function combine(msgs, kind) {
  msgs.sort((a, b) => b.level - a.level);
  if (kind === 'tg') return msgs.map(x => x.title + '\n' + x.body).join('\n\n') + '\n\nhttps://www.nepaldisaster.com' + msgs[0].url;
  const top = msgs[0];
  const also = msgs.slice(1).map(x => x.title).join('; ');
  return { title: top.title, body: also ? top.body + ' + ' + also : top.body, url: top.url, tag: top.topic, level: top.level };
}

async function pool(items, n, fn, deadline) {
  let i = 0, done = 0;
  const run = async () => { while (i < items.length && Date.now() < deadline) { const it = items[i++]; await fn(it); done++; } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
  return done;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!authorised(req)) { res.status(401).json({ error: 'unauthorised' }); return; }
  const dry = req.query && req.query.dry === '1';
  const now = Date.now(), deadline = now + BUDGET_MS;
  const report = { at: now, dry, topics: 0, evaluated: 0, rising: [], sent: { push: 0, tg: 0 }, failed: 0, capped: 0, removed: 0, sources: {} };

  if (!dry) {
    try { if ((await cmd(['SET', LOCK, String(now), 'NX', 'EX', '55'])) !== 'OK') { res.status(200).json({ skipped: 'another run is in progress' }); return; } }
    catch (_) { res.status(503).json({ error: 'kv unavailable' }); return; }
  }
  try {
    const topics = (await S.activeTopics()).filter(R.topicOk);
    report.topics = topics.length;
    if (!topics.length) { res.status(200).json(report); return; }

    // 1. Current levels from the official sources.
    const levels = {};
    if (topics.some(t => t[0] === 'd')) {
      try { Object.assign(levels, R.districtLevels(await loadAlerts(), now)); report.sources.alerts = 'ok'; }
      catch (e) { report.sources.alerts = 'unavailable'; }
    }
    if (topics.some(t => t[0] === 'r')) {
      try { Object.assign(levels, R.stationLevels(await loadRivers(now))); report.sources.rivers = 'ok'; }
      catch (e) { report.sources.rivers = 'unavailable'; }
    }
    const evaluated = topics.filter(t => t[0] === 'd' ? report.sources.alerts === 'ok' : !!levels[t]);
    report.evaluated = evaluated.length;
    if (!evaluated.length) { res.status(200).json(report); return; }

    // 2. Which topics rose since subscribers were last told.
    const states = await cmd(['MGET'].concat(evaluated.map(t => 'alertstate:' + t)));
    const writes = [], rising = [];
    evaluated.forEach((t, i) => {
      let prev = null; try { prev = states[i] ? JSON.parse(states[i]) : null; } catch (_) {}
      const info = levels[t] || { level: 0 };
      const d = R.decide(prev, info.level, now);
      if (JSON.stringify(d.state) !== JSON.stringify(prev)) writes.push(['SET', 'alertstate:' + t, JSON.stringify(d.state), 'EX', String(STATE_TTL)]);
      if (d.send) rising.push({ topic: t, info });
    });
    report.rising = rising.map(r => ({ topic: r.topic, level: r.info.level }));

    if (rising.length) {
      // 3. Who follows them, grouped per person.
      const lists = await pipeline(rising.map(r => ['SMEMBERS', 'topic:' + r.topic]));
      const per = new Map();
      rising.forEach((r, i) => (lists[i] || []).forEach(id => { if (!per.has(id)) per.set(id, []); per.get(id).push(r); }));
      const ids = [...per.keys()];
      const recs = [];
      for (let k = 0; k < ids.length; k += 100) recs.push(...await S.getMany(ids.slice(k, k + 100)));

      // Expired records still listed in a topic set: tidy them away.
      const stale = [];
      ids.forEach((id, k) => { if (!recs[k]) per.get(id).forEach(r => stale.push(['SREM', 'topic:' + r.topic, id])); });
      if (stale.length && !dry) await pipeline(stale);

      const jobs = ids.map((id, k) => ({ id, rec: recs[k], hits: per.get(id) })).filter(j => j.rec);
      if (dry) {
        report.would = jobs.map(j => ({ kind: j.rec.t, lang: j.rec.lang, message: combine(j.hits.map(h => R.message(h.topic, h.info, j.rec.lang)), j.rec.t) }));
      } else {
        const day = new Date(now + (5 * 60 + 45) * 60000).toISOString().slice(0, 10);
        const counts = await pipeline(jobs.flatMap(j => [['INCR', 'rl:alert:' + j.id + ':' + day], ['EXPIRE', 'rl:alert:' + j.id + ':' + day, String(2 * 86400)]]));
        const pushCfg = WP.config(), tgCfg = TG.config();
        let tgPausedUntil = 0;
        const sendable = jobs.filter((j, k) => { if (counts[2 * k] > DAILY_CAP) { report.capped++; return false; } return true; });
        await pool(sendable, CONCURRENCY, async j => {
          const msgs = j.hits.map(h => R.message(h.topic, h.info, j.rec.lang));
          try {
            let out;
            if (j.rec.t === 'push') {
              if (!pushCfg) return;
              out = await WP.send(j.rec, combine(msgs, 'push'), { config: pushCfg, urgency: msgs.some(x => x.level === 2) ? 'high' : 'normal' });
            } else if (j.rec.t === 'tg') {
              if (!tgCfg || Date.now() < tgPausedUntil) return;
              out = await TG.send(j.rec.chat, combine(msgs, 'tg'), tgCfg);
              if (out.retryAfter) tgPausedUntil = Date.now() + out.retryAfter * 1000;
            } else return;
            if (out.ok) report.sent[j.rec.t]++;
            else { report.failed++; if (out.gone) { await S.remove(j.id); report.removed++; } }
          } catch (_) { report.failed++; }
        }, deadline);
      }
    }
    if (writes.length && !dry) await pipeline(writes);
    res.status(200).json(report);
  } catch (e) {
    res.status(500).json(Object.assign(report, { error: 'failed' }));
  } finally {
    if (!dry) { try { await cmd(['DEL', LOCK]); } catch (_) {} }
  }
};
