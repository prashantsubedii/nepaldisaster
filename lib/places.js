'use strict';
/* =========================================================================
   The 77 districts alerts can be subscribed to, with English and Nepali
   names. Read from the map file the site already ships
   (assets/geo/nepal-map.json — district names follow BIPAD), so the list a
   visitor picks from, the list the server accepts and the names BIPAD puts in
   its alert titles are one and the same.
   ========================================================================= */

const MAP = require('../assets/geo/nepal-map.json');

/* Same normalisation as assets/warn-normalize.js: lower case, letters only. */
function key(name) { return String(name || '').toLowerCase().replace(/[^a-z]/g, ''); }

const DISTRICTS = (MAP.districts && MAP.districts.features || [])
  .map(f => f.properties || {})
  .filter(p => p.n)
  .map(p => ({ key: key(p.n), en: p.n, ne: p.ne || p.n, province: p.p }))
  .sort((a, b) => a.en.localeCompare(b.en));

const BY_KEY = new Map(DISTRICTS.map(d => [d.key, d]));

/* BIPAD's own spellings that differ from the map file's (the alert feed says
   "Chitawan", the map says "Chitwan"). Normalised key → map key. */
const ALIASES = {
  chitawan: 'chitwan', makawanpur: 'makwanpur', kabhrepalanchok: 'kavrepalanchok',
  kavre: 'kavrepalanchok', dhanusha: 'dhanusa', tanahun: 'tanahu', sindhupalchowk: 'sindhupalchok',
  tehrathum: 'terhathum', kapilvastu: 'kapilbastu', nawalpur: 'nawalparasieast', parasi: 'nawalparasiwest',
  nawalparasibardaghatsustaeast: 'nawalparasieast', nawalparasibardaghatsustawest: 'nawalparasiwest',
  sankhuwasava: 'sankhuwasabha', solukhumbhu: 'solukhumbu', dhanusadham: 'dhanusa'
};

/* A name from a BIPAD title ("Nawalparasi West", "Kavrepalanchok") → our
   district, matching on the normalised key and falling back to a prefix match
   the way warn-normalize's findDistrict does. */
function findDistrict(name) {
  const k = key(name);
  if (!k) return null;
  if (BY_KEY.has(k)) return BY_KEY.get(k);
  if (ALIASES[k]) return BY_KEY.get(ALIASES[k]);
  for (const d of DISTRICTS) if (d.key.indexOf(k) === 0 || k.indexOf(d.key) === 0) return d;
  return null;
}

module.exports = { DISTRICTS, BY_KEY, key, findDistrict };
