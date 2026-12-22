'use strict';
/* =========================================================================
   Alert subscribers, kept in the same Upstash Redis as everything else
   (lib/kv.js). What is stored, and nothing more:

     sub:<id>        JSON. Web push: the browser's push endpoint and its two
                     encryption keys. Telegram: the chat id the bot replies to.
                     Both: the topics followed, the language, and when.
                     No names, phone numbers, emails or IP addresses.
     topic:<topic>   SET of subscriber ids following that topic
     alertdue:<t>    SET of subscriber ids still to be told about topic t's latest rise. Filled and
                     emptied by lib/alerts/notify.js, gone after 3 hours
     topics:active   SET of topics with at least one subscriber, so the
                     dispatcher only looks at what someone actually follows

   Ids: "p_" + 24 hex chars of SHA-256(push endpoint), or "t_" + chat id.
   ========================================================================= */

const crypto = require('crypto');
const { cmd, pipeline } = require('./kv');

const MAX_TOPICS = 5;
const SUB_TTL = 400 * 24 * 3600;   // a subscription nobody renews expires after ~13 months

const pushId = endpoint => 'p_' + crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 24);
const tgId = chat => 't_' + String(chat).replace(/[^0-9-]/g, '').slice(0, 20);

async function get(id) {
  const raw = await cmd(['GET', 'sub:' + id]);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (_) { return null; }
}

async function getMany(ids) {
  if (!ids.length) return [];
  const raws = await cmd(['MGET'].concat(ids.map(i => 'sub:' + i)));
  return (raws || []).map(r => { try { return r ? JSON.parse(r) : null; } catch (_) { return null; } });
}

/* Replace a subscriber's topics. Removes them from topics they dropped, adds
   them to new ones, and keeps topics:active in step. */
async function save(id, record, topics) {
  topics = [...new Set(topics)].slice(0, MAX_TOPICS);
  const prev = await get(id);
  const before = new Set((prev && prev.topics) || []);
  const rec = Object.assign({}, record, { id, topics, at: (prev && prev.at) || Date.now(), upd: Date.now() });
  const cmds = [['SET', 'sub:' + id, JSON.stringify(rec), 'EX', String(SUB_TTL)]];
  for (const t of before) if (!topics.includes(t)) cmds.push(['SREM', 'topic:' + t, id], ['SREM', 'alertdue:' + t, id]);
  for (const t of topics) cmds.push(['SADD', 'topic:' + t, id], ['SADD', 'topics:active', t]);
  await pipeline(cmds);
  await pruneTopics([...before].filter(t => !topics.includes(t)));
  return rec;
}

async function remove(id) {
  const prev = await get(id);
  const topics = (prev && prev.topics) || [];
  const cmds = [['DEL', 'sub:' + id]];
  for (const t of topics) cmds.push(['SREM', 'topic:' + t, id], ['SREM', 'alertdue:' + t, id]);
  await pipeline(cmds);
  await pruneTopics(topics);
  return !!prev;
}

/* Drop topics nobody follows any more from topics:active. */
async function pruneTopics(topics) {
  if (!topics.length) return;
  const counts = await pipeline(topics.map(t => ['SCARD', 'topic:' + t]));
  const empty = topics.filter((t, i) => !(counts[i] > 0));
  if (empty.length) await cmd(['SREM', 'topics:active'].concat(empty));
}

async function activeTopics() { return (await cmd(['SMEMBERS', 'topics:active'])) || []; }
async function followers(topic) { return (await cmd(['SMEMBERS', 'topic:' + topic])) || []; }

module.exports = { MAX_TOPICS, pushId, tgId, get, getMany, save, remove, activeTopics, followers };
