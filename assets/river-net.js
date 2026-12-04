/* River network for "upstream" (shared by the home page's district card and /lite, 4 Dec 2026).
   A station counts as upstream of a district only when it is on the same river as one of the
   district's own stations, or on a river that flows into that river above the station. BIPAD's basin
   field is too coarse for this: it puts the whole Gandaki system (Marsyangdi, Kali Gandaki, Myagdi,
   Seti...) in one "Narayani" basin, so Kaski used to list Dharapani on the Marsyangdi as upstream.
   - The river is read from the station name: the text before " at ", without "River", "Khola" etc.
   - JOINS maps a river to the river it flows into and roughly where ([lat, lng]). A tributary counts
     only when it joins above the district's station: further from the mouth of that river (or, for a
     river with no mouth listed, further north). So the Marsyangdi, which joins the Trishuli at
     Mugling, is upstream of Chitwan's Trishuli station but not of Dhading's at Galchi.
   - Only links we are sure of are listed. A river that is not listed matches only itself: a wrong
     "upstream" station is worse than none. Confluence points are approximate (a few km).
   Works in the browser (window.NDRiver) and in Node (require). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDRiver = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEVGHAT = [27.741, 84.422], TRIBENI = [26.910, 87.161];
  // river -> [the river it flows into, where it joins]
  var JOINS = {
    // Gandaki / Narayani
    'kali gandaki': ['narayani', DEVGHAT],
    'trishuli': ['narayani', DEVGHAT],
    'seti gandaki': ['trishuli', [27.75, 84.43]],     // near Devghat
    'marsyangdi': ['trishuli', [27.854, 84.557]],     // Mugling
    'tadi': ['trishuli', [27.90, 85.16]],             // near Bidur
    'myagdi': ['kali gandaki', [28.347, 83.567]],     // Beni
    'ridi': ['kali gandaki', [27.94, 83.43]],         // Ridi Bazar
    'seti': ['kali gandaki', [28.01, 83.61]],         // Seti Khola at Setibeni
    'madi': ['seti gandaki', [27.97, 84.27]],         // Damauli
    'mardi': ['seti gandaki', [28.25, 84.0]],         // above Pokhara
    'khudi': ['marsyangdi', [28.28, 84.36]],
    'dordi': ['marsyangdi', [28.17, 84.42]],
    'chepe': ['marsyangdi', [28.0, 84.47]],
    // Koshi
    'sunkoshi': ['saptakoshi', TRIBENI],
    'arun': ['saptakoshi', TRIBENI],
    'tamor': ['saptakoshi', TRIBENI],
    'dudhkoshi': ['sunkoshi', [27.05, 86.45]],
    'tamakoshi': ['sunkoshi', [27.33, 86.0]],         // Khurkot
    'khimti': ['tamakoshi', [27.40, 86.08]],
    'rolwaling': ['tamakoshi', [27.82, 86.25]],
    'tsho rolpa lake': ['rolwaling', [27.87, 86.46]],
    'imja': ['dudhkoshi', [27.83, 86.78]],
    'imja lake': ['imja', [27.90, 86.91]],
    // Karnali
    'humla karnali': ['karnali', [29.2, 81.65]],
    'west seti': ['karnali', [28.85, 81.25]],
    'bheri': ['karnali', [28.73, 81.33]],
    'thulo bheri': ['bheri', [28.62, 82.2]],
    'sano bheri': ['bheri', [28.62, 82.2]],
    // Bagmati
    'manohara': ['bagmati', [27.68, 85.33]],
    'dhobi': ['bagmati', [27.69, 85.32]],
    'balkhu': ['bagmati', [27.67, 85.29]],
    'hanumante': ['manohara', [27.67, 85.35]],
    // Mahakali
    'chamelia': ['mahakali', [29.45, 80.55]]
  };

  // "Marsyangdi River at Dharapani" -> "marsyangdi"; "KhimtiKhola at Rasnalu" -> "khimti"
  function river(name) {
    var s = String(name || '').toLowerCase();
    var at = s.search(/\s+at\s+/);
    if (at > 0) s = s.slice(0, at);
    return s.replace(/\([^)]*\)/g, ' ').replace(/[0-9.]+/g, ' ')
      .replace(/(river|khola|nadi|nala|outlet|telemetry)\b/g, ' ')
      .replace(/\b(hs|rls)\b/g, ' ')
      .replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function km(a, b) {
    var r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r;
    return Math.sqrt(x * x + y * y) * 6371;
  }

  /* Where river r's water enters river `target`: null when it never does, 'same' when r is target. */
  function entry(r, target) {
    if (r === target) return 'same';
    for (var i = 0; r && i < 12; i++) {
      var j = JOINS[r];
      if (!j) return null;
      if (j[0] === target) return j[1];
      r = j[0];
    }
    return null;
  }

  /* Does water joining river X at point c pass station o (on X)? */
  function above(c, o, X) {
    var m = JOINS[X] && JOINS[X][1];
    if (m) return km(c, m) >= km(o, m) - 3;
    return c[0] >= o[0] - 0.03;
  }

  /* own: the district's own stations ({name, lat, lng}). Returns a test for another station: true
     when it is on one of their rivers, or on a river that joins one of them above that station. Its
     position (north, distance) is the caller's job. */
  function upstreamOf(own) {
    var mine = (own || []).map(function (s) { return { r: river(s.name), p: [s.lat, s.lng] }; })
      .filter(function (o) { return o.r; });
    return function (s) {
      var r = river(s.name);
      if (!r) return false;
      for (var i = 0; i < mine.length; i++) {
        var c = entry(r, mine[i].r);
        // Same river: further from its mouth (rivers that run east or west, like the Trishuli
        // below Galchi, defeat a plain "further north").
        if (c === 'same') { if (!isFinite(s.lat) || !isFinite(s.lng) || above([s.lat, s.lng], mine[i].p, r)) return true; continue; }
        if (c && above(c, mine[i].p, mine[i].r)) return true;
      }
      return false;
    };
  }

  return { JOINS: JOINS, river: river, upstreamOf: upstreamOf };
});
