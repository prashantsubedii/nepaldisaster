/* Earthquake page (/nepal-earthquake): the latest recorded earthquakes, from /api/monitor.
   Same feed as the homepage tile and the map layer: the National Earthquake Monitoring & Research
   Centre table, or EMSC when the Nepal centre can't be reached (always labelled). No new server function.
   Every phrase is written in English and Nepali; prepare.css shows the one that matches <html lang>.
   A feed that fails never reads as "no earthquakes". */
(function(){
  "use strict";
  var root = document.getElementById("quakeList");
  var meta = document.getElementById("quakeMeta");
  if (!root) return;

  var NE = "०१२३४५६७८९";
  function nep(s){ return String(s).replace(/[0-9]/g, function(d){ return NE[+d]; }); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function both(en, ne){ return '<span lang="en">' + en + '</span><span lang="ne">' + ne + '</span>'; }
  function ago(ms){
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return both("just now", "भर्खरै");
    if (m < 60) return both(m + " min ago", nep(m) + " मिनेटअघि");
    var h = Math.round(m / 60);
    if (h < 48) return both(h + " h ago", nep(h) + " घण्टाअघि");
    var d = Math.round(h / 24);
    return both(d + " days ago", nep(d) + " दिनअघि");
  }
  // Only the Nepal centre's own "Did you feel it?" form is linked.
  function feelUrl(u){ return /^https:\/\/seismonepal\.gov\.np\//.test(u || "") ? u : ""; }

  function offline(){
    root.innerHTML = '<li class="prep-quake prep-quake--off">' + both(
      "The earthquake feed can't be reached right now. That does not mean there has been no earthquake. Check seismonepal.gov.np.",
      "भूकम्पको स्रोतमा अहिले पुग्न सकिएन। यसको अर्थ भूकम्प गएको छैन भन्ने होइन। seismonepal.gov.np हेर्नुहोस्।") + '</li>';
    if (meta) meta.innerHTML = "";
  }

  function render(q){
    var items = (q && q.items) || [];
    if (!items.length) { offline(); return; }
    root.innerHTML = items.slice(0, 10).map(function(e){
      var mag = typeof e.mag === "number" ? e.mag.toFixed(1) : "?";
      var when = esc(e.date || "") + " " + esc(e.local || "");
      var feel = feelUrl(e.feel);
      return '<li class="prep-quake">' +
        '<span class="prep-quake__m mono">' + both("M" + esc(mag), "M" + nep(esc(mag))) + '</span>' +
        '<span class="prep-quake__t"><b>' + both(esc(e.place || ""), esc(typeof _placeNe === "function" ? _placeNe(e.place || "") : e.place || "")) + '</b>' +
        '<small class="mono">' + both(when + " NPT", nep(when) + " नेपाली समय") + '</small>' +
        (feel ? '<a href="' + esc(feel) + '" target="_blank" rel="noopener">' + both("Did you feel it? Tell the centre ↗", "महसुस गर्नुभयो? केन्द्रलाई भन्नुहोस् ↗") + '</a>' : '') +
        '</span></li>';
    }).join("");
    if (meta) {
      var src = q.backup
        ? both("EMSC (backup: the Nepal centre can't be reached)", "EMSC (ब्याकअप: नेपालको केन्द्रमा पुग्न सकिएन)")
        : both("National Earthquake Monitoring & Research Centre", "राष्ट्रिय भूकम्प मापन तथा अनुसन्धान केन्द्र");
      meta.innerHTML = src + (q.at ? " · " + ago(q.at) : "") + (q.stale ? " · " + both("last good copy", "पछिल्लो सही प्रति") : "");
    }
  }

  fetch("/api/monitor", { headers: { Accept: "application/json" } })
    .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function(d){
      // The district outlines carry the Nepali names.
      var names = typeof _loadGeo === "function" ? _loadGeo() : Promise.resolve();
      return names.then(function(){ render(d && d.quakes); });
    })
    .catch(offline);
})();
