(function () {
  "use strict";
  var API = "https://www.nepaldisaster.com";
  var T = {
    en: { tNow: "Now", tAlerts: "Alerts", tHelp: "Help", tMore: "More", appName: "Nepal Disaster", other: "नेपाली",
      pickH: "Choose your district", close: "Close", nepal: "Nepal right now", districtsH: "Districts with a warning", riversH: "Rivers above warning level",
      callH: "Call for help", moreH: "More help", safe: "I'm safe", safeS: "Tell your family you are okay", missing: "Missing people", missingS: "Search the official list",
      prepare: "Get ready", prepareS: "Go bag and family plan", infoH: "Information", floods: "Floods", quakes: "Earthquakes", slides: "Landslides", roads: "Roads and highways",
      weather: "Weather", news: "News", site: "Full website", unofficial: "This is not an official government app. Figures come from NDRRMA, DHM and BIPAD.",
      sos: "Call disaster hotline 1234", clear: "All clear", clearIn: "in", warnIn: "Warning", dangerIn: "Danger", advIn: "Advisory",
      clearSub: "No official warning here right now. Nothing is above warning level.", checking: "Checking…", offline: "Cannot reach live data. Showing nothing until you are online.",
      updated: "Updated", source: "Source", none: "Nothing to show right now.", riverWarn: "river above warning", rivers: "rivers", river: "river",
      riversN: "River stations", above: "above warning", districtsN: "Districts with warnings", okLabel: "Safe", legNormal: "Normal", legWarn: "Above warning", legDanger: "Above danger", mapT: "Map of Nepal showing districts and river stations", warn: "Warning", danger: "Danger", adv: "Advisory",
      hotline: "Disaster hotline", police: "Police", fire: "Fire brigade", amb: "Ambulance", apf: "Armed Police Force", health: "Health helpline" },
    ne: { tNow: "अहिले", tAlerts: "सूचना", tHelp: "सहयोग", tMore: "थप", appName: "नेपाल विपद्", other: "English",
      pickH: "आफ्नो जिल्ला छान्नुहोस्", close: "बन्द", nepal: "अहिले नेपाल", districtsH: "चेतावनी भएका जिल्ला", riversH: "चेतावनी तह माथिका नदी",
      callH: "सहयोगका लागि फोन", moreH: "थप सहयोग", safe: "म सुरक्षित छु", safeS: "परिवारलाई आफू ठिक छु भनी जनाउनुहोस्", missing: "हराएका व्यक्ति", missingS: "आधिकारिक सूचीमा खोज्नुहोस्",
      prepare: "तयार रहनुहोस्", prepareS: "झोला र पारिवारिक योजना", infoH: "जानकारी", floods: "बाढी", quakes: "भूकम्प", slides: "पहिरो", roads: "सडक र राजमार्ग",
      weather: "मौसम", news: "समाचार", site: "पूरा वेबसाइट", unofficial: "यो सरकारी आधिकारिक एप होइन। तथ्यांक NDRRMA, DHM र BIPAD बाट आउँछ।",
      sos: "विपद् हटलाइन १२३४ मा फोन गर्नुहोस्", clear: "सब ठिक छ", clearSub: "यहाँ अहिले आधिकारिक चेतावनी छैन। कुनै पनि तह चेतावनी माथि छैन।", warnIn: "चेतावनी", dangerIn: "खतरा", advIn: "सतर्कता",
      checking: "जाँच गर्दै…", offline: "लाइभ तथ्यांक आउन सकेन। इन्टरनेट आएपछि देखिन्छ।", updated: "अद्यावधिक", source: "स्रोत", none: "अहिले देखाउन केही छैन।",
      riverWarn: "नदी चेतावनी तह माथि", rivers: "नदी", river: "नदी", riversN: "नदी स्टेशन", above: "चेतावनी तह माथि", districtsN: "चेतावनी भएका जिल्ला",
      okLabel: "सुरक्षित", legNormal: "सामान्य", legWarn: "चेतावनी तह माथि", legDanger: "खतरा तह माथि", mapT: "जिल्ला र नदी स्टेशन देखाउने नेपालको नक्सा", warn: "चेतावनी", danger: "खतरा", adv: "सतर्कता",
      hotline: "विपद् हटलाइन", police: "प्रहरी", fire: "दमकल", amb: "एम्बुलेन्स", apf: "सशस्त्र प्रहरी बल", health: "स्वास्थ्य हेल्पलाइन" }
  };
  var lang = localStorage.getItem("nd.lang") || (/^ne/i.test(navigator.language) ? "ne" : "en");
  var district = localStorage.getItem("nd.district") || "kathmandu";
  var list = [], data = null, mon = null, geo = null, failed = false;
  var $ = function (id) { return document.getElementById(id); };
  var t = function (k) { return T[lang][k] || T.en[k] || k; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var nepDigits = function (s) { return lang === "ne" ? String(s).replace(/\d/g, function (d) { return "०१२३४५६७८९"[d]; }) : String(s); };

  function dname(d) { return lang === "ne" ? d.ne : d.en; }
  function mine() { return list.filter(function (d) { return d.slug === district; })[0]; }

  function ago(ms) {
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return lang === "ne" ? "अहिले" : "just now";
    if (m < 60) return nepDigits(m) + (lang === "ne" ? " मिनेट अघि" : " min ago");
    var h = Math.round(m / 60);
    return nepDigits(h) + (lang === "ne" ? " घण्टा अघि" : " h ago");
  }

  function render() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-t]").forEach(function (n) { n.textContent = t(n.getAttribute("data-t")); });
    $("lang").textContent = t("other");
    $("title").textContent = t("appName");
    $("sos").innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg><span>' + esc(t("sos")) + "</span>";
    var d = mine();
    
    // The readout
    var box = $("readout");
    if (failed && !data) { box.className = "readout"; box.innerHTML = '<button class="where" id="pick2" type="button">' + esc(d ? dname(d) : "") + '</button><div class="line">' + esc(t("offline")) + "</div>"; }
    else if (!data) { box.className = "readout"; box.innerHTML = '<button class="where" id="pick2" type="button">' + esc(d ? dname(d) : "") + '</button><div class="line">' + esc(t("checking")) + "</div>"; }
    else {
      var w = (data.districts || []).filter(function (x) { return d && x.name.toLowerCase() === d.en.toLowerCase(); })[0];
      var cls = "s-safe", word = t("clear"), sub = t("clearSub");
      if (w) {
        var crit = w.sev === "danger" || w.crit;
        cls = crit ? "s-crit" : w.sev === "warning" ? "s-warn" : "s-adv";
        word = crit ? t("dangerIn") : w.sev === "warning" ? t("warnIn") : t("advIn");
        sub = w.river ? nepDigits(w.river) + " " + (w.river > 1 && lang === "en" ? "rivers above warning" : t("riverWarn")) : "";
        if (w.rain) sub += (sub ? " · " : "") + nepDigits(w.rain) + " rain";
      }
      box.className = "readout " + cls;
      box.innerHTML = '<button class="where" id="pick2" type="button">' + esc(d ? dname(d) : "") + '  ▾</button><div class="word">' + esc(word) + "</div>" + (sub ? '<div class="line">' + esc(sub) + "</div>" : "") +
        '<div class="meta">' + esc(t("updated")) + " " + esc(ago(data.at)) + " · " + esc(t("source")) + ": DHM, BIPAD, NDRRMA</div>";
    }
    drawMap();
    var nd = data ? (data.districts || []).length : 0, nr = data ? (data.rivers || []).length : 0;
    $("stats").innerHTML = data ? '<div class="stat"><b>' + nepDigits(nd) + "</b><span>" + esc(t("districtsN")) + '</span></div><div class="stat"><b>' + nepDigits(nr) + "</b><span>" + esc(t("riversN")) + " · " + esc(t("above")) + "</span></div>" : "";

    // Alerts tab
    var ad = $("a-districts"), ar = $("a-rivers");
    var ds = data ? data.districts || [] : [], rs = data ? data.rivers || [] : [];
    ad.innerHTML = ds.length ? ds.map(function (x) { return '<li><span class="row__main"><b>' + esc(lang === "ne" && x.ne ? x.ne : x.name) + "</b></span><span class=\"tag " + (x.sev === "danger" ? "crit" : "warn") + "\">" + esc(x.sev === "danger" ? t("danger") : x.sev === "warning" ? t("warn") : t("adv")) + "</span></li>"; }).join("") : '<li class="empty">' + esc(t("none")) + "</li>";
    ar.innerHTML = rs.length ? rs.map(function (x) { return '<li><span class="row__main"><b>' + esc(x.station) + "</b><small>" + esc(x.district) + "</small></span><span class=\"row__end num\">" + nepDigits(x.level) + " m</span></li>"; }).join("") : '<li class="empty">' + esc(t("none")) + "</li>";

    // Help numbers
    var nums = [["1234", "hotline"], ["100", "police"], ["101", "fire"], ["102", "amb"], ["1114", "apf"], ["1115", "health"]];
    $("calls").innerHTML = nums.map(function (n) { return '<li><a class="row" style="padding:0;min-height:48px;flex:1" href="tel:' + n[0] + '"><span class="row__main">' + esc(t(n[1])) + '</span><span class="call num">' + nepDigits(n[0]) + "</span></a></li>"; }).join("");

    var lastClick = null;
    $("districts").innerHTML = list.map(function (x) { return '<li><button type="button" data-slug="' + x.slug + '" aria-pressed="' + (x.slug === district) + '">' + esc(dname(x)) + "</button></li>"; }).join("");
  }

  function ring(r) { return r.map(function (c, i) { return (i ? "L" : "M") + ((c[0] - 80) * 88).toFixed(0) + " " + ((30.5 - c[1]) * 100).toFixed(0); }).join("") + "Z"; }
  function drawMap() {
    var svg = $("map"); if (!geo) return;
    var d = mine(), warned = {};
    ((data && data.districts) || []).forEach(function (x) { warned[x.name.toLowerCase()] = x.sev === "danger" || x.crit ? "d" : "w"; });
    var html = geo.districts.features.map(function (f) {
      var g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      var path = polys.map(function (p) { return p.map(ring).join(""); }).join("");
      var n = f.properties.n.toLowerCase(), cls = (warned[n] || "") + (d && n === d.en.toLowerCase() ? " me" : "");
      return '<path class="' + cls + '" data-n="' + esc(n) + '" d="' + path + '"></path>';
    }).join("");
    var items = (mon && mon.rivers && mon.rivers.items) || [];
    html += items.map(function (r) {
      var c = r.status === "danger" ? "r" : r.status === "warning" ? "a" : "n";
      return '<circle class="' + c + '" cx="' + ((r.lng - 80) * 88).toFixed(1) + '" cy="' + ((30.5 - r.lat) * 100).toFixed(1) + '" r="' + (c === "n" ? 2.4 : 6) + '"></circle>';
    }).join("");
    svg.innerHTML = '<title id="mapT">' + esc(t("mapT")) + "</title>" + html;
    $("legend").innerHTML = '<span><i style="background:#2F6F55"></i>' + esc(t("legNormal")) + '</span><span><i style="background:var(--warn)"></i>' + esc(t("legWarn")) + '</span><span><i style="background:var(--danger)"></i>' + esc(t("legDanger")) + "</span>";
  }

  function go(name) {
    document.querySelectorAll(".screen").forEach(function (s) { s.classList.toggle("on", s.id === "s-" + name); });
    document.querySelectorAll(".tab").forEach(function (b) { if (b.dataset.go === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    window.scrollTo(0, 0);
  }

  function load() {
    fetch("/api/warnings").then(function (r) { return r.json(); }).then(function (j) { data = j; failed = false; render(); })
      .catch(function () { failed = true; render(); });
    fetch("/api/monitor").then(function (r) { return r.json(); }).then(function (j) { mon = j; render(); }).catch(function () {});
  }

  document.querySelectorAll(".tab").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.go); }); });
  $("lang").addEventListener("click", function () { lang = lang === "en" ? "ne" : "en"; localStorage.setItem("nd.lang", lang); render(); });
  document.addEventListener("click", function (e) {
    if (e.target.closest("#pick2")) $("sheet").showModal();
    var p = e.target.closest(".map path");
    if (p) { var m = list.filter(function (x) { return x.en.toLowerCase() === p.dataset.n; })[0]; if (m) { district = m.slug; localStorage.setItem("nd.district", district); render(); } }
  });
  $("close").addEventListener("click", function () { $("sheet").close(); });
  $("districts").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-slug]"); if (!b) return;
    district = b.dataset.slug; localStorage.setItem("nd.district", district); $("sheet").close(); render();
  });

  fetch("assets/geo/nepal-map.json").then(function (r) { return r.json(); }).then(function (j) { geo = j; render(); }).catch(function () {});
  fetch("districts.json").then(function (r) { return r.json(); }).then(function (j) { list = j; render(); load(); setInterval(load, 300000); });
  go("now"); render();
})();
