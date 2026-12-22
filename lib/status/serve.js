'use strict';
/* The phone app's readings on the live site. A timer calls /api/collect every 5 minutes, which asks the sources
   and saves the answer. /status.json, /map.json and /people.json hand the saved copy to phones.
   Copies are gzipped so they fit the free store's monthly traffic. */
const zlib = require('zlib');
const { cmd } = require('../kv');
const { authorised } = require('../alerts/notify');
const { collect } = require('./collect');
const { people, due } = require('./people');

const FEEDS = { status: 60, map: 60, people: 3600 };   // seconds the CDN keeps one copy
const LOCK = 'app:collect:lock';
const pack = v => zlib.gzipSync(JSON.stringify(v)).toString('base64');
const unpack = raw => zlib.gunzipSync(Buffer.from(raw, 'base64'));
const load = async key => { const raw = await cmd(['GET', 'app:' + key]); return raw ? JSON.parse(unpack(raw)) : null; };
const save = (key, v) => cmd(['SET', 'app:' + key, pack(v)]);

async function warnings() {
  const { file, map, state } = await collect((await load('state')) || {});
  await save('map', map);
  await save('status', file);
  await save('state', state);
  return 'saved';
}

/* The name lists change slowly and are big, so only their times are read on most runs. */
async function lists() {
  if (!due(await load('people:at'), Date.now())) return 'not due';
  const got = await people(await load('people'), Date.now, 45000);
  await save('people', got);
  await save('people:at', { lists: Object.fromEntries(Object.entries(got.lists).map(([k, l]) => [k, l && { at: l.at }])) });
  return 'saved';
}

async function run(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!authorised(req)) { res.status(401).json({ error: 'unauthorised' }); return; }
  try {
    if ((await cmd(['SET', LOCK, '1', 'NX', 'EX', '55'])) !== 'OK') { res.status(200).json({ skipped: 'another run is in progress' }); return; }
  } catch (_) { res.status(503).json({ error: 'kv unavailable' }); return; }
  const done = await Promise.allSettled([warnings(), lists()]);
  const [w, l] = done.map(d => { if (d.status === 'fulfilled') return d.value; console.error('collect:', d.reason); return 'failed'; });
  res.status(done.every(d => d.status === 'fulfilled') ? 200 : 500).json({ warnings: w, lists: l });
}

/* Public and read only, so any origin may read it. The file carries its own time: the app decides if it is old. */
async function feed(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const name = req.query && req.query.f;
  if (!Object.prototype.hasOwnProperty.call(FEEDS, name)) { res.setHeader('Cache-Control', 'no-store'); res.status(404).json({ error: 'not found' }); return; }
  let body = null;
  try { const raw = await cmd(['GET', 'app:' + name]); if (raw) body = unpack(raw); } catch (e) { console.error('feed:', e.message); }
  if (!body) { res.setHeader('Cache-Control', 'no-store'); res.status(503).json({ error: 'not ready' }); return; }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=' + FEEDS[name]);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).end(body);
}

module.exports = { collect: run, feed };
