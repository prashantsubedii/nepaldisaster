/* DISTRICT WARNINGS (13 Dec 2026). The small rules behind "Get warnings for <district>" in the home page's
   Your district card: the district's sign-up key and how its topic joins the places this device already
   follows. The sign-up itself goes through /api/subscribe, the same as get-alerts.html. Tested by
   tools/test_dcwarn.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NDDistWarn = factory();   // not NDWarn: that is warn-normalize.js, loaded on the same page
})(typeof self !== 'undefined' ? self : this, function () {
  var MAX = 5;   // the most places one device can follow (lib/alerts/subscribe.js)
  var TOPIC = /^(d:[a-z]{2,40}|r:[1-9][0-9]{0,6})$/;

  // The district's key, as lib/places.js makes it: letters only, lower case ("Nawalparasi East" -> "nawalparasieast").
  function key(name) { return String(name || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function topic(name) { return 'd:' + key(name); }
  function valid(t) { return typeof t === 'string' && TOPIC.test(t); }

  // The places to save: what the server already has for this device, then what this browser remembers, then the
  // district. Nothing is dropped to make room: when the list is full and the district is not on it, full is true
  // and the list is unchanged.
  function merge(server, local, t) {
    var out = [];
    [].concat(server || [], local || []).forEach(function (x) { if (valid(x) && out.indexOf(x) < 0 && out.length < MAX) out.push(x); });
    if (!valid(t)) return { topics: out, added: false, full: false, bad: true };
    if (out.indexOf(t) >= 0) return { topics: out, added: false, full: false };
    if (out.length >= MAX) return { topics: out, added: false, full: true };
    out.push(t);
    return { topics: out, added: true, full: false };
  }

  return { MAX: MAX, key: key, topic: topic, valid: valid, merge: merge };
});
