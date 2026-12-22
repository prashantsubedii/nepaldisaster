'use strict';
/* One request at a time to a slow source, however many pages ask at once.

   The first caller takes a lock in the store and asks the source. Everyone else waits for the copy it saves:
   callers in the same process share its answer, the others look in the store every 2 seconds.

   The lock is never released early, it runs out. After a good answer nobody needs it, because the new copy is
   fresh; after a failure it keeps the next pages from asking a struggling source again straight away. So
   `seconds` must be longer than `load` can take. */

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
  let mine = true;
  try { mine = (await cmd(['SET', 'lock:' + key, '1', 'NX', 'EX', String(seconds)])) === 'OK'; }
  catch (_) { /* no store: ask the source ourselves */ }
  if (mine) return load();
  for (let i = 0; i < LOOKS; i++) {
    await new Promise(r => setTimeout(r, LOOK_MS));
    const copy = await saved().catch(() => null);
    if (copy) return copy;
  }
  return null;
}

module.exports = { once };
