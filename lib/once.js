'use strict';
/* One request at a time to a slow source, however many pages ask at once.

   The first caller takes a lock in the store and asks the source. Everyone else waits for the copy it saves:
   callers in the same process share its answer, the others look in the store every 2 seconds.

   The lock is never released early, it runs out. After a good answer nobody needs it, because the new copy is
   fresh. After a failure it says so, which keeps the next pages from asking a struggling source again straight
   away, and from waiting for nothing. `seconds` must be longer than `load` can take. */

const { cmd } = require('./kv');

const LOOK_MS = 2000;
const LOOKS = 4;   // 8 seconds: a function may be stopped at 10, and must still return the old copy
const running = new Map();

/* load() asks the source, saves the copy and returns it. saved() returns the saved copy if it is new enough,
   or null. Resolves to a copy, or to null when another caller's request brought nothing in time. */
function once(key, seconds, load, saved) {
  if (running.has(key)) return running.get(key);
  const job = run(key, seconds, load, saved).finally(() => running.delete(key));
  running.set(key, job);
  return job;
}

async function run(key, seconds, load, saved) {
  const lock = 'lock:' + key;
  let mine = true;
  try { mine = (await cmd(['SET', lock, '1', 'NX', 'EX', String(seconds)])) === 'OK'; }
  catch (_) { /* no store: ask the source ourselves */ }
  if (mine) {
    try { return await load(); }
    catch (e) { await cmd(['SET', lock, 'failed', 'EX', String(seconds)]).catch(() => {}); throw e; }
  }
  for (let i = 0; i < LOOKS; i++) {
    if ((await cmd(['GET', lock]).catch(() => null)) === 'failed') return null;
    await new Promise(r => setTimeout(r, LOOK_MS));
    const copy = await saved().catch(() => null);
    if (copy) return copy;
  }
  return null;
}

module.exports = { once };
