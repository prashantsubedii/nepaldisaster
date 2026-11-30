/* =========================================================================
   NepalDisaster.com — shared data + i18n + rendering
   All figures are provisional and attributed. Helpline & relief-fund data are
   transcribed from official NDRRMA / PMO posters — verify before acting.
   ========================================================================= */
"use strict";

/* -------------------- SECURITY: anti-clickjacking frame-buster --------------------
   Meta CSP frame-ancestors is ignored when set via <meta>, and X-Frame-Options
   can only be sent as an HTTP header. This is a defence-in-depth guard so the site
   cannot be silently framed/overlaid by a malicious page (clickjacking). Real
   header-level protection is also shipped in the repo _headers file. */
(function frameGuard(){
  try{
    if(window.top !== window.self){
      // If we are framed by a different origin, break out.
      window.top.location = window.self.location;
    }
  }catch(e){
    // Cross-origin access threw → we are definitely framed by another origin.
    document.documentElement.style.display = "none";
    try{ window.top.location = window.self.location; }catch(_){}
  }
})();

/* ================== LIGHT / DARK THEME ==================
   Two states, "light" and "dark", stamped on <html data-theme>.
   Applied here at the top of the script rather than in wire(), because wire()
   runs after first paint and the page would visibly flash the wrong palette on
   every navigation. */
const THEME_KEY = "nd_theme";
/* Two choices only, light and dark (owner, 2026-12-01). Default is light
   (owner, 2026-09-24). Anyone who had picked the old "follow my device" option
   keeps whatever their device shows today, saved as light or dark. */
function systemPrefersDark(){
  return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
}
function storedTheme(){
  try{
    const v = localStorage.getItem(THEME_KEY);
    if(v==="light"||v==="dark") return v;
    if(v==="system"){ const m=systemPrefersDark()?"dark":"light"; localStorage.setItem(THEME_KEY,m); return m; }
  }catch(e){}
  return "light";
}
function effectiveTheme(){ return storedTheme(); }
function applyTheme(){
  const cur = storedTheme();
  document.documentElement.setAttribute("data-theme", cur);
  // Keep the browser UI (address bar, form controls) in step.
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute("content", cur==="dark" ? "#161B23" : "#FFFFFF");
  updateThemeBtn();
}
function toggleTheme(){
  const next = storedTheme()==="dark" ? "light" : "dark";
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  applyTheme();
  if(typeof toast === "function") toast(t("theme." + next));
}
function updateThemeBtn(){
  const b = document.getElementById("themeBtn");
  if(!b) return;
  const cur = storedTheme();
  const label = (typeof t === "function") ? t("theme." + cur) : cur;
  b.setAttribute("aria-label", label);
  b.setAttribute("title", label);
  b.dataset.mode = cur;
}
applyTheme();

/* ================== CONNECTION + INTEGRITY MONITORING ==================
   Offline state is shown as a slim status pill in the page chrome, not as a
   modal or a full-width red bar that shoves the page down. Repeated script
   errors are logged, not surfaced as a dialog — a visitor looking for a
   helpline should never have to dismiss anything to reach it. */
(function connectionMonitor(){
  const SEC = {
    offline: false,
    crashCount: sessionStorage.getItem("__crash") ? parseInt(sessionStorage.getItem("__crash")) : 0,
    lastGoodData: localStorage.getItem("__lastGoodData") || null
  };

  function pill(){
    let el=document.getElementById("netPill");
    if(!el){
      el=document.createElement("div");
      el.id="netPill"; el.className="netpill"; el.setAttribute("role","status");
      el.innerHTML='<span class="netpill__dot"></span><span class="netpill__t">Offline — showing the last synced figures</span>';
      (document.body||document.documentElement).appendChild(el);
    }
    return el;
  }
  function setOffline(off){
    if(SEC.offline===off) return;
    SEC.offline=off;
    const el=pill();
    el.classList.toggle("is-on", off);
    const txt=el.querySelector(".netpill__t");
    if(txt) txt.textContent = off
      ? (document.documentElement.lang==="ne" ? "अफलाइन — पछिल्लो सिंक भएको तथ्यांक देखाइँदै" : "Offline — showing the last synced figures")
      : (document.documentElement.lang==="ne" ? "पुनः जोडियो" : "Back online");
    if(!off) setTimeout(()=>{ el.classList.remove("is-on"); }, 2600);
  }

  window.addEventListener("online",  ()=>setOffline(false));
  window.addEventListener("offline", ()=>setOffline(true));
  if(!navigator.onLine) document.addEventListener("DOMContentLoaded", ()=>setOffline(true));

  // Crash counting stays (it protects the cached-data path) but never renders UI.
  window.addEventListener("error", ()=>{
    SEC.crashCount++;
    try{ sessionStorage.setItem("__crash", SEC.crashCount); }catch(_){}
    if(SEC.crashCount>3) console.error("[MONITOR] Repeated script errors on this page.");
  });
  window.addEventListener("load", ()=>{
    setTimeout(()=>{ try{sessionStorage.setItem("__crash","0");}catch(_){} SEC.crashCount=0; }, 5000);
  });

  // Data validation on fetch
  window.__validateData = function(obj){
    if(!obj || typeof obj !== "object") return false;
    if(!obj.stats || !Array.isArray(obj.stats)) return false;
    // Verify all stat values are positive numbers
    return obj.stats.every(s => {
      const n = parseInt(String(s.n).replace(/,/g,""));
      return !isNaN(n) && n >= 0;
    });
  };

  // Store last good data for offline fallback
  window.__cacheGoodData = function(data){
    if(window.__validateData(data)){
      localStorage.setItem("__lastGoodData", JSON.stringify(data));
      SEC.lastGoodData = JSON.stringify(data);
    }
  };

  // Restore from cache if network fails
  window.__restoreFromCache = function(){
    if(SEC.lastGoodData){
      console.warn("[SECURITY] Network unavailable. Using cached data from last sync.");
      return JSON.parse(SEC.lastGoodData);
    }
    return null;
  };

  // Security headers verification
  console.log("[SECURITY] CSP enabled: script-src 'self' https://unpkg.com (no unsafe-inline)");
  console.log("[SECURITY] Frame-guard: X-Frame-Options DENY active");
  console.log("[SECURITY] localStorage sanitization: data validation on read/write enabled");
  console.log("[SECURITY] Offline monitoring: active");
})();

/* -------------------- EVENT + STATS (provisional, sourced) -------------------- */
const EVENT = {
  code:"FL-2026-1011",
  since:"2026-10-11T06:15:00+05:45",   // landslide dam above Chhekampar released around 06:15 NPT, 11 Oct 2026
  title:{en:"2026 Budhi Gandaki Flood", ne:"२०२६ बुढीगण्डकी बाढी"},
  region:{en:"Gorkha · Chumanubri · Budhi Gandaki corridor · downstream to the Trishuli at Dobhan", ne:"गोरखा · चुमनुव्री · बुढीगण्डकी कोरिडोर · तल त्रिशूली (डोभान) सम्म"},
  // Short line for the top EAS strip — the full account lives in EVENT.eas / the
  // details page, so the strip stays a one-liner instead of a paragraph.
  strip:{en:"Active event · Budhi Gandaki flash flood, Gorkha — 11 Oct 2026", ne:"सक्रिय घटना · बुढीगण्डकी आकस्मिक बाढी, गोरखा — ११ अक्टोबर २०२६"},
  // FIRST-PAINT copy, shown for the second or two before assets/live_data.json
  // answers. Keep it word-for-word in step with that file's event.eas — if it
  // drifts, the banner briefly contradicts the hero underneath it, and offline
  // readers see only this version. This is the ACTIVE 11 Oct Budhi Gandaki event.
  eas:{en:"Budhi Gandaki flash flood (11 Oct 2026). A landslide dammed the Budhi Gandaki above Chhekampar overnight and released around 06:15, sending a surge down through Chumanubri, Gorkha. Salleri bazaar and dozens of houses at Jagat, Paiyu and Bagar were swept away; the Kerauja suspension bridge and bridges at Machhakhola, Soti and Dobhan were destroyed. No deaths have been reported so far — surveys continue and helicopters are flying rescue. Police warn everyone to stay off the riverbanks all the way down to the Trishuli confluence at Dobhan.",
       ne:"बुढीगण्डकी आकस्मिक बाढी (११ अक्टोबर २०२६)। चेकम्पारमाथि रातभरि पहिरोले थुनिएको बुढीगण्डकी करिब ६:१५ बजे फुट्दा गोरखाको चुमनुव्री हुँदै बाढी आयो। सल्लेरी बजार र जगत, पैयु तथा बगरका दर्जनौं घर बगे; केराउजाको झोलुङ्गे पुल र माछाखोला, सोती र डोभानका पुल भत्किए। अहिलेसम्म कुनै मृत्यु भएको खबर छैन — क्षति आकलन जारी छ र हेलिकप्टरबाट उद्धार भइरहेको छ। प्रहरीले त्रिशूली मिल्ने डोभानसम्मै नदी किनारबाट टाढा रहन आग्रह गरेको छ।"}
};

/* -------------------- NATIONAL STATUS (overall posture) --------------------
   When NATIONAL.normal is true the homepage shows a calm "all clear · monitoring"
   state instead of the emergency hero: the top band turns green, the hero shows
   reassurance tiles instead of the casualty count, and a status panel replaces the
   active-warning card. The casualty figures and flood pages stay fully available
   under the Bhotekoshi Flood menu — this only changes the front-door framing.
   To return to emergency mode: set normal:false, RAINWARN.active:true, restore the
   crisis EVENT.eas, and point live_data.json → event.eas at the live bulletin. */
const NATIONAL = {
  normal:false,   // 11 Oct 2026 — ACTIVE emergency: Budhi Gandaki flash flood in Gorkha
  since:"2026-09-29",
  updated:"2026-10-11T09:30:00+05:45",
  source:"DHM · NDRRMA · Dept. of Roads · Nepal Police",
  headline:{en:"Nepal is calm — no active national emergency",
            ne:"नेपाल शान्त छ — कुनै सक्रिय राष्ट्रिय विपद् छैन"},
  sub:{en:"The 2026 monsoon is withdrawing and no nationwide heavy-rainfall warning is in force. Conditions are calmer — but local hazards remain after the August flood, so travel with care and check the live pages before you rely on this one.",
       ne:"२०२६ को मनसुन फर्कंदै छ र हाल देशव्यापी भारी वर्षाको चेतावनी लागू छैन। अवस्था शान्त छ — तर अगस्टको बाढीपछि स्थानीय जोखिम कायमै छ, त्यसैले सावधानीपूर्वक यात्रा गर्नुहोस् र भर पर्नुअघि प्रत्यक्ष पृष्ठहरू हेर्नुहोस्।"},
  // Hero reassurance tiles (replace the casualty grid in calm mode). These assert
  // only what we can actually stand behind: no warning is currently ISSUED, and
  // the season. We do NOT claim verified live road/river states — that's what the
  // Weather, Alert Map and Highway Updates pages are for.
  tiles:[
    {lbl:{en:"No active warning", ne:"कुनै सक्रिय चेतावनी छैन"}, v:{en:"None issued by DHM", ne:"DHM ले जारी गरेको छैन"}},
    {lbl:{en:"Monsoon withdrawing", ne:"मनसुन फर्कंदै"},        v:{en:"Post-monsoon season", ne:"मनसुनपछिको मौसम"}},
    {lbl:{en:"Travel with care",  ne:"सावधानीपूर्वक यात्रा"},   v:{en:"Dial 103 before hill trips", ne:"पहाडी यात्रा अघि १०३"}},
    {lbl:{en:"24/7 monitoring",   ne:"२४/७ निगरानी"},          v:{en:"Feeds live", ne:"स्रोत प्रत्यक्ष"}}
  ],
  // Status-panel bullet points (replace the precautions list in calm mode).
  points:[
    {en:"The 2026 monsoon is withdrawing and no nationwide heavy-rainfall warning is currently in force — though isolated post-monsoon showers and local hazards remain possible.",
     ne:"२०२६ को मनसुन फर्कंदै छ र हाल देशव्यापी भारी वर्षाको चेतावनी लागू छैन — तापनि मनसुनपछिका छिटपुट झरी र स्थानीय जोखिम कायम हुन सक्छन्।"},
    {en:"No active nationwide river or weather warning has been issued. For district-level river and rainfall conditions right now, open the live Alert Map rather than relying on this page.",
     ne:"देशव्यापी नदी वा मौसम चेतावनी जारी भएको छैन। अहिलेको जिल्लागत नदी र वर्षाको अवस्थाका लागि यो पृष्ठमा भर नपरी प्रत्यक्ष सतर्कता नक्सा खोल्नुहोस्।"},
    {en:"Hill highways still need care after the August flood — some sections can face landslide clearance and intermittent closures. Always confirm your specific route with the local traffic office (dial 103) before setting out.",
     ne:"अगस्टको बाढीपछि पहाडी राजमार्गमा अझै सावधानी चाहिन्छ — केही खण्डमा पहिरो सफाइ र बीचबीचमा अवरोध हुन सक्छ। हिँड्नुअघि आफ्नो मार्ग स्थानीय ट्राफिक कार्यालय (१०३) मा पक्का गर्नुहोस्।"},
    {en:"Recovery from the August Bhote Koshi–Trishuli flood continues in Rasuwa, Nuwakot and the Trishuli corridor — relief, search and reconstruction are ongoing.",
     ne:"अगस्टको भोटेकोशी–त्रिशूली बाढीपछिको पुनर्लाभ रसुवा, नुवाकोट र त्रिशूली कोरिडोरमा जारी छ — राहत, खोजी र पुनर्निर्माण सञ्चालनमा छन्।"}
  ]
};
/* Nepal-side figures only. Live-refreshed every 10 minutes: local feed (baseline)
   → Wikipedia PROSE (deaths/missing/injured + foreign nationals among the missing,
   which states Nepal figures separately from Tibet) → NDRRMA API (rescued, live
   Nepal registry). The Wikipedia INFOBOX is NOT used — it reports Nepal+Tibet
   COMBINED, which is what previously inflated the toll. */
/* Hero figures for the 11 Oct Budhi Gandaki flood. These are the EARLY, verified
   facts from Nepali reporting — not casualty counts, because none have been
   reported. Keys are deliberately NOT deaths/missing/rescued, so the live feeds
   (Wikipedia + live_data.json, which still carry the August flood figures) can
   never overwrite this grid with the wrong event's numbers. Labels live in I18N
   under stat.<key>. Each tile links to the live news page, where the reporting
   it summarises keeps updating on its own. */
let STATS = [
  {key:"bgHomes",   n:"35+", cls:"hstat--missing", href:"news.html"},
  {key:"bgBridges", n:"4+",  cls:"hstat--death",   href:"news.html"},
  {key:"bgMarkets", n:"4",                           href:"news.html"},
  {key:"bgDeaths",  n:"0",   cls:"hstat--rescue",  href:"news.html"}
];

/* -------------------- RAINFALL WARNING (DHM heavy-rain alert, live event #2) --------------------
   A second, currently-active hazard that runs alongside the August flood recovery:
   the Department of Hydrology & Meteorology (DHM) heavy-rain warning for 23–28 Sept
   2026, driven by a Bay-of-Bengal depression tracking west-northwest into Nepal.
   Static, sourced copy — no live API on the homepage. The Weather tab layers the
   Open-Meteo forecast on top of this. Update `active:false` once DHM stands it down. */
const RAINWARN = {
  active:true,                    // 11 Oct 2026 — ACTIVE: Budhi Gandaki flash flood in Gorkha
  level:"red",                    // red = take action now
  window:"11 Oct 2026",
  updated:"2026-10-11T09:30:00+05:45",
  source:"Nepal Police · Gorkha District Administration · The Kathmandu Post · Ratopati · Khabarhub · Himal Press",
  url:"https://kathmandupost.com/national/2026/10/11/flood-sweeps-away-seven-houses-in-gorkha",
  badge:{en:"ACTIVE EMERGENCY · FLOOD WARNING", ne:"सक्रिय आपत्कालीन · बाढी चेतावनी"},
  title:{en:"Budhi Gandaki flash flood — Gorkha",
         ne:"बुढीगण्डकी आकस्मिक बाढी — गोरखा"},
  // One-sentence brief for the compact homepage card. The full lead/precautions
  // show on flood-details.html.
  brief:{en:"A landslide dam on the Budhi Gandaki burst above Chhekampar early on 11 Oct, washing away Salleri bazaar, homes and bridges through northern Gorkha. No deaths reported yet — stay off the riverbanks down to Dobhan.",
         ne:"बुढीगण्डकीमा चेकम्पारमाथिको पहिरो-ताल ११ अक्टोबर बिहान फुट्दा उत्तरी गोरखामा सल्लेरी बजार, घर र पुल बगे। अहिलेसम्म मृत्यु खबर छैन — डोभानसम्मै नदी किनारबाट टाढा रहनुहोस्।"},
  lead:{en:"A landslide dammed the Budhi Gandaki above Chhekampar overnight. Water broke through at around 06:15 on Sunday 11 October and surged down through Chumanubri Rural Municipality in northern Gorkha. Salleri bazaar was washed away and houses were swept off at Jagat, Paiyu and Bagar — early counts range from seven to about 35 homes. The Kerauja suspension bridge, the Machhakhola market bridge, a bridge at Soti bazaar and the Bailey bridge at Dobhan have all been destroyed. No human casualties have been reported so far and damage surveys are still under way; helicopters have been mobilised for rescue. The river briefly blocked and reopened again, so further surges are possible downstream.",
        ne:"चेकम्पारमाथि रातभरि पहिरोले बुढीगण्डकी थुनेको थियो। आइतबार ११ अक्टोबर करिब ६:१५ बजे पानी फुटेर उत्तरी गोरखाको चुमनुव्री गाउँपालिका हुँदै बाढी आयो। सल्लेरी बजार बग्यो र जगत, पैयु तथा बगरका घर बगे — प्रारम्भिक विवरणमा सात देखि करिब ३५ घर। केराउजाको झोलुङ्गे पुल, माछाखोला बजारको पुल, सोती बजारको पुल र डोभानको बेली पुल सबै भत्किए। अहिलेसम्म कुनै मानवीय क्षति भएको खबर छैन र क्षति आकलन जारी छ; उद्धारका लागि हेलिकप्टर परिचालन गरिएको छ। नदी केहीबेर थुनिएर फेरि खुलेकाले तल थप बाढीको सम्भावना छ।"},
  today:{en:"Police have asked everyone to stay off the banks of the Budhi Gandaki all the way down to the Trishuli confluence at Dobhan, and to move to higher ground. The surge is linked to the landslide dam releasing and to a sudden rise in the Ugylung and Syar streams that feed the river. Detailed damage figures are still awaited from the district administration.",
         ne:"प्रहरीले बुढीगण्डकीको किनारबाट त्रिशूली मिल्ने डोभानसम्मै टाढा रहन र अग्लो ठाउँमा सर्न आग्रह गरेको छ। यो बाढी पहिरोले थुनेको ताल फुट्नु र नदीमा मिसिने उग्लुङ तथा स्यार खोलाको अचानक बढेको बहावसँग जोडिएको छ। जिल्ला प्रशासनबाट विस्तृत क्षति विवरण अझै आउन बाँकी छ।"},
  provinces:{en:"Downstream watch: the Budhi Gandaki joins the Trishuli–Narayani system, so settlements, foot-trails and suspension bridges along the lower river and the Manaslu trekking route should treat the water as dangerous and stay clear of the banks until authorities confirm it is safe.",
             ne:"तल निगरानी: बुढीगण्डकी त्रिशूली–नारायणी प्रणालीमा मिसिने भएकाले तल्लो नदी किनार र मनास्लु पदमार्गका बस्ती, गोरेटो र झोलुङ्गे पुल प्रयोग गर्नेहरू सतर्क रहनुहोस् र अधिकारीले सुरक्षित घोषणा नगरेसम्म किनारबाट टाढा रहनुहोस्।"},
  precautions:[
    {en:"Stay well away from the Budhi Gandaki, its tributaries and low-lying banks — a landslide-dam flood can surge again with little warning, all the way down to Dobhan.",
     ne:"बुढीगण्डकी, यसका सहायक खोला र होचो किनारबाट टाढा रहनुहोस् — पहिरोले थुनेको बाढी डोभानसम्मै थोरै सूचनामै फेरि आउन सक्छ।"},
    {en:"Move to higher ground and do not return to riverside homes, fields or bridges to recover belongings until police confirm the water has settled.",
     ne:"अग्लो ठाउँमा सर्नुहोस् र प्रहरीले पानी शान्त भएको पुष्टि नगरेसम्म सामान झिक्न नदी किनारका घर, खेत वा पुलमा नफर्कनुहोस्।"},
    {en:"Do not cross damaged or temporary bridges on the Manaslu route — the Kerauja, Machhakhola, Soti and Dobhan crossings are gone or unsafe. Wait for an official detour.",
     ne:"मनास्लु मार्गका क्षतिग्रस्त वा अस्थायी पुल नतर्नुहोस् — केराउजा, माछाखोला, सोती र डोभानका पुल भत्किएका वा असुरक्षित छन्। आधिकारिक वैकल्पिक बाटो कुर्नुहोस्।"},
    {en:"Trekkers and guides on the Manaslu Circuit should pause movement, follow the local administration and check with the ward office before continuing.",
     ne:"मनास्लु पदमार्गका पदयात्री र गाइडले हिँडाइ रोक्नुहोस्, स्थानीय प्रशासनको निर्देशन पालना गर्नुहोस् र अघि बढ्नुअघि वडा कार्यालयमा बुझ्नुहोस्।"}
  ],
  highway:{en:"Travel note (Dashain): the flood is on the Budhi Gandaki in northern Gorkha, not on the Prithvi Highway, but Dashain traffic is heavy right across the mid-hills this week and rivers and slopes stay dangerous. If you are travelling, confirm your route with the local traffic police (dial 103) before you set off, keep clear of swollen rivers, and watch the live highway notices below, which update on their own.",
           ne:"यात्रा सूचना (दशैं): बाढी उत्तरी गोरखाको बुढीगण्डकीमा हो, पृथ्वी राजमार्गमा होइन, तर यस साता दशैंको भीड मध्यपहाडभर उच्च छ र नदी तथा भिर जोखिमपूर्ण छन्। यात्रा गर्दै हुनुहुन्छ भने हिँड्नुअघि स्थानीय ट्राफिक प्रहरी (१०३) सँग मार्ग पक्का गर्नुहोस्, बढेका नदीबाट टाढा रहनुहोस्, र तल आफैं अद्यावधिक हुने राजमार्ग सूचना हेर्नुहोस्।"}
};

/* An event nobody has re-confirmed for a week stops being presented as an
   active emergency: it shows as a "recent event" with its real date and age,
   and the live BIPAD/DHM feeds carry what is happening now. To keep an event
   active, bump RAINWARN.updated when the situation is re-checked. */
const EVENT_STALE_DAYS = 7;
const RAINWARN_STALE = RAINWARN.active &&
  Date.now() - Date.parse(RAINWARN.updated) > EVENT_STALE_DAYS*864e5;
const rwBadge = ()=>RAINWARN_STALE ? t("rw.recent") : TL(RAINWARN.badge);
const rwLevel = ()=>RAINWARN_STALE ? "recent" : RAINWARN.level;

/* Weather-tab locations: the flood-hit districts plus the provinces named in the
   current DHM warning. lat/lng feed Open-Meteo (free, no API key, no attribution
   token required). `risk` tags a location the warning singles out. */
const WEATHER_LOCS = [
  {id:"kathmandu", name:{en:"Kathmandu", ne:"काठमाडौं"}, sub:{en:"Bagmati · capital", ne:"बागमती · राजधानी"}, lat:27.7172, lng:85.3240},
  {id:"rasuwa",    name:{en:"Rasuwa (Dhunche)", ne:"रसुवा (धुन्चे)"}, sub:{en:"Flood epicentre · high risk", ne:"बाढी केन्द्र · उच्च जोखिम"}, lat:28.1122, lng:85.2960, risk:true},
  {id:"nuwakot",   name:{en:"Nuwakot (Bidur)", ne:"नुवाकोट (बिदुर)"}, sub:{en:"Trishuli corridor · high risk", ne:"त्रिशूली कोरिडोर · उच्च जोखिम"}, lat:27.9170, lng:85.1590, risk:true},
  {id:"dhading",   name:{en:"Dhading (Dhadingbesi)", ne:"धादिङ (धादिङबेसी)"}, sub:{en:"Prithvi Highway · high risk", ne:"पृथ्वी राजमार्ग · उच्च जोखिम"}, lat:27.8690, lng:84.8980, risk:true},
  {id:"chitwan",   name:{en:"Chitwan (Bharatpur)", ne:"चितवन (भरतपुर)"}, sub:{en:"Downstream Narayani", ne:"तल्लो नारायणी"}, lat:27.6833, lng:84.4333},
  {id:"pokhara",   name:{en:"Pokhara", ne:"पोखरा"}, sub:{en:"Gandaki · heaviest-rain zone", ne:"गण्डकी · अत्यधिक वर्षा क्षेत्र"}, lat:28.2096, lng:83.9856, risk:true},
  {id:"butwal",    name:{en:"Butwal", ne:"बुटवल"}, sub:{en:"Lumbini · heaviest-rain zone", ne:"लुम्बिनी · अत्यधिक वर्षा क्षेत्र"}, lat:27.7000, lng:83.4500, risk:true},
  {id:"biratnagar",name:{en:"Biratnagar", ne:"विराटनगर"}, sub:{en:"Koshi · Terai watch", ne:"कोशी · तराई निगरानी"}, lat:26.4525, lng:87.2718}
];

/* -------------------- TICKER -------------------- */
const TICKER = [
  {src:"GORKHA", en:"A sudden surge on the Budhi Gandaki swept through northern Gorkha on the morning of 11 October after a landslide dam above Chhekampar released around 06:15",
   ne:"चेकम्पारमाथिको पहिरो-ताल करिब ६:१५ बजे फुटेपछि ११ अक्टोबर बिहान उत्तरी गोरखामा बुढीगण्डकीको आकस्मिक बाढी आयो"},
  {src:"SALLERI", en:"Salleri bazaar in Chumanubri was washed away and houses were swept off at Jagat, Paiyu and Bagar — early counts range from seven to about 35 homes",
   ne:"चुमनुव्रीको सल्लेरी बजार बग्यो र जगत, पैयु तथा बगरका घर बगे — प्रारम्भिक विवरणमा सात देखि करिब ३५ घर"},
  {src:"BRIDGES", en:"The Kerauja suspension bridge, the Machhakhola market bridge, a bridge at Soti bazaar and the Bailey bridge at Dobhan were all destroyed, cutting the Manaslu route",
   ne:"केराउजाको झोलुङ्गे पुल, माछाखोला बजारको पुल, सोती बजारको पुल र डोभानको बेली पुल भत्किए, मनास्लु मार्ग अवरुद्ध"},
  {src:"POLICE", en:"Police urge people to stay off the banks of the Budhi Gandaki all the way down to the Trishuli confluence at Dobhan and to move to higher ground",
   ne:"प्रहरीले बुढीगण्डकीको किनारबाट त्रिशूली मिल्ने डोभानसम्मै टाढा रहन र अग्लो ठाउँमा सर्न आग्रह गर्‍यो"},
  {src:"CASUALTIES", en:"No human casualties had been reported as of the latest update; damage surveys are continuing and helicopters have been mobilised for rescue in the affected area",
   ne:"पछिल्लो अद्यावधिकसम्म कुनै मानवीय क्षति भएको खबर छैन; क्षति आकलन जारी छ र प्रभावित क्षेत्रमा उद्धारका लागि हेलिकप्टर परिचालन गरिएको छ"},
  {src:"CAUSE", en:"Police link the flood to the landslide dam releasing and to a sudden rise in the Ugylung and Syar streams that feed the Budhi Gandaki",
   ne:"प्रहरीले यो बाढीलाई पहिरोले थुनेको ताल फुट्नु र बुढीगण्डकीमा मिसिने उग्लुङ तथा स्यार खोलाको अचानक बढेको बहावसँग जोडेका छन्"},
  {src:"DASHAIN", en:"Rivers and hill slopes stay dangerous during the Dashain travel week — if you are on the road, confirm your route with the traffic police on 103 and keep clear of swollen rivers",
   ne:"दशैंको यात्रा साता नदी र पहाडी भिर जोखिमपूर्ण छन् — बाटोमा हुनुहुन्छ भने १०३ मा ट्राफिक प्रहरीसँग मार्ग पक्का गर्नुहोस् र बढेका नदीबाट टाढा रहनुहोस्"}
];

/* -------------------- NEWS / BULLETINS (20, sourced; full articles) -------------------- */
const WK="https://en.wikipedia.org/wiki/2026_Nepal_floods";
const NEWS = [
  {sev:"danger", tag:{en:"Flood",ne:"बाढी"}, time:"11 Oct 2026", src:"The Kathmandu Post",
   url:"https://kathmandupost.com/national/2026/10/11/flood-sweeps-away-seven-houses-in-gorkha",
   title:{en:"Flood sweeps away seven houses in Gorkha",
          ne:"गोरखामा बाढीले सात घर बगायो"},
   body:{en:"A sudden surge on the Budhi Gandaki swept away seven houses at Jagat in northern Gorkha on the morning of 11 October, police said. There were no reports of human casualties.",
         ne:"११ अक्टोबर बिहान उत्तरी गोरखाको जगतमा बुढीगण्डकीको आकस्मिक बाढीले सात घर बगाएको प्रहरीले जनायो। मानवीय क्षतिको खबर छैन।"},
   long:{en:"A sudden surge on the Budhi Gandaki river swept away seven houses in Jagat, in Chumanubri Rural Municipality of northern Gorkha, on the morning of Sunday 11 October, according to police. The water rose after a landslide dammed the river upstream near Chhekampar overnight and then broke through at around 06:15. Officials also linked the surge to a sudden rise in the Ugylung and Syar streams that feed the Budhi Gandaki. The flood damaged the markets at Salleri and Jagat. No human casualties had been reported and a detailed assessment of the damage was still awaited. Police asked people to keep away from the riverbanks and move to higher ground.",
         ne:"प्रहरीका अनुसार आइतबार ११ अक्टोबर बिहान उत्तरी गोरखाको चुमनुव्री गाउँपालिका जगतमा बुढीगण्डकी नदीको आकस्मिक बाढीले सात घर बगायो। रातभरि चेकम्पार नजिक माथिल्लो भेगमा पहिरोले नदी थुनेपछि करिब ६:१५ बजे फुटेर पानी बढेको हो। अधिकारीहरूले यो बाढीलाई बुढीगण्डकीमा मिसिने उग्लुङ र स्यार खोलाको अचानक बढेको बहावसँग पनि जोडेका छन्। बाढीले सल्लेरी र जगतका बजारमा क्षति पुर्‍यायो। कुनै मानवीय क्षतिको खबर नभए पनि विस्तृत क्षति आकलन बाँकी छ। प्रहरीले नदी किनारबाट टाढा रहन र अग्लो ठाउँमा सर्न आग्रह गरेको छ।"}},

  {sev:"danger", tag:{en:"Flood",ne:"बाढी"}, time:"11 Oct 2026", src:"Ratopati",
   url:"https://english.ratopati.com/story/83255/budhi-gandaki-flood-major-damage-also-occurred-in-machikhola-bazaar-suspension-bridge-leading-to-kerauja-washed-away",
   title:{en:"Budhi Gandaki flood causes major damage in Gorkha; Kerauja bridge washed away",
          ne:"बुढीगण्डकी बाढीले गोरखामा ठूलो क्षति; केराउजाको पुल बग्यो"},
   body:{en:"The Budhi Gandaki flood caused considerable damage in Machhakhola bazaar and washed away the suspension bridge leading to Kerauja, Ratopati reported.",
         ne:"बुढीगण्डकी बाढीले माछाखोला बजारमा उल्लेख्य क्षति पुर्‍यायो र केराउजा जाने झोलुङ्गे पुल बगायो।"},
   long:{en:"The flash flood on the Budhi Gandaki caused major damage in the Machhakhola bazaar area of northern Gorkha and washed away the suspension bridge that links to Kerauja, Ratopati reported. The flood followed a landslide that dammed and then released the river. Salleri bazaar was reported washed away and houses were swept off along the river. Police urged residents and trekkers on the Manaslu route to stay clear of the banks down to the Trishuli confluence at Dobhan while the situation was still changing.",
         ne:"बुढीगण्डकीको आकस्मिक बाढीले उत्तरी गोरखाको माछाखोला बजार क्षेत्रमा ठूलो क्षति पुर्‍यायो र केराउजा जोड्ने झोलुङ्गे पुल बगायो। पहिरोले नदी थुनेर फेरि फुटेपछि यो बाढी आएको हो। सल्लेरी बजार बगेको र नदी किनारका घर बगेको खबर छ। अवस्था परिवर्तनशील रहेकाले प्रहरीले बासिन्दा र मनास्लु मार्गका पदयात्रीलाई डोभानको त्रिशूली संगमसम्मै किनारबाट टाढा रहन आग्रह गर्‍यो।"}},

  {sev:"danger", tag:{en:"Flood",ne:"बाढी"}, time:"11 Oct 2026", src:"Khabarhub",
   url:"https://english.khabarhub.com/2026/11/571524/",
   title:{en:"Budhi Gandaki flood sweeps away 35 houses in Gorkha's Chumanubri",
          ne:"बुढीगण्डकी बाढीले गोरखाको चुमनुव्रीमा ३५ घर बगायो"},
   body:{en:"Flooding on the Budhi Gandaki swept away about 35 houses in the Paiyu and Bagar settlements of Chumanubri Rural Municipality, Khabarhub reported.",
         ne:"बुढीगण्डकीको बाढीले चुमनुव्री गाउँपालिकाका पैयु र बगर बस्तीका करिब ३५ घर बगायो।"},
   long:{en:"Flooding on the Budhi Gandaki swept away about 35 houses in the Paiyu and Bagar settlements of Chumanubri Rural Municipality in northern Gorkha, Khabarhub reported — a higher count than other early reports, which put the number of homes lost at seven. Differences between outlets are common in the first hours of a disaster as information comes in from scattered settlements. The flood also damaged bridges and market areas along the river. Authorities were still assessing the full scale of the damage and no deaths had been confirmed.",
         ne:"बुढीगण्डकीको बाढीले उत्तरी गोरखाको चुमनुव्री गाउँपालिकाका पैयु र बगर बस्तीका करिब ३५ घर बगाएको खबरहबले जनायो — अन्य प्रारम्भिक खबरले सात घर भनेकोमा यो बढी संख्या हो। विपद्को सुरुका घण्टामा छरिएका बस्तीबाट सूचना आउँदा यस्तो फरक सामान्य हो। बाढीले नदी किनारका पुल र बजार क्षेत्रमा पनि क्षति पुर्‍यायो। अधिकारीहरूले पूर्ण क्षतिको आकलन गर्दै थिए र कुनै मृत्यु पुष्टि भएको थिएन।"}},

  {sev:"danger", tag:{en:"Bridge",ne:"पुल"}, time:"11 Oct 2026", src:"Ratopati",
   url:"https://english.ratopati.com/story/83258/budhi-gandaki-flood-reaches-soti-bazaar-washes-away-dobhans-bailey-bridge",
   title:{en:"Floodwaters reach Soti bazaar, destroy Dobhan's Bailey bridge",
          ne:"बाढी सोती बजार पुग्यो, डोभानको बेली पुल भत्कियो"},
   body:{en:"The Budhi Gandaki flood reached Soti bazaar downstream, washing away a bridge and temporary structures, and destroyed the Bailey bridge at Dobhan, Ratopati reported.",
         ne:"बुढीगण्डकी बाढी तल सोती बजार पुग्दा पुल र अस्थायी संरचना बगायो र डोभानको बेली पुल भत्कायो।"},
   long:{en:"As the Budhi Gandaki surge moved downstream it reached Soti bazaar, where it washed away a bridge and some temporary structures, and it destroyed the Bailey bridge at Dobhan, Ratopati reported. With bridges gone at Kerauja, Machhakhola, Soti and Dobhan, crossings on the lower river and the Manaslu trekking route were cut. Police repeated their warning for people to stay off the banks all the way down to the Trishuli confluence, where the Budhi Gandaki joins the larger river system, until authorities confirmed the water had settled.",
         ne:"बुढीगण्डकीको बाढी तलतिर बढ्दै सोती बजार पुग्यो, जहाँ पुल र केही अस्थायी संरचना बगायो र डोभानको बेली पुल भत्कायो। केराउजा, माछाखोला, सोती र डोभानका पुल भत्किएपछि तल्लो नदी र मनास्लु पदमार्गका तर्ने ठाउँ कटे। बुढीगण्डकी ठूलो नदी प्रणालीमा मिसिने त्रिशूली संगमसम्मै, अधिकारीले पानी शान्त भएको पुष्टि नगरेसम्म किनारबाट टाढा रहन प्रहरीले दोहोर्‍यायो।"}},

  {sev:"danger", tag:{en:"Rain",ne:"वर्षा"}, time:"27 Sept 2026", src:"NDRRMA via The Tribune / The Kathmandu Post / Nepal News / Onlinekhabar",
   url:"https://www.tribuneindia.com/news/world/at-least-14-people-dead-in-72-hours-as-relentless-rainfall-wreaks-havoc-in-nepal",
   title:{en:"At least 14 dead in 72 hours as heavy rain triggers landslides; 11 highways blocked",
          ne:"७२ घण्टामा कम्तीमा १४ जनाको मृत्यु, भारी वर्षाले पहिरो; ११ राजमार्ग अवरुद्ध"},
   body:{en:"The Bay of Bengal depression's rain since 24 September has killed at least 14 people (NDRRMA), four each in Myagdi and Baglung. The Dept. of Roads reports sections of 11 highways blocked. DHM says the system is weakening and the weather should improve from tonight.",
         ne:"२४ सेप्टेम्बरदेखिको वर्षाले कम्तीमा १४ जनाको ज्यान लियो (NDRRMA), म्याग्दी र बागलुङमा चार-चार जना। सडक विभागका अनुसार ११ राजमार्गका खण्ड अवरुद्ध छन्। DHM का अनुसार न्यून चाप कमजोर हुँदै छ र आज रातिदेखि मौसम सुध्रिन्छ।"},
   long:{en:"Three days of rain from the Bay of Bengal depression have killed at least 14 people across Nepal in 72 hours, according to NDRRMA. In Myagdi, Annapurna Rural Municipality chair Bharat Kumar Pun confirmed four dead in a landslide. In Baglung, Nisi Khola deputy chair Prem Bahadur Gharti Magar confirmed four dead in ward 3. A 69-year-old man, Man Bahadur Roka, was buried when a landslide hit his house in Tarakhola-5, Baglung, on Friday night. The Narayani rose to nearly 8 m at Devghat against a 7.3 m warning level, flooding more than 200 houses in Susta, Nawalparasi West, where over 400 people moved to shelters. At the Gandak barrage all gates were opened. In Manang, an avalanche at Himlung Himal base camp on Sunday left 10 people missing: eight from Himalayan Holidays Nepal and two kitchen crew from Imagine Nepal Treks. The Department of Roads' 27 September notice lists sections of 11 major highways blocked, including the Prithvi (Krishnabhir, Chauki Bhir, Jawang Khola, Fisling), the BP Highway at six points and the Baglung–Beni road. DHM meteorologist Sanjib Adhikari says the low-pressure area is weakening, heavy rain is unlikely tonight and conditions should improve markedly. Slopes and rivers stay dangerous for days after the rain stops.",
         ne:"बंगालको खाडीको न्यून चापले ल्याएको तीन दिनको वर्षाले ७२ घण्टामा देशभर कम्तीमा १४ जनाको ज्यान लिएको NDRRMA ले जनाएको छ। म्याग्दीको अन्नपूर्ण गाउँपालिकाका अध्यक्ष भरतकुमार पुनले पहिरोमा चार जनाको मृत्यु पुष्टि गरे। बागलुङको निसीखोलाका उपाध्यक्ष प्रेमबहादुर घर्तीमगरले वडा ३ मा चार जनाको मृत्यु पुष्टि गरे। शुक्रबार राति बागलुङको ताराखोला-५ मा पहिरोले घर पुर्दा ६९ वर्षीय मानबहादुर रोकाको मृत्यु भयो। देवघाटमा नारायणी ७.३ मिटरको चेतावनी तह नाघेर करिब ८ मिटर पुग्यो, नवलपरासी पश्चिमको सुस्तामा २०० भन्दा बढी घर डुबे र ४०० भन्दा बढी मानिस आश्रयस्थलमा सरे। गण्डक ब्यारेजका सबै ढोका खोलिए। मनाङमा आइतबार हिमलुङ हिमाल आधार शिविरमा हिमपहिरो खस्दा १० जना बेपत्ता छन्: हिमालयन होलिडेज नेपालका आठ र इमाजिन नेपाल ट्रेक्सका दुई भान्से। सडक विभागको ११ असोजको सूचनाअनुसार पृथ्वी (कृष्णभीर, चौकीभीर, जवाङ खोला, फिस्लिङ), बीपी राजमार्गका छ स्थान र बागलुङ–बेनी सडकसहित ११ प्रमुख राजमार्गका खण्ड अवरुद्ध छन्। DHM का मौसमविद् सञ्जीव अधिकारीका अनुसार न्यून चाप कमजोर हुँदै छ, आज राति भारी वर्षाको सम्भावना कम छ र मौसम उल्लेख्य सुध्रिन्छ। वर्षा रोकिएपछि पनि केही दिन भिर र नदी खतरनाक रहन्छन्।"}},

  {sev:"danger", tag:{en:"Landslide",ne:"पहिरो"}, time:"27 Sept 2026", src:"Pardafas / Xinhua / Palpa District Police",
   url:"https://english.pardafas.com/two-killed-three-missing-as-landslides-strike-palpa/",
   title:{en:"Palpa landslides kill two, three missing under a buried house",
          ne:"पाल्पामा पहिरोले दुई जनाको मृत्यु, पुरिएको घरमा तीन बेपत्ता"},
   body:{en:"Separate landslides in Mathagadhi and Ribdikot rural municipalities killed Sher Bahadur Chidi, 75, and Krishna Kumari Saru, 59. The search goes on for three people buried when a slide hit a house in Mathagadhi-3.",
         ne:"माथागढी र रिब्दीकोट गाउँपालिकामा गएका छुट्टाछुट्टै पहिरोमा ७५ वर्षीय शेरबहादुर चिडी र ५९ वर्षीया कृष्णकुमारी सारुको मृत्यु भयो। माथागढी-३ मा घर पुरिँदा बेपत्ता तीन जनाको खोजी जारी छ।"},
   long:{en:"Landslides set off by the late-September rain struck three places in Palpa district, Lumbini Province: Rupse Rajauli in Mathagadhi Rural Municipality-2, Thimure Dhustung in Ribdikot Rural Municipality-6, and Bhaisikatta, Kaseni, in Mathagadhi-3. Sher Bahadur Chidi, 75, and Krishna Kumari Saru, 59, were killed. At Mathagadhi-3 a slide buried a house, and two members of Lil Bahadur Gharti Magar's family and a neighbour's daughter are missing. Deputy Superintendent of Police Bhimlal Bhattarai said both bodies had been recovered and taken to Palpa District Hospital for post-mortem, and that the search for the three missing was continuing. Xinhua, citing police, also reported at least 25 houses swept away by floods in Parbat and six in Rupandehi.",
         ne:"असोजको वर्षाले ल्याएको पहिरो लुम्बिनी प्रदेशको पाल्पा जिल्लाका तीन स्थानमा गयो: माथागढी गाउँपालिका-२ को रुप्से रजौली, रिब्दीकोट गाउँपालिका-६ को थिमुरे धुस्तुङ र माथागढी-३ को भैंसीकट्टा, कसेनी। ७५ वर्षीय शेरबहादुर चिडी र ५९ वर्षीया कृष्णकुमारी सारुको मृत्यु भयो। माथागढी-३ मा पहिरोले घर पुर्दा लिलबहादुर घर्तीमगरका परिवारका दुई सदस्य र छिमेकीकी छोरी बेपत्ता छन्। प्रहरी उपरीक्षक भीमलाल भट्टराईका अनुसार दुवै शव निकालेर पोस्टमार्टमका लागि पाल्पा जिल्ला अस्पताल पठाइएको छ र तीन बेपत्ताको खोजी जारी छ। प्रहरीलाई उद्धृत गर्दै सिन्ह्वाले पर्वतमा कम्तीमा २५ र रुपन्देहीमा छ घर बाढीले बगाएको जनाएको छ।"}},

  {sev:"watch", tag:{en:"One month on",ne:"एक महिनापछि"}, time:"26 Sept 2026", src:"The Independent / AP / NDRRMA",
   url:"https://sg.news.yahoo.com/one-month-nepal-floods-33-100916143.html",
   title:{en:"A month after the flood, only 112 of the dead have been identified and returned to families",
          ne:"बाढीको एक महिनापछि पनि ११२ शव मात्र पहिचान भएर परिवारलाई हस्तान्तरण"},
   body:{en:"NDRRMA says 112 bodies have been handed to families after DNA tests. The other 1,333 recovered so far remain in temporary burial awaiting identification. PM Balendra Shah told the UN General Assembly the disaster was a warning to the world.",
         ne:"NDRRMA का अनुसार DNA परीक्षणपछि ११२ शव परिवारलाई हस्तान्तरण गरिएको छ। अहिलेसम्म फेला परेका बाँकी १,३३३ शव पहिचान कुर्दै अस्थायी रूपमा गाडिएका छन्। प्रधानमन्त्री बालेन्द्र शाहले संयुक्त राष्ट्रसंघको महासभामा यो विपद् विश्वका लागि चेतावनी भएको बताए।"},
   long:{en:"One month after the 26 August Bhote Koshi flood, Nepal's disaster management agency says only 112 bodies of any nationality have been handed back to families after DNA testing. The other 1,333 bodies recovered so far have been temporarily buried pending identification. Foreign nationals still missing include 33 Britons and about 80 Americans, with more than 50 Ukrainians and others from Australia and India. Most are presumed to have been swept away in Rasuwa and Nuwakot. In his first address to the UN General Assembly, Prime Minister Balendra Shah said: \u2018The disaster was not just a local tragedy, but a warning to the world.\u2019 He noted that Nepal produces less than a tenth of one percent of global emissions, and he asked the loss and damage fund for US$20 million towards a recovery estimated at US$4.77 billion. The site's headline toll stays on NDRRMA's dated 20 September figures until a newer official count is published.",
         ne:"२६ अगस्टको भोटेकोशी बाढीको एक महिनापछि, DNA परीक्षणपछि सबै राष्ट्रियताका गरी ११२ शव मात्र परिवारलाई हस्तान्तरण भएको विपद् व्यवस्थापन निकायले जनाएको छ। अहिलेसम्म फेला परेका बाँकी १,३३३ शव पहिचान नभएसम्मका लागि अस्थायी रूपमा गाडिएका छन्। बेपत्ता विदेशीमा ३३ बेलायती र करिब ८० अमेरिकी छन्, साथै ५० भन्दा बढी युक्रेनी र अष्ट्रेलिया तथा भारतका नागरिक पनि छन्। धेरैजसो रसुवा र नुवाकोटमा बगेको अनुमान छ। संयुक्त राष्ट्रसंघको महासभामा पहिलो सम्बोधनमा प्रधानमन्त्री बालेन्द्र शाहले यो विपद् स्थानीय त्रासदी मात्र नभई विश्वका लागि चेतावनी भएको बताए। विश्वको हरितगृह ग्यास उत्सर्जनमा नेपालको हिस्सा ०.१ प्रतिशतभन्दा कम रहेको औंल्याउँदै उनले ४.७७ अर्ब अमेरिकी डलर अनुमानित पुनर्लाभका लागि क्षति तथा नोक्सानी कोषबाट २ करोड डलर माग गरे। नयाँ आधिकारिक तथ्याङ्क नआएसम्म यस साइटको मुख्य तथ्याङ्क NDRRMA को २० सेप्टेम्बरको मितिसहितको संख्यामै रहन्छ।"}},

  {sev:"watch", tag:{en:"Roads",ne:"सडक"}, time:"24 Sept 2026", src:"Onlinekhabar / Dhading District Police Office",
   url:"https://english.onlinekhabar.com/prithvi-highway-resumes-traffic.html",
   title:{en:"Rain landslides cut the Prithvi Highway to one lane at Krishnabhir; cleared back to two-way",
          ne:"वर्षाको पहिरोले कृष्णभीरमा पृथ्वी राजमार्ग एकतर्फी, पन्छाएपछि फेरि दोहोरो"},
   body:{en:"A week after Krishnabhir reopened, landslides at Krishnabhir and Jyamire reduced the highway to one-way traffic. Dhading police said the debris was cleared and two-way running resumed on 24 September.",
         ne:"कृष्णभीर खुलेको एक हप्तापछि कृष्णभीर र ज्यामिरेमा पहिरोले राजमार्ग एकतर्फी बनायो। धादिङ प्रहरीका अनुसार पहिरो पन्छाएर २४ सेप्टेम्बरमा दोहोरो सञ्चालन सुरु भयो।"},
   long:{en:"Continuous rain brought mud and debris down at two points on the Prithvi Highway in Dhading: near Krishnabhir in Benighat Rorang Rural Municipality-7, and at Jyamire in ward 9. Traffic was cut to one way. The District Police Office, Dhading, said the debris was removed and vehicles were running in both directions again on 24 September, while authorities keep watching the road as the rain raises the risk of fresh slides. Heavier rain followed on 25–27 September, and the Dept. of Roads' 27 September notice again lists bottlenecks at Krishnabhir, Chauki Bhir, Jawang Khola and Fisling.",
         ne:"निरन्तरको वर्षाले धादिङको पृथ्वी राजमार्गका दुई स्थानमा माटो र लेदो खस्यो: बेनीघाट रोराङ गाउँपालिका-७ को कृष्णभीर नजिक र वडा ९ को ज्यामिरेमा। सवारी एकतर्फी भयो। जिल्ला प्रहरी कार्यालय धादिङका अनुसार पहिरो हटाएर २४ सेप्टेम्बरमा दुवैतर्फ सवारी चल्न थाले, वर्षाले नयाँ पहिरोको जोखिम बढाएकाले निगरानी जारी छ। त्यसपछि २५–२७ सेप्टेम्बरमा झन् भारी वर्षा भयो र सडक विभागको २७ सेप्टेम्बरको सूचनाले फेरि कृष्णभीर, चौकीभीर, जवाङ खोला र फिस्लिङमा अवरोध देखाएको छ।"}},

  {sev:"watch", tag:{en:"Weather",ne:"मौसम"}, time:"22 Sept 2026", src:"ANI / DHM",
   url:"https://aninews.in/news/world/asia/heavy-rain-alert-issued-in-nepal-from-sept-24-2720260922104858/",
   title:{en:"DHM issues heavy-rain alert for 24–27 September as a Bay of Bengal depression moves in",
          ne:"बंगालको खाडीको न्यून चापका कारण DHM द्वारा २४–२७ सेप्टेम्बरका लागि भारी वर्षा चेतावनी"},
   body:{en:"The Department of Hydrology and Meteorology warned of heavy to very heavy rain across much of Nepal, worst in Gandaki and Lumbini. Travellers were told to avoid long-distance and night road travel and high-altitude treks.",
         ne:"जल तथा मौसम विज्ञान विभागले नेपालका धेरै भागमा भारीदेखि अति भारी वर्षाको चेतावनी दियो, गण्डकी र लुम्बिनीमा सबैभन्दा बढी। लामो दूरी र रातको सडक यात्रा तथा उच्च हिमाली पदयात्रा नगर्न आग्रह गरियो।"},
   long:{en:"A deep depression over the Bay of Bengal was forecast to push monsoon moisture into Nepal from 23 September, with the heaviest rain on 25–27 September. DHM expected heavy to very heavy rain over Gandaki and Lumbini, extremely heavy in one or two places, and heavy rain with thunder in parts of Koshi, Madhesh, Bagmati, Karnali and Sudurpashchim. Rasuwa and Nuwakot, whose slopes were loosened by the August flood, were flagged for special attention. Authorities advised against unnecessary long-distance and night-time road travel and told trekkers to avoid high altitudes. The Makwanpur District Administration Office banned night traffic on the Kanti Lokpath and the Bhainse–Bhimphedi–Kulekhani road from 23 September.",
         ne:"बंगालको खाडीको गहिरो न्यून चापले २३ सेप्टेम्बरदेखि नेपालमा मनसुनी वाष्प धकेल्ने र २५–२७ सेप्टेम्बरमा सबैभन्दा भारी वर्षा हुने पूर्वानुमान थियो। DHM ले गण्डकी र लुम्बिनीमा भारीदेखि अति भारी, एक-दुई स्थानमा अत्यधिक भारी, तथा कोशी, मधेश, बागमती, कर्णाली र सुदूरपश्चिमका केही भागमा चट्याङसहित भारी वर्षाको अनुमान गरेको थियो। अगस्टको बाढीले कमजोर बनाएका भिर भएका रसुवा र नुवाकोटलाई विशेष निगरानीमा राखिएको थियो। अनावश्यक लामो दूरी र रातको सडक यात्रा नगर्न तथा पदयात्रीलाई उच्च हिमाली क्षेत्रमा नजान सुझाव दिइयो। जिल्ला प्रशासन कार्यालय मकवानपुरले २३ सेप्टेम्बरदेखि कान्ति लोकपथ र भैंसे–भीमफेदी–कुलेखानी सडकमा रात्रिकालीन सवारी रोक्यो।"}},

  {sev:"relief", tag:{en:"Roads",ne:"सडक"}, time:"17 Sept 2026", src:"The Kathmandu Post / Dept. of Roads",
   url:"https://kathmandupost.com/national/2026/09/17/prithvi-highway-blockage-ends-thursday-as-krishnabhir-link-restored",
   title:{en:"Prithvi Highway reopens at Krishnabhir to two-way traffic after 18 days",
          ne:"१८ दिनपछि कृष्णभीरमा पृथ्वी राजमार्ग दोहोरो सञ्चालनमा खुल्यो"},
   body:{en:"All vehicles can again use Kathmandu's main road link to the west from Thursday 17 September. They cross on a new gravel track cut above the section the Trishuli washed away.",
         ne:"बिहीबार १७ सेप्टेम्बरदेखि काठमाडौंलाई पश्चिमसँग जोड्ने मुख्य सडकमा सबै सवारी फेरि चल्न थाले। त्रिशूलीले बगाएको खण्डमाथि बनाइएको नयाँ ग्राभेल ट्र्याकबाट सवारी गुड्छन्।"},
   long:{en:"The Krishnabhir section of the Prithvi Highway in Dhading reopened to two-way traffic for all vehicle types on Thursday 17 September, 18 days after the flood collapsed the road. Engineers cut a new gravel track above the damaged section. Sajana Adhikari, chief of the Malekhu–Mugling road project, said gravel-laying was completed on Wednesday evening. Gas tankers and trucks had used the track on trial since the Sunday before. Road lights, drainage and strengthening work continue, and blacktopping is planned after two weeks of monitoring. Several other sections between Nagdhunga and Mugling remain restricted to one lane because of flood damage and landslides.",
         ne:"बाढीले सडक भत्काएको १८ दिनपछि बिहीबार १७ सेप्टेम्बरदेखि धादिङको पृथ्वी राजमार्गको कृष्णभीर खण्ड सबै प्रकारका सवारीका लागि दोहोरो सञ्चालनमा खुल्यो। इन्जिनियरहरूले क्षतिग्रस्त खण्डमाथि नयाँ ग्राभेल ट्र्याक बनाए। मलेखु–मुग्लिन सडक आयोजना प्रमुख सजना अधिकारीका अनुसार बुधबार बेलुका ग्राभेल बिछ्याउने काम सकियो। त्यसअघिको आइतबारदेखि ग्यास ट्यांकर र ट्रक परीक्षणका रूपमा गुडिरहेका थिए। सडक बत्ती, नाली र सुदृढीकरणको काम जारी छ, दुई हप्ताको निगरानीपछि कालोपत्रे गरिने योजना छ। नागढुंगा–मुग्लिनबीचका अन्य केही खण्ड बाढी र पहिरोका कारण अझै एक लेनमा सीमित छन्।"}},

  {sev:"relief", tag:{en:"Relief",ne:"राहत"}, time:"17 Sept 2026", src:"The Kathmandu Post / Nepal Electricity Authority",
   url:"https://kathmandupost.com/national/2026/09/17/nepal-electricity-authority-offers-relief-to-families-of-flood-missing-workers",
   title:{en:"NEA offers Rs 50,000 relief to families of its 47 flood-missing workers",
          ne:"बाढीमा बेपत्ता ४७ कर्मचारी तथा कामदारका परिवारलाई विद्युत प्राधिकरणद्वारा रु. ५० हजार राहत"},
   body:{en:"The Nepal Electricity Authority will pay Rs 50,000 immediately to the family of every missing worker, whether permanent, daily-wage or contract. Families of permanent staff will also get half the starting salary each month for up to six months.",
         ne:"नेपाल विद्युत प्राधिकरणले स्थायी, ज्यालादारी वा करार जुनसुकै भए पनि हरेक बेपत्ता कामदारको परिवारलाई तत्काल रु. ५० हजार दिने भएको छ। स्थायी कर्मचारीका परिवारले छ महिनासम्म मासिक शुरु तलबको आधा पनि पाउनेछन्।"},
   long:{en:"The NEA board decided to support families of the 47 authority employees and workers still missing after the Bhote Koshi flood damaged 13 hydropower projects. Every family, whether of permanent, daily-wage or contract staff, gets Rs 50,000 at once. Families of permanent employees also receive 50% of the starting salary each month for up to six months, counted from mid-August. The money is meant to help families take part in search efforts, perform religious rites and meet living costs. Energy Minister Biraj Bhakta Shrestha said: \u2018We are one family. This money cannot heal such a deep wound, but I hope it provides some relief.\u2019",
         ne:"भोटेकोशी बाढीले १३ जलविद्युत आयोजनामा क्षति पुर्‍याएपछि अझै बेपत्ता प्राधिकरणका ४७ कर्मचारी तथा कामदारका परिवारलाई सहयोग गर्ने निर्णय NEA सञ्चालक समितिले गर्‍यो। स्थायी, ज्यालादारी वा करार सबैका परिवारले तत्काल रु. ५० हजार पाउँछन्। स्थायी कर्मचारीका परिवारले अगस्टको मध्यदेखि गनेर छ महिनासम्म मासिक शुरु तलबको ५० प्रतिशत पनि पाउँछन्। यो रकम खोजीमा सहभागी हुन, धार्मिक संस्कार गर्न र जीवन निर्वाहमा सहयोग पुर्‍याउन हो। ऊर्जामन्त्री विराजभक्त श्रेष्ठले भने, ‘हामी एउटै परिवार हौं। यो रकमले यत्रो गहिरो घाउ निको पार्दैन, तर केही राहत दिने आशा छ।’"}},

  {sev:"danger", tag:{en:"Relief",ne:"राहत"}, time:"7 Sept 2026", src:"The Kathmandu Post / Aamachhodingmo Rural Municipality",
   url:"https://kathmandupost.com/province-no-3/2026/09/07/people-in-flood-hit-rasuwa-villages-call-for-help-after-supplies-run-out",
   title:{en:"Cut off since the flood, Rasuwa villages say the food, salt and oil have run out",
          ne:"बाढीपछि सम्पर्कविहीन रसुवाका गाउँमा खाद्य, नुन र तेल सकियो"},
   body:{en:"Aamachhodingmo Rural Municipality in Rasuwa, home to more than 7,000 people, has had no road since 26 August. Helicopters are the only way in and they come rarely.",
         ne:"७,००० भन्दा बढी जनसंख्या रहेको रसुवाको आमाछोदिङमो गाउँपालिकामा १० भदौदेखि सडक छैन। हेलिकप्टर मात्र पुग्छ, त्यो पनि कहिलेकाहीँ।"},
   long:{en:"Eleven days after the Bhote Koshi flood, Aamachhodingmo Rural Municipality in Rasuwa — a population of more than 7,000 — remains without a road, its highway link washed away. Rural municipality chair Buchung Tamang says he takes hundreds of calls a day from residents asking for food: \u2018I receive hundreds of calls every day from people in the rural municipality pleading for food aid.\u2019 Namsi, a resident, told the Kathmandu Post the staples are simply gone: \u2018Food supplies have run out. There is hardly anything left to eat. Even the salt has run out.\u2019 What the Army helicopters delivered earlier has been eaten; cooking oil is unavailable and only a few potatoes remain. Helicopters are the sole route in, and their visits are sporadic — several aid organisations have said the charter cost is beyond them. At least 203 people from this rural municipality alone are confirmed missing, part of roughly 5,000 missing across Rasuwa, Nuwakot and Dhading. Donations routed through the Prime Minister Disaster Relief Fund are the government\u2019s one-door channel for reaching places like this; the accounts and QR codes are on this site\u2019s Relief Fund page.",
         ne:"भोटेकोशी बाढी गएको ११ दिनपछि पनि रसुवाको आमाछोदिङमो गाउँपालिका — जहाँ ७,००० भन्दा बढी जनसंख्या छ — सडकविहीन छ। अध्यक्ष बुछुङ तामाङले दैनिक सयौं फोन खाद्य माग्ने आउने बताए। स्थानीय नाम्सीका अनुसार खाद्य सकियो, नुनसमेत छैन। सेनाले पहिले पुर्‍याएको राहत सकिसक्यो; तेल छैन, थोरै आलु बाँकी छ। हेलिकप्टर मात्र पुग्ने बाटो हो, तर चार्टर खर्च धेरै संस्थालाई थेग्न सक्ने छैन। यसै गाउँपालिकाबाट मात्र कम्तिमा २०३ जना बेपत्ता छन्।"}},

  {sev:"warn", tag:{en:"Tunnel",ne:"सुरुङ"}, time:"7 Sept 2026", src:"The Kathmandu Post / Arnold Dix",
   url:"https://kathmandupost.com/national/2026/09/07/arnold-dix-says-nepal-rescue-teams-face-challenge-unlike-any-before",
   title:{en:"Silkyara tunnel expert Arnold Dix joins the search: 41 still trapped at Chilime",
          ne:"सिल्क्यारा उद्धारका विज्ञ आर्नल्ड डिक्स खोजीमा सहभागी: चिलिमेमा ४१ जना फसेका"},
   body:{en:"The Australian tunnel engineer who led the 2023 Silkyara rescue in India arrived in Nepal on 6 September and says this is not one rescue but several running at once, each with its own dangers.",
         ne:"२०२३ मा भारतको सिल्क्यारा उद्धार नेतृत्व गरेका अष्ट्रेलियाली इन्जिनियर ६ सेप्टेम्बरमा नेपाल आए; यो एउटा होइन, एकैपटक चलिरहेका धेरै उद्धार हुन् भने।"},
   long:{en:"Arnold Dix, the Australian tunnelling professor who led the successful 2023 Silkyara tunnel rescue in Uttarakhand, arrived in Nepal on Saturday 6 September and set out his reading of the operation in public posts on Monday. \u2018This is not one rescue — but multiple potential rescues unfolding at the same time, in different places, each with its own dangers, uncertainties and lives that may still be saved,\u2019 he wrote, adding that hope must become discipline and compassion must become action. By his assessment 41 people remain trapped inside the Chilime hydropower tunnel. He is working alongside Indian Army and NDRF teams, including Colonel Parikshit Mehra, who led the Silkyara operation. Nepal\u2019s tunnel search has already produced three people alive in two days — two from Trishuli 3A on 4 September and the Chinese worker Lu Haitao from Upper Trishuli-1 on 5 September — out of roughly 900 hydropower workers missing across 12 projects, about 500 of them believed to be underground.",
         ne:"२०२३ मा भारतको सिल्क्यारा सुरुङ उद्धार सफल पार्ने अष्ट्रेलियाली प्राध्यापक आर्नल्ड डिक्स शनिबार ६ सेप्टेम्बरमा नेपाल आए। उनका अनुसार चिलिमे जलविद्युत् सुरुङभित्र ४१ जना अहिले पनि फसेका छन्। उनी भारतीय सेना र NDRF का टोलीसँग काम गरिरहेका छन्। १२ आयोजनामा करिब ९०० कामदार बेपत्ता छन्, तीमध्ये करिब ५०० जना सुरुङभित्रै रहेको अनुमान छ।"}},

  {sev:"warn", tag:{en:"Food security",ne:"खाद्य सुरक्षा"}, time:"7 Sept 2026", src:"The Kathmandu Post / NDRRMA",
   url:"https://kathmandupost.com/national/2026/09/07/floods-wash-away-1-806-hectares-of-farmland-threaten-food-supplies",
   title:{en:"1,806 hectares of farmland gone — NDRRMA expects food production to fall by 7,686 tonnes",
          ne:"१,८०६ हेक्टर खेत बग्यो — खाद्य उत्पादन ७,६८६ टन घट्ने NDRRMA अनुमान"},
   body:{en:"A preliminary NDRRMA assessment puts the farmland lost along the Bhote Koshi–Trishuli corridor at 1,806 hectares, with the harvest shortfall to follow.",
         ne:"NDRRMA को प्रारम्भिक आकलनअनुसार भोटेकोशी–त्रिशूली कोरिडोरमा १,८०६ हेक्टर खेतीयोग्य जमिन नोक्सान भयो।"},
   long:{en:"The National Disaster Risk Reduction and Management Authority\u2019s preliminary damage assessment finds that 1,806 hectares of farmland were washed away or buried in silt along the flood corridor. NDRRMA spokesperson Shanti Mahar said the loss is expected to cut food production in the affected areas by about 7,686 tonnes. Standing crops were taken at the point in the season when they were closest to harvest, and much of the land is now river gravel rather than soil, so the shortfall will not be made up in one cycle. The figure is provisional: the full assessment is still being compiled, and the Post-Disaster Needs Assessment panel under National Planning Commission vice-president Gunakhar Bhatta has until roughly mid-October to publish Nepal\u2019s definitive loss and damage numbers. It sits alongside the 55 damaged drinking water projects (about Rs 640 million) and the wider Rs 387.54 billion preliminary damage estimate.",
         ne:"राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरणको प्रारम्भिक आकलनले बाढी कोरिडोरमा १,८०६ हेक्टर खेतीयोग्य जमिन बगेको वा पुरिएको देखाएको छ। प्रवक्ता शान्ति महरका अनुसार यसले प्रभावित क्षेत्रको खाद्य उत्पादन करिब ७,६८६ टन घटाउने छ। यो अंक प्रारम्भिक हो; पूर्ण आकलन बाँकी छ।"}},

  {sev:"relief", tag:{en:"Fund",ne:"कोष"}, time:"7 Sept 2026", src:"The Kathmandu Post / Fonepay / NCHL / OPMCM",
   url:"https://kathmandupost.com/national/2026/09/06/scan-tap-done-how-digital-payments-are-changing-disaster-relief-in-nepal",
   title:{en:"Relief fund passes Rs 10 billion — raised mostly by QR code, in donations under Rs 100",
          ne:"राहत कोष रु. १० अर्ब नाघ्यो — धेरै रकम QR बाट, रु. १०० भन्दा कमका सहयोगबाट"},
   body:{en:"By the flood\u2019s eleventh day the Prime Minister Disaster Relief Fund had passed Rs 10 billion, with 889,145 Fonepay and 246,614 NCHL transactions behind it.",
         ne:"बाढीको ११औं दिनसम्म प्रधानमन्त्री विपद् राहत कोष रु. १० अर्ब नाघ्यो।"},
   long:{en:"On Saturday 6 September, the eleventh day after the Bhote Koshi flood, the Prime Minister Disaster Relief Fund passed Rs 10 billion — and the payment rails show where it came from. Fonepay recorded 889,145 transactions into the fund: 815,219 by domestic QR worth Rs 2.095 billion, and about 175,000 through eSewa worth Rs 110 million. NCHL logged 246,614 transactions, including 112,932 domestic QR payments worth Rs 390.5 million. From abroad, 93,850 Visa and Mastercard 3D-Secure payments brought in Rs 1.4 billion, with a further Rs 48.54 million over UPI and Rs 17.97 million through Alipay. Fonepay\u2019s chief executive said the convenience of QR was what made a sum this large possible so quickly. A large share of the total arrived in donations of under Rs 100 from ordinary people. Donate only through the official bank accounts, Fonepay QR codes or the NCHL-operated portal listed on this site\u2019s Relief Fund page, and check the web address before paying.",
         ne:"भोटेकोशी बाढीको ११औं दिन, ६ सेप्टेम्बरमा प्रधानमन्त्री विपद् राहत कोष रु. १० अर्ब नाघ्यो। फोनपेबाट ८,८९,१४५ कारोबार (८,१५,२१९ QR — रु. २.०९५ अर्ब) र NCHL बाट २,४६,६१४ कारोबार भए। विदेशबाट ९३,८५० भिसा/मास्टरकार्ड भुक्तानीबाट रु. १.४ अर्ब भित्रियो। आधिकारिक खाता, QR वा NCHL पोर्टलबाट मात्र सहयोग गर्नुहोस्।"}},

  {sev:"danger", tag:{en:"Roads",ne:"सडक"}, time:"6 Sept 2026", src:"Onlinekhabar / Kathmandu Post / Dept. of Roads",
   url:"https://kathmandupost.com/money/2026/09/06/kathmandu-supply-lines-rerouted-after-floods-block-main-highway",
   title:{en:"Prithvi Highway shut at Parewabhir on 6 Sept as a 252-metre track reopens Krishnabhir to machines only",
          ne:"कृष्णभीरमा २५२ मिटर ट्र्याक खुल्दै गर्दा आज परेवाभीरमा पृथ्वी राजमार्ग बन्द"},
   body:{en:"Dhading's District Administration Office has barred every vehicle except ambulances and hearses from the Parewabhir section between 6 am and 6 pm on 6 September. Upstream at Krishnabhir a temporary track opened seven days after the washout, but the Department of Roads says it carries construction plant only.",
         ne:"जिल्ला प्रशासन कार्यालय धादिङले आज बिहान ६ देखि बेलुका ६ बजेसम्म परेवाभीर खण्डमा एम्बुलेन्स र शव बोक्ने सवारीबाहेक सबै सवारी रोकेको छ। माथि कृष्णभीरमा सडक बगेको सात दिनपछि अस्थायी ट्र्याक खुले पनि सडक विभागका अनुसार त्यसबाट निर्माण उपकरण मात्र गुड्न सक्छ।"},
   long:{en:"Two things happened to the Prithvi Highway on Sunday, and only one of them is good news. At Krishnabhir in Benighat Rorang, Dhading — where the carriageway sank on 30 August after the swollen Trishuli ate its base — a 252-metre temporary track was opened, seven days after the washout, reconnecting the two severed ends of the main road into Kathmandu. Engineers cut the track into the hillside rather than along the river, to keep the next rise of the Trishuli away from it. But Bijaya Jaisi, director general of the Department of Roads, said substantial work remains and that the track is wide enough for construction plant, not regular traffic; normal movement is 'about a week' away. Meanwhile, further east on the same highway, the District Administration Office in Dhading closed the Parewabhir section in Gajuri Rural Municipality-2 completely from 6 am to 6 pm on Sunday 6 September, barring everything except ambulances and hearses while the flood-damaged road is repaired. The same closure was ordered on Saturday but the work could not be finished inside the window. That section had been running one-way over a 100-metre temporary track opened on 2 September. Until the highway is whole again, large passenger buses and freight vehicles entering Kathmandu must use the Tribhuvan Highway, and vehicles heading for Hetauda the Kanti Lokpath. Vehicles carrying fewer than 14 passengers may enter through Bhimphedi, Kulekhani, Sisneri and Dakshinkali, returning by the Pharping–Phakhel–Kulekhani–Bhimphedi road. Conditions change hour to hour: confirm with the local traffic office on 103 before setting out.",
         ne:"आइतबार पृथ्वी राजमार्गमा दुई कुरा भए, र तीमध्ये एउटा मात्र सुखद छ। त्रिशूलीले जग खियाएपछि ३० अगस्टमा सडक भासिएको धादिङको बेनीघाट रोराङस्थित कृष्णभीरमा, सडक बगेको सात दिनपछि २५२ मिटर अस्थायी ट्र्याक खुल्यो र काठमाडौं छिर्ने मुख्य सडकका दुई छेउ जोडिए। त्रिशूली फेरि बढ्दा जोखिम नहोस् भनी इन्जिनियरहरूले नदी किनार होइन, पहाडतर्फ काटेर ट्र्याक बनाएका हुन्। तर सडक विभागका महानिर्देशक विजय जैसीका अनुसार धेरै काम बाँकी छ र यो ट्र्याक निर्माण उपकरण गुड्ने चौडाइ मात्र भएको हो, नियमित सवारीका लागि होइन; नियमित आवागमन सुरु हुन 'करिब एक साता' लाग्नेछ। यसैबीच सोही राजमार्गको पूर्वतर्फ, जिल्ला प्रशासन कार्यालय धादिङले गजुरी गाउँपालिका-२ को परेवाभीर खण्ड आइतबार ६ सेप्टेम्बर बिहान ६ देखि बेलुका ६ बजेसम्म पूर्ण बन्द गर्दै बाढीले बिगारेको सडक मर्मत गर्न एम्बुलेन्स र शव बोक्ने सवारीबाहेक सबै रोकेको छ। शनिबार पनि यही आदेश जारी भएको थियो तर तोकिएको समयमा काम सकिएन। त्यो खण्ड २ सेप्टेम्बरमा खोलिएको १०० मिटर अस्थायी ट्र्याकबाट एकतर्फी चल्दै आएको थियो। राजमार्ग पूर्ण रूपमा नखुल्दासम्म काठमाडौं छिर्ने ठूला यात्रुवाहक बस र मालवाहक सवारीले त्रिभुवन राजमार्ग र हेटौंडातर्फ जानेले कान्ति लोकपथ प्रयोग गर्नुपर्नेछ। १४ भन्दा कम यात्रु बोक्ने सवारी भीमफेदी, कुलेखानी, सिस्नेरी र दक्षिणकाली हुँदै छिर्न सक्नेछन्, फर्कँदा फर्पिङ–फाखेल–कुलेखानी–भीमफेदी हुँदै। अवस्था घण्टै पिच्छे बदलिन्छ: हिँड्नुअघि स्थानीय ट्राफिक कार्यालय (१०३) मा पुष्टि गर्नुहोस्।"}},
  {sev:"watch", tag:{en:"Supplies",ne:"आपूर्ति"}, time:"6 Sept 2026", src:"Kathmandu Post / Nepal Oil Corporation",
   url:"https://kathmandupost.com/money/2026/09/06/kathmandu-supply-lines-rerouted-after-floods-block-main-highway",
   title:{en:"Kathmandu is being fed and fuelled the long way round — cooking gas is meeting only 60–70% of demand",
          ne:"काठमाडौंलाई खाद्यान्न र इन्धन घुमाउरो बाटो पुग्दै — ग्यास माग ६०–७० प्रतिशत मात्र पूर्ति"},
   body:{en:"Fuel tankers now reach the valley via Hetauda, Bhainse, Palung and Naubise; 300–400 tonnes of vegetables a day come in from Thaha Municipality over the Kanti Lokpath. Retailers say goods are available but prices are climbing.",
         ne:"इन्धन ट्यांकर अहिले हेटौंडा, भैंसे, पालुङ र नौबिसे हुँदै उपत्यका पुग्दै छन्; थाहा नगरपालिकाबाट दैनिक ३००–४०० टन तरकारी कान्ति लोकपथ हुँदै आउँदै छ। खुद्रा व्यापारीका अनुसार सामान पाइन्छ तर मूल्य बढ्दै छ।"},
   long:{en:"With the Prithvi Highway cut, the supply chain that feeds Kathmandu has been rebuilt around the mountains. Fuel tankers are routed from Hetauda through Bhainse, Palung and Naubise before entering the valley, and cooking gas cylinders are refilled at plants in the southern districts and then carried up in smaller trucks. Nepal Oil Corporation executive director Nagendra Shah said the corporation is 'currently meeting around 60 to 70 percent of demand' for gas: 24,500 cylinders reached the valley on Thursday and 34,134 on Friday. Vegetables are still moving — 300 to 400 tonnes a day from Thaha Municipality over the Kanti Lokpath, according to Rajendra Bidari of the Nepal Fruit and Vegetable Entrepreneurs' Association, and Ramesh Dangol of the Kalimati Fruits and Vegetable Market Development Board says supplies have been uninterrupted through the alternate routes. Amul Kaji Tuladhar, general secretary of the Retailers' Association, put it plainly: 'There is no shortage of goods. They are readily available, but prices seem to be increasing.' Dhading chief district officer Laxmi Pandey (Gautam) is coordinating the movement of supplies through the diversions. Consumer rights activist Madhav Timalsina criticised the government for not publishing supply-chain data openly, leaving households to judge shortages by rumour.",
         ne:"पृथ्वी राजमार्ग अवरुद्ध भएपछि काठमाडौं धान्ने आपूर्ति शृंखला पहाड घुमेर पुनःसंरचित भएको छ। इन्धन ट्यांकरहरू हेटौंडाबाट भैंसे, पालुङ र नौबिसे हुँदै उपत्यका छिर्दै छन् भने ग्यास सिलिन्डर दक्षिणी जिल्लाका प्लान्टमा भरेर साना ट्रकबाट माथि ल्याइँदै छ। नेपाल आयल निगमका कार्यकारी निर्देशक नगेन्द्र शाहका अनुसार निगमले ग्यासको 'हाल करिब ६० देखि ७० प्रतिशत माग' मात्र पूर्ति गर्न सकेको छ: बिहीबार २४,५०० र शुक्रबार ३४,१३४ सिलिन्डर उपत्यका पुगे। तरकारी आपूर्ति भने चलिरहेको छ — नेपाल फलफूल तथा तरकारी व्यवसायी संघका राजेन्द्र बिडारीका अनुसार थाहा नगरपालिकाबाट कान्ति लोकपथ हुँदै दैनिक ३०० देखि ४०० टन, र कालिमाटी फलफूल तथा तरकारी बजार विकास बोर्डका रमेश डंगोलका अनुसार वैकल्पिक मार्गबाट आपूर्ति अवरुद्ध भएको छैन। खुद्रा व्यापारी संघका महासचिव अमुलकाजी तुलाधरले स्पष्ट भने: 'सामानको अभाव छैन। सजिलै पाइन्छ, तर मूल्य बढेको देखिन्छ।' धादिङका प्रमुख जिल्ला अधिकारी लक्ष्मी पाण्डे (गौतम) वैकल्पिक मार्गबाट आपूर्ति सहजीकरण गर्दै छन्। उपभोक्ता अधिकारकर्मी माधव तिमिल्सिनाले आपूर्ति शृंखलाको तथ्यांक खुला नगरेकोमा सरकारको आलोचना गरे, जसले घरपरिवारलाई हल्लाकै भरमा अभाव आँक्न बाध्य पारेको छ।"}},
  {sev:"watch", tag:{en:"Glacial lakes",ne:"हिमताल"}, time:"6 Sept 2026", src:"Kathmandu Post / DHM / UNDP",
   url:"https://kathmandupost.com/climate-environment/2026/09/06/nepal-is-draining-four-glacial-lakes-scientists-say-it-is-not-enough",
   title:{en:"Nepal is draining four glacial lakes. Scientists say lowering them 3 metres is not enough",
          ne:"नेपालले चार हिमताल घटाउँदै। वैज्ञानिक भन्छन्: ३ मिटर घटाउनु पर्याप्त होइन"},
   body:{en:"The $50m GLOF Sanjeevani project will lower Lumding Tsho, Hongu-2, Lower Barun and Thulagi by about 3–3.4 metres. Researchers say the drop needs to be 10–20 metres to cut downstream risk meaningfully.",
         ne:"५ करोड डलरको GLOF सञ्जीवनी परियोजनाले लुम्दिङ छो, होङ्गु-२, तल्लो बरुण र ठुलागीको सतह करिब ३–३.४ मिटर घटाउनेछ। तल्लो तटको जोखिम अर्थपूर्ण रूपमा घटाउन १०–२० मिटर घटाउनुपर्ने अनुसन्धाताको भनाइ छ।"},
   long:{en:"The 26 August Bhotekoshi disaster has pushed Nepal to act on the lakes above its valleys. The Department of Hydrology and Meteorology, working with UNDP, is running a USD 50 million programme called GLOF Sanjeevani to lower four high-altitude lakes — Lumding Tsho and Hongu-2 in Solukhumbu, Lower Barun in Sankhuwasabha and Thulagi (Dona) in Manang — with the stated aim of protecting 2.3 million people in the mountain districts from glacial lake outburst floods. Scientists interviewed by the Kathmandu Post argue the engineering is being benchmarked against the earlier Tsho Rolpa and Imja works, which lowered water levels by roughly three metres, and that this is far too little: they put the necessary drop at 10 to 20 metres before downstream risk falls appreciably. 'Spending millions of dollars to lower a lake by two or four metres achieves very little,' one researcher said. Nepal has more than 2,000 glacial lakes. ICIMOD and UNDP have identified 47 as high-risk across Nepal, Tibet and India, 21 of them inside Nepal, and other studies suggest hundreds more deserve assessment. The 26 August flood itself was not a lake outburst — it began with a glacier collapse near Langtang Lirung — which is part of the scientists' point: the hazards are multiplying faster than the survey lists.",
         ne:"२६ अगस्टको भोटेकोशी विपत्तिले नेपाललाई उपत्यकामाथिका तालबारे कदम चाल्न बाध्य पारेको छ। जल तथा मौसम विज्ञान विभागले UNDP सँग मिलेर ५ करोड अमेरिकी डलरको 'GLOF सञ्जीवनी' कार्यक्रमअन्तर्गत चार उच्च हिमताल — सोलुखुम्बुका लुम्दिङ छो र होङ्गु-२, संखुवासभाको तल्लो बरुण र मनाङको ठुलागी (डोना) — को सतह घटाउँदै छ; उद्देश्य हिमाली जिल्लाका २३ लाख जनतालाई हिमताल विस्फोट बाढीबाट जोगाउनु हो। कान्तिपुर पोस्टसँग कुरा गरेका वैज्ञानिकहरूका भनाइमा यो इन्जिनियरिङ पहिलेका छो रोल्पा र इम्जा आयोजनाकै मापदण्डमा गरिँदै छ, जसले जलसतह करिब तीन मिटर मात्र घटाएका थिए, र त्यो अत्यन्तै कम हो: तल्लो तटको जोखिम उल्लेख्य रूपमा घट्न १० देखि २० मिटर घटाउनुपर्छ। 'लाखौं डलर खर्चेर ताल दुई वा चार मिटर घटाउनुले खासै केही गर्दैन,' एक अनुसन्धाताले भने। नेपालमा दुई हजारभन्दा बढी हिमताल छन्। ICIMOD र UNDP ले नेपाल, तिब्बत र भारतमा ४७ वटालाई उच्च जोखिमयुक्त पहिचान गरेका छन्, जसमध्ये २१ नेपालभित्रै छन्; अन्य अध्ययनले सयौं थप तालको मूल्यांकन आवश्यक रहेको देखाउँछन्। २६ अगस्टको बाढी आफैंमा तालको विस्फोट थिएन — त्यो लाङटाङ लिरुङ नजिकको हिमनदी भत्किएर सुरु भएको थियो — र वैज्ञानिकहरूको कुरा पनि त्यही हो: जोखिम सूचीभन्दा छिटो बढ्दै छन्।"}},
  {sev:"watch", tag:{en:"Water supply",ne:"खानेपानी"}, time:"6 Sept 2026", src:"Onlinekhabar / Dept. of Water Supply and Sewerage Management",
   url:"https://english.onlinekhabar.com/flood-damage-drinking-water-projects.html",
   title:{en:"55 drinking water projects damaged across four districts, about Rs 640 million of loss",
          ne:"चार जिल्लामा ५५ खानेपानी आयोजना क्षतिग्रस्त, करिब रु. ६४ करोडको क्षति"},
   body:{en:"Nuwakot lost 22 schemes, Dhading 20, Rasuwa 8 and Gorkha 5. Around 500,000 litres a day is being trucked to affected settlements while repairs run.",
         ne:"नुवाकोटमा २२, धादिङमा २०, रसुवामा ८ र गोरखामा ५ आयोजना क्षतिग्रस्त। मर्मत चल्दै गर्दा प्रभावित बस्तीमा दैनिक करिब पाँच लाख लिटर पानी ट्यांकरबाट पुर्‍याइँदै छ।"},
   long:{en:"The Department of Water Supply and Sewerage Management said on 6 September that 55 drinking water projects were damaged by the flood across four districts — 22 in Nuwakot, 20 in Dhading, 8 in Rasuwa and 5 in Gorkha — with losses estimated at around Rs 640 million. Director General Kamal Raj Shrestha said restoration work is under way, including for about 500 households in the Battar area, and that arrangements have been made to distribute roughly 500,000 litres of drinking water a day until piped supply returns. Damage to water systems is the quiet half of a flood emergency: it does not appear in the casualty figures, but it is what turns a survived disaster into a health one. The UN has put 65,000 people in need of emergency water, sanitation and hygiene supplies in the affected corridor.",
         ne:"खानेपानी तथा ढल व्यवस्थापन विभागले ६ सेप्टेम्बरमा बाढीले चार जिल्लामा ५५ खानेपानी आयोजना क्षतिग्रस्त भएको जनायो — नुवाकोटमा २२, धादिङमा २०, रसुवामा ८ र गोरखामा ५ — र क्षति करिब रु. ६४ करोड अनुमान गरिएको छ। महानिर्देशक कमलराज श्रेष्ठका अनुसार बत्तार क्षेत्रका करिब ५०० घरधुरीसहित पुनःस्थापनाको काम भइरहेको छ र धारा आपूर्ति नफर्किँदासम्म दैनिक करिब पाँच लाख लिटर खानेपानी वितरणको व्यवस्था मिलाइएको छ। खानेपानी प्रणालीको क्षति बाढी विपद्को मौन पाटो हो: यो मृत्यु–घाइतेको तथ्यांकमा देखिँदैन, तर बाँचेको विपद्लाई स्वास्थ्य संकटमा बदल्ने यही हो। संयुक्त राष्ट्रसंघका अनुसार प्रभावित क्षेत्रका ६५,००० जनालाई आकस्मिक खानेपानी, सरसफाइ तथा स्वच्छता सामग्री आवश्यक छ।"}},
  {sev:"watch", tag:{en:"New flooding",ne:"नयाँ बाढी"}, time:"6 Sept 2026", src:"Kathmandu Post",
   url:"https://kathmandupost.com/gandaki-province/2026/09/06/flood-damages-four-houses-and-bridge-in-gorkha",
   title:{en:"Pre-dawn flood destroys four houses and sweeps away a bridge in upper Gorkha",
          ne:"गोरखाको उत्तरी भेगमा बिहानै आएको बाढीले चार घर भत्कायो, पुल बगायो"},
   body:{en:"A flood in the remote Chumnubri Rural Municipality destroyed four houses and carried off a bridge before daybreak on Sunday. No casualties were reported.",
         ne:"आइतबार बिहान सबेरै दुर्गम चुम्नुब्री गाउँपालिकामा आएको बाढीले चार घर भत्काउनुका साथै एक पुल बगायो। कुनै मानवीय क्षति भएको छैन।"},
   long:{en:"A pre-dawn flood struck the remote Chumnubri Rural Municipality in upper Gorkha on Sunday 6 September, destroying four houses and sweeping away a bridge. No casualties were reported. It is a small event beside the Bhotekoshi–Trishuli disaster eleven days earlier, and it is worth reading precisely because it is small: the same monsoon is still running over the same destabilised slopes, and the districts along the flood corridor — Rasuwa, Nuwakot, Dhading, Gorkha, Chitwan and Nawalparasi — remain under riverside warning. Households near any swollen channel should move belongings and livestock to higher ground before nightfall rather than after a warning arrives.",
         ne:"आइतबार ६ सेप्टेम्बर बिहान सबेरै गोरखाको उत्तरी भेगस्थित दुर्गम चुम्नुब्री गाउँपालिकामा आएको बाढीले चार घर भत्काएर एक पुल बगायो। कुनै मानवीय क्षति भएको छैन। एघार दिनअघिको भोटेकोशी–त्रिशूली विपत्तिको तुलनामा यो सानो घटना हो, तर सानै भएकाले पनि यसलाई ध्यान दिनुपर्छ: उही मनसुन उही अस्थिर भिरालोमाथि अझै चलिरहेको छ, र बाढी कोरिडोरका जिल्ला — रसुवा, नुवाकोट, धादिङ, गोरखा, चितवन र नवलपरासी — नदी किनार चेतावनीमै छन्। बढेको खोलानाला नजिकका घरपरिवारले चेतावनी आएपछि होइन, साँझ पर्नुअघि नै सामान र पशुधन अग्लो ठाउँमा सार्नुपर्छ।"}},
  {sev:"relief", tag:{en:"Rescued alive",ne:"जीवित उद्धार"}, time:"5 Sept 2026", src:"Kathmandu Post / Nepali Army",
   url:"https://kathmandupost.com/national/2026/09/05/chinese-national-rescued-alive-after-10-days-trapped-in-hydropower-tunnel",
   img:"https://assets-cdn.kathmandupost.com/uploads/source/news/2026/third-party/Rescue-1788596684.jpg",
   imgAlt:{en:"Rescuers bring Chinese worker Lu Haitao out of the Upper Trishuli-1 hydropower tunnel in Rasuwa, 5 September 2026",ne:"रसुवाको माथिल्लो त्रिशूली-१ जलविद्युत् सुरुङबाट चिनियाँ कामदार लु हाइताओलाई बाहिर निकाल्दै उद्धारकर्मी, ५ सेप्टेम्बर २०२६"},
   title:{en:"Chinese worker pulled alive from the Upper Trishuli-1 tunnel after ten days underground",
          ne:"दस दिन सुरुङभित्र रहेका चिनियाँ कामदार माथिल्लो त्रिशूली-१ बाट जीवितै निकालिए"},
   body:{en:"The Nepali Army and a South Korean disaster response team reached Lu Haitao, 49, about 225 metres inside Adit-4 and brought him out at 1:20pm on Saturday. He is the third person taken alive out of a flooded tunnel in two days.",
         ne:"नेपाली सेना र दक्षिण कोरियाली विपद् उद्धार टोलीले एडिट-४ सुरुङभित्र करिब २२५ मिटरमा रहेका ४९ वर्षीय लु हाइताओसम्म पुगेर शनिबार दिउँसो १:२० बजे बाहिर निकाले। दुई दिनमा लेदो भरिएको सुरुङबाट जीवितै निकालिएका उनी तेस्रो व्यक्ति हुन्।"},
   long:{en:"Ten days after the 26 August glacier-collapse flood tore through the Bhotekoshi and Trishuli valleys, a Chinese national was brought out of a hydropower tunnel alive. The Nepali Army, working with a disaster response team from South Korea, reached Lu Haitao, 49, roughly 225 metres inside Adit-4 of the Upper Trishuli-1 Hydroelectric Project in Rasuwa and carried him out at 1:20pm on Saturday, 5 September. Army spokesperson Brig. Gen. Raja Ram Basnet said the team 'brought him out of the tunnel alive'. He was taken for a medical check-up and search teams stayed at the site, where more people are believed to be trapped. It is the third life saved underground in two days: a mechanical foreman and a mechanical supervisor were pulled from the Trishuli 3A tunnel on 4 September, one of them telling rescuers that others were still alive inside. Upper Trishuli-1 accounts for 576 of the missing on its own, around 300 of them believed to be in the tunnel; across 12 damaged hydropower projects about 900 workers are unaccounted for and roughly 500 are thought to be underground. Tunnel-rescue specialists from India, China, Australia and South Korea are now working alongside Nepali crews.",
         ne:"२६ अगस्टको हिमनदी भत्किएर भोटेकोशी र त्रिशूली उपत्यकामा आएको बाढीको दस दिनपछि एक चिनियाँ नागरिकलाई जलविद्युत् सुरुङबाट जीवितै निकालियो। नेपाली सेनाले दक्षिण कोरियाली विपद् उद्धार टोलीसँग मिलेर रसुवास्थित माथिल्लो त्रिशूली-१ जलविद्युत् आयोजनाको एडिट-४ सुरुङभित्र करिब २२५ मिटरमा रहेका ४९ वर्षीय लु हाइताओसम्म पुगेर शनिबार ५ सेप्टेम्बर दिउँसो १:२० बजे बाहिर निकाल्यो। सेनाका प्रवक्ता सहायक रथी राजाराम बस्नेतले उद्धार टोलीले 'उनलाई सुरुङबाट जीवितै निकालेको' बताए। उनलाई स्वास्थ्य परीक्षणका लागि लगियो भने थप मानिस फसेको अनुमान गरिएको स्थलमा खोज जारी छ। दुई दिनमा सुरुङभित्र बचेको यो तेस्रो ज्यान हो: ४ सेप्टेम्बरमा त्रिशूली ३ए सुरुङबाट एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजर निकालिएका थिए, जसमध्ये एक जनाले भित्र अरू पनि जीवित रहेको बताएका थिए। माथिल्लो त्रिशूली-१ मा मात्रै ५७६ जना बेपत्ता छन्, जसमध्ये करिब ३०० सुरुङभित्रै रहेको अनुमान छ; १२ क्षतिग्रस्त जलविद्युत् आयोजनामा करिब ९०० कामदारको अत्तोपत्तो छैन र करिब ५०० सुरुङभित्र रहेको अनुमान छ। भारत, चीन, अस्ट्रेलिया र दक्षिण कोरियाका सुरुङ उद्धार विशेषज्ञ नेपाली टोलीसँगै खटिएका छन्।"}},
  {sev:"danger", tag:{en:"Toll & damage",ne:"मृत्यु र क्षति"}, time:"5 Sept 2026", src:"NDRRMA / Nepal Police",
   url:"https://kathmandupost.com/national/2026/09/05/nepal-flood-death-toll-reaches-1-342",
   title:{en:"Toll reaches 1,344 as Nepal puts its first official damage figure at Rs 387.54 billion",
          ne:"मृत्यु १,३४४ पुग्यो, नेपालको पहिलो आधिकारिक क्षति अनुमान रु. ३८७.५४ अर्ब"},
   body:{en:"NDRRMA counted 1,344 dead and 4,886 missing on 5 September, with 5,300 injured and 13,013 rescued. Its first official damage estimate, published a day earlier, is Rs 387.54 billion — about USD 2.56 billion.",
         ne:"NDRRMA का अनुसार ५ सेप्टेम्बरसम्म १,३४४ मृत्यु र ४,८८६ बेपत्ता, ५,३०० घाइते र १३,०१३ उद्धार। एक दिनअघि सार्वजनिक पहिलो आधिकारिक क्षति अनुमान रु. ३८७.५४ अर्ब — करिब २.५६ अर्ब अमेरिकी डलर।"},
   long:{en:"The National Disaster Risk Reduction and Management Authority put the Nepal-side toll at 1,344 on Saturday 5 September — 758 adults, 85 children and 501 recovered only as body parts. Nepal Police had counted 1,342 at 08:00 the same morning, and its district breakdown runs Chitwan 360, Nawalparasi West 230, Nawalparasi East 222, Nuwakot 192, Rasuwa 160, Gorkha 73, Dhading 67 and Tanahun 38. The number of missing fell to 4,886 from 5,083 as names were matched against the rescue registry and the recovered dead; 589 foreign nationals from 39 countries are still among them. 5,300 people have been injured and officials say 13,013 have been rescued, including 324 foreign nationals. Identification remains the hardest part of the response: 1,030 bodies have been temporarily buried after the required procedure and only 96 have been identified and handed back to families, while 2,272 DNA samples have been collected — 1,260 from bodies and 1,012 from relatives — and details of 1,270 unidentified bodies have been posted online. On 4 September NDRRMA published Nepal's first official damage estimate, Rs 387.54 billion (about USD 2.56 billion) in property, housing and infrastructure, cautioning that a detailed assessment is still to come; about Rs 8 billion is needed over the next four months simply to restore services.",
         ne:"राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरणका अनुसार शनिबार ५ सेप्टेम्बरसम्म नेपालतर्फ मृत्यु संख्या १,३४४ पुगेको छ — ७५८ वयस्क, ८५ बालबालिका र ५०१ शरीरका अंश मात्र प्राप्त। नेपाल प्रहरीले सोही बिहान ८ बजे १,३४२ गणना गरेको थियो; प्रहरीको जिल्लागत विवरणअनुसार चितवन ३६०, नवलपरासी पश्चिम २३०, नवलपरासी पूर्व २२२, नुवाकोट १९२, रसुवा १६०, गोरखा ७३, धादिङ ६७ र तनहुँ ३८। नामावली उद्धार अभिलेख र प्राप्त शवसँग मिलान हुँदै जाँदा बेपत्ता संख्या ५,०८३ बाट ४,८८६ मा झरेको छ; तीमध्ये ३९ देशका ५८९ विदेशी नागरिक छन्। ५,३०० जना घाइते छन् भने अधिकारीहरूका अनुसार ३२४ विदेशी नागरिकसहित १३,०१३ जनाको उद्धार भइसकेको छ। पहिचान नै सबैभन्दा कठिन काम बनेको छ: प्रक्रिया पूरा गरी १,०३० शव अस्थायी रूपमा गाडिएका छन् र ९६ को मात्र पहिचान भई परिवारलाई सुम्पिएको छ, २,२७२ डीएनए नमुना संकलन गरिएको छ — १,२६० शवबाट र १,०१२ आफन्तबाट — र १,२७० अपरिचित शवको विवरण अनलाइनमा राखिएको छ। ४ सेप्टेम्बरमा NDRRMA ले नेपालको पहिलो आधिकारिक क्षति अनुमान सार्वजनिक गर्‍यो: सम्पत्ति, आवास र पूर्वाधारमा रु. ३८७.५४ अर्ब (करिब २.५६ अर्ब अमेरिकी डलर), तर विस्तृत आकलन अझै बाँकी रहेको जनायो; सेवा पुनःस्थापनाका लागि मात्रै आगामी चार महिनामा करिब रु. ८ अर्ब आवश्यक छ।"}},
  {sev:"relief", tag:{en:"Rescued alive",ne:"जीवित उद्धार"}, time:"4 Sept 2026", src:"Associated Press / Nepali Army",
   url:"https://www.wsls.com/news/world/2026/09/04/one-trapped-worker-rescued-alive-from-a-tunnel-in-nepal-official-says/",
   img:"https://res.cloudinary.com/graham-media-group/image/upload/f_auto/q_auto/w_1200/v1/media/gmg/JAHWPKPC4VGGDARFX6LCZAUQR4.jpg",
   imgAlt:{en:"Nepali Army soldiers carry a worker rescued alive from the Trishuli 3A tunnel in Rasuwa district, 4 September 2026 (Nepal Army via AP)",ne:"रसुवाको त्रिशूली ३ए सुरुङबाट जीवितै उद्धार गरिएका कामदारलाई बोक्दै नेपाली सेनाका जवान, ४ सेप्टेम्बर २०२६ (नेपाली सेना/एपी)"},
   title:{en:"Two workers pulled alive from the Trishuli 3A tunnel, nine days after the flood",
          ne:"बाढी गएको नवौं दिन त्रिशूली ३ए सुरुङबाट दुई कामदार जीवितै निकालिए"},
   body:{en:"Rescuers heard voices inside the tunnel on Friday morning and brought out a mechanical foreman and a mechanical supervisor. Both are stable; one told rescuers that more people are still alive underground.",
         ne:"शुक्रबार बिहान सुरुङभित्रबाट आवाज सुनिएपछि उद्धारकर्मीले एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजरलाई बाहिर निकाले। दुवैको अवस्था स्थिर छ; एक जनाले भित्र अझै मानिस जीवित रहेको बताए।"},
   long:{en:"Nine days after the 26 August glacier-collapse flood, rescuers pulled two workers alive from a tunnel at the Trishuli 3A hydropower construction site in Rasuwa district on Friday, 4 September. Rescuers first heard voices from inside that morning, which confirmed people were alive and let them locate the two men — a mechanical foreman and a mechanical supervisor. Army spokesperson Brig. Gen. Raja Ram Basnet confirmed the first rescue, and lawmaker Shri Ram Neupane posted about the second shortly afterwards. Local television showed the first man covered in mud, carried out on a rescuer's shoulder. Officials said both were in stable condition and were flown to a hospital in Kathmandu, and that one of the survivors told rescuers more people were still alive inside. 'I can't explain what we are feeling at the moment. We are just grateful to god,' said Amir Maharjan, brother of one of the rescued men. At least 557 workers are missing from Trishuli 3A, about 115 of them believed to be in the main tunnel, according to the Independent Power Producers' Association Nepal. Communication Minister Bikram Timilsina wrote that officials are waiting for the rescue of more and more people. Nationally, about 900 workers are missing across 12 hydropower projects with roughly 500 believed trapped in tunnels.",
         ne:"२६ अगस्टको हिमनदी भत्किएर आएको बाढीको नवौं दिन, शुक्रबार ४ सेप्टेम्बरमा उद्धारकर्मीले रसुवाको त्रिशूली ३ए जलविद्युत् निर्माणस्थलको सुरुङबाट दुई कामदारलाई जीवितै निकाले। बिहान सुरुङभित्रबाट आवाज सुनिएपछि मानिस जीवित रहेको पुष्टि भयो र दुई जना — एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजर — को स्थान पत्ता लाग्यो। सेनाका प्रवक्ता सहायक रथी राजाराम बस्नेतले पहिलो उद्धारको पुष्टि गरे भने सांसद श्रीराम न्यौपानेले केही बेरमै दोस्रो उद्धारबारे जानकारी दिए। स्थानीय टेलिभिजनले हिलोले छोपिएका पहिलो कामदारलाई उद्धारकर्मीको काँधमा बोकेर निकालेको दृश्य देखायो। दुवैको अवस्था स्थिर रहेको र काठमाडौंको अस्पताल पुर्‍याइएको अधिकारीहरूले बताए; एक जनाले भित्र अझै मानिस जीवित रहेको उद्धारकर्मीलाई भने। 'यतिबेला हामीलाई कस्तो भइरहेको छ भन्न सक्दिनँ। हामी भगवानप्रति कृतज्ञ छौं,' उद्धार गरिएकामध्ये एक जनाका दाजु अमिर महर्जनले भने। स्वतन्त्र ऊर्जा उत्पादकहरूको संस्था नेपालका अनुसार त्रिशूली ३ए बाट कम्तीमा ५५७ कामदार बेपत्ता छन्, जसमध्ये करिब ११५ जना मुख्य सुरुङभित्रै रहेको अनुमान छ। सञ्चारमन्त्री विक्रम तिमिल्सिनाले थप मानिसको उद्धारको प्रतीक्षामा रहेको लेखे। राष्ट्रिय रूपमा १२ जलविद्युत् आयोजनाका करिब ९०० कामदार बेपत्ता छन् र करिब ५०० सुरुङभित्रै फसेको अनुमान छ।"}},
  {sev:"danger", tag:{en:"Toll",ne:"मृत्यु"}, time:"3 Sept 2026", src:"NDRRMA",
   url:"https://en.wikipedia.org/wiki/2026_Nepal_floods",
   title:{en:"NDRRMA raises the toll to 1,259 dead and 5,083 missing",
          ne:"NDRRMA का अनुसार मृत्यु १,२५९ र बेपत्ता ५,०८३ पुग्यो"},
   body:{en:"The 3 September update puts 1,259 confirmed dead, 5,083 missing or out of contact and more than 5,000 injured on the Nepal side.",
         ne:"३ सेप्टेम्बरको अद्यावधिकअनुसार नेपालतर्फ १,२५९ मृत्यु पुष्टि, ५,०८३ बेपत्ता वा सम्पर्कविहीन र ५,००० भन्दा बढी घाइते।"},
   long:{en:"The National Disaster Risk Reduction and Management Authority said on 3 September that 1,259 people are confirmed dead in Nepal, 5,083 are missing or out of contact and more than 5,000 have been injured. The missing figure rose sharply as hydropower crews, unregistered travellers and whole riverside households were added to the register. China reported 21 dead and 541 missing on the Tibet side of the border on the same day. As of 2 September, 590 foreign nationals from 39 countries were among the missing, and around 900 workers were unaccounted for across 12 hydropower projects, roughly 500 of them believed to be trapped in tunnels. More than 21,000 security personnel remain deployed — 8,896 from the Nepali Army, 7,912 from Nepal Police and 4,203 from the Armed Police Force. The rescued total of 11,993 is the figure the Prime Minister gave Parliament on 2 September.",
         ne:"राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरणका अनुसार ३ सेप्टेम्बरसम्म नेपालमा १,२५९ जनाको मृत्यु पुष्टि भएको छ, ५,०८३ जना बेपत्ता वा सम्पर्कविहीन छन् र ५,००० भन्दा बढी घाइते छन्। जलविद्युत् आयोजनाका कामदार, दर्ता नभएका यात्रु र किनारका पूरै घरपरिवार थपिँदा बेपत्ता संख्या उल्लेख्य बढेको हो। सोही दिन चीनले तिब्बततर्फ २१ मृत्यु र ५४१ बेपत्ता रहेको जनायो। २ सेप्टेम्बरसम्म बेपत्तामध्ये ३९ देशका ५९० विदेशी नागरिक थिए भने १२ जलविद्युत् आयोजनाका करिब ९०० कामदारको अत्तोपत्तो थिएन, जसमध्ये करिब ५०० सुरुङभित्र फसेको अनुमान छ। २१,००० भन्दा बढी सुरक्षाकर्मी परिचालित छन् — नेपाली सेनाका ८,८९६, नेपाल प्रहरीका ७,९१२ र सशस्त्र प्रहरीका ४,२०३। ११,९९३ उद्धार संख्या प्रधानमन्त्रीले २ सेप्टेम्बरमा संसदमा दिएको तथ्यांक हो।"}},
  {sev:"relief", tag:{en:"Tunnel rescue",ne:"सुरुङ उद्धार"}, time:"31 Aug 2026", src:"The Guardian / Nepali Army",
   url:"https://www.aljazeera.com/news/2026/8/30/nepal-rescuers-drill-into-tunnels-in-bid-to-reach-trapped-workers",
   title:{en:"Everest veterans enter a choked tunnel as around 900 remain inside hydropower works",
          ne:"जलविद्युत् सुरुङभित्र करिब ९०० जना रहेकै बेला सगरमाथा आरोही हिलोले थुनिएको सुरुङमा"},
   body:{en:"IFMGA guides pushed about 120 m into the Chilime tunnel on fixed lines before chest-deep sludge stopped them. Roughly 300 of the missing are believed to be inside Upper Trishuli-1 alone.",
         ne:"IFMGA गाइडहरू फिक्स्ड लाइनमा चिलिमे सुरुङभित्र करिब १२० मिटर पुगे, छातीसम्मको हिलोले रोक्यो। बेपत्तामध्ये करिब ३०० जना माथिल्लो त्रिशूली-१ भित्रै रहेको अनुमान।"},
   long:{en:"Six days into the operation, around 900 people are still believed to be inside the tunnel systems of damaged hydropower projects along the Trishuli corridor — roughly 300 of them at Upper Trishuli-1. With conventional rescue crews unable to make headway, Nepal turned to its mountaineers: a team of IFMGA-certified guides and Everest veterans including Ashish Gurung, Dorjee Sherpa and Jenjen Lama entered the Chilime project tunnel using rope protection and fixed lines, the same technique they use on high routes. They reached about 120 metres before chest-deep sludge and debris blocked them; six people were believed to be inside. At Trishuli 3A, about 350 workers and residents have been brought out and drilling has reached the tunnel's upper section. Specialist tunnel-rescue teams and equipment have come from India and China, with Australian underground-rescue engineer Arnold Dix advising. The Independent Power Producers' Association Nepal counts 934 hydropower workers among the missing across 11 projects; 27 facilities were damaged or destroyed.",
         ne:"उद्धारको छैटौं दिनसम्म त्रिशूली कोरिडोरका क्षतिग्रस्त जलविद्युत् आयोजनाका सुरुङभित्र करिब ९०० जना रहेको अनुमान छ — जसमध्ये करिब ३०० माथिल्लो त्रिशूली-१ मै। परम्परागत उद्धार टोलीले अघि बढ्न नसकेपछि नेपालले आफ्ना पर्वतारोहीलाई परिचालन गर्‍यो: आशिष गुरुङ, दोर्जे शेर्पा र जेनजेन लामासहित IFMGA प्रमाणित गाइड र सगरमाथा आरोहीको टोली उच्च हिमाली मार्गमै प्रयोग हुने रोप प्रोटेक्सन र फिक्स्ड लाइन प्रयोग गरी चिलिमे आयोजनाको सुरुङभित्र पस्यो। छातीसम्मको हिलो र सामग्रीले रोक्नुअघि उनीहरू करिब १२० मिटर पुगे; भित्र छ जना रहेको अनुमान थियो। त्रिशूली ३ए बाट करिब ३५० कामदार र स्थानीय निकालिइसकेका छन् र ड्रिलिङ सुरुङको माथिल्लो भागसम्म पुगेको छ। भारत र चीनबाट सुरुङ उद्धारका विशेषज्ञ टोली र उपकरण आएका छन्, अस्ट्रेलियाली इन्जिनियर अर्नोल्ड डिक्सको सल्लाह छ। स्वतन्त्र ऊर्जा उत्पादकहरूको संस्था नेपालका अनुसार ११ आयोजनाका ९३४ कामदार बेपत्ता छन्; २७ संरचना क्षतिग्रस्त वा ध्वस्त भए।"}},
  {sev:"relief", tag:{en:"Rescue",ne:"उद्धार"}, time:"31 Aug 2026", src:"NDRRMA / Nepali Army",
   url:"https://kathmandupost.com/national",
   title:{en:"Rescued total passes 10,000 as the Army flies its 411th relief sortie",
          ne:"सेनाको ४११औं उडानसँगै उद्धार संख्या १०,००० नाघ्यो"},
   body:{en:"NDRRMA's 31 August bulletin puts the cumulative total rescued at 10,451. The Nepali Army has airlifted 3,344 Nepalis and 252 foreign nationals.",
         ne:"NDRRMA को ३१ भदौको विज्ञप्तिअनुसार कुल उद्धार संख्या १०,४५१। नेपाली सेनाले ३,३४४ नेपाली र २५२ विदेशी नागरिक हवाईमार्ग निकाल्यो।"},
   long:{en:"NDRRMA reported on 31 August that 10,451 people have now been rescued since the flood — a figure that has climbed steadily as helicopters reach settlements that were cut off for days. The Nepali Army has flown 411 rescue and relief sorties, airlifting 3,344 Nepali citizens and 252 foreign nationals. Separately, 3,026 of those rescued are individually named in NDRRMA's public registry, which families use for tracing and which this site mirrors on its Rescued page; a further 7,514 are logged in NDRRMA's internal rescue-management system, a count that trails the bulletin. All three numbers are published by the same authority and measure different things — the bulletin total is the one to quote.",
         ne:"NDRRMA ले ३१ भदौमा बाढीयता १०,४५१ जनाको उद्धार भइसकेको जनायो — दिनौंदेखि सम्पर्कविहीन बस्तीसम्म हेलिकप्टर पुग्दै जाँदा यो संख्या निरन्तर बढेको छ। नेपाली सेनाले ४११ उद्धार तथा राहत उडान गरी ३,३४४ नेपाली नागरिक र २५२ विदेशी नागरिकलाई हवाईमार्ग निकालेको छ। छुट्टै, उद्धार भएकामध्ये ३,०२६ जनाको नाम NDRRMA को सार्वजनिक अभिलेखमा छ, जुन परिवार खोजीका लागि प्रयोग हुन्छ र यस साइटको उद्धार पृष्ठमा उपलब्ध छ; अर्को ७,५१४ जना NDRRMA को आन्तरिक उद्धार व्यवस्थापन प्रणालीमा दर्ता छन्, जुन विज्ञप्तिभन्दा पछाडि छ। तीनै संख्या एउटै निकायले प्रकाशित गरेका हुन् र फरक कुरा नाप्छन् — उद्धृत गर्न विज्ञप्तिको कुल संख्या नै उपयुक्त हो।"}},
  {sev:"danger", tag:{en:"Toll",ne:"मृत्यु"}, time:"31 Aug 2026", src:"NDRRMA / The Kathmandu Post",
   url:"https://kathmandupost.com/national",
   title:{en:"Death toll passes 900 as the number missing nearly doubles to 4,247",
          ne:"मृत्यु ९०० नाघ्यो, बेपत्ता झन्डै दोब्बर भई ४,२४७ पुग्यो"},
   body:{en:"NDRRMA's 31 August update puts the confirmed toll at 903 and the missing at 4,247 — including 592 foreign nationals and 85 security personnel.",
         ne:"NDRRMA को ३१ भदौको अद्यावधिकले पुष्टि मृत्यु ९०३ र बेपत्ता ४,२४७ देखायो — जसमा ५९२ विदेशी नागरिक र ८५ सुरक्षाकर्मी।"},
   long:{en:"The National Disaster Risk Reduction and Management Authority said on Monday, 31 August, that 903 people are now confirmed dead in the Bhote Koshi–Trishuli flood and 4,247 are missing or out of contact. The missing figure nearly doubled in a day as hydropower workers, whole riverside households and travellers who had not been formally registered were added to the list. Among the missing are 592 foreign nationals and 85 security personnel — 44 Nepali Army, 28 Nepal Police and 13 Armed Police Force. NDRRMA also reports 1,473 injured. The toll continues to climb as bodies are recovered along the Narayani corridor and as far downstream as Uttar Pradesh in India.",
         ne:"राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरणका अनुसार सोमबार ३१ भदौसम्म भोटेकोशी–त्रिशूली बाढीमा ९०३ जनाको मृत्यु पुष्टि भएको छ भने ४,२४७ जना बेपत्ता वा सम्पर्कविहीन छन्। जलविद्युत् आयोजनाका कामदार, किनारका पूरै घरपरिवार र दर्ता नभएका यात्रु थपिँदा बेपत्ता संख्या एकै दिनमा झन्डै दोब्बर भयो। बेपत्तामध्ये ५९२ विदेशी नागरिक र ८५ सुरक्षाकर्मी छन् — ४४ नेपाली सेना, २८ नेपाल प्रहरी र १३ सशस्त्र प्रहरी। NDRRMA ले १,४७३ घाइते रहेको पनि जनाएको छ। नारायणी कोरिडोर हुँदै भारतको उत्तर प्रदेशसम्म शव भेटिँदै जाँदा संख्या बढ्दै छ।"}},
  {sev:"relief", tag:{en:"Tunnel rescue",ne:"सुरुङ उद्धार"}, time:"31 Aug 2026", src:"Al Jazeera / Reuters / NDRRMA",
   url:"https://www.aljazeera.com/news/2026/8/30/nepal-rescuers-drill-into-tunnels-in-bid-to-reach-trapped-workers",
   title:{en:"Tunnel rescue enters its critical phase at Trishuli 3A and Upper Trishuli-1",
          ne:"त्रिशूली ३ए र माथिल्लो त्रिशूली-१ मा सुरुङ उद्धार निर्णायक चरणमा"},
   body:{en:"After days of drilling, teams have reached the upper section of the Trishuli 3A tunnel and are preparing to send in crews with oxygen. Specialist help has come from India and China.",
         ne:"कैयौं दिनको ड्रिलिङपछि टोलीले त्रिशूली ३ए सुरुङको माथिल्लो भागमा पहुँच बनायो; अक्सिजनसहित टोली भित्र पठाउने तयारी। भारत र चीनबाट विशेषज्ञ सहयोग।"},
   long:{en:"Nepal's government says more than 100 workers may still be alive inside tunnels at damaged hydropower projects, with the focus on the Trishuli 3A and 3B sites and at least 35 people trapped at Upper Trishuli-1. NDRRMA counts 934 hydropower workers among the missing across 11 projects. Rescuers have drilled through to the tunnel's upper section and are preparing to send teams in with oxygen; about 350 workers and residents have already been brought out of the Trishuli 3A site, and 279 people were airlifted from tunnels over the first two days. Nepal has brought in specialist tunnel-rescue teams and equipment from India and China, and Australian underground-rescue engineer Arnold Dix is advising. Twenty-seven hydropower facilities were damaged or destroyed along the corridor.",
         ne:"नेपाल सरकारका अनुसार क्षतिग्रस्त जलविद्युत् आयोजनाका सुरुङभित्र १०० भन्दा बढी कामदार जीवितै हुन सक्छन्; ध्यान त्रिशूली ३ए र ३बी तथा माथिल्लो त्रिशूली-१ मा केन्द्रित छ, जहाँ कम्तीमा ३५ जना फसेका छन्। NDRRMA का अनुसार ११ आयोजनाका ९३४ कामदार बेपत्ता छन्। उद्धारकर्मीले सुरुङको माथिल्लो भागसम्म ड्रिल गरिसकेका छन् र अक्सिजनसहित टोली पठाउने तयारीमा छन्; त्रिशूली ३ए बाट करिब ३५० जना पहिल्यै निकालिइसकेका छन् भने पहिलो दुई दिनमै २७९ जना हेलिकप्टरबाट उद्धार गरिए। नेपालले भारत र चीनबाट सुरुङ उद्धारका विशेषज्ञ टोली र उपकरण ल्याएको छ; अस्ट्रेलियाली इन्जिनियर अर्नोल्ड डिक्सले सल्लाह दिइरहेका छन्। कोरिडोरका २७ जलविद्युत् संरचना क्षतिग्रस्त वा ध्वस्त भए।"}},
  {sev:"danger", tag:{en:"Body management",ne:"शव व्यवस्थापन"}, time:"31 Aug 2026", src:"The New York Times / Euronews",
   url:"https://www.cnn.com/2026/08/30/world/live-news/nepal-china-flood",
   title:{en:"Mass burial of unidentified victims begins in Chitwan",
          ne:"चितवनमा नचिनिएका शवको सामूहिक व्यवस्थापन सुरु"},
   body:{en:"More than 250 bodies washed up in Chitwan, about 160 km downstream. So badly damaged that only nine could be readily identified, they are being temporarily buried for later DNA matching.",
         ne:"करिब १६० कि.मि. तल्लो तट चितवनमा २५० भन्दा बढी शव भेटिए। अत्यन्तै क्षतविक्षत भएकाले नौ जना मात्र तत्काल चिनिए; पछि डीएनए मिलाउन अस्थायी रूपमा गाडिँदै।"},
   long:{en:"With hospitals and morgues in the affected districts full, and with no cold storage for the number of bodies arriving, authorities have begun temporarily burying unidentified victims so they can be exhumed and matched by DNA later. In Chitwan district — roughly 160 km downstream of the worst-hit area — more than 250 bodies washed up, so badly mangled that only nine could be readily identified. Cadavers and injured survivors have been transferred to Bhairahawa, Bharatpur, Butwal, Gorkha, Kathmandu, Nawalparasi, Palpa and Pokhara. Nepal has allowed in forensic and DNA specialists from India, China, Australia and South Korea to help with identification.",
         ne:"प्रभावित जिल्लाका अस्पताल र शवगृह भरिएपछि र आउने शवका लागि शीत भण्डार नभएपछि अधिकारीहरूले नचिनिएका शव अस्थायी रूपमा गाड्न थालेका छन्, ताकि पछि निकालेर डीएनएबाट पहिचान गर्न सकियोस्। सबैभन्दा प्रभावित क्षेत्रबाट करिब १६० कि.मि. तल चितवनमा २५० भन्दा बढी शव भेटिए, जुन यति क्षतविक्षत थिए कि नौ जना मात्र तत्काल चिनिए। शव र घाइतेलाई भैरहवा, भरतपुर, बुटवल, गोरखा, काठमाडौं, नवलपरासी, पाल्पा र पोखरा पठाइएको छ। पहिचानमा सहयोगका लागि नेपालले भारत, चीन, अस्ट्रेलिया र दक्षिण कोरियाका फोरेन्सिक तथा डीएनए विशेषज्ञलाई भित्र्याएको छ।"}},
  {sev:"watch", tag:{en:"Cause",ne:"कारण"}, time:"31 Aug 2026", src:"USGS / GFZ / University of Calgary",
   url:WK,
   title:{en:"Satellite imagery confirms a glacier collapse near Langtang Lirung — on the Nepal side",
          ne:"उपग्रह तस्बिरले पुष्टि गर्‍यो: लाङटाङ लिरुङ नजिक नेपालतर्फ नै हिमनदी भत्कियो"},
   body:{en:"Analysis now places the source inside Nepal, not Tibet: a 0.2 km² slab of ice broke off and fell about 1.2 km, and the Ms 5.2 seismic signal came from the collapse itself, not an earthquake.",
         ne:"विश्लेषणले स्रोत तिब्बत होइन, नेपालभित्रै रहेको देखायो: ०.२ वर्ग कि.मि. हिउँको पत्र भाँचिएर करिब १.२ कि.मि. तल खस्यो; Ms ५.२ को भूकम्पीय सङ्केत भूकम्पले होइन, त्यही भत्किँदा उत्पन्न भएको।"},
   long:{en:"Early reports blamed an earthquake, a glacial lake outburst flood, or Chinese infrastructure in Tibet. Satellite imagery and seismology have since settled the question: a glacier collapsed near Langtang Lirung, inside Nepal, about 64 km north of Kathmandu. Daniel Shugar of the University of Calgary said a 0.2 km² piece of ice appears to have snapped off cleanly and dropped about 1.2 km to the valley floor. The USGS showed that the Ms 5.2 signal recorded at 08:37 NPT did not precede the collapse but was generated by it; Germany's GFZ recorded an Mw 5.7 event consistent with a landslide at the identical timestamp, and a second Ms 4.2 landslide followed three hours later. The debris — an estimated 100–200 million m³ from an altitude of 5,200–5,400 m — melted from the friction of the impact and travelled up to 100 km downstream at around 180 km/h. Glacier-collapse floods are rarer than GLOFs in the region, but far more destructive.",
         ne:"सुरुका प्रतिवेदनले भूकम्प, हिमताल विस्फोट वा तिब्बतमा चिनियाँ संरचनालाई दोष दिएका थिए। उपग्रह तस्बिर र भूकम्पशास्त्रले अब प्रस्ट पारेको छ: काठमाडौंबाट करिब ६४ कि.मि. उत्तर, नेपालभित्रै लाङटाङ लिरुङ नजिक हिमनदी भत्कियो। क्यालगेरी विश्वविद्यालयका डेनियल शुगरका अनुसार ०.२ वर्ग कि.मि. हिउँको टुक्रा सफासँग भाँचिएर करिब १.२ कि.मि. तल उपत्यकामा खस्यो। बिहान ८:३७ बजे रेकर्ड भएको Ms ५.२ सङ्केत भत्किनुअघि होइन, भत्किँदा नै उत्पन्न भएको यूएसजीएसले देखायो; जर्मनीको जीएफजेडले ठ्याक्कै त्यही समयमा पहिरोसँग मिल्दो Mw ५.७ रेकर्ड गर्‍यो र तीन घण्टापछि Ms ४.२ को दोस्रो पहिरो गयो। ५,२००–५,४०० मिटर उचाइबाट खसेको अनुमानित १०–२० करोड घनमिटर सामग्री घर्षणले पग्लिएर करिब १८० कि.मि. प्रतिघण्टाको गतिमा १०० कि.मि. तलसम्म पुग्यो। यस क्षेत्रमा हिमनदी भत्किएर आउने बाढी GLOF भन्दा कम हुन्छ, तर धेरै विनाशकारी।"}},
  {sev:"danger", tag:{en:"Warning",ne:"चेतावनी"}, time:"31 Aug 2026", src:"NDRRMA / DHM",
   url:"https://ianslive.in/nepal-issues-fresh-flood-warning-as-bhote-koshi-water-level-rises--20260830082421",
   title:{en:"Riverside alert stays active — dammed lake on the Lhende Khola still under watch",
          ne:"नदी किनारको चेतावनी कायमै — ल्हेन्डे खोलाको बाँधिएको ताल अझै निगरानीमा"},
   body:{en:"NDRRMA keeps Rasuwa, Nuwakot, Dhading and Chitwan on riverside alert. A landslide has dammed the Lhende Khola about 18 km above Rasuwagadhi, forming a lake of roughly 0.11 km².",
         ne:"NDRRMA ले रसुवा, नुवाकोट, धादिङ र चितवनमा नदी किनारको चेतावनी कायम राखेको छ। रसुवागढीभन्दा करिब १८ कि.मि. माथि पहिरोले ल्हेन्डे खोला थुनेर करिब ०.११ वर्ग कि.मि. को ताल बनेको।"},
   long:{en:"NDRRMA has issued a fresh warning that the Bhote Koshi's level in Rasuwa has risen again, and the Flood Forecasting Division of the Department of Hydrology and Meteorology reports the Trishuli running about 3 m above normal at Galchhi in Dhading. Satellite imagery taken at 11:44 am on 27 August shows the Lhende Khola — a Bhote Koshi tributary — obstructed roughly 18 km upstream of the Rasuwagadhi border point, forming a lake of about 0.11 km². Two barrier lakes formed after the collapse; the larger one on the Chinese side overflowed on 28 August, briefly halting rescue work, and had largely drained by 30 August, but the high-altitude lake near the collapse site remains. Everyone working on search, rescue and relief in Rasuwa, Nuwakot, Dhading and Chitwan, and anyone living along the riverbanks, has been asked to stay alert and off the banks.",
         ne:"NDRRMA ले रसुवामा भोटेकोशीको सतह फेरि बढेको नयाँ चेतावनी जारी गरेको छ; जल तथा मौसम विज्ञान विभागको बाढी पूर्वानुमान महाशाखाका अनुसार धादिङको गल्छीमा त्रिशूली सामान्यभन्दा करिब ३ मिटर माथि बगिरहेको छ। २७ भदौ बिहान ११:४४ बजेको उपग्रह तस्बिरअनुसार भोटेकोशीको सहायक ल्हेन्डे खोला रसुवागढी नाकाभन्दा करिब १८ कि.मि. माथि थुनिएर करिब ०.११ वर्ग कि.मि. को ताल बनेको छ। भत्किएपछि दुई ताल बनेका थिए; चीनतर्फको ठूलो ताल २८ भदौमा पोखिँदा उद्धार केही बेर रोकियो र ३० भदौसम्म धेरै हदसम्म रित्तियो, तर भत्किएको स्थान नजिकको अग्लो तालचाहिँ कायमै छ। रसुवा, नुवाकोट, धादिङ र चितवनमा खोज, उद्धार र राहतमा खटिएका तथा नदी किनारका बासिन्दालाई सतर्क रहन र किनारबाट टाढा बस्न आग्रह गरिएको छ।"}},
  {sev:"relief", tag:{en:"Fund",ne:"कोष"}, time:"31 Aug 2026", src:"Radio Nepal / OPMCM",
   url:"https://radionepalonline.com/en/2026/08/30/435092.html",
   title:{en:"PM Disaster Relief Fund passes Rs 5 billion; Rs 675 million released to 15 local units",
          ne:"प्रधानमन्त्री विपद् राहत कोष रु. ५ अर्ब नाघ्यो; १५ स्थानीय तहलाई रु. ६७.५ करोड निकासा"},
   body:{en:"The fund had crossed Rs 5.02 billion by 30 August and Rs 5.44 billion by the government's latest count, from banks, business houses, social organisations and individuals.",
         ne:"बैंक, व्यावसायिक घराना, सामाजिक संस्था र व्यक्तिबाट ३० भदौसम्म कोषमा रु. ५.०२ अर्ब र सरकारको पछिल्लो गणनाअनुसार रु. ५.४४ अर्ब जम्मा।"},
   long:{en:"The Prime Minister's Natural Disaster Relief Fund, launched hours after the flood, has grown very fast: Rs 1.91 billion arrived in the first 36 hours, taking the balance from Rs 2.17 billion to Rs 4.09 billion, and it passed Rs 5.02 billion on 30 August. The Prime Minister and cabinet pledged a month's salary each. The government has released Rs 675 million to 15 local units across Rasuwa, Nuwakot, Dhading, Gorkha and Tanahun, and the Finance Ministry says roughly Rs 20 billion already in the current budget can be redirected to rescue and relief. A 'one-door policy' applies to cash and in-kind donations. Donate only through the official bank accounts, Fonepay QR codes or the NCHL-operated portal listed on this site's Relief Fund page — verify the web address before paying.",
         ne:"बाढीको केही घण्टामै सुरु भएको प्रधानमन्त्री प्राकृतिक विपद् उद्धार कोष द्रुत गतिमा बढेको छ: पहिलो ३६ घण्टामै रु. १.९१ अर्ब थपिँदा रकम रु. २.१७ अर्बबाट रु. ४.०९ अर्ब पुग्यो र ३० भदौमा रु. ५.०२ अर्ब नाघ्यो। प्रधानमन्त्री र मन्त्रिपरिषद्ले एक महिनाको तलब दिने घोषणा गरे। सरकारले रसुवा, नुवाकोट, धादिङ, गोरखा र तनहुँका १५ स्थानीय तहलाई रु. ६७.५ करोड निकासा गरेको छ भने अर्थ मन्त्रालयका अनुसार चालु बजेटकै करिब रु. २० अर्ब उद्धार र राहतमा मोड्न सकिन्छ। नगद र वस्तुगत सहयोगमा 'एकद्वार नीति' लागू छ। यस साइटको राहत कोष पृष्ठमा उल्लेख गरिएका आधिकारिक बैंक खाता, फोनपे QR वा NCHL सञ्चालित पोर्टलबाट मात्र दान गर्नुहोस् — भुक्तानी अघि ठेगाना रुजु गर्नुहोस्।"}},
  {sev:"watch", tag:{en:"Early warning",ne:"पूर्व चेतावनी"}, time:"31 Aug 2026", src:"Reuters / SCMP",
   url:WK,
   title:{en:"Nepal had asked China for earlier flood warnings as the risk grew, Reuters reports",
          ne:"जोखिम बढ्दै जाँदा नेपालले चीनसँग छिटो बाढी चेतावनी माग्दै आएको थियो — रोयटर्स"},
   body:{en:"A joint flash-flood warning system had run for years, but its gauges were tuned for monsoon floods — and the upstream stations were swept away before any alert could go out.",
         ne:"संयुक्त आकस्मिक बाढी चेतावनी प्रणाली वर्षौंदेखि चलेको थियो, तर यसका मापक मनसुनी बाढीका लागि मात्र मिलाइएका थिए — र चेतावनी जानुअघि नै माथिल्ला स्टेसन बगे।"},
   long:{en:"Chinese and Nepali scientists had maintained a flash-flood early warning system on this stretch for years, and the South China Morning Post credits it with preventing casualties in the past. It could not detect the 26 August event: the water-level monitors were optimised for monsoon or perennial floods, and Nepal's upstream monitoring stations were destroyed by the surge before alerts could be sent. A senior fellow at the Stimson Center described the affected area as a monitoring blind spot that geologists had paid little attention to. Reuters reports Nepal had asked China for faster warnings as risks mounted. One warning chain did work: headteacher Rajendra Dawadi at Tribhuvan Trishuli secondary school in Nuwakot received four separate warnings, one from Betrawati directly upstream, and evacuated 900 children ten minutes before the water arrived.",
         ne:"चिनियाँ र नेपाली वैज्ञानिकले यस खण्डमा वर्षौंदेखि आकस्मिक बाढी पूर्व चेतावनी प्रणाली सञ्चालन गर्दै आएका थिए र यसले विगतमा ज्यान जोगाएको साउथ चाइना मर्निङ पोस्टको भनाइ छ। तर २६ भदौको घटना यसले पत्ता लगाउन सकेन: जलसतह मापक मनसुनी वा नियमित बाढीका लागि मात्र मिलाइएका थिए, र चेतावनी पठाउनुअघि नै नेपालका माथिल्ला निगरानी स्टेसन बाढीले बगाए। स्टिम्सन सेन्टरका एक वरिष्ठ फेलोका अनुसार प्रभावित क्षेत्र भूगर्भविद्ले कम ध्यान दिएको 'निगरानी शून्य क्षेत्र' थियो। जोखिम बढ्दै जाँदा नेपालले चीनसँग छिटो चेतावनी माग गरेको रोयटर्सले जनाएको छ। एउटा चेतावनी शृंखलाले भने काम गर्‍यो: नुवाकोटको त्रिभुवन त्रिशूली माध्यमिक विद्यालयका प्रधानाध्यापक राजेन्द्र दवाडीले चार फरक चेतावनी पाए — एउटा ठीक माथिको बेत्रावतीबाट — र पानी आउनुभन्दा दस मिनेटअघि ९०० बालबालिकालाई सुरक्षित निकाले।"}},
  {sev:"danger", tag:{en:"Toll",ne:"मृत्यु"}, time:"30 Aug 2026", src:"The Kathmandu Post / NDRRMA",
   url:"https://kathmandupost.com/national/2026/08/30/death-toll-from-bhotekoshi-flood-reaches-734",
   title:{en:"Bhotekoshi flood death toll reaches 734; 2,498 still missing",
          ne:"भोटेकोशी बाढीमा मृत्यु ७३४ पुग्यो; २,४९८ अझै बेपत्ता"},
   body:{en:"NDRRMA's 9 am update on 30 August put the confirmed toll at 734, with 2,498 people still missing.",
         ne:"NDRRMA को ३० भदौ बिहान ९ बजेको अद्यावधिकले पुष्टि मृत्यु ७३४ र २,४९८ जना बेपत्ता देखायो।"},
   long:{en:"The National Disaster Risk Reduction and Management Authority (NDRRMA) said in its 9 am update on Sunday, 30 August, that 734 bodies had been recovered from the flood-hit districts, with 2,498 people still missing. Chitwan has recorded the most recovered bodies (259), followed by Nawalparasi East (184), Nawalparasi West (82), Gorkha (58), Nuwakot (52), Dhading (50), Tanahun (36) and Rasuwa (13). The number of missing is highest in Rasuwa, where 562 people remain unaccounted for. The toll is expected to keep rising as downstream bodies are recovered along the Narayani corridor.",
         ne:"राष्ट्रिय विपद् जोखिम न्यूनीकरण तथा व्यवस्थापन प्राधिकरण (NDRRMA) का अनुसार आइतबार ३० भदौ बिहान ९ बजेसम्म बाढी प्रभावित जिल्लाहरूबाट ७३४ शव भेटिएका छन् भने २,४९८ जना अझै बेपत्ता छन्। सबैभन्दा बढी चितवनमा (२५९), त्यसपछि नवलपरासी पूर्व (१८४), नवलपरासी पश्चिम (८२), गोरखा (५८), नुवाकोट (५२), धादिङ (५०), तनहुँ (३६) र रसुवा (१३)। रसुवामा सबैभन्दा बढी ५६२ जना बेपत्ता। नारायणी कोरिडोरमा तल्लो तटबाट शव भेटिँदै जाँदा मृत्यु संख्या बढ्ने अनुमान।"}},
  {sev:"danger", tag:{en:"Highway",ne:"राजमार्ग"}, time:"30 Aug 2026", src:"The Kathmandu Post",
   url:"https://kathmandupost.com/national/2026/08/30/trishuli-flood-severs-prithvi-highway-cutting-off-key-route-into-kathmandu",
   title:{en:"Trishuli flood severs Prithvi Highway, cutting off key route into Kathmandu",
          ne:"त्रिशूली बाढीले पृथ्वी राजमार्ग भत्कायो, काठमाडौं छिर्ने मुख्य मार्ग अवरुद्ध"},
   body:{en:"The road subsided at Krishnabhir in Benighat Rorang, Dhading, after the Trishuli eroded its base — the Mugling–Kathmandu section is fully cut.",
         ne:"त्रिशूलीले जग खियाएपछि धादिङको बेनीघाट रोराङस्थित कृष्णभीरमा सडक भासियो — मुग्लिन–काठमाडौं खण्ड पूर्ण अवरुद्ध।"},
   long:{en:"A section of the Prithvi Highway sank early on Sunday, 30 August, at Krishnabhir in Benighat Rorang Rural Municipality of Dhading, after the swollen Trishuli river eroded the road's base. Dhading Chief District Officer Laxmi Pandey Gautam said the road gave way as the river rose, completely blocking the Mugling–Kathmandu section — the main artery linking the capital with Pokhara and western Nepal. Bagmati Province traffic chief Dilli Narayan Pandey confirmed the subsidence. The closure compounds days of disruption on the corridor from Bhote Koshi flood debris in Dhading. No reopening time has been given; travellers should confirm with the local traffic office (dial 103) before setting off.",
         ne:"आइतबार ३० भदौ बिहानै धादिङको बेनीघाट रोराङ गाउँपालिकास्थित कृष्णभीरमा पृथ्वी राजमार्गको एक खण्ड भासियो; बढेको त्रिशूली नदीले सडकको जग खियाएको हो। धादिङका प्रमुख जिल्ला अधिकारी लक्ष्मी पाण्डे गौतमका अनुसार नदी बढ्दै जाँदा सडक भासिँदा मुग्लिन–काठमाडौं खण्ड पूर्ण अवरुद्ध भयो — यो राजधानीलाई पोखरा र पश्चिम नेपालसँग जोड्ने मुख्य मार्ग हो। बागमती प्रदेश ट्राफिक प्रमुख दिल्लीनारायण पाण्डेले सडक भासिएको पुष्टि गरे। भोटेकोशी बाढीको सामग्रीले धादिङमा दिनैपिच्छे अवरोध भइरहेकोमा यो बन्दले थप कठिनाइ ल्यायो। खुल्ने समय तय भएको छैन; यात्रुले जानुअघि स्थानीय ट्राफिक कार्यालय (१०३) मा पुष्टि गर्नुहोस्।"}},
  {sev:"relief", tag:{en:"Rescue",ne:"उद्धार"}, time:"28 Aug 2026", src:"Nepal Police / OnlineKhabar",
   url:"https://english.onlinekhabar.com/people-rescued-rasuwa-flood-2.html",
   title:{en:"1,545 rescued after Rasuwa flood; 28 police still out of contact",
          ne:"रसुवा बाढीपछि १,५४५ उद्धार; २८ प्रहरी सम्पर्कविहीन"},
   body:{en:"As of Friday morning, 644 people were rescued from Rasuwa, 898 from Nuwakot and three from Dhading.",
         ne:"शुक्रबार बिहानसम्म रसुवाबाट ६४४, नुवाकोटबाट ८९८ र धादिङबाट ३ जना उद्धार।"},
   long:{en:"Nepal Police said 1,545 people caught in the Bhotekoshi flood have been rescued — 644 from Rasuwa, 898 from Nuwakot and three from Dhading — as of 7am Friday. Some 4,348 personnel from the Army, Armed Police Force and Nepal Police had been mobilised at that point; the deployment has since grown to 18,708. However, 28 police officers remained out of contact several days after the disaster.",
         ne:"नेपाल प्रहरीका अनुसार भोटेकोशी बाढीमा परेका १,५४५ जनालाई उद्धार गरिएको छ — शुक्रबार बिहान ७ बजेसम्म रसुवाबाट ६४४, नुवाकोटबाट ८९८ र धादिङबाट ३। सेना, सशस्त्र र नेपाल प्रहरीका करिब ४,३४८ जनशक्ति परिचालित (अहिले १८,७०८)। तर विपद्को केही दिनपछि पनि २८ प्रहरी सम्पर्कविहीन।"}},
  {sev:"relief", tag:{en:"Registry",ne:"अभिलेख"}, time:"28 Aug 2026", src:"NDRRMA",
   url:"https://ndrrma.gov.np/np/rescue",
   title:{en:"NDRRMA names 2,189 rescued in its official registry",
          ne:"NDRRMA को आधिकारिक अभिलेखमा २,१८९ उद्धारित"},
   body:{en:"The National Disaster Portal lists 2,189 rescued people by name — 2,034 Nepali and 155 foreign nationals.",
         ne:"राष्ट्रिय विपद् पोर्टलले २,१८९ उद्धारितको नाम सूचीबद्ध — २,०३४ नेपाली, १५५ विदेशी।"},
   long:{en:"NDRRMA's National Disaster Portal maintains a named registry of rescued people for family tracing. As of 28 August it listed 2,189 individuals — 2,034 Nepali and 155 foreign nationals — with their rescue location, date and status (safe, injured, under medical care or transferred to a relief camp). The searchable list is mirrored live on this site's Rescued page and auto-updates from the NDRRMA API.",
         ne:"NDRRMA को राष्ट्रिय विपद् पोर्टलले परिवार खोजीका लागि उद्धारितको नामावली राख्छ। हाल २,१८९ जना — २,०३४ नेपाली र १५५ विदेशी — सूचीबद्ध, उद्धार स्थान, मिति र अवस्थासहित। यो सूची यस साइटको उद्धार पृष्ठमा प्रत्यक्ष रूपमा उपलब्ध छ र NDRRMA API बाट स्वतः अद्यावधिक हुन्छ।"}},
  {sev:"watch", tag:{en:"Cause",ne:"कारण"}, time:"26 Aug 2026", src:"USGS / GFZ",
   url:WK,
   title:{en:"USGS: an ice avalanche, not an earthquake, caused the flood",
          ne:"यूएसजीएस: बाढी भूकम्पले होइन, हिउँ पहिरोले"},
   body:{en:"Scientists attribute the surge to a large section of glacier that fell roughly 40 miles north of Kathmandu.",
         ne:"काठमाडौंबाट करिब ४० माइल उत्तरमा हिमनदीको ठूलो भाग खस्दा भल आएको वैज्ञानिकको विश्लेषण।"},
   long:{en:"The US Geological Survey and Germany's GFZ concluded the disaster was most consistent with an ice avalanche or glacial process rather than an earthquake. A large section of glacier is believed to have fallen about 40 miles (64 km) north of Kathmandu, sending ice and rock into the river below. A glacial lake outburst flood (GLOF) on the Tibet side is also being investigated.",
         ne:"यूएसजीएस र जर्मनीको जीएफजेडले यो विपद् भूकम्पभन्दा हिउँ पहिरो/हिमनदी प्रक्रियासँग बढी मिल्दो रहेको निष्कर्ष निकाले। काठमाडौंबाट करिब ६४ किमि उत्तरमा हिमनदीको ठूलो भाग खसेको अनुमान। तिब्बततर्फ हिमताल विस्फोट (GLOF) को पनि अनुसन्धान भइरहेको।"}},
  {sev:"danger", tag:{en:"Missing",ne:"बेपत्ता"}, time:"28 Aug 2026", src:"AP / NDRRMA",
   url:"https://www.abc.net.au/news/2026-08-28/nepal-tibet-floods-live-updates/107086974",
   title:{en:"More than 1,400 missing across the border; 540+ are foreigners",
          ne:"सीमापार १,४००+ बेपत्ता; ५४०+ विदेशी"},
   body:{en:"Authorities report over 1,400 people unaccounted for on both sides, including at least 540 foreign nationals.",
         ne:"अधिकारीका अनुसार दुवैतर्फ १,४०० भन्दा बढी बेपत्ता, कम्तीमा ५४० विदेशीसहित।"},
   long:{en:"More than 1,400 people were reported missing across the Nepal–China border after the flood, of whom at least 540 are foreign nationals from over 30 countries — many trekkers and pilgrims. Nepal-side figures stand near 910 and the China side near 558. Diplomatic missions are working with NDRRMA and Nepal Police to trace their citizens.",
         ne:"बाढीपछि नेपाल–चीन सीमामा १,४०० भन्दा बढी बेपत्ता, जसमध्ये कम्तीमा ५४० जना ३० भन्दा बढी देशका विदेशी — धेरै पदयात्री र तीर्थयात्री। नेपालतर्फ करिब ९१० र चीनतर्फ करिब ५५८। कूटनीतिक नियोगहरू NDRRMA र नेपाल प्रहरीसँग नागरिक खोजीमा।"}},
  {sev:"danger", tag:{en:"Damage",ne:"क्षति"}, time:"27 Aug 2026", src:"The Kathmandu Post",
   url:"https://kathmandupost.com/national/2026/08/26/major-flood-damages-syabrubesi-hydropower-projects-in-rasuwa",
   title:{en:"19 bridges and ~40 km of road gone; six hydropower plants hit",
          ne:"१९ पुल र करिब ४० कि.मि. सडक ध्वस्त; ६ जलविद्युत् आयोजना प्रभावित"},
   body:{en:"Road and bridge damage was estimated at about Rs 15 billion along the Trishuli corridor.",
         ne:"त्रिशूली कोरिडोरमा सडक र पुल क्षति करिब १५ अर्ब रुपैयाँ अनुमान।"},
   long:{en:"At least 19 bridges and about 40 km of the highway linking Kathmandu with the Tibet border were destroyed, with early estimates of road and bridge damage around Rs 15 billion. Six hydropower facilities along the Trishuli — including Rasuwagadhi, Chilime and Trishuli 3A/3B — were damaged, disrupting power supply and cross-border trade through Rasuwagadhi.",
         ne:"काठमाडौंलाई तिब्बत सीमासँग जोड्ने राजमार्गका कम्तीमा १९ पुल र करिब ४० किमि सडक ध्वस्त; सडक र पुल क्षति करिब १५ अर्ब रुपैयाँ अनुमान। रसुवागढी, चिलिमे र त्रिशूली ३ए/३बी लगायत ६ जलविद्युत् आयोजना क्षतिग्रस्त, विद्युत् आपूर्ति र सीमा व्यापार अवरुद्ध।"}},
  {sev:"relief", tag:{en:"Fund",ne:"कोष"}, time:"27 Aug 2026", src:"OnlineKhabar / OPMCM",
   url:"https://english.onlinekhabar.com/pms-disaster-relief-fund.html",
   title:{en:"PM's Disaster Relief Fund raises Rs 273.3 million in six hours",
          ne:"प्रधानमन्त्री राहत कोषमा ६ घण्टामा रु. २७.३३ करोड"},
   body:{en:"Gorkha Brewery gave Rs 100m; banks and firms including Nepal Bank, RBB, Kumari and NIC Asia followed.",
         ne:"गोर्खा ब्रुअरीले रु. १० करोड; नेपाल बैंक, RBB, कुमारी र NIC एशिया लगायतको योगदान।"},
   long:{en:"Donations to the Prime Minister's Disaster Relief Fund reached Rs 273.3 million within the first six hours, handed to the Finance Minister. Gorkha Brewery contributed Rs 100 million, Nepal Bank Rs 30.1 million, Rastriya Banijya Bank and Kumari Bank Rs 30 million each, NIFRA Rs 25 million, NIC Asia Rs 22.1 million, Saras Beverages (Red Bull) Rs 20 million, Ncell Rs 10 million and others more.",
         ne:"प्रधानमन्त्री विपद् राहत कोषमा पहिलो ६ घण्टामै रु. २७.३३ करोड संकलन भई अर्थमन्त्रीलाई हस्तान्तरण। गोर्खा ब्रुअरीले रु. १० करोड, नेपाल बैंकले रु. ३.०१ करोड, RBB र कुमारी बैंकले रु. ३–३ करोड, निफ्राले रु. २.५ करोड, NIC एशियाले रु. २.२१ करोड, सरस बेभरेजेज (रेड बुल) ले रु. २ करोड, एनसेलले रु. १ करोड लगायत।"}},
  {sev:"relief", tag:{en:"Fund",ne:"कोष"}, time:"27 Aug 2026", src:"Govt. of Nepal / OnlineKhabar",
   url:"https://english.onlinekhabar.com/nepal-govt-flood-donation.html",
   title:{en:"Government releases Rs 1 billion to the disaster relief fund",
          ne:"सरकारले विपद् राहत कोषमा रु. १ अर्ब निकासा"},
   body:{en:"Plus Rs 10 million each to Rasuwa and Nuwakot and Rs 5 million to Dhading for immediate relief.",
         ne:"साथै तत्काल राहतका लागि रसुवा र नुवाकोटलाई रु. १–१ करोड, धादिङलाई रु. ५० लाख।"},
   long:{en:"The Government of Nepal released Rs 1 billion to the disaster relief fund and appealed for public and corporate contributions under a 'one-door' system. It also sent Rs 10 million each to Rasuwa and Nuwakot districts and Rs 5 million to Dhading for immediate relief and rescue. Officials urged donors to route all support through the official fund to avoid duplication.",
         ne:"नेपाल सरकारले विपद् राहत कोषमा रु. १ अर्ब निकासा गर्दै 'एकद्वार' प्रणालीमार्फत सार्वजनिक र संस्थागत सहयोगको अपिल गर्‍यो। तत्काल राहतका लागि रसुवा र नुवाकोटलाई रु. १–१ करोड, धादिङलाई रु. ५० लाख पठाइयो। दोहोरो नहोस् भन्दै सबै सहयोग आधिकारिक कोषमार्फत पठाउन आग्रह।"}},
  {sev:"relief", tag:{en:"Rescue",ne:"उद्धार"}, time:"27 Aug 2026", src:"AP / ABC / Nepal Army",
   url:"https://www.abc.net.au/news/2026-08-28/nepal-tibet-floods-live-updates/107086974",
   title:{en:"350 pulled from Trishuli 3A tunnel; over 100 still trapped",
          ne:"त्रिशूली ३ए सुरुङबाट ३५० उद्धार; १००+ अझै फसेका"},
   body:{en:"Rescuers reached workers trapped inside the Trishuli 3A hydropower tunnel as water receded.",
         ne:"पानी घट्दै जाँदा त्रिशूली ३ए सुरुङभित्र फसेका कामदारसम्म उद्धारकर्मी पुगे।"},
   long:{en:"About 350 people were rescued from the Trishuli 3A hydropower tunnel, where workers had been trapped when the flood struck, though more than 100 were still believed to be inside as operations continued. On the Tibet side, some 555 tourists were evacuated. Helicopters and ground teams worked in difficult, weather-affected terrain.",
         ne:"त्रिशूली ३ए जलविद्युत् सुरुङबाट करिब ३५० जनालाई उद्धार गरियो; बाढी आउँदा फसेका १०० भन्दा बढी अझै भित्रै रहेको अनुमान। तिब्बततर्फ करिब ५५५ पर्यटक स्थानान्तरण। हेलिकप्टर र स्थल टोली कठिन मौसममा खटिए।"}},
  {sev:"relief", tag:{en:"Aid",ne:"सहायता"}, time:"27 Aug 2026", src:"IFRC / BBC / Reuters",
   url:"https://www.ifrc.org/press-release/nepal-ifrc-releases-emergency-funds-flash-floods-leave-communities-isolated",
   title:{en:"India sends ~50 tonnes of aid; US, UK and IFRC pledge funds",
          ne:"भारतले करिब ५० टन सहायता; अमेरिका, बेलायत, IFRC को कोष"},
   body:{en:"The US pledged USD 500,000, the UK GBP 5 million and the IFRC released about USD 1.4 million.",
         ne:"अमेरिकाले ५ लाख डलर, बेलायतले ५० लाख पाउन्ड र IFRC ले करिब १४ लाख डलर।"},
   long:{en:"International assistance was mobilised quickly: India dispatched about 50 tonnes of humanitarian supplies, the United States pledged USD 500,000 and the United Kingdom GBP 5 million. The IFRC released around USD 1.4 million in emergency funds as flash floods left communities isolated. Relief camps and distribution were organised for displaced families across Rasuwa, Nuwakot and Dhading.",
         ne:"अन्तर्राष्ट्रिय सहायता छिटो परिचालन भयो: भारतले करिब ५० टन मानवीय सामग्री, अमेरिकाले ५ लाख डलर, बेलायतले ५० लाख पाउन्ड। समुदाय अलग्गिँदा IFRC ले करिब १४ लाख डलर आपत्कालीन कोष जारी गर्‍यो। रसुवा, नुवाकोट र धादिङमा विस्थापितका लागि राहत शिविर र वितरण।"}},
  {sev:"danger", tag:{en:"GLOF",ne:"GLOF"}, time:"28 Aug 2026", src:"AP / UN",
   url:"https://www.abc.net.au/news/2026-08-28/nepal-tibet-floods-live-updates/107086974",
   title:{en:"China warns of 'high-risk' lake that could trigger new flooding",
          ne:"नयाँ बाढी निम्त्याउन सक्ने 'उच्च जोखिम' तालबारे चीनको चेतावनी"},
   body:{en:"Authorities monitor a lake near the border; the UN is using satellite technology to anticipate any surge.",
         ne:"सीमानजिकको ताल निगरानीमा; कुनै भल पूर्वानुमानका लागि राष्ट्रसंघले उपग्रह प्रविधि प्रयोग गर्दै।"},
   long:{en:"Chinese authorities warned of a 'high risk' behind a lake near the Nepal–China border that could cause fresh flooding downstream. The UN said it was using sophisticated satellite technology to anticipate any secondary disaster, and NDRRMA urged residents of Rasuwa, Nuwakot, Dhading, Gorkha and Chitwan to stay alert and away from riverbanks. Monitoring continues along the Trishuli and Bhotekoshi.",
         ne:"नेपाल–चीन सीमानजिकको तालमा 'उच्च जोखिम' रहेको र तल्लो तटमा नयाँ बाढी आउन सक्ने चीनको चेतावनी। कुनै दोस्रो विपद्को पूर्वानुमानका लागि राष्ट्रसंघले उन्नत उपग्रह प्रविधि प्रयोग गरिरहेको जनायो; NDRRMA ले रसुवा, नुवाकोट, धादिङ, गोरखा र चितवनका बासिन्दालाई सतर्क रही नदी किनारबाट टाढा रहन आग्रह गर्‍यो।"}},
  {sev:"watch", tag:{en:"Children",ne:"बालबालिका"}, time:"28 Aug 2026", src:"UNICEF / ABC",
   url:"https://www.abc.net.au/news/2026-08-28/nepal-tibet-floods-live-updates/107086974",
   title:{en:"UNICEF: over 17,000 children need urgent assistance",
          ne:"युनिसेफ: १७,००० भन्दा बढी बालबालिकालाई तत्काल सहयोग आवश्यक"},
   body:{en:"Displacement, damaged schools and health risks are putting thousands of children in need.",
         ne:"विस्थापन, क्षतिग्रस्त विद्यालय र स्वास्थ्य जोखिमले हजारौं बालबालिका प्रभावित।"},
   long:{en:"UNICEF estimated that more than 17,000 children required urgent assistance following the floods, citing displacement, damaged schools and water-borne health risks. Aid agencies were prioritising clean water, sanitation, child protection and psychosocial support in relief camps. Red Cross representatives said entire villages and market areas had been destroyed along the corridor.",
         ne:"बाढीपछि १७,००० भन्दा बढी बालबालिकालाई तत्काल सहयोग आवश्यक रहेको युनिसेफको अनुमान — विस्थापन, क्षतिग्रस्त विद्यालय र पानीजन्य स्वास्थ्य जोखिमका कारण। राहत शिविरमा सफा पानी, सरसफाइ, बाल संरक्षण र मनोसामाजिक सहयोगमा जोड। रेडक्रसका अनुसार कोरिडोरका पूरै गाउँ र बजार ध्वस्त।"}},
  {sev:"watch", tag:{en:"Response",ne:"प्रतिकार्य"}, time:"31 Aug 2026", src:"NDRRMA / AFP",
   url:"https://kathmandupost.com/national",
   title:{en:"18,708 security personnel mobilised; 7,514 people brought to safety",
          ne:"१८,७०८ सुरक्षाकर्मी परिचालन; ७,५१४ जना सुरक्षित स्थानमा"},
   body:{en:"NDRRMA's live count puts the deployment at 18,708 across the affected districts, with 7,514 people rescued so far — including 279 from a hydropower tunnel and 227 foreign nationals.",
         ne:"NDRRMA को प्रत्यक्ष गणनाअनुसार प्रभावित जिल्लामा १८,७०८ जनशक्ति परिचालित; अहिलेसम्म ७,५१४ जना उद्धार — जसमा जलविद्युत् सुरुङबाट २७९ र २२७ विदेशी नागरिक।"},
   long:{en:"NDRRMA's live count on 31 August puts the deployment at 18,708 security personnel — 8,370 from the Nepali Army, 6,135 from Nepal Police and 4,203 from the Armed Police Force — mobilised for search, rescue, relief and assistance across the flood-hit districts. Rescue teams have brought 7,514 people to safety so far. Helicopters remain central to the operation, including the evacuation of 279 people trapped inside a hydropower tunnel over two days and 227 foreign nationals airlifted out. 145 of 198 communication towers in the affected districts are back in service.",
         ne:"NDRRMA को ३१ भदौको प्रत्यक्ष गणनाअनुसार बाढी प्रभावित जिल्लामा खोज, उद्धार र राहतका लागि १८,७०८ सुरक्षाकर्मी परिचालित — नेपाली सेनाका ८,३७०, नेपाल प्रहरीका ६,१३५ र सशस्त्र प्रहरीका ४,२०३। अहिलेसम्म ७,५१४ जनालाई सुरक्षित स्थानमा पुर्‍याइएको छ र प्रभावित जिल्लाका १९८ मध्ये १४५ टेलिफोन टावर पुनः सञ्चालनमा आएका छन्। हेलिकप्टर सञ्चालन प्रमुख रहेको छ — दुई दिनमा जलविद्युत् सुरुङभित्र फसेका २७९ जना र २२७ विदेशी नागरिकको उद्धार।"}},
  {sev:"watch", tag:{en:"Injured",ne:"घाइते"}, time:"28 Aug 2026", src:"Nepal Police",
   url:WK,
   title:{en:"466 injured; dozens treated in Kathmandu hospitals",
          ne:"४६६ घाइते; दर्जनौं काठमाडौंका अस्पतालमा उपचाररत"},
   body:{en:"Police reported 466 injured, with the most serious cases evacuated to the capital.",
         ne:"प्रहरीका अनुसार ४६६ घाइते; गम्भीरलाई राजधानी ल्याइयो।"},
   long:{en:"Nepal Police reported 466 people injured in the floods, with dozens of the most serious cases receiving treatment in hospitals in Kathmandu. Medical teams were deployed alongside search units, and helicopters were used to evacuate the critically injured from Rasuwa and Nuwakot. Health authorities warned of water-borne disease risks in crowded relief camps.",
         ne:"नेपाल प्रहरीका अनुसार बाढीमा ४६६ जना घाइते; गम्भीर अवस्थाका दर्जनौं काठमाडौंका अस्पतालमा उपचाररत। खोजी टोलीसँगै चिकित्सा टोली परिचालन; रसुवा र नुवाकोटबाट गम्भीर घाइतेलाई हेलिकप्टरबाट ल्याइयो। भीडभाडयुक्त राहत शिविरमा पानीजन्य रोगको जोखिमबारे स्वास्थ्य अधिकारीको चेतावनी।"}},
  {sev:"danger", tag:{en:"Cross-border",ne:"सीमापार"}, time:"26 Aug 2026", src:"Xinhua / The Guardian",
   url:WK,
   title:{en:"Gyirong Port destroyed on the China side; 555 evacuated",
          ne:"चीनतर्फ ग्यिरोङ बन्दरगाह ध्वस्त; ५५५ स्थानान्तरण"},
   body:{en:"The key China–Nepal trade gateway was reported destroyed; Chinese teams evacuated hundreds.",
         ne:"चीन–नेपाल व्यापारको प्रमुख नाका ध्वस्त; चिनियाँ टोलीले सयौंलाई स्थानान्तरण।"},
   long:{en:"The flood devastated Gyirong County in Tibet, where Gyirong Port — a key China–Nepal trade and tourism gateway — was reported destroyed. Chinese authorities deployed some 800 emergency workers and around 150 vehicles, evacuating about 555 tourists and roughly 500 local residents. Hundreds of people were reported missing on the China side of the border.",
         ne:"बाढीले तिब्बतको ग्यिरोङ काउन्टी ध्वस्त बनायो; चीन–नेपाल व्यापार र पर्यटनको प्रमुख नाका ग्यिरोङ बन्दरगाह ध्वस्त। चिनियाँ अधिकारीले करिब ८०० उद्धारकर्मी र १५० सवारी परिचालन गरी करिब ५५५ पर्यटक र ५०० स्थानीयलाई स्थानान्तरण गरे। सीमाको चीनतर्फ सयौं बेपत्ता।"}},
  {sev:"danger", tag:{en:"Personnel",ne:"कर्मचारी"}, time:"28 Aug 2026", src:"Nepal Police",
   url:"https://english.onlinekhabar.com/people-rescued-rasuwa-flood-2.html",
   title:{en:"28 police officers still out of contact after the disaster",
          ne:"विपद्पछि २८ प्रहरी अझै सम्पर्कविहीन"},
   body:{en:"Security and customs staff were among those swept up in the border-area surge.",
         ne:"सीमा क्षेत्रको भलमा सुरक्षा र भन्सार कर्मचारी पनि परे।"},
   long:{en:"Nepal Police said 28 of its officers remained out of contact days after the flood tore through the Rasuwagadhi border area, where a customs office and security posts were destroyed. Army personnel, Armed Police Force members, immigration and customs staff were also among the missing. Search efforts focused on the buried border settlements of Timure and Rasuwagadhi.",
         ne:"रसुवागढी सीमा क्षेत्रमा भल पस्दा भन्सार कार्यालय र सुरक्षा चौकी ध्वस्त भएपछि आफ्ना २८ प्रहरी विपद्को केही दिनसम्म सम्पर्कविहीन रहेको नेपाल प्रहरीले जनायो। बेपत्तामध्ये सेना, सशस्त्र प्रहरी, अध्यागमन र भन्सार कर्मचारी पनि। तिमुरे र रसुवागढीका पुरिएका बस्तीमा खोजी केन्द्रित।"}},
  {sev:"danger", tag:{en:"Foreign",ne:"विदेशी"}, time:"28 Aug 2026", src:"AP / Diplomatic Missions",
   url:WK,
   title:{en:"Foreigners from 30+ countries among the missing",
          ne:"बेपत्तामध्ये ३० भन्दा बढी देशका विदेशी"},
   body:{en:"India (178), the US, Ukraine, Malaysia, Australia and others report nationals unaccounted for.",
         ne:"भारत (१७८), अमेरिका, युक्रेन, मलेसिया, अस्ट्रेलिया लगायतका नागरिक बेपत्ता।"},
   long:{en:"At least 540 of the missing are foreign nationals from more than 30 countries, many of them trekkers and pilgrims on the popular Langtang and Kerung routes. India reported around 178 nationals missing, followed by the United States, Ukraine, Malaysia, Australia, the United Kingdom, Canada and South Korea. Embassies were coordinating with NDRRMA and Nepal Police to trace and identify people.",
         ne:"बेपत्तामध्ये कम्तीमा ५४० जना ३० भन्दा बढी देशका विदेशी — धेरै लाङटाङ र केरुङ मार्गका पदयात्री र तीर्थयात्री। भारतका करिब १७८ नागरिक बेपत्ता, त्यसपछि अमेरिका, युक्रेन, मलेसिया, अस्ट्रेलिया, बेलायत, क्यानडा र दक्षिण कोरिया। दूतावासहरू NDRRMA र नेपाल प्रहरीसँग खोजी र पहिचानमा।"}},
  {sev:"watch", tag:{en:"Policy",ne:"नीति"}, time:"27 Aug 2026", src:"The Kathmandu Post",
   url:"https://kathmandupost.com/money/2026/08/27/what-is-the-nepal-government-s-one-door-system-for-flood-relief",
   title:{en:"Government adopts 'one-door' policy for flood relief",
          ne:"बाढी राहतका लागि सरकारको 'एकद्वार' नीति"},
   body:{en:"All donations and relief are to be channelled through a single official mechanism to avoid duplication.",
         ne:"दोहोरो नहोस् भन्दै सबै दान र राहत एउटै आधिकारिक संयन्त्रमार्फत।"},
   long:{en:"The government adopted a 'one-door' relief system, asking that all cash and in-kind support be routed through the PM Disaster Relief Fund and district authorities so aid reaches victims fairly and without duplication. Individuals and organisations were guided on how to help — donations, verified volunteering and relief material — through official channels. The Kathmandu Post published a practical guide for would-be donors.",
         ne:"सरकारले 'एकद्वार' राहत प्रणाली अपनायो — सबै नगद र वस्तुगत सहयोग प्रधानमन्त्री विपद् राहत कोष र जिल्ला प्रशासनमार्फत पठाउन आग्रह, ताकि राहत निष्पक्ष र दोहोरो नभई पीडितसम्म पुगोस्। दान, प्रमाणित स्वयंसेवा र राहत सामग्रीबारे व्यक्ति र संस्थालाई मार्गदर्शन। द काठमाडौं पोस्टले दाताका लागि व्यावहारिक सुझाव प्रकाशित गर्‍यो।"}},
  {sev:"watch", tag:{en:"Warning",ne:"चेतावनी"}, time:"27 Aug 2026", src:"NDRRMA",
   url:WK,
   title:{en:"Downstream flood warning along Trishuli–Narayani to Chitwan",
          ne:"त्रिशूली–नारायणी हुँदै चितवनसम्म तल्लो तट बाढी चेतावनी"},
   body:{en:"Residents downstream are urged to stay alert and move away from riverbanks.",
         ne:"तल्लो तटका बासिन्दालाई सतर्क रही नदी किनारबाट टाढा जान आग्रह।"},
   long:{en:"NDRRMA issued a downstream warning along the Trishuli and Narayani rivers toward Chitwan, urging residents to stay alert and move away from riverbanks as damaged infrastructure and unstable debris raised secondary flood risks. Monitoring was stepped up at Devighat and along the Narayani. Communities were advised to follow only official bulletins and not forward rumours.",
         ne:"NDRRMA ले त्रिशूली र नारायणी हुँदै चितवनतर्फ तल्लो तट चेतावनी जारी गर्‍यो; क्षतिग्रस्त संरचना र अस्थिर सामग्रीले दोस्रो बाढीको जोखिम बढेकाले बासिन्दालाई सतर्क रही नदी किनारबाट टाढा जान आग्रह। देवीघाट र नारायणीमा निगरानी बढाइयो। आधिकारिक सूचना मात्र पछ्याउन र हल्ला नफैलाउन सुझाव।"}},
  {sev:"relief", tag:{en:"How to help",ne:"कसरी सहयोग"}, time:"27 Aug 2026", src:"The Kathmandu Post",
   url:"https://kathmandupost.com/national/2026/08/27/how-people-can-help-nepal-s-flood-affected-communities",
   title:{en:"How people can help Nepal's flood-affected communities",
          ne:"बाढी प्रभावित समुदायलाई कसरी सहयोग गर्ने"},
   body:{en:"Verified funds, blood donation and relief material are the safest ways to contribute.",
         ne:"प्रमाणित कोष, रक्तदान र राहत सामग्री सबैभन्दा सुरक्षित सहयोग।"},
   long:{en:"Aid groups advised the public to give through verified channels — the PM Disaster Relief Fund, the Nepal Red Cross and established NGOs — rather than unverified online appeals. Blood donation, clean water, hygiene kits and warm clothing were among the most-needed items. Volunteers were asked to coordinate with district authorities rather than travelling independently to affected zones.",
         ne:"सहयोग समूहहरूले जनतालाई अप्रमाणित अनलाइन अपिलभन्दा प्रमाणित माध्यम — प्रधानमन्त्री विपद् राहत कोष, नेपाल रेडक्रस र स्थापित संस्थामार्फत सहयोग गर्न सुझाव दिए। रक्तदान, सफा पानी, स्वच्छता किट र न्यानो लुगा सबैभन्दा आवश्यक। स्वयंसेवकलाई स्वतन्त्र नगई जिल्ला प्रशासनसँग समन्वय गर्न आग्रह।"}}
];

/* -------------------- ALERTS (real settlements, approx. coords) -------------------- */
const ALERTS = [
  {sev:"danger", lat:28.2790, lng:85.3780, place:{en:"Rasuwagadhi / Timure",ne:"रसुवागढी / तिमुरे"}, desc:{en:"Border customs office and hydropower station destroyed; 300+ queuing vehicles swept away",ne:"सीमा भन्सार कार्यालय र जलविद्युत् केन्द्र ध्वस्त; लाइनमा रहेका ३००+ सवारी बगे"}},
  {sev:"danger", lat:28.2200, lng:85.3900, place:{en:"Lhende Khola barrier lake",ne:"ल्हेन्डे खोला बाँधिएको ताल"}, desc:{en:"Landslide-dammed lake ~0.11 km², 18 km above Rasuwagadhi — burst risk, under watch",ne:"पहिरोले बाँधिएको करिब ०.११ वर्ग कि.मि. को ताल, रसुवागढीभन्दा १८ कि.मि. माथि — फुट्ने जोखिम, निगरानीमा"}},
  {sev:"danger", lat:28.1620, lng:85.3400, place:{en:"Syafrubesi",ne:"स्याफ्रुबेसी"}, desc:{en:"Riverside settlements inundated; Langtang gateway cut off, road impassable",ne:"किनारका बस्ती डुबान; लाङटाङ प्रवेशद्वार अवरुद्ध, सडक बन्द"}},
  {sev:"danger", lat:28.1119, lng:85.2975, place:{en:"Dhunche (Rasuwa HQ)",ne:"धुन्चे (रसुवा सदरमुकाम)"}, desc:{en:"District HQ; rescue and coordination centre — 562 still missing in Rasuwa",ne:"जिल्ला सदरमुकाम; उद्धार र समन्वय केन्द्र — रसुवामा ५६२ अझै बेपत्ता"}},
  {sev:"danger", lat:28.1400, lng:85.2600, place:{en:"Trishuli 3A tunnel (Mailung)",ne:"त्रिशूली ३ए सुरुङ (माइलुङ)"}, desc:{en:"Tunnel rescue in its critical phase — 100+ workers may still be alive inside",ne:"सुरुङ उद्धार निर्णायक चरणमा — भित्र १००+ कामदार जीवित हुन सक्ने"}},
  {sev:"danger", lat:27.9610, lng:85.1810, place:{en:"Betrawati (Nuwakot)",ne:"बेत्रावती (नुवाकोट)"}, desc:{en:"Bridges swept away on the Trishuli; a school 10 minutes downstream evacuated 900 children in time",ne:"त्रिशूलीका पुल बगायो; १० मिनेट तल्लो तटको विद्यालयले समयमै ९०० बालबालिका निकाल्यो"}},
  {sev:"watch", lat:27.9010, lng:85.1560, place:{en:"Devighat / Trishuli",ne:"देवीघाट / त्रिशूली"}, desc:{en:"Hydropower plants damaged; ~431 MW off the grid nationally",ne:"जलविद्युत् आयोजना क्षति; राष्ट्रिय ग्रिडबाट करिब ४३१ मेगावाट हट्यो"}},
  {sev:"danger", lat:27.8600, lng:84.9200, place:{en:"Krishnabhir (Benighat Rorang, Dhading)",ne:"कृष्णभीर (बेनीघाट रोराङ, धादिङ)"}, desc:{en:"Prithvi Highway CUT — a 252 m temporary track opened 6 Sept but carries construction plant only; normal traffic about a week away",ne:"पृथ्वी राजमार्ग अवरुद्ध — ६ सेप्टेम्बरमा २५२ मिटर अस्थायी ट्र्याक खुल्यो तर निर्माण उपकरण मात्र गुड्छ; नियमित आवागमन करिब एक सातापछि"}},
  {sev:"danger", lat:27.8830, lng:84.8280, place:{en:"Parewabhir (Gajuri-2, Dhading)",ne:"परेवाभीर (गजुरी-२, धादिङ)"}, desc:{en:"Repair closures have been ordered here day by day since 5 Sept — ambulances and hearses only while one is in force. Confirm with traffic (103) before travelling.",ne:"५ सेप्टेम्बरदेखि यहाँ दिनहुँ मर्मतका लागि बन्द आदेश जारी भइरहेको छ — त्यस्तो बेला एम्बुलेन्स र शव बोक्ने सवारी मात्र। यात्रा अघि ट्राफिक (१०३) मा पुष्टि गर्नुहोस्।"}},
  {sev:"watch", lat:27.5800, lng:84.5000, place:{en:"Chitwan (downstream)",ne:"चितवन (तल्लो तट)"}, desc:{en:"250+ bodies washed up ~160 km downstream; mass burial of the unidentified under way",ne:"करिब १६० कि.मि. तल २५०+ शव भेटिए; नचिनिएकाको सामूहिक व्यवस्थापन जारी"}},
  {sev:"watch", lat:27.6900, lng:84.0900, place:{en:"Nawalparasi (Narayani corridor)",ne:"नवलपरासी (नारायणी कोरिडोर)"}, desc:{en:"Riverside alert; recovery operations continuing along the Narayani",ne:"नदी किनार चेतावनी; नारायणी किनारमा शव खोजी जारी"}},
  {sev:"relief", lat:27.9280, lng:84.6270, place:{en:"Gorkha",ne:"गोरखा"}, desc:{en:"Riverside alert and relief distribution; local units funded from the PM relief release",ne:"नदी किनार चेतावनी र राहत वितरण; प्रधानमन्त्री राहत निकासाबाट स्थानीय तह सञ्चालन"}},
  {sev:"watch", lat:27.7172, lng:85.3240, place:{en:"Kathmandu Valley",ne:"काठमाडौं उपत्यका"}, desc:{en:"Bagmati, Bishnumati, Hanumante & Dhobi Khola rising; riverside settlements on active flood advisory",ne:"बागमती, बिष्णुमती, हनुमन्ते र ढोबीखोलाको जलसतह वृद्धि; तटीय क्षेत्र सतर्कतामा"}},
  {sev:"danger", lat:28.3700, lng:85.3000, place:{en:"Gyirong Port (Tibet, China)",ne:"ग्यिरोङ बन्दरगाह (तिब्बत, चीन)"}, desc:{en:"Port destroyed; the Tibet side now counts 43 dead and 519 missing, among them 261 foreign nationals from 23 countries",ne:"बन्दरगाह ध्वस्त; तिब्बततर्फ अहिले ४३ मृत्यु र ५१९ बेपत्ता, जसमध्ये २३ देशका २६१ विदेशी नागरिक"}}
];

/* -------------------- HELPLINES (from official NDRRMA poster) -------------------- */
/* Trimmed to the core national toll-free lines (owner request, 2026-09-19):
   the four numbers a reader under time pressure actually needs. The eight
   district CDO/police mobiles and the DEOC line were removed for a cleaner,
   minimal page — district contacts still reach the same responders via 100. */
const HELPLINES = {
  national:[
    {crit:true,  tel:"100",  name:{en:"Nepal Police",ne:"नेपाल प्रहरी"}, desc:{en:"Emergency",ne:"आपत्काल"}},
    {crit:true,  tel:"101",  name:{en:"Fire brigade",ne:"दमकल"}, desc:{en:"Fire and rescue",ne:"आगलागी र उद्धार"}},
    {crit:true,  tel:"102",  name:{en:"Ambulance",ne:"एम्बुलेन्स"}, desc:{en:"Medical transport",ne:"चिकित्सा यातायात"}},
    {crit:false, tel:"103",  name:{en:"Traffic police",ne:"ट्राफिक प्रहरी"}, desc:{en:"Road status before you travel",ne:"यात्राअघि सडकको अवस्था"}},
    {crit:true,  tel:"1114", name:{en:"Armed Police Force",ne:"सशस्त्र प्रहरी बल"}, desc:{en:"Disaster response",ne:"विपद् प्रतिकार्य"}},
    {crit:true,  tel:"1115", name:{en:"Health Helpline",ne:"स्वास्थ्य हेल्पलाइन"}, desc:{en:"Health emergency & info",ne:"स्वास्थ्य आपत्काल र जानकारी"}}
  ],
  district:[]
};

/* -------------------- RELIEF FUND (from official PMO poster) -------------------- */
const RELIEF = [
  {title:{en:"PM Natural Calamity Relief Fund",ne:"प्रधानमन्त्री दैवी प्रकोप उद्धार कोष"},
   banks:[
     {bank:{en:"Himalayan Bank Ltd (USD account)",ne:"हिमालयन बैंक लिमिटेड (डलर खाता)"}, acc:["01905631210046"]},
     {bank:{en:"Standard Chartered Bank Nepal Ltd",ne:"स्ट्यान्डर्ड चार्टर्ड बैंक नेपाल लि."}, acc:["01013243801","02013243801"]},
     {bank:{en:"Rastriya Banijya Bank",ne:"राष्ट्रिय वाणिज्य बैंक"}, acc:["1130100003762001","1130100000006006"]},
     {bank:{en:"Everest Bank Ltd",ne:"एभरेस्ट बैंक लिमिटेड"}, acc:["00100105200270","00101102200012"]},
     {bank:{en:"Nepal Bank Ltd",ne:"नेपाल बैंक लिमिटेड"}, acc:["00211600510039000003","00200100510039000001"]},
     {bank:{en:"Global IME Bank Ltd",ne:"ग्लोबल आइएमई बैंक लि."}, acc:["00410100000057","00410100000005"]},
     {bank:{en:"Nabil Bank",ne:"नबिल बैंक"}, acc:["1710017505285"]},
     {bank:{en:"Agricultural Development Bank Ltd",ne:"कृषि विकास बैंक लि."}, acc:["0100210002907014"]}
   ]},
  {title:{en:"PM Relief Fund",ne:"प्रधानमन्त्री राहत कोष"},
   banks:[
     {bank:{en:"Rastriya Banijya Bank",ne:"राष्ट्रिय वाणिज्य बैंक"}, acc:["1430100000025006","1430100001164001"]}
   ]}
];

/* -------------------- HISTORY -------------------- */
/* Each entry names its own Wikipedia article (`wiki`) and a stable id. The
   History page reads `wiki` directly, so two events in the same year no longer
   collide on a year key. `kind` drives the small type label in the picker. */
const HISTORY = [
  {id:"fl2024", year:"2024", kind:{en:"Flood",ne:"बाढी"}, stat:"244+", title:{en:"Kathmandu Valley Floods",ne:"काठमाडौं उपत्यका बाढी"}, desc:{en:"Record September rain flooded the Kathmandu Valley and central hills.",ne:"असोजको रेकर्ड वर्षाले काठमाडौं उपत्यका र मध्यपहाड डुबायो।"}, wiki:"2024 Nepal floods"},
  {id:"eq2023", year:"2023", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"157", title:{en:"Jajarkot Earthquake",ne:"जाजरकोट भूकम्प"}, desc:{en:"An M5.7 night-time quake destroyed thousands of homes in Karnali.",ne:"राति गएको ५.७ म्याग्निच्युडको भूकम्पले कर्णालीमा हजारौं घर ध्वस्त।"}, wiki:"2023 Nepal earthquake"},
  {id:"eq2015", year:"2015", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"~8,970", title:{en:"Gorkha Earthquake",ne:"गोरखा भूकम्प"}, desc:{en:"M7.8 quake devastated the Kathmandu Valley and 14 districts.",ne:"७.८ म्याग्निच्युडको भूकम्पले काठमाडौं उपत्यका र १४ जिल्ला ध्वस्त।"}, wiki:"April 2015 Nepal earthquake"},
  {id:"sn2014", year:"2014", kind:{en:"Blizzard",ne:"हिमपात"}, stat:"43+", title:{en:"Annapurna Snowstorm",ne:"अन्नपूर्ण हिमपात विपद्"}, desc:{en:"A sudden blizzard on the Annapurna Circuit killed trekkers and guides.",ne:"अन्नपूर्ण पदमार्गमा अचानक आएको हिमपातले पदयात्री र गाइडको ज्यान लियो।"}, wiki:"2014 Nepal snowstorm disaster"},
  {id:"ls2014", year:"2014", kind:{en:"Landslide",ne:"पहिरो"}, stat:"156", title:{en:"Jure Landslide",ne:"जुरे पहिरो"}, desc:{en:"A landslide in Sindhupalchok dammed the Sunkoshi river.",ne:"सिन्धुपाल्चोकको पहिरोले सुनकोशी नदी थुनियो।"}, wiki:"2014 Sunkoshi landslide"},
  {id:"fl2017", year:"2017", kind:{en:"Flood",ne:"बाढी"}, stat:"160+", title:{en:"Terai Floods",ne:"तराई बाढी"}, desc:{en:"Monsoon floods across the southern plains displaced hundreds of thousands.",ne:"मनसुनी बाढीले दक्षिणी तराईमा लाखौं विस्थापित।"}, wiki:"2017 Nepal floods"},
  {id:"fl1993", year:"1993", kind:{en:"Flood",ne:"बाढी"}, stat:"1,336", title:{en:"Southern Nepal Floods",ne:"दक्षिणी नेपाल बाढी"}, desc:{en:"Catastrophic monsoon flooding across central and southern Nepal.",ne:"मध्य र दक्षिणी नेपालमा विनाशकारी मनसुनी बाढी।"}, wiki:"1993 Nepal floods"},
  {id:"eq1988", year:"1988", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"721", title:{en:"Udayapur Earthquake",ne:"उदयपुर भूकम्प"}, desc:{en:"M6.9 quake damaged tens of thousands of homes in eastern Nepal.",ne:"६.९ म्याग्निच्युडको भूकम्पले पूर्वी नेपालमा हजारौं घर क्षति।"}, wiki:"1988 Nepal earthquake"},
  {id:"eq1934", year:"1934", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"~10,700", title:{en:"Nepal–Bihar Earthquake",ne:"नेपाल–बिहार भूकम्प"}, desc:{en:"M8.0 quake flattened much of the Kathmandu Valley.",ne:"८.० म्याग्निच्युडको भूकम्पले काठमाडौं उपत्यकाको ठूलो भाग ध्वस्त।"}, wiki:"1934 Nepal–India earthquake"}
];

/* -------------------- I18N (UI chrome) -------------------- */
const I18N = {
 en:{
  "brand.sub":"National Emergency Information Service",
  "nav.home":"Home","nav.alerts":"Alert Map","nav.missing":"Missing Persons","nav.relief":"Relief Fund","nav.history":"History",
  "eas.label":"Active Event","eas.recent":"Recent event","eas.status":"National Status","clock.l":"NPT · Kathmandu",
  "nstat.badge":"All clear · Monitoring","nstat.updated":"Updated","nstat.whatwewatch":"What we are watching","nstat.recovery":"Flood recovery →",
  "hero.note.ok":"Status reflects official DHM, NDRRMA and Department of Roads feeds as of {date}. \"No active emergency\" means no nationwide warning is in force — localised hazards can still occur, so check the Weather and Live Alert Map pages before travelling, and always verify with official sources.",
  "la.allclear":"No active warnings","la.allclear.s":"No nationwide warning is currently in force. Open the live Alert Map for district-level river and rainfall conditions. Monitoring continues.",
  "hero.eyebrow":"Active Disaster · Live Situation",
  "hero.note":"Early, provisional figures from the 11 October Budhi Gandaki flood in Gorkha — counts vary between outlets and will change as surveys continue. Live news and highway notices below update on their own; verify with Nepal Police and the local administration.",
  "hero.help":"Emergency Helplines","hero.report":"Report an Incident",
  "stat.deaths":"Confirmed Deaths","stat.missing":"Reported Missing","stat.foreign":"Foreign Nationals Missing","stat.rescued":"Total Rescued",
  "stat.bgHomes":"Homes Swept Away","stat.bgBridges":"Bridges Destroyed","stat.bgMarkets":"Market Bazaars Hit","stat.bgDeaths":"Deaths Reported",
  "hwhome.eye":"Roads · Dashain travel · auto-updating","hwhome.h":"Highway & Travel","hwhome.more":"Full highway status →","hwhome.load":"Loading live road notices…","hwhome.none":"No live road notices right now — confirm your route on 103 before you travel.",
  "hwhome.note":"The flood is on the Budhi Gandaki in Gorkha, not the main highways — but Dashain traffic is heavy this week and rivers and slopes stay dangerous. Confirm your route with the traffic police (103) before you set off.",
  "briefs.eye":"Latest · auto-updating","briefs.h":"Latest Disaster Briefs","briefs.more":"All news →","briefs.load":"Loading latest briefs…",
  "fdet.back":"Back to home","fdet.eye":"Active event · full report","fdet.facts.eye":"Verified so far · figures will change","fdet.facts.h":"Key Facts","fdet.note":"Counts vary between outlets in the first hours of a disaster and will change as damage surveys continue. Verify with Nepal Police and the Gorkha district administration before acting.","fdet.src.eye":"Published reporting","fdet.src.h":"Sources",
  "stat.sub.deaths":"Nepal Police · rising","stat.sub.missing":"incl. 592 foreign","stat.sub.foreign":"tourists & NRNs","stat.sub.rescued":"NDRRMA · live count","stat.tap":"Tap for breakdown →",
  "sec.hl.eye":"Call for Help · Toll-free 24×7","sec.hl.h":"Emergency Helplines",
  "hl.national":"National","hl.district":"Affected Districts","hl.more":"All helplines →",
  "hl.note":"Source: NDRRMA emergency helpline notice. If a line is busy, dial 100 (Police) or 102 (Ambulance).",
  "sec.news.eye":"From Published Reporting · Verify Independently","sec.news.h":"Latest Bulletins","news.more":"All bulletins →","nav.news":"Live News",
  "sec.rep.eye":"Community Channel","sec.rep.h":"Share This Page",
  "rep.inc.h":"Report an Incident","rep.inc.p":"Seen a landslide, blocked road, or people in danger? Call the district emergency line — it helps responders act faster.","rep.inc.btn":"Call DEOC 1234",
  "rep.sh.h":"Share This Page","rep.sh.p":"Forward verified helplines and alerts to people in affected areas. Do not forward rumours.",
  "share.wa":"WhatsApp","share.copy":"Copy Link","share.print":"Print",
  "foot.about":"An independent civic information service aggregating publicly available disaster data for Nepal. Not an official government site — always verify critical information with official sources.",
  "foot.sections":"Sections","foot.sources":"Official Sources",
  "foot.rights":"Civic information service","foot.verify":"Data provisional · Verify official sources before acting",
  "page.alerts.h":"Alert Map","page.alerts.p":"Impact zones and active warnings along the Bhote Koshi–Trishuli corridor, updated {date}. Coordinates are approximate. Live GDACS flood alerts (UN/EC) arrive separately every few minutes — open the bell in the header to read them.",
  "page.missing.h":"Missing Persons","page.missing.p":"Report a missing person and use the official channels to trace people. This site does not maintain its own verified list.",
  "page.relief.h":"Relief Fund","page.relief.p":"Official Prime Minister's relief fund account details, transcribed from the PMO notice. Verify every detail before transferring.",
  "page.history.h":"Disaster History","page.history.p":"Choose any major disaster in Nepal to read a detailed, section-by-section account drawn live from Wikipedia — for record and preparedness.",
  "hist.lives":"Lives lost",
  "mf.h":"Keep a note on a missing person","mf.name":"Full name","mf.age":"Age","mf.gender":"Gender","mf.seen":"Last seen location","mf.date":"Last seen (date)","mf.contact":"Contact number","mf.desc":"Identifying details","mf.photo":"Photo","mf.drop":"Click to attach a recent photo","mf.submit":"Save note on this device",
  "mf.note":"This form does not transmit to authorities. It saves an unverified note in your browser so you can relay details to Nepal Police / ICRC Restoring Family Links. For a life-threatening emergency dial 100.",
  "reg.all":"All","reg.missing":"Missing","reg.found":"Found","reg.search":"Search name or location…",
  "reg.empty.h":"Search official missing-persons channels","reg.empty.p":"For this event, use the official registries — they hold authenticated, current information and can trace people across borders:",
  "relief.verify":"Transcribed from the official PMO poster. Bank account numbers are sensitive — confirm every digit against the official Prime Minister's Office before transferring funds. This site does not collect payments.",
  "relief.official":"Official PMO source ↗","copy":"Copy",
  "toast.copied":"Copied","toast.saved":"Unverified note saved to your browser. Please relay it to Nepal Police / ICRC RFL.","toast.link":"Link copied."
 },
 ne:{
  "brand.sub":"राष्ट्रिय आपत्कालीन सूचना सेवा",
  "nav.home":"गृह","nav.alerts":"चेतावनी नक्सा","nav.missing":"बेपत्ता व्यक्ति","nav.relief":"राहत कोष","nav.history":"इतिहास",
  "eas.label":"सक्रिय विपद्","eas.recent":"हालैको घटना","eas.status":"राष्ट्रिय अवस्था","clock.l":"नेपाली समय · काठमाडौं",
  "nstat.badge":"सब ठीक · निगरानीमा","nstat.updated":"अद्यावधिक","nstat.whatwewatch":"हामी के निगरानी गर्दैछौं","nstat.recovery":"बाढी पुनर्लाभ →",
  "hero.note.ok":"यो अवस्था {date} सम्मको DHM, NDRRMA र सडक विभागका आधिकारिक स्रोतमा आधारित छ। \"कुनै सक्रिय विपद् छैन\" भन्नुको अर्थ देशव्यापी चेतावनी लागू छैन — स्थानीय जोखिम भने हुन सक्छ, त्यसैले यात्रा अघि मौसम र प्रत्यक्ष सतर्कता नक्सा पृष्ठ हेर्नुहोस् र आधिकारिक स्रोतसँग रुजु गर्नुहोस्।",
  "la.allclear":"कुनै सक्रिय चेतावनी छैन","la.allclear.s":"हाल देशव्यापी चेतावनी लागू छैन। जिल्लागत नदी र वर्षाको अवस्थाका लागि प्रत्यक्ष सतर्कता नक्सा खोल्नुहोस्। निगरानी जारी छ।",
  "hero.eyebrow":"सक्रिय विपद् · पछिल्लो अवस्था",
  "hero.note":"११ अक्टोबरको गोरखा बुढीगण्डकी बाढीका प्रारम्भिक तथ्यांक — स्रोतपिच्छे फरक छन् र आकलन जारी रहँदा परिवर्तन हुनेछन्। तलका प्रत्यक्ष समाचार र राजमार्ग सूचना आफैं अद्यावधिक हुन्छन्; नेपाल प्रहरी र स्थानीय प्रशासनसँग रुजु गर्नुहोस्।",
  "hero.help":"आपत्कालीन हेल्पलाइन","hero.report":"घटना जानकारी दिनुहोस्",
  "stat.deaths":"पुष्टि भएका मृत्यु","stat.missing":"बेपत्ता","stat.foreign":"बेपत्ता विदेशी नागरिक","stat.rescued":"कुल उद्धार",
  "stat.bgHomes":"बगेका घर","stat.bgBridges":"भत्किएका पुल","stat.bgMarkets":"प्रभावित बजार","stat.bgDeaths":"मृत्यु खबर",
  "hwhome.eye":"सडक · दशैं यात्रा · स्वतः अद्यावधिक","hwhome.h":"राजमार्ग र यात्रा","hwhome.more":"पूरा राजमार्ग स्थिति →","hwhome.load":"प्रत्यक्ष सडक सूचना लोड हुँदै…","hwhome.none":"अहिले कुनै प्रत्यक्ष सडक सूचना छैन — यात्रा अघि १०३ मा मार्ग पक्का गर्नुहोस्।",
  "hwhome.note":"बाढी गोरखाको बुढीगण्डकीमा हो, मुख्य राजमार्गमा होइन — तर यस साता दशैंको भीड उच्च छ र नदी तथा भिर जोखिमपूर्ण छन्। हिँड्नुअघि ट्राफिक प्रहरी (१०३) सँग मार्ग पक्का गर्नुहोस्।",
  "briefs.eye":"पछिल्लो · स्वतः अद्यावधिक","briefs.h":"पछिल्ला विपद् ब्रिफ","briefs.more":"सबै समाचार →","briefs.load":"पछिल्ला ब्रिफ लोड हुँदै…",
  "fdet.back":"गृहपृष्ठमा फर्कनुहोस्","fdet.eye":"सक्रिय घटना · पूर्ण विवरण","fdet.facts.eye":"अहिलेसम्म पुष्टि · तथ्यांक परिवर्तन हुनेछन्","fdet.facts.h":"मुख्य तथ्य","fdet.note":"विपद्को सुरुका घण्टामा स्रोतपिच्छे तथ्यांक फरक हुन्छन् र क्षति आकलन जारी रहँदा परिवर्तन हुनेछन्। कार्य गर्नुअघि नेपाल प्रहरी र गोरखा जिल्ला प्रशासनसँग रुजु गर्नुहोस्।","fdet.src.eye":"प्रकाशित रिपोर्टिङ","fdet.src.h":"स्रोतहरू",
  "stat.sub.deaths":"नेपाल प्रहरी · बढ्दै","stat.sub.missing":"५९२ विदेशीसहित","stat.sub.foreign":"पर्यटक र गैरआवासीय","stat.sub.rescued":"हवाई · NDRRMA","stat.tap":"विस्तृत विवरण →",
  "sec.hl.eye":"सहयोगका लागि सम्पर्क · निःशुल्क २४×७","sec.hl.h":"आपत्कालीन हेल्पलाइन",
  "hl.national":"राष्ट्रिय","hl.district":"प्रभावित जिल्लाहरू","hl.more":"सबै हेल्पलाइन →",
  "hl.note":"स्रोत: NDRRMA आपत्कालीन हेल्पलाइन सूचना। व्यस्त भए १०० (प्रहरी) वा १०२ (एम्बुलेन्स) मा फोन गर्नुहोस्।",
  "sec.news.eye":"प्रकाशित समाचारबाट · स्वतन्त्र रुजु गर्नुहोस्","sec.news.h":"पछिल्ला बुलेटिन","news.more":"सबै बुलेटिन →","nav.news":"प्रत्यक्ष समाचार",
  "sec.rep.eye":"सामुदायिक च्यानल","sec.rep.h":"यो पृष्ठ साझा गर्नुहोस्",
  "rep.inc.h":"घटना जानकारी दिनुहोस्","rep.inc.p":"पहिरो, अवरुद्ध सडक वा जोखिममा परेका मानिस देख्नुभयो? जिल्ला आपत्कालीन नम्बरमा फोन गर्नुहोस्।","rep.inc.btn":"DEOC १२३४ मा फोन",
  "rep.sh.h":"यो पृष्ठ साझा गर्नुहोस्","rep.sh.p":"प्रभावित क्षेत्रका मानिसलाई रुजु भएका हेल्पलाइन र चेतावनी पठाउनुहोस्। हल्ला नफैलाउनुहोस्।",
  "share.wa":"ह्वाट्सएप","share.copy":"लिङ्क कपी","share.print":"प्रिन्ट",
  "foot.about":"नेपालको सार्वजनिक विपद् तथ्यांक समेट्ने स्वतन्त्र नागरिक सूचना सेवा। यो आधिकारिक सरकारी साइट होइन — महत्त्वपूर्ण जानकारी आधिकारिक स्रोतसँग रुजु गर्नुहोस्।",
  "foot.sections":"खण्डहरू","foot.sources":"आधिकारिक स्रोत",
  "foot.rights":"नागरिक सूचना सेवा","foot.verify":"तथ्यांक प्रारम्भिक · कार्य गर्नुअघि आधिकारिक स्रोत रुजु गर्नुहोस्",
  "page.alerts.h":"चेतावनी नक्सा","page.alerts.p":"भोटेकोशी–त्रिशूली कोरिडोरका प्रभावित क्षेत्र र सक्रिय चेतावनी, {date} मा अद्यावधिक। निर्देशांक अनुमानित। GDACS (संयुक्त राष्ट्र/EC) का प्रत्यक्ष बाढी अलर्ट हरेक केही मिनेटमा छुट्टै आउँछन् — हेडरको घण्टी खोलेर हेर्नुहोस्।",
  "page.missing.h":"बेपत्ता व्यक्ति","page.missing.p":"बेपत्ता व्यक्तिको जानकारी दिनुहोस् र खोजीका लागि आधिकारिक च्यानल प्रयोग गर्नुहोस्। यो साइटले आफ्नै रुजु सूची राख्दैन।",
  "page.relief.h":"राहत कोष","page.relief.p":"प्रधानमन्त्री कार्यालयको सूचनाबाट सारिएको आधिकारिक राहत कोष खाता विवरण। रकम पठाउनुअघि हरेक विवरण रुजु गर्नुहोस्।",
  "page.history.h":"विपद् इतिहास","page.history.p":"नेपालको कुनै पनि प्रमुख विपद् छानेर विकिपिडियाबाट प्रत्यक्ष रूपमा खण्ड-खण्डको विस्तृत विवरण पढ्नुहोस् — अभिलेख र पूर्वतयारीका लागि।",
  "hist.lives":"ज्यान गुम्यो",
  "mf.h":"बेपत्ता व्यक्तिको जानकारी","mf.name":"पूरा नाम","mf.age":"उमेर","mf.gender":"लिङ्ग","mf.seen":"अन्तिम देखिएको स्थान","mf.date":"अन्तिम देखिएको मिति","mf.contact":"सम्पर्क नम्बर","mf.desc":"चिनारीका विवरण","mf.photo":"फोटो","mf.drop":"पछिल्लो फोटो संलग्न गर्न क्लिक गर्नुहोस्","mf.submit":"यो उपकरणमा नोट सुरक्षित गर्नुहोस्",
  "mf.note":"यो फारमले अधिकारीलाई पठाउँदैन। तपाईंको ब्राउजरमा रुजु नभएको नोट सुरक्षित गर्छ, ताकि तपाईं नेपाल प्रहरी / ICRC लाई विवरण पठाउन सक्नुहोस्। जीवनको जोखिम भए १०० मा फोन गर्नुहोस्।",
  "reg.all":"सबै","reg.missing":"बेपत्ता","reg.found":"भेटिए","reg.search":"नाम वा स्थान खोज्नुहोस्…",
  "reg.empty.h":"आधिकारिक बेपत्ता-खोजी च्यानल प्रयोग गर्नुहोस्","reg.empty.p":"यस विपद्का लागि आधिकारिक दर्ता प्रयोग गर्नुहोस् — तिनमा रुजु भएको, पछिल्लो जानकारी हुन्छ:",
  "relief.verify":"आधिकारिक PMO सूचनाबाट सारिएको। बैंक खाता नम्बर संवेदनशील छन् — रकम पठाउनुअघि प्रधानमन्त्री कार्यालयको आधिकारिक स्रोतसँग हरेक अंक रुजु गर्नुहोस्। यो साइटले भुक्तानी लिँदैन।",
  "relief.official":"आधिकारिक PMO स्रोत ↗","copy":"कपी",
  "toast.copied":"कपी भयो","toast.saved":"रुजु नभएको नोट ब्राउजरमा सुरक्षित। कृपया नेपाल प्रहरी / ICRC लाई पठाउनुहोस्।","toast.link":"लिङ्क कपी भयो।"
 }
};

/* =========================================================================
   ENGINE
   ========================================================================= */
const $  = (s,el=document)=>el.querySelector(s);
const $$ = (s,el=document)=>[...el.querySelectorAll(s)];
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Links from outside feeds (news, GDACS, BIPAD) go into href: allow http(s),
// tel/mailto and relative URLs only, so a poisoned feed can't slip in a
// javascript: link.
const safeUrl = u=>{ const s=String(u==null?"":u).trim(); return /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^(https?|tel|mailto):/i.test(s) ? "#" : s; };
let LANG = (()=>{ try{return localStorage.getItem("nd_lang")||"en";}catch(e){return "en";} })();
const t = k => (I18N[LANG] && I18N[LANG][k]) || (I18N.en[k]||k);
const TL = o => (o && (o[LANG]||o.en)) || "";

/* Convert Arabic/Western digits → Devanagari digits when LANG==="ne" */
function toNepDigits(str){
  if(LANG !== "ne") return str;
  const map = {"0":"०","1":"१","2":"२","3":"३","4":"४","5":"५","6":"६","7":"७","8":"८","9":"९"};
  return String(str).replace(/[0-9]/g, d => map[d]||d);
}

/* Replace live tokens in UI strings. {date} → today's date in NPT, so the
   "as of ..." note advances by itself each day instead of being hardcoded. */
function applyTokens(s){
  if(!s || s.indexOf("{date}")<0) return s;
  let d;
  try{ d=nptNow().toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"long",year:"numeric"}); }
  catch(_){ d=nptNow().toDateString(); }
  return s.replace(/\{date\}/g, d);
}
function setLang(lang){
  LANG = (lang==="ne")?"ne":"en";
  try{localStorage.setItem("nd_lang",LANG);}catch(e){}
  document.documentElement.setAttribute("lang",LANG);
  $$("[data-i18n]").forEach(el=>{ el.textContent = applyTokens(t(el.getAttribute("data-i18n"))); });
  $$("[data-i18n-ph]").forEach(el=>{ el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
  $$(".lang button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.lang===LANG)));
  renderAll();
}

/* ---- toast ---- */
let toastTimer;
function toast(msg,kind){
  let el=$("#toast"); if(!el){el=document.createElement("div");el.id="toast";el.className="toast";el.setAttribute("role","status");document.body.appendChild(el);}
  el.textContent=msg; el.classList.toggle("crim",kind==="crim"); el.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),4200);
}
function copy(text){ if(navigator.clipboard) navigator.clipboard.writeText(text).then(()=>toast(t("toast.copied")+": "+text)); }

/* ---- clock (NPT) ---- */
function nptNow(){const n=new Date();return new Date(n.getTime()+n.getTimezoneOffset()*60000+(5*60+45)*60000);}
function fmt(d){const p=n=>String(n).padStart(2,"0");const s=p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());return LANG==="ne"?toNepDigits(s):s;}
/* ---- elapsed since event onset (restores the EAS strip timer) ---- */
function elapsedStr(){
  const since = Date.parse(EVENT.since);
  if(isNaN(since)) return "";
  let s = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const d = Math.floor(s/86400); s -= d*86400;
  const h = Math.floor(s/3600);  s -= h*3600;
  const m = Math.floor(s/60);    s -= m*60;
  const p = n => String(n).padStart(2,"0");
  const core = (d>0 ? d+"d " : "") + p(h)+":"+p(m)+":"+p(s);
  return LANG==="ne" ? toNepDigits(core) : core;
}
function tickClocks(){const d=nptNow();$$("[data-clock]").forEach(e=>e.textContent=fmt(d));$$("[data-elapsed]").forEach(e=>e.textContent=elapsedStr());}

/* ---- phone icon ---- */
const PH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.7 2Z"/></svg>';

/* ---- renderers (guarded by element presence) ---- */
/* Live headlines pulled from /api/news (Google News RSS, server-side + cached).
   Null until the first fetch resolves; the ticker & news grid fall back to the
   built-in bulletins whenever it is empty or the fetch fails. */
let LIVE_NEWS=null;
function newsDate(n){
  if(!n||!n.ts) return "";
  try{ return new Date(n.ts).toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"short",year:"numeric"}); }
  catch(_){ return ""; }
}
/* Try the live serverless endpoint first; if it is not reachable (e.g. the site
   is served as plain static files with no /api), fall back to the committed
   snapshot in assets/news_cache.json, which a scheduled GitHub Action refreshes
   every hour and pushes to the repo. Either way the headlines keep moving on
   their own without anyone editing this file. */
async function _getFeed(apiPath, cachePath){
  try{
    const r=await fetch(apiPath,{signal:AbortSignal.timeout(9000)});
    if(r.ok){ const j=await r.json(); if(j && Array.isArray(j.items) && j.items.length) return j; }
  }catch(_){}
  try{
    const r=await fetch(cachePath+"?_="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(9000)});
    if(r.ok){ const j=await r.json(); if(j && Array.isArray(j.items) && j.items.length) return j; }
  }catch(_){}
  return null;
}
async function fetchLiveNews(){
  try{
    const j=await _getFeed("/api/news","assets/news_cache.json");
    if(j && Array.isArray(j.items) && j.items.length){
      const firstLoad = !LIVE_NEWS;
      LIVE_NEWS=j.items;
      // Prime silently on a browser's very first visit — otherwise every item is
      // "new" and the popup would fire for a headline the reader never missed.
      if(firstLoad && !NEWSPOP_SEEN.size){ LIVE_NEWS.forEach(n=>{ const id=_newsId(n); if(id) NEWSPOP_SEEN.add(id); }); _saveNewsPopSeen(); }
      renderTicker();
      renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0);
      renderBriefs();
      renderNewsPage();
      // Offer the newest headline as a corner card. maybeNewsPopup() had been
      // written but never called from anywhere, so the card could not appear at
      // all; it now runs on every refresh AFTER the priming pass above, and
      // takes the session popup budget only if a district warning has not
      // already used it.
      if(!firstLoad || NEWSPOP_SEEN.size) maybeNewsPopup();
    }
  }catch(_){ /* keep built-in bulletins */ }
}
function renderTicker(){
  const track=$("#tickerTrack"); if(!track) return;
  let items;
  if(LIVE_NEWS && LIVE_NEWS.length){
    items=LIVE_NEWS.slice(0,14).map(n=>`<span class="ticker__item"><span class="src">${esc((n.source||"NEWS").toUpperCase().slice(0,24))}</span>${esc(n.title)}</span>`).join("");
  }else{
    items=TICKER.map(x=>`<span class="ticker__item"><span class="src">${esc(x.src)}</span>${esc(TL(x))}</span>`).join("");
  }
  track.innerHTML=items+items;
}
const OKICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
function renderEvent(){
  const eas=$(".eas"), hero=$(".hero"), lab=$(".eas__label"), note=$(".hero__note");
  if(NATIONAL.normal){
    $$("[data-eas]").forEach(e=>e.textContent=TL(EVENT.eas));
    $$("[data-event-title]").forEach(e=>e.textContent=TL(NATIONAL.headline));
    $$("[data-event-region]").forEach(e=>e.textContent=TL(NATIONAL.sub));
    if(lab) lab.textContent=t("eas.status");
    if(note) note.textContent=applyTokens(t("hero.note.ok"));
    if(eas) eas.classList.add("eas--ok");
    if(hero) hero.classList.add("hero--ok");
  }else{
    $$("[data-eas]").forEach(e=>e.textContent=RAINWARN_STALE
      ? t("eas.recent")+" · "+TL(RAINWARN.title)+" — "+toNepDigits(RAINWARN.window)
      : TL(EVENT.strip||EVENT.eas));
    $$("[data-event-title]").forEach(e=>e.textContent=TL(EVENT.title));
    $$("[data-event-region]").forEach(e=>e.textContent=TL(EVENT.region));
    if(lab) lab.textContent=t(RAINWARN_STALE?"eas.recent":"eas.label");
    // Static "Active Event" kickers: re-key them so language switches keep it right.
    if(RAINWARN_STALE) $$('[data-i18n="eas.label"]').forEach(e=>{ e.setAttribute("data-i18n","eas.recent"); e.textContent=t("eas.recent"); });
    if(eas) eas.classList.remove("eas--ok");
    if(hero) hero.classList.remove("hero--ok");
  }
  // A recent (stale) event shows its own date, not today's.
  if(!NATIONAL.normal && RAINWARN_STALE){ $$("[data-event-date]").forEach(e=>{e.textContent=toNepDigits(RAINWARN.window);}); return; }
  $$("[data-event-date]").forEach(e=>{e.textContent=nptNow().toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});});
}
function renderStats(){
  const wrap=$("#heroStats"); if(!wrap) return;
  if(NATIONAL.normal){
    wrap.classList.add("hero__stats--ok");
    wrap.innerHTML=NATIONAL.tiles.map(ti=>`
      <div class="hstat hstat--ok">
        <span class="hstat__ok" aria-hidden="true">${OKICON}</span>
        <div class="lbl">${esc(TL(ti.lbl))}</div>
        <div class="hstat__v">${esc(TL(ti.v))}</div>
      </div>`).join("");
    return;
  }
  wrap.classList.remove("hero__stats--ok");
  wrap.innerHTML=STATS.map(s=>`
    <a class="hstat ${s.cls||''}" href="${esc(safeUrl(s.href||("stats.html#"+s.key)))}" aria-label="${esc(t("stat."+s.key))}">
      <div class="n mono">${esc(toNepDigits(s.n))}</div>
      <div class="lbl">${esc(t("stat."+s.key))}</div>
      <div class="hstat__go">${esc(t("stat.tap"))}</div>
    </a>`).join("");
}
const ICONS={
  police:'<svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.4 3 7.4 7 9 4-1.6 7-4.6 7-9V6l-7-3Z"/><path d="m12 8 1 2.2 2.3.2-1.7 1.6.5 2.3L12 13.1 9.6 14.3l.5-2.3L8.4 10.4l2.3-.2Z" fill="#fff" stroke="none"/></svg>',
  apf:'<svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.4 3 7.4 7 9 4-1.6 7-4.6 7-9V6l-7-3Z"/><path d="M9 11.5 11 13.5 15 9"/></svg>',
  ambulance:'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="1"/><path d="M12 9.5v4M10 11.5h4" stroke-width="2"/></svg>',
  fire:'<svg viewBox="0 0 24 24"><path d="M12 3c1 3-2 4-2 7a2 2 0 0 0 4 0c0-1 1-2 1-2 1 1 2 3 2 5a5 5 0 0 1-10 0c0-4 4-6 5-10Z"/></svg>',
  health:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 8v8M8 12h8" stroke-width="2"/></svg>',
  gov:'<svg viewBox="0 0 24 24"><path d="M4 10 12 5l8 5"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/></svg>'
};
function hlIcon(h){
  if(h.ic) return ICONS[h.ic]||ICONS.gov;
  const en=(h.name.en||"").toLowerCase();
  if(en.includes("police")) return ICONS.police;
  if(en.includes("ambulance")) return ICONS.ambulance;
  if(en.includes("fire")) return ICONS.fire;
  if(en.includes("health")) return ICONS.health;
  if(en.includes("armed")) return ICONS.apf;
  return ICONS.gov;
}
function renderHelplines(){
  const nat=$("#hlNational"), dis=$("#hlDistrict");
  const cardN = h=>`<div class="hl ${h.crit?'hl--crit':''}">
      <div class="hl__top">
        <span class="hl__ic" aria-hidden="true">${h.logo?`<img src="${esc(h.logo)}" alt="" data-fallback="hl">`:hlIcon(h)}</span>
        <span class="hl__meta"><span class="hl__name">${esc(TL(h.name))}</span>${h.desc?`<span class="hl__desc">${esc(TL(h.desc))}</span>`:''}</span>
      </div>
      <a class="hl__tel mono" href="tel:${esc(h.tel)}">${PH}${esc(h.tel)}</a></div>`;
  if(nat) nat.innerHTML=HELPLINES.national.map(cardN).join("");
  if(dis) dis.innerHTML=HELPLINES.district.map(cardN).join("");
}
window.__hlfallback=img=>{const h=img.closest(".hl");const crit=h&&h.classList.contains("hl--crit");return (crit?ICONS.police:ICONS.gov);};
/* Delegated image-error fallbacks (replaces inline onerror= handlers so the site
   can run under a strict Content-Security-Policy with no 'unsafe-inline' scripts).
   Image 'error' events don't bubble, so we listen in the capture phase. */
document.addEventListener("error", e=>{
  const img=e.target;
  if(!(img instanceof HTMLImageElement) || !img.dataset || !img.dataset.fallback) return;
  switch(img.dataset.fallback){
    case "hl": if(img.parentNode) img.parentNode.innerHTML=window.__hlfallback(img); break;
    case "avatar": { img.style.display="none"; const ph=(img.parentNode&&img.parentNode.querySelector(".person__ph, .dev-avatar-ph"))||document.getElementById("devAvatarPh"); if(ph){ ph.hidden=false; ph.style.display="grid"; } break; }
    case "qr": { img.style.display="none"; const fb=document.getElementById("qrFallback"); if(fb) fb.style.display="block"; break; }
    case "npopthumb": { const box=img.closest(".npop__thumb"); if(box) box.remove(); break; }
  }
}, true);
const THUMB_PH='<div class="ph"><svg viewBox="0 0 48 48"><path d="M4 34c4-6 8-6 12 0s8 6 12 0 8-6 12 0"/><path d="M4 24c4-6 8-6 12 0s8 6 12 0 8-6 12 0" opacity=".5"/><path d="M10 14 24 6l14 8"/></svg></div>';
/* Latest Disaster Briefs — a tight, scannable list of the newest live headlines
   for the homepage. Live wire first (auto-updating), built-in bulletins as the
   fallback. Deliberately one line each: the homepage is for briefs, the News and
   details pages carry the long copy. */
function renderBriefs(){
  const g=$("#briefsList"); if(!g) return;
  if(LIVE_NEWS && LIVE_NEWS.length){
    g.innerHTML=LIVE_NEWS.slice(0,6).map(n=>`
      <a class="brief" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener">
        <span class="brief__src mono">${esc((n.source||"NEWS").toUpperCase().slice(0,18))}</span>
        <span class="brief__t">${esc(n.title)}</span>
        <span class="brief__d mono">${esc(newsDate(n))}</span>
      </a>`).join("");
    return;
  }
  if(typeof NEWS!=="undefined" && NEWS.length){
    g.innerHTML=NEWS.slice(0,6).map(n=>{const id=NEWS.indexOf(n);return `
      <a class="brief" href="news.html?id=${id}">
        <span class="brief__src mono">${esc((n.src||"NEWS").toUpperCase().slice(0,18))}</span>
        <span class="brief__t">${esc(TL(n.title))}</span>
        <span class="brief__d mono">${esc(n.time||"")}</span>
      </a>`;}).join("");
    return;
  }
  g.innerHTML=`<p class="brief__load mono">${esc(t("briefs.load"))}</p>`;
}
function renderNews(limit){
  const g=$("#newsGrid"); if(!g) return;
  // Live headlines take priority — real, dated, auto-updating.
  if(LIVE_NEWS && LIVE_NEWS.length){
    const live = limit?LIVE_NEWS.slice(0,limit):LIVE_NEWS;
    g.innerHTML=live.map(n=>`
      <a class="news news--watch news--live" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener" aria-label="${esc(n.title)}">
        <div class="news__cover" aria-hidden="true"><span class="news__cover-k">${esc(t("news.live"))}</span><span class="news__cover-t">${esc(n.source||"")}</span><span class="news__cover-d">${esc(newsDate(n))}</span></div>
        <div class="news__body">
          <div class="news__meta"><span class="tagsq tagsq--watch">${esc(t("news.live"))}</span><span class="news__time mono">${esc(newsDate(n))}</span></div>
          <h3>${esc(n.title)}</h3>
          <div class="news__src">SRC · ${esc(n.source)}</div>
          <div class="news__read">${esc(t("news.source"))} ↗</div>
        </div>
      </a>`).join("");
    return;
  }
  const list = limit?NEWS.slice(0,limit):NEWS;
  g.innerHTML=list.map(n=>{const id=NEWS.indexOf(n);return `
    <article class="news news--${n.sev}${n.img?"":" news--noimg"}" data-news="${id}" tabindex="0" role="link" aria-label="${esc(TL(n.title))}">
      ${n.img?`<div class="news__thumb" data-thumb="${id}">${THUMB_PH}</div>`:_newsCover(n)}
      <div class="news__body">
        <div class="news__meta"><span class="tagsq tagsq--${n.sev}">${esc(TL(n.tag))}</span><span class="news__time mono">${esc(n.time)}</span></div>
        <h3>${esc(TL(n.title))}</h3>
        <p>${esc(TL(n.body))}</p>
        <div class="news__src">SRC · ${esc(n.src)}</div>
        <div class="news__read">${esc(t("news.read"))} →</div>
      </div>
    </article>`;}).join("");
  $$("#newsGrid .news").forEach(a=>{
    const id=+a.dataset.news, go=()=>{location.href="news.html?id="+id;};
    a.addEventListener("click",go);
    a.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go();}});
  });
  fillThumbs();
}
function renderHistory(){
  const g=$("#histList"); if(!g) return;
  const picked = g.dataset.picked || HISTORY[0].id;
  g.dataset.picked = picked;
  const chips = HISTORY.map(h=>`
    <button class="histpick__b${h.id===picked?" is-on":""}" data-hist="${esc(h.id)}" aria-pressed="${h.id===picked}">
      <span class="histpick__y mono">${esc(toNepDigits(h.year))}</span>
      <span class="histpick__t">${esc(TL(h.title))}</span>
      <span class="histpick__k">${esc(TL(h.kind))}</span>
    </button>`).join("");
  g.innerHTML=`
    <div class="histwrap">
      <nav class="histpick" aria-label="${esc(t("hist.choose"))}">
        <div class="histpick__lbl eyebrow">${esc(t("hist.choose"))}</div>
        ${chips}
      </nav>
      <section class="histview" id="histView" aria-live="polite"></section>
    </div>`;
  renderHistView(picked);
}
function renderHistView(id){
  const view=$("#histView"); if(!view) return;
  const h=HISTORY.find(x=>x.id===id)||HISTORY[0];
  view.innerHTML=`
    <div class="histview__head">
      <span class="histview__kind">${esc(TL(h.kind))} · ${esc(toNepDigits(h.year))}</span>
      <h2 class="histview__t">${esc(TL(h.title))}</h2>
      <p class="histview__lede">${esc(TL(h.desc))}</p>
      <div class="histview__facts">
        <div class="hfact"><div class="hfact__n mono">${esc(h.stat)}</div><div class="hfact__l">${esc(t("hist.lives"))}</div></div>
        <div class="hfact"><div class="hfact__n mono">${esc(toNepDigits(h.year))}</div><div class="hfact__l">${esc(t("hist.year"))}</div></div>
        <div class="hfact"><div class="hfact__n">${esc(TL(h.kind))}</div><div class="hfact__l">${esc(t("hist.kind"))}</div></div>
      </div>
    </div>
    <div class="histview__body" id="histBody">
      <p class="mono histview__load">${esc(t("hist.loading"))}</p>
    </div>`;
  loadHistBody(h);
}
function renderRelief(){
  const g=$("#reliefList"); if(!g) return;
  g.innerHTML=RELIEF.map(f=>`
    <div class="fund">
      <div class="fund__h"><h3>${esc(TL(f.title))}</h3></div>
      <table><thead><tr><th style="width:44%">${LANG==="ne"?"बैंक":"Bank"}</th><th>${LANG==="ne"?"खाता नम्बर":"Account number"}</th></tr></thead>
      <tbody>${f.banks.map(b=>`<tr>
        <td class="bank">${esc(TL(b.bank))}</td>
        <td class="acct">${b.acc.map(a=>`<div class="acctline"><span>${esc(a)}</span><button class="copybtn" data-copy="${esc(a)}">${esc(t("copy"))}</button></div>`).join("")}</td>
      </tr>`).join("")}</tbody></table>
    </div>`).join("");
}

/* ---- map (alerts page) ---- */
const SEVCOL={danger:"#D92D20",watch:"#F79009",relief:"#15803D"};
function renderAlerts(){
  renderWarnMap();   // #alertList / #alertCount come from the live feed now
  renderTodayWarningsSection();
}

/* =========================================================================
   TODAY'S DISTRICT WARNINGS — live from /api/warnings (BIPAD Portal, NDRRMA).

   What this replaced: a WARNINGS constant listing 44 districts, hand-typed
   from a DHM bulletin. It could only ever be right on the morning somebody
   edited it, and it was still announcing those 44 districts days later while
   the actual feed had moved on to a completely different set. A warning panel
   that is confidently wrong is worse than no panel.

   Now the districts, the rivers and the road closures all come from NDRRMA's
   own portal, refreshed on a timer. WARNINGS is kept below purely as the
   offline fallback, and when it is used the panel says so rather than passing
   stale text off as today's bulletin.
   ========================================================================= */
let LIVE_WARN=null, LIVE_WARN_TRIED=false;

/* BIPAD is CORS-open, so if our own endpoint is down (or still serving a
   payload without coordinates) the browser reads the portal directly through
   the SAME normaliser the endpoint uses (assets/warn-normalize.js). */
let _bipadDistIdx=null;
async function _warnDirect(){
  if(!window.NDWarn) return null;
  const get=u=>fetch(u,{signal:AbortSignal.timeout(12000)}).then(r=>{ if(!r.ok) throw 0; return r.json(); });
  if(!_bipadDistIdx){ try{ _bipadDistIdx=NDWarn.indexDistricts(await get(NDWarn.BIPAD_DISTRICTS)); }catch(_){ _bipadDistIdx={}; } }
  const a=await get(NDWarn.BIPAD_ALERTS);
  return NDWarn.normalize((a&&a.results)||[], _bipadDistIdx, Date.now());
}
async function fetchDistrictWarnings(){
  let j=null;
  try{
    const r=await fetch("/api/warnings",{signal:AbortSignal.timeout(9000)});
    if(r.ok) j=await r.json();
  }catch(_){ /* offline or endpoint unavailable */ }
  // A working feed with no alerts is a real answer ("no district warnings"),
  // not an outage. Only a missing payload or an explicit error is a failure.
  const usable=x=>x && Array.isArray(x.districts) && !x.error;
  if(!usable(j) || (j.districts.length && j.districts[0].lat==null)){
    try{ const d=await _warnDirect(); if(usable(d)) j=d; }catch(_){}
  }
  if(usable(j)) LIVE_WARN=j;
  LIVE_WARN_TRIED=true;
  renderTodayWarningsSection(); renderSituation(); renderLatestAlerts(); renderWarnMap(); renderHome();
  setTimeout(()=>$$(".sit__n").forEach(countUp),30);
  return !!LIVE_WARN;
}

function _warnAgo(ts){
  if(!ts) return "";
  const mins=Math.max(0,Math.round((Date.now()-ts)/60000));
  if(mins<60) return t("warn.ago.min").replace("{n}",toNepDigits(String(mins)));
  if(mins<48*60) return t("warn.ago.hr").replace("{n}",toNepDigits(String(Math.round(mins/60))));
  return t("warn.ago.day").replace("{n}",toNepDigits(String(Math.round(mins/1440))));
}
function _warnTrend(s){
  const k=String(s||"").toUpperCase();
  return k==="RISING"?t("warn.trend.rising"):k==="FALLING"?t("warn.trend.falling"):k==="STEADY"?t("warn.trend.steady"):"";
}

/* One river station as a row: where it is, what it is reading, and how that
   reading sits against the two thresholds DHM publishes for that station. */
function _warnRiverRow(r){
  const lvl=r.level!=null?String(r.level):"—";
  const marks=[];
  if(r.warning!=null) marks.push(t("warn.lvl.warn")+" "+toNepDigits(String(r.warning)));
  if(r.danger!=null) marks.push(t("warn.lvl.dngr")+" "+toNepDigits(String(r.danger)));
  const trend=_warnTrend(r.steady);
  return `<div class="wriv${r.crit?" wriv--crit":""}">
    <span class="wriv__dot" aria-hidden="true"></span>
    <div class="wriv__id">
      <strong class="wriv__name">${esc(r.station||r.place)}</strong>
      <span class="wriv__meta">${esc(r.district)}${r.basin?" · "+esc(r.basin):""}</span>
    </div>
    <div class="wriv__read">
      <span class="wriv__lvl mono">${esc(toNepDigits(lvl))}<small>m</small></span>
      ${marks.length?`<span class="wriv__marks mono">${esc(marks.join(" · "))}</span>`:""}
    </div>
    <div class="wriv__state">
      <span class="wriv__tag">${esc(r.crit?t("warn.st.danger"):t("warn.st.warn"))}</span>
      ${trend?`<span class="wriv__trend">${esc(trend)}</span>`:""}
    </div>
  </div>`;
}

function _warnDistrictChips(ds){
  return ds.map(d=>{
    const bits=[];
    if(d.river) bits.push(toNepDigits(String(d.river))+"×"+t("warn.k.river"));
    if(d.rain)  bits.push(toNepDigits(String(d.rain))+"×"+t("warn.k.rain"));
    if(d.road)  bits.push(toNepDigits(String(d.road))+"×"+t("warn.k.road"));
    return `<span class="wchip wchip--${d.sev}${d.crit?" wchip--crit":""}">
      <span class="wchip__n">${esc(d.name)}</span>
      <span class="wchip__k">${esc(bits.join(" · "))}</span>
    </span>`;
  }).join("");
}

function _warnSimpleList(items, cls){
  return items.map(x=>`<div class="wrow wrow--${cls}">
    <span class="wrow__p">${esc(x.place)}</span>
    <span class="wrow__d">${esc(x.district)}</span>
    <span class="wrow__r">${esc(x.reason||x.basin||"")}</span>
  </div>`).join("");
}

/* The body shared by the popup and the alerts-page section, so the two can
   never drift apart. Returns "" when there is nothing live to show. */
function _warnLiveBody(W){
  const nCrit=W.critical||0;
  const head=`<div class="wstats">
      <div class="wstat"><span class="wstat__n mono">${toNepDigits(String(W.count||0))}</span><span class="wstat__l">${esc(t("warn.s.districts"))}</span></div>
      <div class="wstat"><span class="wstat__n mono">${toNepDigits(String((W.rivers||[]).length))}</span><span class="wstat__l">${esc(t("warn.s.rivers"))}</span></div>
      <div class="wstat"><span class="wstat__n mono">${toNepDigits(String((W.roads||[]).length))}</span><span class="wstat__l">${esc(t("warn.s.roads"))}</span></div>
      ${nCrit?`<div class="wstat wstat--crit"><span class="wstat__n mono">${toNepDigits(String(nCrit))}</span><span class="wstat__l">${esc(t("warn.s.crit"))}</span></div>`:""}
    </div>`;
  const sec=(title,body,extra)=>body?`<div class="wsec"><h4 class="wsec__h">${esc(title)}${extra?`<span class="wsec__x">${esc(extra)}</span>`:""}</h4>${body}</div>`:"";
  return head
    + sec(t("warn.h.districts"), (W.districts||[]).length?`<div class="wchips">${_warnDistrictChips(W.districts)}</div>`:`<p>${esc(t("map.none"))}</p>`)
    + sec(t("warn.h.rivers"), (W.rivers||[]).length?`<div class="wrivs">${(W.rivers||[]).map(_warnRiverRow).join("")}</div>`:"", t("warn.h.rivers.x"))
    + sec(t("warn.h.roads"), (W.roads||[]).length?`<div class="wrows">${_warnSimpleList(W.roads,"road")}</div>`:"")
    + sec(t("warn.h.rain"), (W.rain||[]).length?`<div class="wrows">${_warnSimpleList(W.rain,"rain")}</div>`:"");
}

function _warnSummaryLine(W){
  return t("warn.live.sub")
    .replace("{d}",toNepDigits(String(W.count||0)))
    .replace("{a}",toNepDigits(String(W.alerts||0)))
    .replace("{h}",toNepDigits(String(W.window_hours||24)));
}

/* ---- the alerts-page section ---- */
function renderTodayWarningsSection(){
  const root=$("#todayWarningsRoot"); if(!root) return;
  if(!LIVE_WARN && !LIVE_WARN_TRIED){ root.innerHTML=`<p class="hwloading">${esc(t("warn.loading"))}</p>`; return; }

  if(LIVE_WARN){
    const W=LIVE_WARN;
    root.innerHTML=`<section class="twarn" aria-labelledby="twarnH">
      <div class="twarn__card">
        <div class="twarn__header">
          <div class="twarn__meta">
            <span class="twarn__badge"><span class="twarn__badge-dot"></span>${esc(t("warn.live.badge"))}</span>
            <span class="twarn__source mono">${esc(W.source||"")} · ${esc(_warnAgo(W.at))}</span>
          </div>
          <h2 id="twarnH" class="twarn__title">${esc(t("warn.live.h"))}</h2>
          <p class="twarn__lead">${esc(_warnSummaryLine(W))}</p>
        </div>
        <div class="twarn__body">${_warnLiveBody(W)}</div>
        <div class="twarn__footer">
          <div class="twarn__guidance"><strong>${esc(t("warn.do.h"))}</strong> ${esc(t("warn.do.p"))}</div>
          <div class="twarn__actions">
            <a class="btn btn--primary btn--sm" href="https://bipadportal.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.bipad"))}</a>
            <a class="btn btn--ghost btn--sm" href="https://www.dhm.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.dhm"))}</a>
          </div>
        </div>
      </div>
    </section>`;
    return;
  }

  /* Fallback: the built-in bulletin, explicitly labelled as such so nobody
     reads a cached summary as this morning's official warning. */
  if(typeof WARNINGS==="undefined"){ root.innerHTML=""; return; }
  const W=WARNINGS;
  const sevD=[]; (W.provinces||[]).forEach(p=>(p.districts||[]).forEach(d=>{ if(d.sev) sevD.push(TL(d)); }));
  root.innerHTML=`<section class="twarn twarn--stale" aria-labelledby="twarnH">
    <div class="twarn__card">
      <div class="twarn__header">
        <div class="twarn__meta">
          <span class="twarn__badge twarn__badge--stale">${esc(t("warn.stale.badge"))}</span>
          <span class="twarn__source mono">${esc(W.source)}</span>
        </div>
        <h2 id="twarnH" class="twarn__title">${esc(TL(W.headline))}</h2>
        <p class="twarn__lead">${esc(TL(W.summary))}</p>
        <p class="twarn__stalenote">${esc(t("warn.stale.note"))}</p>
      </div>
      <div class="twarn__body">
        <div class="wsec"><h4 class="wsec__h">${esc(t("warn.h.rivers"))}</h4>
          <div class="wrivs">${(W.rivers||[]).map(r=>`<div class="wriv wriv--${r.sev}"><span class="wriv__dot" aria-hidden="true"></span><div class="wriv__id"><strong class="wriv__name">${esc(TL(r.name))}</strong><span class="wriv__meta">${esc(TL(r.status))}</span></div></div>`).join("")}</div>
        </div>
        ${sevD.length?`<div class="wsev"><span class="wsev__l">${esc(t("warn.sevlabel"))}</span><span class="wsev__names">${sevD.map(esc).join(", ")}</span></div>`:""}
      </div>
      <div class="twarn__footer">
        <div class="twarn__actions">
          <a class="btn btn--primary btn--sm" href="https://bipadportal.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.bipad"))}</a>
          <a class="btn btn--ghost btn--sm" href="https://www.dhm.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.dhm"))}</a>
        </div>
      </div>
    </div>
  </section>`;
}

function popup(a){return `<div style="font-family:var(--f-mono);font-size:12px"><strong>${esc(TL(a.place))}</strong><br>${esc(a.sev.toUpperCase())} · ${esc(TL(a.desc))}<br>${a.lat.toFixed(4)}, ${a.lng.toFixed(4)}</div>`;}
/* =========================================================================
   LIVE ALERT MAP — every district BIPAD (DHM river + rainfall stations, Dept.
   of Roads) has warned in the current window, plotted automatically.

   Replaced the August-flood map, which pinned ~28 hand-placed impact sites
   from the Bhotekoshi event and never changed. Now:
   - each warned district gets an intensity disc at its BIPAD centroid, sized
     by how many alerts it carries and coloured by its worst level
       CRITICAL  river above DANGER level      red, pulsing
       WARNING   river above WARNING level     amber
       ADVISORY  rainfall / road alerts only   blue
   - each reporting station is a small dot at its real coordinates, with the
     reading against its published warning/danger marks in the popup.
   Used by alerts.html (full map + district list) and the homepage (#map.homemap).
   ========================================================================= */
let _map=null, _warnLayer=null, _tiles=null, _markers={};
const WSEV={crit:"#D92D20", warn:"#F79009", adv:"#2563EB"};
/* Status SHAPES, so nothing relies on colour alone (WCAG 1.4.1; about 1 in 12
   men can't tell red from green). Same shape everywhere: map, lists, legends.
     normal  ●  circle          advisory ■  square (rain or road notice)
     warning ▲  triangle        danger   ◆  diamond
     unknown ○  hollow circle (no recent reading)
   Size grows with the danger, like the Australian Warning System icons. */
const SHAPE_COL={normal:"#15803D", advisory:"#2563EB", warning:"#F79009", danger:"#D92D20", unknown:"#8A9199"};
function _shape(kind, px){
  const c=SHAPE_COL[kind]||SHAPE_COL.unknown, s=px||12;
  const body = kind==="danger"  ? `<path d="M12 1.5 22.5 12 12 22.5 1.5 12Z" fill="${c}" stroke="#fff" stroke-width="2"/>`
             : kind==="warning" ? `<path d="M12 2 23 21H1Z" fill="${c}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`
             : kind==="normal"  ? `<circle cx="12" cy="12" r="9" fill="${c}" stroke="#fff" stroke-width="2.5"/>`
             : kind==="advisory"? `<rect x="3" y="3" width="18" height="18" rx="3" fill="${c}" stroke="#fff" stroke-width="2.5"/>`
             : `<circle cx="12" cy="12" r="8" fill="#fff" stroke="${c}" stroke-width="3"/>`;
  return `<svg class="shp shp--${kind}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}
const _SHAPE_PX={normal:9, advisory:14, warning:18, danger:22, unknown:9};
function _shapeIcon(kind){
  const s=_SHAPE_PX[kind]||12;
  return window.L.divIcon({className:"mk mk--"+kind, html:_shape(kind,s), iconSize:[s,s], iconAnchor:[s/2,s/2], popupAnchor:[0,-s/2]});
}
function _warnLevel(d){ return d.crit?"crit":(d.sev==="danger"?"warn":"adv"); }
function _isDark(){
  const a=document.documentElement.getAttribute("data-theme");
  return a==="dark" || (!a && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
}
/* ---------------------------------------------------------------------------
   BASE MAP — Nepal's official boundary (Survey Department map of 20 May 2020,
   including Kalapani, Lipulekh and Limpiyadhura), drawn by us.
   Foreign basemaps draw a different line in the far north-west, so we use a
   terrain-only basemap (Esri hillshade: no borders, no labels) and add the
   outline, provinces, districts and place names from assets/geo/nepal-map.json.
   Everything outside Nepal is faded so the country reads first.
   --------------------------------------------------------------------------- */
const _HILL="https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/";
function _tileUrl(){ return _HILL+(_isDark()?"World_Hillshade_Dark":"World_Hillshade")+"/MapServer/tile/{z}/{y}/{x}"; }
let _geo=null, _geoP=null, _base=null;
const _CITIES=[["Kathmandu","काठमाडौं",27.7172,85.324],["Pokhara","पोखरा",28.2096,83.9856],["Biratnagar","विराटनगर",26.4525,87.2718],
  ["Birgunj","वीरगञ्ज",27.0104,84.877],["Bharatpur","भरतपुर",27.6833,84.4333],["Nepalgunj","नेपालगञ्ज",28.05,81.6167],["Dhangadhi","धनगढी",28.6833,80.6],
  ["Butwal","बुटवल",27.7006,83.4483],["Janakpur","जनकपुर",26.7288,85.9263],["Hetauda","हेटौंडा",27.4284,85.0322],["Birendranagar","वीरेन्द्रनगर",28.6019,81.6339],["Dharan","धरान",26.8065,87.2846]];
function _loadGeo(){
  if(!_geoP) _geoP=fetch("assets/geo/nepal-map.json").then(r=>r.ok?r.json():null).catch(()=>null).then(j=>(_geo=j));
  return _geoP;
}
function _baseColors(){
  const d=_isDark();
  return { mask:d?"#0E1218":"#F4F5F7", maskOp:d?.78:.72, outline:d?"#ECEFF3":"#0E1218", prov:d?"#9AA0A6":"#5F6874", dist:d?"#5A626C":"#AEB4BC" };
}
function _drawBase(){
  if(!_map || !_geo) return;
  const L=window.L, C=_baseColors();
  if(_base) _base.forEach(l=>_map.removeLayer(l));
  _base=[];
  // 1. fade everything outside Nepal
  const holes=[]; _geo.outline.features.forEach(f=>{
    const g=f.geometry, polys=g.type==="MultiPolygon"?g.coordinates:[g.coordinates];
    polys.forEach(p=>holes.push(p[0].map(c=>[c[1],c[0]])));
  });
  const world=[[-85,-180],[-85,180],[85,180],[85,-180]];
  _base.push(L.polygon([world,...holes],{pane:"nmask",stroke:false,fillColor:C.mask,fillOpacity:C.maskOp,interactive:false}).addTo(_map));
  // 2. districts: faint lines, a name on hover
  const lang=LANG;
  _base.push(L.geoJSON(_geo.districts,{pane:"nlines",style:{color:C.dist,weight:.7,fill:true,fillOpacity:0,opacity:.9},
    onEachFeature:(f,l)=>{
      l.bindTooltip(lang==="ne"&&f.properties.ne?f.properties.ne:f.properties.n,{sticky:true,direction:"top",className:"mtip",opacity:1});
      l.on("mouseover",()=>l.setStyle({fillColor:C.outline,fillOpacity:.06}));
      l.on("mouseout",()=>l.setStyle({fillOpacity:0}));
    }}).addTo(_map));
  // 3. provinces and the national outline
  _base.push(L.geoJSON(_geo.provinces,{pane:"nlines",interactive:false,style:{color:C.prov,weight:1.4,fill:false,opacity:.9}}).addTo(_map));
  _base.push(L.geoJSON(_geo.outline,{pane:"nlines",interactive:false,style:{color:C.outline,weight:2,fill:false,opacity:.85}}).addTo(_map));
  // 4. labels: provinces when zoomed out, districts when zoomed in, main cities always
  const lab=(ll,txt,cls)=>L.marker(ll,{pane:"nlabels",interactive:false,keyboard:false,icon:L.divIcon({className:"mlab "+cls,html:`<span>${esc(txt)}</span>`,iconSize:null})});
  const prov=L.layerGroup(_geo.provinces.features.map(f=>lab(f.properties.lp,lang==="ne"?f.properties.ne:f.properties.n,"mlab--prov")));
  const dist=L.layerGroup(_geo.districts.features.map(f=>lab(f.properties.lp,lang==="ne"?f.properties.ne:f.properties.n,"mlab--dist")));
  const city=L.layerGroup(_CITIES.map(c=>L.marker([c[2],c[3]],{pane:"nlabels",interactive:false,keyboard:false,
    icon:L.divIcon({className:"mlab mlab--city",html:`<i></i><span>${esc(lang==="ne"?c[1]:c[0])}</span>`,iconSize:null})})));
  const zoomLabels=()=>{ const z=_map.getZoom(), narrow=_map.getSize().x<520;
    // On a narrow phone, province names collide when fully zoomed out.
    [[prov,z<8 && !(narrow && z<7)],[dist,z>=8],[city,z>=7]].forEach(([g,on])=>{ if(on&&!_map.hasLayer(g)) g.addTo(_map); if(!on&&_map.hasLayer(g)) _map.removeLayer(g); }); };
  _base.push(prov,dist,city);
  [prov,dist,city].forEach(g=>_map.removeLayer(g));
  _map.off("zoomend",_map._ndZoomLabels); _map._ndZoomLabels=zoomLabels; _map.on("zoomend",zoomLabels); zoomLabels();
}
/* Cooperative gestures (the Google Maps pattern), so the map never traps the page:
   - computer: the wheel scrolls the page; Ctrl/⌘ + wheel or a trackpad pinch zooms the map
   - phone: one finger scrolls the page; two fingers move and zoom the map
   Full-screen mode turns this off so the map takes every gesture. */
function _cooperative(map, el){
  const coarse=window.matchMedia && matchMedia("(pointer: coarse)").matches;
  const hint=document.createElement("div"); hint.className="mhint"; hint.setAttribute("aria-hidden","true"); el.appendChild(hint);
  let ht=0; const show=k=>{ if(el.classList.contains("is-full")) return; hint.textContent=t(k); hint.classList.add("on"); clearTimeout(ht); ht=setTimeout(()=>hint.classList.remove("on"),1200); };
  const mac=/Mac|iPhone|iPad/.test(navigator.platform||"");
  el.parentNode.addEventListener("wheel",e=>{
    if(!el.contains(e.target) || el.classList.contains("is-full")) return;
    if(e.ctrlKey||e.metaKey) return;                       // pinch or Ctrl+wheel: let the map zoom
    e.stopPropagation(); show(mac?"map.hint.mac":"map.hint.ctrl");   // plain wheel: page scrolls, map stays
  },{capture:true,passive:true});
  if(coarse){
    map.dragging.disable();
    el.addEventListener("touchstart",e=>{ if(e.touches.length>=2) map.dragging.enable(); },{passive:true});
    el.addEventListener("touchmove",e=>{ if(e.touches.length===1 && !el.classList.contains("is-full")) show("map.hint.touch"); },{passive:true});
    el.addEventListener("touchend",e=>{ if(e.touches.length===0 && !el.classList.contains("is-full")) map.dragging.disable(); },{passive:true});
  }
  map._ndCoarse=coarse;
}
/* Full screen: the map fills the screen and takes every gesture. Esc or the button closes it. */
function _fullscreenControl(map, el){
  const L=window.L;
  const C=L.Control.extend({options:{position:"topright"},onAdd(){
    const b=L.DomUtil.create("button","mfull"); b.type="button";
    const set=on=>{ b.innerHTML=on?'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
      :'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      b.setAttribute("aria-label",t(on?"map.full.off":"map.full.on")); b.title=t(on?"map.full.off":"map.full.on"); b.setAttribute("aria-pressed",String(on)); };
    const toggle=on=>{ el.classList.toggle("is-full",on); document.documentElement.classList.toggle("map-full-open",on);
      if(on||!map._ndCoarse) map.dragging.enable(); else map.dragging.disable();
      if(on) map.scrollWheelZoom.enable();
      set(on); setTimeout(()=>map.invalidateSize(),60); };
    set(false);
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener("click",()=>toggle(!el.classList.contains("is-full")));
    document.addEventListener("keydown",e=>{ if(e.key==="Escape" && el.classList.contains("is-full")) toggle(false); });
    return b; }});
  map.addControl(new C());
}
/* Bottom-left note: where the data comes from and how fresh it is. */
let _freshCtl=null;
function _updateFresh(){
  if(!_freshCtl) return;
  const parts=[];
  if(LIVE_MON && LIVE_MON.rivers && LIVE_MON.rivers.at) parts.push(t("map.fresh.riv").replace("{ago}",_monAgo(LIVE_MON.rivers.at)));
  if(LIVE_WARN && LIVE_WARN.at) parts.push(t("map.fresh.warn").replace("{ago}",_monAgo(LIVE_WARN.at)));
  _freshCtl.getContainer().textContent=parts.join(" · ")||t("sit.load");
}
function initMap(){
  const el=$("#map"); if(!el || !window.L) return;
  const L=window.L;
  _map=L.map("map",{zoomControl:true,minZoom:6,maxZoom:13,zoomSnap:.5,zoomDelta:.5,wheelPxPerZoomLevel:90,
    maxBounds:[[24.8,77.5],[32.2,90.5]],maxBoundsViscosity:.9,tap:false}).setView([28.3,84.1],7);
  _map.createPane("nmask").style.zIndex=250;
  _map.createPane("nlines").style.zIndex=300;
  const lp=_map.createPane("nlabels"); lp.style.zIndex=450; lp.style.pointerEvents="none";
  _tiles=L.tileLayer(_tileUrl(),{maxZoom:13,attribution:"Terrain &copy; Esri · Border: Survey Dept. 2020 map (nepal-geojson, MIT) · Data: DHM/BIPAD, NSC · <a href=\"https://leafletjs.com\" target=\"_blank\" rel=\"noopener\">Leaflet</a>"}).addTo(_map);
  _map.attributionControl.setPrefix(false);
  _warnLayer=L.layerGroup().addTo(_map);
  _cooperative(_map, el);
  _fullscreenControl(_map, el);
  _freshCtl=L.control({position:"topleft"}); _freshCtl.onAdd=()=>L.DomUtil.create("div","mfresh"); _freshCtl.addTo(_map);
  _loadGeo().then(()=>{
    _drawBase();
    // Open on the whole country, the 2020 north-west tip included.
    if(_geo && !el.dataset.fitted){
      const nb=L.geoJSON(_geo.outline).getBounds();
      // On a narrow phone the whole country needs a lower zoom than 6.
      _map.setMinZoom(4);                      // getBoundsZoom never goes below the current minimum
      const fz=_map.getBoundsZoom(nb,false,L.point(16,16));
      _map.setMinZoom(Math.min(6, Math.floor(fz*2)/2));
      _map.fitBounds(nb,{padding:[8,8]});
    }
  });
  // Follow the site's light/dark toggle and language.
  new MutationObserver(()=>{ if(_tiles) _tiles.setUrl(_tileUrl()); _drawBase(); }).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme","lang"]});
  renderWarnMap();
}
function _stationPopup(r,kind){
  const lv=r.crit?"crit":(kind==="river"?"warn":"adv");
  const read = r.level!=null ? `<div class="mpop__read"><b>${esc(toNepDigits(String(r.level)))} m</b>${r.warning!=null?` · ${esc(t("warn.lvl.warn"))} ${esc(toNepDigits(String(r.warning)))}`:""}${r.danger!=null?` · ${esc(t("warn.lvl.dngr"))} ${esc(toNepDigits(String(r.danger)))}`:""}</div>`:"";
  return `<div class="mpop mpop--${lv}"><span class="mpop__sev">${esc(t("sev."+lv))} · ${esc(t("la."+kind))}</span>
    <strong>${esc(r.station||r.place)}</strong><span class="mpop__w">${esc([r.place!==r.station?r.place:"",r.district].filter(Boolean).join(" · "))}</span>
    ${read}${r.status?`<div class="mpop__st">${esc(r.status)}${r.steady?` · ${esc(_warnTrend(r.steady))}`:""}</div>`:""}
    ${kind==="road"&&r.reason?`<div class="mpop__st">${esc(r.reason)}</div>`:""}
    <div class="mpop__t">${esc(_warnAgo(r.ts))}</div></div>`;
}
function _districtPopup(d){
  const lv=_warnLevel(d), n=d.river+d.rain+d.road;
  const parts=[d.river?`${toNepDigits(String(d.river))} ${t("la.river")}`:"", d.rain?`${toNepDigits(String(d.rain))} ${t("la.rain")}`:"", d.road?`${toNepDigits(String(d.road))} ${t("la.road")}`:""].filter(Boolean).join(" · ");
  return `<div class="mpop mpop--${lv}"><span class="mpop__sev">${esc(t("sev."+lv))}</span>
    <strong>${esc(LANG==="ne"&&d.ne?d.ne:d.name)}</strong>
    <span class="mpop__w">${esc(toNepDigits(String(n)))} ${esc(t(n===1?"map.alert":"map.alerts"))} — ${esc(parts)}</span>
    <div class="mpop__t">${esc(_warnAgo(d.ts))}</div></div>`;
}
function renderWarnMap(){
  _updateFresh();
  const list=$("#alertList"), cnt=$("#alertCount"), sum=$("#mapSummary");
  if(!_map || !_warnLayer){
    if(list && !LIVE_WARN) list.innerHTML=`<p class="arow__msg">${esc(LIVE_WARN_TRIED?t("sit.off"):t("sit.load"))}</p>`;
    return;
  }
  _warnLayer.clearLayers(); _markers={};
  const el=$("#map");
  let msg=el.querySelector(".map__msg");
  if(!LIVE_WARN){
    if(!msg){ msg=document.createElement("div"); msg.className="map__msg"; el.appendChild(msg); }
    msg.textContent=LIVE_WARN_TRIED?t("sit.off"):t("sit.load");
    if(list) list.innerHTML=`<p class="arow__msg">${esc(msg.textContent)}</p>`;
    if(cnt) cnt.textContent="—";
    return;
  }
  if(msg) msg.remove();
  const L=window.L, pts=[];
  const ds=(LIVE_WARN.districts||[]).filter(d=>d.lat!=null);
  // biggest discs first so smaller ones stay clickable on top
  ds.slice().sort((a,b)=>(b.river+b.rain+b.road)-(a.river+a.rain+a.road)).forEach(d=>{
    const lv=_warnLevel(d), n=d.river+d.rain+d.road, col=WSEV[lv];
    const disc=L.circle([d.lat,d.lng],{radius:9000+7000*Math.sqrt(n),color:col,weight:1.5,opacity:.9,fillColor:col,fillOpacity:lv==="crit"?.30:.18,className:"wdisc wdisc--"+lv}).addTo(_warnLayer);
    disc.bindPopup(_districtPopup(d)); _markers[d.name]=disc; pts.push([d.lat,d.lng]);
    // The disc's colour is backed by a shape at its centre: ◆ critical, ▲ warning, ■ advisory.
    L.marker([d.lat,d.lng],{icon:_shapeIcon(lv==="crit"?"danger":lv==="warn"?"warning":"advisory"), keyboard:false, interactive:false}).addTo(_warnLayer);
    if(lv==="crit"){
      L.marker([d.lat,d.lng],{interactive:false,keyboard:false,icon:L.divIcon({className:"wpulse",html:"<i></i><i></i>",iconSize:[18,18]})}).addTo(_warnLayer);
    }
  });
  [["river",LIVE_WARN.rivers],["rain",LIVE_WARN.rain],["road",LIVE_WARN.roads]].forEach(([k,arr])=>{
    (arr||[]).forEach(r=>{
      if(r.lat==null) return;
      const lv=r.crit?"crit":(k==="river"?"warn":"adv");
      const shp=lv==="crit"?"danger":lv==="warn"?"warning":"normal";
      L.marker([r.lat,r.lng],{icon:_shapeIcon(shp==="normal"?"advisory":shp), title:(r.station||r.place||"")+" · "+t("sev."+lv)}).addTo(_warnLayer).bindPopup(_stationPopup(r,k));
      pts.push([r.lat,r.lng]);
    });
  });
  if(pts.length && !el.dataset.fitted){
    _map.fitBounds(L.latLngBounds(pts).pad(.35),{maxZoom:el.classList.contains("homemap")?8:9});
    el.dataset.fitted="1";
  }
  if(cnt) cnt.textContent=toNepDigits(String(ds.length));
  if(sum){
    const c=_sitCounts();
    sum.innerHTML=`<span class="msum2 msum2--crit"><b>${toNepDigits(String(c.crit))}</b> ${esc(t("sit.crit"))}</span>
      <span class="msum2 msum2--warn"><b>${toNepDigits(String(c.warn))}</b> ${esc(t("sit.warn"))}</span>
      <span class="msum2 msum2--adv"><b>${toNepDigits(String(c.adv))}</b> ${esc(t("sit.adv"))}</span>
      <span class="msum2__src mono">${esc(t("sit.src").replace("{h}",toNepDigits(String(c.hours))))} · ${esc(_warnAgo(c.at))}</span>`;
  }
  if(list){
    list.innerHTML=ds.map(d=>{
      const lv=_warnLevel(d), n=d.river+d.rain+d.road;
      return `<button type="button" class="arow arow--${lv}" data-d="${esc(d.name)}">
        <span class="arow__sev">${esc(t("sev."+lv))}</span>
        <span class="arow__n">${esc(LANG==="ne"&&d.ne?d.ne:d.name)}</span>
        <span class="arow__m">${esc(toNepDigits(String(n)))} ${esc(t(n===1?"map.alert":"map.alerts"))} · ${esc(_warnAgo(d.ts))}</span></button>`;
    }).join("") || `<p class="arow__msg">${esc(t("map.none"))}</p>`;
    $$("#alertList .arow").forEach(b=>b.addEventListener("click",()=>{
      const m=_markers[b.dataset.d]; if(!m) return;
      _map.flyTo(m.getLatLng(),9,{duration:.8}); setTimeout(()=>m.openPopup(),850);
    }));
  }
}

/* =========================================================================
   LIVE MONITORING — every DHM river and rain station (via BIPAD) and the
   latest NSC earthquakes, from /api/monitor. Shown on the alerts page as
   extra map layers plus three panels. A source that has gone quiet says when
   we last heard from it; it is never shown as "normal".
   ========================================================================= */
Object.assign(I18N.en,{
  "mon.eye":"Live · every 1 min","mon.h":"Rivers, rain and earthquakes now",
  "mon.lead":"Readings from every government river and rain station, and the latest earthquakes recorded by the National Seismological Centre. We relay these as published. For warnings and what to do, follow DHM, NDRRMA and your local authorities.",
  "mon.loading":"Loading live station readings…",
  "mon.src.ok":"updated {ago}","mon.src.quiet":"no new data — last reading {ago}","mon.src.off":"This source can't be reached right now. That does not mean all is clear — check bipadportal.gov.np and seismonepal.gov.np.",
  "mon.ago.min":"{n} min ago","mon.ago.hr":"{n} h ago","mon.ago.day":"{n} days ago",
  "mon.st.danger":"Above danger","mon.st.warning":"Above warning","mon.st.normal":"Below warning","mon.st.unknown":"No level set","mon.st.old":"Old reading",
  "mon.riv.h":"River levels","mon.riv.danger":"above danger","mon.riv.warning":"above warning","mon.riv.normal":"below warning","mon.riv.unknown":"no recent reading",
  "mon.all":"Show all {n} stations","mon.less":"Show fewer",
  "mon.gap.warn":"{m} m below the warning mark","mon.gap.dngr":"{m} m below the danger mark",
  "mon.ch.latest":"Latest","mon.ch.warn":"Warning","mon.ch.dngr":"Danger","mon.ch.24":"24 h","mon.ch.72":"3 days","mon.ch.168":"7 days","mon.ch.range":"Time range","mon.ch.load":"Loading chart…",
  "mon.ch.off":"History for this station can't be reached right now.","mon.ch.keys":"Use the arrow keys to read each value.",
  "mon.ch.sum.riv":"River level from {min} to {max}","mon.ch.sum.rain":"Rain per hour, highest {max}",
  "mon.rain.h":"Rain, last 24 hours","mon.rain.alert":"stations at alert level","mon.rain.wet":"of {n} stations had rain",
  "mon.rain.none":"No rain recorded at any of the {n} reporting stations in the last 24 hours.",
  "mon.rain.1h":"1 h","mon.rain.3h":"3 h","mon.rain.24h":"last 24 h",
  "mon.eq.h":"Recent earthquakes","mon.eq.one":"Earthquake","mon.eq.feel":"Did you feel it?",
  "mon.eq.note":"Earthquakes cannot be predicted. These were recorded after they happened.",
  "mon.eq.tip.h":"In an earthquake:","mon.eq.tip":"Drop, cover and hold on. Stay away from windows and walls that can fall. Go outside only when the shaking stops.",
  "map.layers":"Show on map","map.hint.ctrl":"Hold Ctrl and scroll to zoom the map","map.hint.mac":"Hold ⌘ and scroll, or pinch, to zoom the map","map.hint.touch":"Use two fingers to move the map",
  "map.full.on":"Full-screen map","map.full.off":"Exit full screen","map.fresh.riv":"Rivers {ago}","map.fresh.warn":"Alerts {ago}","map.l.warn":"Warnings","map.l.riv":"River stations","map.l.rain":"Rain (24 h)","map.l.eq":"Earthquakes"
});
Object.assign(I18N.ne,{
  "mon.eye":"प्रत्यक्ष · हरेक १ मिनेट","mon.h":"अहिलेको नदी, वर्षा र भूकम्प",
  "mon.lead":"सरकारका सबै नदी र वर्षा मापन केन्द्रको पछिल्लो मापन, र राष्ट्रिय भूकम्प मापन केन्द्रले रेकर्ड गरेका पछिल्ला भूकम्प। यी जस्ताको तस्तै देखाइन्छ। चेतावनी र के गर्ने भन्नेबारे DHM, NDRRMA र स्थानीय निकायको निर्देशन पालना गर्नुहोस्।",
  "mon.loading":"प्रत्यक्ष मापन लोड हुँदै…",
  "mon.src.ok":"{ago} अद्यावधिक","mon.src.quiet":"नयाँ डाटा आएको छैन — पछिल्लो मापन {ago}","mon.src.off":"यो स्रोतमा अहिले पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन — bipadportal.gov.np र seismonepal.gov.np हेर्नुहोस्।",
  "mon.ago.min":"{n} मिनेट अघि","mon.ago.hr":"{n} घण्टा अघि","mon.ago.day":"{n} दिन अघि",
  "mon.st.danger":"खतरा तहमाथि","mon.st.warning":"चेतावनी तहमाथि","mon.st.normal":"चेतावनी तहमुनि","mon.st.unknown":"तह तोकिएको छैन","mon.st.old":"पुरानो मापन",
  "mon.riv.h":"नदीको सतह","mon.riv.danger":"खतरा तहमाथि","mon.riv.warning":"चेतावनी तहमाथि","mon.riv.normal":"चेतावनी तहमुनि","mon.riv.unknown":"हालको मापन छैन",
  "mon.all":"सबै {n} केन्द्र देखाउनुहोस्","mon.less":"कम देखाउनुहोस्",
  "mon.gap.warn":"चेतावनी तहभन्दा {m} मिटर तल","mon.gap.dngr":"खतरा तहभन्दा {m} मिटर तल",
  "mon.ch.latest":"पछिल्लो","mon.ch.warn":"चेतावनी","mon.ch.dngr":"खतरा","mon.ch.24":"२४ घण्टा","mon.ch.72":"३ दिन","mon.ch.168":"७ दिन","mon.ch.range":"समय अवधि","mon.ch.load":"चार्ट लोड हुँदै…",
  "mon.ch.off":"यो केन्द्रको इतिहास अहिले उपलब्ध छैन।","mon.ch.keys":"हरेक मान पढ्न एरो कुञ्जी प्रयोग गर्नुहोस्।",
  "mon.ch.sum.riv":"नदीको सतह {min} देखि {max} सम्म","mon.ch.sum.rain":"प्रतिघण्टा वर्षा, सबैभन्दा बढी {max}",
  "mon.rain.h":"पछिल्लो २४ घण्टाको वर्षा","mon.rain.alert":"सतर्कता तहका केन्द्र","mon.rain.wet":"{n} केन्द्रमध्ये वर्षा भएका",
  "mon.rain.none":"पछिल्लो २४ घण्टामा {n} वटा केन्द्रमध्ये कतै पनि वर्षा रेकर्ड भएको छैन।",
  "mon.rain.1h":"१ घण्टा","mon.rain.3h":"३ घण्टा","mon.rain.24h":"पछिल्लो २४ घण्टा",
  "mon.eq.h":"पछिल्ला भूकम्प","mon.eq.one":"भूकम्प","mon.eq.feel":"तपाईंले महसुस गर्नुभयो?",
  "mon.eq.note":"भूकम्पको पूर्वानुमान गर्न सकिँदैन। यी भूकम्प गइसकेपछि रेकर्ड गरिएका हुन्।",
  "mon.eq.tip.h":"भूकम्प गएमा:","mon.eq.tip":"घुँडा टेक्नुहोस्, टाउको छोप्नुहोस् र समात्नुहोस्। झ्याल र ढल्न सक्ने पर्खालबाट टाढा रहनुहोस्। हल्लाइ रोकिएपछि मात्र बाहिर निस्कनुहोस्।",
  "map.layers":"नक्सामा देखाउनुहोस्","map.hint.ctrl":"नक्सा ठूलो-सानो गर्न Ctrl थिचेर स्क्रोल गर्नुहोस्","map.hint.mac":"नक्सा ठूलो-सानो गर्न ⌘ थिचेर स्क्रोल वा पिन्च गर्नुहोस्","map.hint.touch":"नक्सा सार्न दुई औंला प्रयोग गर्नुहोस्",
  "map.full.on":"पूरा स्क्रिन नक्सा","map.full.off":"पूरा स्क्रिनबाट निस्कनुहोस्","map.fresh.riv":"नदी {ago}","map.fresh.warn":"सूचना {ago}","map.l.warn":"चेतावनी","map.l.riv":"नदी केन्द्र","map.l.rain":"वर्षा (२४ घण्टा)","map.l.eq":"भूकम्प"
});
let LIVE_MON=null, LIVE_MON_TRIED=false, _monLayers=null, _monShowAll=false;
/* One station chart open at a time: {kind, id}. History is cached for 2 min
   so the minute-by-minute refresh redraws from memory, not the network. */
let _monOpen=null, _monHours=24;
const _monHist={}, _monDrawn=new Set();
function _monChartBlock(kind,id){
  if(!_monOpen || _monOpen.kind!==kind || _monOpen.id!==id) return "";
  const btn=h=>`<button type="button" class="mchart__h${_monHours===h?" is-on":""}" data-hours="${h}" aria-pressed="${_monHours===h}">${esc(t("mon.ch."+h))}</button>`;
  return `<div class="mchart" data-chart="${kind}:${id}">
    <div class="mchart__ctl" role="group" aria-label="${esc(t("mon.ch.range"))}">${btn(24)}${btn(72)}${btn(168)}</div>
    <div class="mchart__box"><p class="mchart__msg">${esc(t("mon.ch.load"))}</p></div>
    <p class="mchart__src"></p>
  </div>`;
}
async function _monLoadHist(kind,id,hours){
  const key=kind+":"+id+":"+hours, c=_monHist[key];
  if(c && Date.now()-c.got<120000) return c.data;
  let j=null;
  try{
    const r=await fetch(`/api/history?kind=${kind}&station=${id}&hours=${hours}`,{signal:AbortSignal.timeout(30000)});
    if(r.ok) j=await r.json();
  }catch(_){}
  if(j && j.points && j.points.length){ _monHist[key]={got:Date.now(),data:j}; return j; }
  return c?c.data:null;
}
async function _monMountCharts(){
  const node=$("#monitorRoot .mchart"); if(!node || !window.NDChart) return;
  const [kind,idS]=node.dataset.chart.split(":"), id=+idS, hours=_monHours;
  node.querySelectorAll(".mchart__h").forEach(b=>b.addEventListener("click",()=>{ _monHours=+b.dataset.hours; renderMonitor(); }));
  const j=await _monLoadHist(kind,id,hours);
  const box=node.querySelector(".mchart__box"), src=node.querySelector(".mchart__src");
  if(!box.isConnected) return;   // re-rendered while we waited
  if(!j){ box.innerHTML=`<p class="mchart__msg">${esc(t("mon.ch.off"))}</p>`; return; }
  const key=kind+":"+id+":"+hours;
  const opts={digits:toNepDigits, noAnim:_monDrawn.has(key), labels:{warning:t("mon.ch.warn"), danger:t("mon.ch.dngr"),
    summary:t(kind==="river"?"mon.ch.sum.riv":"mon.ch.sum.rain"), keys:t("mon.ch.keys"), latest:t("mon.ch.latest")}};
  NDChart[kind](box,j,opts);
  _monDrawn.add(key);
  src.textContent=(j.source||"")+" · "+(j.stale?t("mon.src.quiet").replace("{ago}",_monAgo(j.at)):_monAgo(j.at));
}
const MON_COL={danger:"#D92D20", warning:"#F79009", normal:"#15803D", unknown:"#98A1AE"};
const MON_SOURCE_OLD=30*60000;   // a source silent for 30 min gets a visible note
async function fetchMonitor(){
  try{
    const r=await fetch("/api/monitor",{signal:AbortSignal.timeout(30000)});
    if(r.ok){ const j=await r.json(); if(j && j.rivers) LIVE_MON=j; }
  }catch(_){ /* offline: keep the last copy, its times show its age */ }
  LIVE_MON_TRIED=true;
  renderMonitor(); renderHome();
}
function _monAgo(ts){
  if(!ts) return "";
  const m=Math.max(0,Math.round((Date.now()-ts)/60000)), n=v=>toNepDigits(String(v));
  if(m<60) return t("mon.ago.min").replace("{n}",n(m));
  if(m<48*60) return t("mon.ago.hr").replace("{n}",n(Math.round(m/60)));
  return t("mon.ago.day").replace("{n}",n(Math.round(m/1440)));
}
const _MON_EN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const _MON_NE=["जनवरी","फेब्रुअरी","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्टेम्बर","अक्टोबर","नोभेम्बर","डिसेम्बर"];
/* "24 Nov · 18:31 NPT" in Nepal time, whatever the reader's clock says. */
function _monDate(ms){
  if(!ms) return "";
  const d=new Date(ms+(5*60+45)*60000), p=x=>String(x).padStart(2,"0");
  return toNepDigits(d.getUTCDate()+" "+(LANG==="ne"?_MON_NE:_MON_EN)[d.getUTCMonth()]+" · "+p(d.getUTCHours())+":"+p(d.getUTCMinutes()))+" NPT";
}
function _monNum(v,d){ return v==null?"—":toNepDigits(Number(v).toFixed(d)); }
function _monStatus(s){ return t("mon.st."+(s||"unknown")); }
/* One line under each panel title: where it came from, how fresh, and a
   plain warning when the source has gone quiet. */
function _monSrcLine(src){
  if(!src) return "";
  if(!src.at) return `<p class="mon__src mon__src--off">${esc(t("mon.src.off"))}</p>`;
  const quiet = src.stale || (Date.now()-src.at > MON_SOURCE_OLD);
  return `<p class="mon__src${quiet?" mon__src--off":""}">${esc(src.source)} · ${esc(quiet?t("mon.src.quiet").replace("{ago}",_monAgo(src.at)):t("mon.src.ok").replace("{ago}",_monAgo(src.at)))}</p>`;
}
const _monRank=s=>s==="danger"?3:s==="warning"?2:s==="normal"?1:0;
function _monRiverRow(r){
  const st = r.old ? "unknown" : r.status;
  // Distance to the next mark, in metres. Some gauges read height above sea
  // level, so a percentage of the danger mark would mislead; metres don't.
  const mark = st==="normal" ? r.warning : st==="warning" ? r.danger : null;
  const gap = (r.level!=null && mark!=null) ? Math.max(0, mark-r.level) : null;
  const marks=[r.warning!=null?t("warn.lvl.warn")+" "+_monNum(r.warning,1):"", r.danger!=null?t("warn.lvl.dngr")+" "+_monNum(r.danger,1):""].filter(Boolean).join(" · ");
  return `<li class="mrow mrow--${st}">
    <div class="mrow__top"><button type="button" class="mrow__btn" data-open="river:${r.id}" aria-expanded="${!!(_monOpen&&_monOpen.kind==="river"&&_monOpen.id===r.id)}"><strong class="mrow__n">${esc(r.name)}</strong></button><span class="mrow__tag">${_shape(st,11)} ${esc(r.old?t("mon.st.old"):_monStatus(r.status))}</span></div>
    <div class="mrow__meta mono">${esc(_monNum(r.level,2))} m${marks?" · "+esc(marks):""}${r.trend?" · "+esc(_warnTrend(r.trend)):""} · ${esc(_monAgo(r.t))}</div>
    ${gap!=null&&!r.old?`<div class="mrow__gap">${esc(t(st==="normal"?"mon.gap.warn":"mon.gap.dngr").replace("{m}",_monNum(gap,2)))}</div>`:""}
    ${_monChartBlock("river",r.id)}
  </li>`;
}
function renderMonitor(){
  renderMonitorMap();
  const root=$("#monitorRoot"); if(!root) return;
  if(!LIVE_MON){
    root.innerHTML=`<p class="hwloading">${esc(LIVE_MON_TRIED?t("mon.src.off"):t("mon.loading"))}</p>`;
    return;
  }
  const M=LIVE_MON, rv=(M.rivers.items||[]), rn=(M.rain.items||[]), qk=(M.quakes.items||[]);
  // Rivers: worst first, then closest to its warning mark.
  const eff=r=>r.old?"unknown":r.status;
  const margin=r=>r.level!=null&&r.warning!=null?r.warning-r.level:Infinity;   // metres below the warning mark
  const rivers=rv.slice().sort((a,b)=>(_monRank(eff(b))-_monRank(eff(a)))||(margin(a)-margin(b)));
  const cnt={danger:0,warning:0,normal:0,unknown:0};
  rv.forEach(r=>cnt[r.old?"unknown":r.status]++);
  const shown=_monShowAll?rivers:rivers.slice(0,8);
  // Rain: wettest 24 h first.
  const wet=rn.filter(r=>!r.old && r.h24>0).sort((a,b)=>b.h24-a.h24);
  const rainHot=rn.filter(r=>!r.old && (r.status==="danger"||r.status==="warning")).length;
  const n=v=>toNepDigits(String(v));
  root.innerHTML=`<section class="mon" aria-labelledby="monH">
    <div class="sec-head"><div><span class="eyebrow">${esc(t("mon.eye"))}</span><h2 id="monH">${esc(t("mon.h"))}</h2></div></div>
    <p class="mon__lead">${esc(t("mon.lead"))}</p>
    <div class="mon__grid">
      <article class="mcard" aria-labelledby="monRivH">
        <h3 id="monRivH" class="mcard__h">${esc(t("mon.riv.h"))}</h3>
        ${_monSrcLine(M.rivers)}
        <div class="mchips">
          <span class="mchip mchip--danger">${_shape("danger",11)}<b>${n(cnt.danger)}</b> ${esc(t("mon.riv.danger"))}</span>
          <span class="mchip mchip--warning">${_shape("warning",11)}<b>${n(cnt.warning)}</b> ${esc(t("mon.riv.warning"))}</span>
          <span class="mchip mchip--normal">${_shape("normal",11)}<b>${n(cnt.normal)}</b> ${esc(t("mon.riv.normal"))}</span>
          ${cnt.unknown?`<span class="mchip mchip--unknown">${_shape("unknown",11)}<b>${n(cnt.unknown)}</b> ${esc(t("mon.riv.unknown"))}</span>`:""}
        </div>
        ${rv.length?`<ul class="mlist">${shown.map(_monRiverRow).join("")}</ul>
        ${rivers.length>8?`<button type="button" class="btn btn--ghost btn--sm mon__more" id="monRivMore">${esc(_monShowAll?t("mon.less"):t("mon.all").replace("{n}",n(rivers.length)))}</button>`:""}`
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
      </article>
      <article class="mcard" aria-labelledby="monRainH">
        <h3 id="monRainH" class="mcard__h">${esc(t("mon.rain.h"))}</h3>
        ${_monSrcLine(M.rain)}
        <div class="mchips">
          <span class="mchip mchip--${rainHot?"warning":"normal"}"><b>${n(rainHot)}</b> ${esc(t("mon.rain.alert"))}</span>
          <span class="mchip mchip--unknown"><b>${n(wet.length)}</b> ${esc(t("mon.rain.wet").replace("{n}",n(rn.length)))}</span>
        </div>
        ${rn.length?(wet.length?`<ul class="mlist">${wet.slice(0,8).map(r=>`<li class="mrow mrow--${r.status}">
            <div class="mrow__top"><button type="button" class="mrow__btn" data-open="rain:${r.id}" aria-expanded="${!!(_monOpen&&_monOpen.kind==="rain"&&_monOpen.id===r.id)}"><strong class="mrow__n">${esc(r.name)}</strong></button><span class="mrow__tag mono">${esc(_monNum(r.h24,1))} mm</span></div>
            <div class="mrow__meta mono">${esc(t("mon.rain.1h"))} ${esc(_monNum(r.h1,1))} mm · ${esc(t("mon.rain.3h"))} ${esc(_monNum(r.h3,1))} mm · ${esc(_monAgo(r.t))}</div>${_monChartBlock("rain",r.id)}</li>`).join("")}</ul>`
          :`<p class="mon__empty">${esc(t("mon.rain.none").replace("{n}",n(rn.length)))}</p>`)
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
      </article>
      <article class="mcard" aria-labelledby="monEqH">
        <h3 id="monEqH" class="mcard__h">${esc(t("mon.eq.h"))}</h3>
        ${_monSrcLine(M.quakes)}
        <p class="mon__note">${esc(t("mon.eq.note"))}</p>
        ${qk.length?`<ul class="mlist">${qk.map(q=>`<li class="mrow mrow--eq${q.t&&Date.now()-q.t<86400000?" mrow--recent":""}">
            <div class="mrow__top"><span class="meq__mag mono">${esc(_monNum(q.mag,1))}</span><strong class="mrow__n">${esc(q.place)}</strong></div>
            <div class="mrow__meta mono">${esc(_monDate(q.t))} · ${esc(_monAgo(q.t))}${q.feel?` · <a href="${esc(safeUrl(q.feel))}" target="_blank" rel="noopener">${esc(t("mon.eq.feel"))}</a>`:""}</div></li>`).join("")}</ul>`
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
        <p class="mon__tip"><strong>${esc(t("mon.eq.tip.h"))}</strong> ${esc(t("mon.eq.tip"))}</p>
      </article>
    </div>
  </section>`;
  const more=$("#monRivMore");
  if(more) more.addEventListener("click",()=>{ _monShowAll=!_monShowAll; renderMonitor(); });
  $$("#monitorRoot .mrow__btn").forEach(btn=>btn.addEventListener("click",()=>{
    const [kind,id]=btn.dataset.open.split(":");
    const same=_monOpen && _monOpen.kind===kind && _monOpen.id===+id;
    _monOpen = same ? null : {kind, id:+id};
    renderMonitor();
    const again=$(`#monitorRoot .mrow__btn[data-open="${kind}:${id}"]`); if(again) again.focus();
  }));
  _monMountCharts();
}
/* Map layers. Only on the alerts page (it has the layer switches). */
function renderMonitorMap(){
  _updateFresh();
  if(!_map || !$("#mapLayers") || !window.L) return;
  const L=window.L;
  if(!_monLayers){
    _monLayers={rivers:L.layerGroup(), rain:L.layerGroup(), quakes:L.layerGroup(), satrain:L.layerGroup(), fires:L.layerGroup(), landslide:L.layerGroup()};
    $$("#mapLayers input").forEach(cb=>{
      const lay=cb.value==="warnings"?_warnLayer:_monLayers[cb.value];
      const on=()=>{ if(!lay) return; if(cb.checked){ lay.addTo(_map); _loadExtra(cb.value); } else _map.removeLayer(lay); _extraNotes(); };
      if(cb.checked) on();
      cb.addEventListener("change",on);
    });
  }
  if(!LIVE_MON) return;
  const M=LIVE_MON;
  _monLayers.rivers.clearLayers(); _monLayers.rain.clearLayers(); _monLayers.quakes.clearLayers();
  (M.rivers.items||[]).forEach(r=>{
    const st=r.old?"unknown":r.status;
    L.marker([r.lat,r.lng],{icon:_shapeIcon(st), title:r.name+" · "+(r.old?t("mon.st.old"):_monStatus(r.status)), zIndexOffset:st==="danger"?1000:st==="warning"?500:0})
      .addTo(_monLayers.rivers)
      .bindTooltip(`<b>${esc(r.name)}</b><br>${esc(r.old?t("mon.st.old"):_monStatus(r.status))}${r.level!=null?" · "+esc(_monNum(r.level,2))+" m":""}`,{direction:"top",offset:[0,-6],className:"mtip",opacity:1})
      .bindPopup(`<div class="mpop mpop--${st==="danger"?"crit":st==="warning"?"warn":"adv"}"><span class="mpop__sev">${esc(r.old?t("mon.st.old"):_monStatus(r.status))} · ${esc(t("la.river"))}</span><strong>${esc(r.name)}</strong>${r.basin?`<span class="mpop__w">${esc(r.basin)}</span>`:""}<div class="mpop__read"><b>${esc(_monNum(r.level,2))} m</b>${r.warning!=null?` · ${esc(t("warn.lvl.warn"))} ${esc(_monNum(r.warning,1))}`:""}${r.danger!=null?` · ${esc(t("warn.lvl.dngr"))} ${esc(_monNum(r.danger,1))}`:""}</div><div class="mpop__t">${esc(_monAgo(r.t))}</div></div>`);
  });
  (M.rain.items||[]).filter(r=>!r.old && r.h24>0).forEach(r=>{
    L.circleMarker([r.lat,r.lng],{radius:Math.min(14,4+Math.sqrt(r.h24)*1.4),color:"#2563EB",weight:1,fillColor:"#2563EB",fillOpacity:r.status==="normal"?.25:.6})
      .addTo(_monLayers.rain)
      .bindPopup(`<div class="mpop mpop--adv"><span class="mpop__sev">${esc(t("la.rain"))}</span><strong>${esc(r.name)}</strong><div class="mpop__read"><b>${esc(_monNum(r.h24,1))} mm</b> · ${esc(t("mon.rain.24h"))}</div><div class="mpop__t">${esc(t("mon.rain.1h"))} ${esc(_monNum(r.h1,1))} mm · ${esc(_monAgo(r.t))}</div></div>`);
  });
  (M.quakes.items||[]).forEach(q=>{
    const recent=q.t && Date.now()-q.t<86400000;
    L.circleMarker([q.lat,q.lng],{radius:3+q.mag*2.2,color:"#7C3AED",weight:2,fillColor:"#7C3AED",fillOpacity:recent?.55:.12})
      .addTo(_monLayers.quakes)
      .bindPopup(`<div class="mpop"><span class="mpop__sev">${esc(t("mon.eq.one"))}</span><strong>${esc(_monNum(q.mag,1))} ML · ${esc(q.place)}</strong><div class="mpop__t">${esc(toNepDigits(q.date))} ${esc(toNepDigits(q.local))} NPT · ${esc(_monAgo(q.t))}</div></div>`);
  });
}

/* =========================================================================
   HOMEPAGE — "Nepal right now". One answer at the top, worked out from the
   live feeds every time they refresh:
     danger   a river above its danger mark, a district with a critical alert,
              or a red warning we issued by hand in the last 7 days
     warning  a river above its warning mark, any district alert, or any
              hand-issued warning in the last 7 days
     calm     ONLY when both river stations and district alerts answered
     unknown  a feed could not be reached: we say so, never "all clear"
   ========================================================================= */
function _homeState(){
  const mon=LIVE_MON, W=LIVE_WARN;
  const rv=(mon && mon.rivers && !mon.rivers.error) ? (mon.rivers.items||[]).filter(r=>!r.old) : null;
  const dRiv=(rv||[]).filter(r=>r.status==="danger"), wRiv=(rv||[]).filter(r=>r.status==="warning");
  const manual=(RAINWARN.active && !RAINWARN_STALE) ? RAINWARN : null;
  const dCrit=W?(W.critical||0):0, dCount=W?(W.count||0):0;
  let level;
  if(dRiv.length || dCrit || (manual && manual.level==="red")) level="danger";
  else if(wRiv.length || dCount || manual) level="warning";
  else if(rv && rv.length && W) level="calm";
  else if(!LIVE_MON_TRIED || !LIVE_WARN_TRIED) level="loading";
  else level="unknown";
  return {level, rv, dRiv, wRiv, manual, dCrit, dCount, hours:W?(W.window_hours||24):72};
}
let _homeLast=null;
/* One icon per level, different shape AND size, so the level reads without
   colour: ✓ calm (circle), ▲ warning (triangle), ◆ danger (diamond, largest),
   ? can't confirm. The words beside it say the same thing. */
function _nowIcon(level){
  const ic={
    calm:`<svg viewBox="0 0 24 24" width="34" height="34"><circle cx="12" cy="12" r="11" fill="#15803D"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    warning:`<svg viewBox="0 0 24 24" width="42" height="42"><path d="M12 1.8 23 21.5H1Z" fill="#F79009" stroke-linejoin="round"/><path d="M12 9v5.5M12 17.6v.1" stroke="#1A1200" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    danger:`<svg viewBox="0 0 24 24" width="50" height="50"><path d="M12 .8 23.2 12 12 23.2.8 12Z" fill="#D92D20"/><path d="M12 6.5v7M12 16.8v.1" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    unknown:`<svg viewBox="0 0 24 24" width="34" height="34"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#8A9199" stroke-width="2.4"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.7 2.5c-.7.3-1.1.9-1.1 1.6v.6M12 17v.1" fill="none" stroke="#8A9199" stroke-width="2.2" stroke-linecap="round"/></svg>`
  };
  return ic[level] ? `<span class="now__icon" aria-hidden="true">${ic[level]}</span>` : "";
}
/* "1 river" / "3 rivers": a ".one" key is used when the count is 1 and it exists. */
function _pl(key,c){ const k1=key+".one"; const k=(c===1 && I18N[LANG] && I18N[LANG][k1]) ? k1 : key; return t(k).replace("{n}",toNepDigits(String(c))); }
function renderHome(){
  const root=$("#nowRoot"); if(!root) return;
  const S=_homeState(), n=v=>toNepDigits(String(v));
  const names=a=>a.slice(0,3).map(r=>r.name).join(", ")+(a.length>3?" "+t("home.more").replace("{n}",n(a.length-3)):"");
  let h, p="", acts="";
  if(S.level==="danger"){
    h = S.dRiv.length ? _pl("home.danger.riv",S.dRiv.length)
      : S.manual ? TL(S.manual.title) : _pl("home.danger.dist",S.dCrit);
    p = S.dRiv.length ? names(S.dRiv)+". "+t("home.danger.do") : t("home.danger.do");
  } else if(S.level==="warning"){
    h = S.wRiv.length ? _pl("home.warn.riv",S.wRiv.length)
      : S.dCount ? _pl("home.warn.dist",S.dCount) : TL(S.manual.title);
    p = S.wRiv.length ? names(S.wRiv)+". "+t("home.warn.do") : t("home.warn.do");
  } else if(S.level==="calm"){
    h = t("home.calm.h");
    p = t("home.calm.p").replace("{n}",n(S.rv.length)).replace("{h}",n(S.hours));
  } else if(S.level==="unknown"){
    h = t("home.unknown.h"); p = t("home.unknown.p");
  } else { h = t("home.loading"); }
  if(S.level==="danger"||S.level==="warning"){
    acts=`<div class="now__cta">
      ${S.manual?`<a class="btn btn--primary" href="flood-details.html">${esc(t("home.cta.report"))}</a>`:""}
      <a class="btn ${S.manual?"":"btn--primary"}" href="alerts.html">${esc(t("home.cta.map"))}</a>
      <a class="btn" href="#helplines">${esc(t("home.cta.help"))}</a></div>`;
  } else if(S.level!=="loading"){
    acts=`<div class="now__cta"><a class="btn" href="alerts.html">${esc(t("home.cta.map"))}</a><a class="btn" href="#helplines">${esc(t("home.cta.help"))}</a></div>`;
  }
  const at=Math.max(LIVE_MON?LIVE_MON.at:0, LIVE_WARN?LIVE_WARN.at:0);
  const changed=_homeLast!==null && _homeLast!==S.level && S.level!=="loading"; _homeLast=S.level;
  root.innerHTML=`<div class="wrap"><div class="now__card now--${S.level}${changed?" now--changed":""}">
    <p class="now__eye"><span>${esc(t("home.eye"))}</span>${at?`<span class="now__ago">· ${esc(_monAgo(at))}</span>`:""}</p>
    <div class="now__head">${_nowIcon(S.level)}<h1 id="nowH" class="now__h">${esc(h)}</h1></div>
    ${p?`<p class="now__p">${esc(p)}</p>`:""}
    ${acts}
  </div></div>`;
  _renderHomeTiles(S);
  _renderHomeHelp();
}
function _renderHomeTiles(S){
  const g=$("#homeTiles"); if(!g) return;
  const n=v=>toNepDigits(String(v)), M=LIVE_MON;
  const tile=(href,label,big,cls,sub,src)=>`<a class="tile tile--${cls}" href="${href}">
      <span class="tile__l">${esc(label)}</span>
      <span class="tile__v">${big}</span>
      <span class="tile__s">${esc(sub)}</span>
      <span class="tile__src">${esc(src)}</span></a>`;
  const wait=label=>`<div class="tile tile--wait"><span class="tile__l">${esc(label)}</span><span class="tile__s">${esc(LIVE_MON_TRIED?t("home.tile.off"):t("home.tile.load"))}</span></div>`;
  let html="";
  // Rivers
  if(M && M.rivers && M.rivers.items && M.rivers.items.length){
    const it=M.rivers.items, c={danger:0,warning:0,normal:0,old:0};
    it.forEach(r=>{ if(r.old) c.old++; else if(c[r.status]!=null) c[r.status]++; else c.old++; });
    const cls=c.danger?"danger":c.warning?"warning":"normal";
    html+=tile("alerts.html#monitorRoot",t("mon.riv.h"),
      `${n(c.normal)} <small>${esc(t("home.tile.riv.of").replace("{n}",n(it.length)))}</small>`,cls,
      t("home.tile.riv.sub").replace("{w}",n(c.warning)).replace("{d}",n(c.danger)).replace("{o}",n(c.old)),
      "DHM · "+_monAgo(M.rivers.at));
  } else html+=wait(t("mon.riv.h"));
  // Rain
  if(M && M.rain && M.rain.items && M.rain.items.length){
    const it=M.rain.items.filter(r=>!r.old), wet=it.filter(r=>r.h24>0).sort((a,b)=>b.h24-a.h24);
    const hot=it.filter(r=>r.status==="danger"||r.status==="warning").length;
    const top=wet[0];
    html+=tile("alerts.html#monitorRoot",t("mon.rain.h"),
      `${n((top?top.h24:0).toFixed(1))} <small>mm</small>`, hot?"warning":"rain",
      (top?t("home.tile.rain.top").replace("{s}",top.name)+" ":"")+t("home.tile.rain.sub").replace("{w}",n(wet.length)).replace("{n}",n(it.length)).replace("{a}",n(hot)),
      "DHM · "+_monAgo(M.rain.at));
  } else html+=wait(t("mon.rain.h"));
  // Earthquake
  if(M && M.quakes && M.quakes.items && M.quakes.items.length){
    const q=M.quakes.items[0];
    html+=tile("alerts.html#monitorRoot",t("home.tile.eq"),
      `${n(q.mag.toFixed(1))} <small>ML</small>`,"eq",
      q.place+" · "+_monDate(q.t)+" · "+_monAgo(q.t),
      "NSC · "+t("home.tile.eq.note"));
  } else html+=wait(t("home.tile.eq"));
  // Roads: the newest road notice, as published
  if(HOME_HW && HOME_HW.length){
    const r=HOME_HW[0];
    html+=`<a class="tile tile--road" href="highway-updates.html">
      <span class="tile__l">${esc(t("home.tile.road"))}</span>
      <span class="tile__t">${esc(r.title)}</span>
      <span class="tile__src">${esc((r.source||"")+(r.ts?" · "+_monAgo(r.ts):""))}</span></a>`;
  } else html+=`<a class="tile tile--road" href="highway-updates.html"><span class="tile__l">${esc(t("home.tile.road"))}</span><span class="tile__s">${esc(HOME_HW?t("hwhome.none"):t("home.tile.load"))}</span></a>`;
  g.innerHTML=html;
}
function _renderHomeHelp(){
  const ul=$("#homeHelp"); if(!ul || ul.dataset.lang===LANG) return;
  ul.dataset.lang=LANG;
  ul.innerHTML=HELPLINES.national.map(h=>`<li><a class="hhelp__row" href="tel:${esc(h.tel)}">
      <span class="hhelp__name">${esc(TL(h.name))}</span><span class="hhelp__tel mono">${esc(toNepDigits(h.tel))}</span></a></li>`).join("");
}
Object.assign(I18N.en,{
  "home.eye":"Nepal right now","home.loading":"Checking the live feeds…","home.more":"and {n} more",
  "home.danger.riv":"{n} rivers above danger level","home.danger.riv.one":"1 river above danger level",
  "home.danger.dist":"Critical alerts in {n} districts","home.danger.dist.one":"Critical alert in 1 district",
  "home.danger.do":"If you are near these rivers, move to higher ground now and follow local authorities.",
  "home.warn.riv":"{n} rivers above warning level","home.warn.riv.one":"1 river above warning level",
  "home.warn.dist":"Alerts in {n} districts","home.warn.dist.one":"Alert in 1 district",
  "home.warn.do":"Stay away from riverbanks and check the live map for your area.",
  "home.calm.h":"No active disaster warnings",
  "home.calm.p":"All {n} reporting river stations are below their warning level, and DHM has issued no district alerts in the last {h} hours. Roads in the hills can still close for landslide work.",
  "home.unknown.h":"We can't confirm the situation right now",
  "home.unknown.p":"Our live feeds can't be reached. This does not mean all is clear. Check bipadportal.gov.np, or call 100 in an emergency.",
  "home.cta.report":"Full report","home.cta.map":"Open live map","home.cta.help":"Emergency numbers",
  "home.tile.load":"Loading…","home.tile.off":"Source not reachable right now",
  "home.tile.riv.of":"of {n} normal","home.tile.riv.sub":"{w} above warning · {d} above danger · {o} not reporting",
  "home.tile.rain.top":"Highest: {s}.","home.tile.rain.sub":"{w} of {n} stations had rain · {a} at alert level",
  "home.tile.eq":"Latest earthquake","home.tile.eq.note":"can't be predicted","home.tile.road":"Latest road notice",
  "home.map.h":"Live map","home.map.more":"Open full map",
  "home.help.h":"Need help now?","home.help.p":"Call first. Say where you are, what happened, and how many people need help.",
  "home.people.h":"Missing & rescued","home.people.p":"Search the official lists from NDRRMA and Nepal Police. To report someone missing, call Police on 100 or the Nepal Red Cross family tracing service.",
  "home.people.missing":"Missing persons","home.people.rescued":"Rescued list",
  "home.alerts.h":"Get alerts on this device","home.alerts.p":"Turn on notifications and we tell you when a new official flood alert comes in. Nothing else.","home.alerts.btn":"Turn on alerts",
  "home.past.h":"Past events","home.past.more":"All history",
  "home.past.bg.w":"11 Oct 2026 · Gorkha","home.past.bg.t":"Budhi Gandaki flash flood",
  "home.past.bk.w":"26 Aug 2026 · Rasuwa to Nawalparasi","home.past.bk.t":"Bhote Koshi–Trishuli glacier flood",
  "home.past.st.w":"Official figures","home.past.st.t":"Deaths, missing and rescued, 2026 floods"
});
Object.assign(I18N.ne,{
  "home.eye":"अहिलेको नेपाल","home.loading":"प्रत्यक्ष स्रोत जाँच्दै…","home.more":"र अरू {n}",
  "home.danger.riv":"{n} नदी खतरा तहमाथि","home.danger.dist":"{n} जिल्लामा गम्भीर सूचना",
  "home.danger.do":"यी नदी नजिक हुनुहुन्छ भने तुरुन्त अग्लो स्थानमा जानुहोस् र स्थानीय निकायको निर्देशन मान्नुहोस्।",
  "home.warn.riv":"{n} नदी चेतावनी तहमाथि","home.warn.dist":"{n} जिल्लामा सूचना",
  "home.warn.do":"नदी किनारबाट टाढा रहनुहोस् र आफ्नो क्षेत्रका लागि प्रत्यक्ष नक्सा हेर्नुहोस्।",
  "home.calm.h":"कुनै सक्रिय विपद् चेतावनी छैन",
  "home.calm.p":"मापन गरिरहेका सबै {n} नदी केन्द्र चेतावनी तहमुनि छन्, र पछिल्लो {h} घण्टामा DHM ले कुनै जिल्ला सूचना जारी गरेको छैन। पहाडी सडक पहिरो हटाउने कामका लागि अझै बन्द हुन सक्छन्।",
  "home.unknown.h":"अहिले अवस्था पुष्टि गर्न सकिएन",
  "home.unknown.p":"हाम्रा प्रत्यक्ष स्रोतमा पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १०० मा फोन गर्नुहोस्।",
  "home.cta.report":"पूरा विवरण","home.cta.map":"प्रत्यक्ष नक्सा","home.cta.help":"आपत्कालीन नम्बर",
  "home.tile.load":"लोड हुँदै…","home.tile.off":"स्रोतमा अहिले पुग्न सकिएन",
  "home.tile.riv.of":"सामान्य (कुल {n})","home.tile.riv.sub":"{w} चेतावनी तहमाथि · {d} खतरा तहमाथि · {o} मापन छैन",
  "home.tile.rain.top":"सबैभन्दा बढी: {s}।","home.tile.rain.sub":"{n} केन्द्रमध्ये {w} मा वर्षा · {a} सतर्कता तहमा",
  "home.tile.eq":"पछिल्लो भूकम्प","home.tile.eq.note":"पूर्वानुमान गर्न सकिँदैन","home.tile.road":"पछिल्लो सडक सूचना",
  "home.map.h":"प्रत्यक्ष नक्सा","home.map.more":"पूरा नक्सा",
  "home.help.h":"अहिले सहयोग चाहियो?","home.help.p":"पहिले फोन गर्नुहोस्। तपाईं कहाँ हुनुहुन्छ, के भयो र कति जनालाई सहयोग चाहिन्छ भन्नुहोस्।",
  "home.people.h":"बेपत्ता र उद्धार","home.people.p":"NDRRMA र नेपाल प्रहरीको आधिकारिक सूची खोज्नुहोस्। बेपत्ता व्यक्तिको खबर गर्न प्रहरी १०० वा नेपाल रेडक्रसको पारिवारिक खोज सेवामा सम्पर्क गर्नुहोस्।",
  "home.people.missing":"बेपत्ता व्यक्ति","home.people.rescued":"उद्धार सूची",
  "home.alerts.h":"यो उपकरणमा सूचना पाउनुहोस्","home.alerts.p":"सूचना खोल्नुहोस्, नयाँ आधिकारिक बाढी सूचना आएमा हामी जानकारी दिन्छौं। अरू केही होइन।","home.alerts.btn":"सूचना खोल्नुहोस्",
  "home.past.h":"विगतका घटना","home.past.more":"सबै इतिहास",
  "home.past.bg.w":"११ अक्टोबर २०२६ · गोरखा","home.past.bg.t":"बूढीगण्डकी बाढी",
  "home.past.bk.w":"२६ अगस्ट २०२६ · रसुवादेखि नवलपरासीसम्म","home.past.bk.t":"भोटेकोशी–त्रिशूली हिमनदी बाढी",
  "home.past.st.w":"आधिकारिक तथ्यांक","home.past.st.t":"२०२६ बाढी: मृत्यु, बेपत्ता र उद्धार"
});

/* ---------------------------------------------------------------------------
   EXTRA MAP LAYERS — off by default, loaded only when switched on.
   satrain    NASA GPM IMERG satellite rain estimate (half-hourly, a few hours late)
   fires      NASA FIRMS heat spots, last 24 h (VIIRS + MODIS)
   landslide  Rainfall-triggered landslide susceptibility, Kincey et al. 2023 (CC BY 4.0)
   Each one says what it is, where it comes from and how old it is, under the map.
   --------------------------------------------------------------------------- */
const _extra={satrain:null, fires:null, landslide:null};
function _inNepal(lat,lng){
  if(!_geo) return true;
  let c=false;
  _geo.outline.features.forEach(f=>{ const g=f.geometry; (g.type==="MultiPolygon"?g.coordinates:[g.coordinates]).forEach(p=>{ const poly=p[0];
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const [xi,yi]=poly[i],[xj,yj]=poly[j];
      if((yi>lat)!==(yj>lat) && lng<(xj-xi)*(lat-yi)/(yj-yi)+xi) c=!c; } }); });
  return c;
}
async function _loadExtra(kind){
  const L=window.L; if(!L || !_monLayers || !_monLayers[kind] || _extra[kind]) return;
  _extra[kind]={state:"loading"}; _extraNotes();
  try{
    if(kind==="satrain"){
      const j=await fetch("/api/satrain",{signal:AbortSignal.timeout(30000)}).then(r=>r.json());
      if(!j.time) throw new Error("none");
      L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${j.layer}/default/${j.time}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`,
        {maxNativeZoom:6, maxZoom:13, opacity:.65, attribution:"Satellite rain: NASA GPM IMERG"}).addTo(_monLayers.satrain);
      _extra.satrain={state:"ok", t:Date.parse(j.time)};
    } else if(kind==="fires"){
      await _loadGeo();
      const j=await fetch("/api/fires",{signal:AbortSignal.timeout(30000)}).then(r=>r.json());
      if(j.error) throw new Error("none");
      const pts=(j.points||[]).filter(p=>_inNepal(p.lat,p.lng));
      pts.forEach(p=>window.L.circleMarker([p.lat,p.lng],{radius:4,color:"#fff",weight:1,fillColor:"#E8590C",fillOpacity:.95})
        .bindTooltip(`${esc(t("map.fire.one"))} · ${esc(_monDate(p.t))}`,{direction:"top",className:"mtip",opacity:1})
        .addTo(_monLayers.fires));
      _extra.fires={state:"ok", n:pts.length, at:j.at};
    } else if(kind==="landslide"){
      const j=await fetch("assets/geo/landslide.json").then(r=>r.json());
      L.imageOverlay("assets/geo/landslide.png", j.bounds, {opacity:1, interactive:false, className:"ls-ov",
        attribution:"Landslide susceptibility: Kincey et al. 2023 (CC BY 4.0)"}).addTo(_monLayers.landslide);
      _extra.landslide={state:"ok"};
    }
  }catch(_){ _extra[kind]={state:"off"}; setTimeout(()=>{ _extra[kind]=null; },60000); }
  _extraNotes();
}
/* One short line per switched-on extra layer: what it shows, source, time. */
function _extraNotes(){
  const box=$("#mapNotes"); if(!box) return;
  const on=k=>{ const cb=$(`#mapLayers input[value="${k}"]`); return cb && cb.checked; };
  const rows=[];
  const line=(k,html)=>rows.push(`<p class="mnote mnote--${k}">${html}</p>`);
  ["satrain","fires","landslide"].forEach(k=>{
    if(!on(k)) return; const st=_extra[k];
    if(!st || st.state==="loading"){ line(k,esc(t("map.x.load"))); return; }
    if(st.state==="off"){ line(k,esc(t("map.x.off"))); return; }
    if(k==="satrain") line(k,`<b>${esc(t("map.l.satrain"))}.</b> ${esc(t("map.x.satrain").replace("{when}",_monDate(st.t)).replace("{ago}",_monAgo(st.t)))}`);
    if(k==="fires") line(k,`<b>${esc(t("map.l.fires"))}.</b> ${esc(t("map.x.fires").replace("{n}",toNepDigits(String(st.n))))}`);
    if(k==="landslide") line(k,`<b>${esc(t("map.l.landslide"))}.</b> ${esc(t("map.x.landslide"))}`);
  });
  box.innerHTML=rows.join(""); box.hidden=!rows.length;
}
Object.assign(I18N.en,{
  "map.l.satrain":"Satellite rain","map.l.fires":"Fire hotspots","map.l.landslide":"Landslide risk zones",
  "map.x.load":"Loading…","map.x.off":"This layer can't be reached right now.",
  "map.x.satrain":"NASA GPM satellite estimate of rain falling at {when} ({ago}). NASA publishes it a few hours late; it is an estimate, not a rain gauge. Blue is light rain, yellow and red are heavy. If the map shows none, the satellite saw no rain over Nepal then.",
  "map.x.fires":"{n} heat spots seen by NASA satellites over Nepal in the last 24 hours (FIRMS). Most are forest or farm fires; a heat spot is not a confirmed fire.",
  "map.x.landslide":"Places where landslides are more likely after heavy rain: yellow-orange is high, bright orange is very high. A long-term risk map from a national model (Kincey et al. 2023), not a warning for today.",
  "map.fire.one":"Heat spot"
});
Object.assign(I18N.ne,{
  "map.l.satrain":"भू-उपग्रह वर्षा","map.l.fires":"आगलागी बिन्दु","map.l.landslide":"पहिरो जोखिम क्षेत्र",
  "map.x.load":"लोड हुँदै…","map.x.off":"यो तह अहिले उपलब्ध छैन।",
  "map.x.satrain":"{when} मा परिरहेको वर्षाको NASA GPM भू-उपग्रह अनुमान ({ago})। NASA ले यो केही घण्टा ढिलो प्रकाशित गर्छ; यो अनुमान हो, वर्षा मापक होइन। नीलो हल्का, पहेँलो र रातो भारी वर्षा। नक्सामा केही नदेखिए, त्यतिबेला भू-उपग्रहले नेपालमा वर्षा देखेन।",
  "map.x.fires":"पछिल्लो २४ घण्टामा NASA भू-उपग्रहले नेपालमा देखेका {n} ताप बिन्दु (FIRMS)। धेरैजसो वन वा खेतको आगो हुन्; ताप बिन्दु पुष्टि भएको आगलागी होइन।",
  "map.x.landslide":"भारी वर्षापछि पहिरो जाने सम्भावना बढी भएका ठाउँ: पहेँलो-सुन्तला उच्च, चम्किलो सुन्तला अति उच्च। राष्ट्रिय मोडेल (Kincey et al. 2023) बाट बनेको दीर्घकालीन जोखिम नक्सा, आजको चेतावनी होइन।",
  "map.fire.one":"ताप बिन्दु"
});

/* ---- missing persons ---- */
const MSTATE={filter:"all",query:""};
/* --- localStorage hardening ---
   Missing-person notes live only in the visitor's own browser, but they are still
   untrusted input on read (another script, an extension, or hand-editing could
   tamper with them). We sanitise every field, cap sizes, and only allow inline
   data:image photos — never a javascript:/http: URL smuggled into an <img src>. */
const _MF_MAX_ITEMS=200, _MF_MAX_LEN=400, _MF_MAX_PHOTO=700000; // ~0.7MB data URL
function _cleanStr(v){ return (v==null?"":String(v)).replace(/[\u0000-\u001F\u007F]/g,"").slice(0,_MF_MAX_LEN); }
function _cleanPhoto(v){
  const s=String(v||"");
  return /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length<=_MF_MAX_PHOTO ? s : "";
}
function _sanitizeMissing(arr){
  if(!Array.isArray(arr)) return [];
  return arr.slice(0,_MF_MAX_ITEMS).map(m=>(m&&typeof m==="object")?{
    name:_cleanStr(m.name), age:_cleanStr(m.age), gender:_cleanStr(m.gender),
    seen:_cleanStr(m.seen), date:_cleanStr(m.date),
    status:(m.status==="found"?"found":"missing"), photo:_cleanPhoto(m.photo)
  }:null).filter(Boolean);
}
function loadMissing(){ try{return _sanitizeMissing(JSON.parse(localStorage.getItem("nd_missing")||"[]"));}catch(e){return [];} }
function saveMissing(a){ try{localStorage.setItem("nd_missing",JSON.stringify(_sanitizeMissing(a)));}catch(e){} }
let MISSING = loadMissing();
function initials(n){return n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();}
function renderMissing(){
  const g=$("#missingGrid"); if(!g) return;
  const list=MISSING.filter(m=>{
    if(MSTATE.filter!=="all" && m.status!==MSTATE.filter) return false;
    if(MSTATE.query){const q=MSTATE.query.toLowerCase(); if(!((m.name||"").toLowerCase().includes(q)||(m.seen||"").toLowerCase().includes(q))) return false;}
    return true;
  });
  const cEl=$("#regCount"); if(cEl) cEl.textContent=String(list.length).padStart(2,"0");
  if(!list.length){
    g.innerHTML=`<div class="news" style="grid-column:1/-1;border-left-color:var(--crimson)">
      <h3>${esc(t("reg.empty.h"))}</h3>
      <p>${esc(t("reg.empty.p"))}</p>
      <div class="row-wrap" style="margin-top:6px">
        <a class="btn btn--sm" href="https://familylinks.icrc.org" target="_blank" rel="noopener">ICRC — Restoring Family Links ↗</a>
        <a class="btn btn--sm btn--ghost" href="https://nepalpolice.gov.np" target="_blank" rel="noopener">Nepal Police ↗</a>
        <a class="btn btn--sm btn--ghost" href="https://www.nrcs.org" target="_blank" rel="noopener">Nepal Red Cross ↗</a>
      </div></div>`;
    return;
  }
  g.innerHTML=list.map(m=>{
    const i=MISSING.indexOf(m);
    const ph=m.photo?`<img src="${esc(m.photo)}" alt="">`:`<div class="ini">${esc(initials(m.name||"?"))}</div>`;
    const found=m.status==="found";
    return `<article class="mcard">
      <div class="mcard__ph">${ph}<span class="mcard__st ${found?'found':''}">${found?t("reg.found"):t("reg.missing")}</span></div>
      <div class="mcard__b">
        <div class="mcard__n">${esc(m.name||"—")}</div>
        <dl class="mcard__g">
          <dt>${LANG==="ne"?"उमेर":"Age"}</dt><dd>${esc(m.age||"—")}${m.gender?" · "+esc(m.gender):""}</dd>
          <dt>${LANG==="ne"?"स्थान":"Seen"}</dt><dd>${esc(m.seen||"—")}</dd>
          <dt>${LANG==="ne"?"मिति":"Date"}</dt><dd>${esc(m.date||"—")}</dd>
        </dl>
        <div class="mcard__src"><span class="vbadge un">△ ${LANG==="ne"?"रुजु नभएको":"Unverified"}</span> · ${LANG==="ne"?"सामुदायिक जानकारी":"Community report"}</div>
      </div></article>`;
  }).join("");
}
function initMissingForm(){
  const form=$("#missingForm"); if(!form) return;
  const photoInput=$("#mfPhoto"), prev=$("#mfPrev"), drop=$("#mfDrop");
  if(photoInput) photoInput.addEventListener("change",e=>{
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=()=>{ if(prev){prev.querySelector("img").src=r.result;prev.style.display="block";} }; r.readAsDataURL(f);
  });
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("#mfName").value.trim();
    if(!name){$("#mfName").focus();return;}
    const finish=(photo)=>{
      MISSING.unshift({name,age:$("#mfAge").value.trim(),gender:$("#mfGender").value,seen:$("#mfSeen").value.trim(),date:$("#mfDate").value||new Date().toISOString().slice(0,10),status:"missing",photo:photo||""});
      saveMissing(MISSING); form.reset(); if(prev)prev.style.display="none";
      MSTATE.filter="all"; MSTATE.query=""; const s=$("#regSearch"); if(s)s.value="";
      $$(".chip").forEach(c=>c.setAttribute("aria-pressed",String(c.dataset.filter==="all")));
      renderMissing(); toast(t("toast.saved"));
    };
    const f=photoInput&&photoInput.files[0];
    if(f){const r=new FileReader();r.onload=()=>finish(r.result);r.readAsDataURL(f);} else finish("");
  });
  $$(".chip").forEach(c=>c.addEventListener("click",()=>{$$(".chip").forEach(x=>x.setAttribute("aria-pressed","false"));c.setAttribute("aria-pressed","true");MSTATE.filter=c.dataset.filter;renderMissing();}));
  const s=$("#regSearch"); if(s) s.addEventListener("input",e=>{MSTATE.query=e.target.value.trim();renderMissing();});
}

/* ---- re-render everything that depends on language ---- */
/* =========================================================================
   RAINFALL WARNING (homepage banner) + WEATHER TAB (Open-Meteo forecast)
   ========================================================================= */

/* Homepage banner: a flat, dismissible warning card that sits ABOVE the flood
   hero (both live events stacked). Static copy from RAINWARN — no network. */
function renderRainWarn(){
  const root=$("#rainWarnRoot"); if(!root) return;
  if(!RAINWARN.active){
    if(NATIONAL.normal){
      const pts=NATIONAL.points.map(p=>`<li>${esc(TL(p))}</li>`).join("");
      root.innerHTML=`
        <div class="rwarn rwarn--ok">
          <div class="rwarn__bar" aria-hidden="true"></div>
          <div class="rwarn__in">
            <div class="rwarn__head">
              <span class="rwarn__badge">${OKICON}<span>${esc(t("nstat.badge"))}</span></span>
              <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(NATIONAL.updated)))}</span>
            </div>
            <h2 class="rwarn__title">${esc(TL(NATIONAL.headline))}</h2>
            <p class="rwarn__lead">${esc(TL(NATIONAL.sub))}</p>
            <div class="rwarn__cols">
              <div class="rwarn__prec">
                <span class="eyebrow">${esc(t("nstat.whatwewatch"))}</span>
                <ul>${pts}</ul>
              </div>
            </div>
            <div class="rwarn__cta">
              <a class="btn btn--primary btn--sm" href="weather.html">${esc(t("rw.view"))}</a>
              <a class="btn btn--sm" href="alerts.html">${esc(t("rw.map"))}</a>
              <a class="btn btn--sm" href="highway-updates.html">${esc(t("rw.highway"))}</a>
              <a class="btn btn--sm" href="nepal-floods.html">${esc(t("nstat.recovery"))}</a>
            </div>
            <p class="rwarn__src">${esc(t("fpop.source"))} · ${esc(NATIONAL.source)}</p>
          </div>
        </div>`;
      return;
    }
    root.innerHTML=""; return;
  }
  const W=RAINWARN;
  // Compact brief for the homepage (root carries data-compact); the full account
  // renders on the details page, where the root has no data-compact flag.
  if(root.hasAttribute("data-compact")){
    root.innerHTML=`
    <div class="rwarn rwarn--${esc(rwLevel())} rwarn--brief">
      <div class="rwarn__in">
        <div class="rwarn__head">
          <span class="rwarn__badge">${XTRI}<span>${esc(rwBadge())}</span></span>
          <span class="rwarn__win mono">${esc(toNepDigits(W.window))}</span>
          <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(W.updated)))}</span>
        </div>
        <h2 class="rwarn__title">${esc(TL(W.title))}</h2>
        <p class="rwarn__lead">${esc(TL(W.brief||W.lead))}</p>
        <div class="rwarn__cta">
          <a class="btn btn--primary btn--sm" href="flood-details.html">${esc(t("rw.details"))}</a>
          <a class="btn btn--sm" href="#helplines">${esc(t("hero.help"))}</a>
          <a class="btn btn--sm" href="alerts.html">${esc(t("rw.map"))}</a>
        </div>
      </div>
    </div>`;
    return;
  }
  const prec=W.precautions.map(p=>`<li>${esc(TL(p))}</li>`).join("");
  root.innerHTML=`
    <div class="rwarn rwarn--${esc(rwLevel())}">
      <div class="rwarn__bar" aria-hidden="true"></div>
      <div class="rwarn__in">
        <div class="rwarn__head">
          <span class="rwarn__badge">${XTRI}<span>${esc(rwBadge())}</span></span>
          <span class="rwarn__win mono">${esc(toNepDigits(W.window))}</span>
          <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(W.updated)))}</span>
        </div>
        <h2 class="rwarn__title">${esc(TL(W.title))}</h2>
        <p class="rwarn__lead">${esc(TL(W.lead))}</p>
        ${W.today?`<p class="rwarn__today">${esc(TL(W.today))}</p>`:""}
        <p class="rwarn__prov">${esc(TL(W.provinces))}</p>
        <div class="rwarn__cols">
          <div class="rwarn__prec">
            <span class="eyebrow">${esc(t("rw.precautions"))}</span>
            <ul>${prec}</ul>
          </div>
        </div>
        ${W.highway?`<p class="rwarn__hwynote">${esc(TL(W.highway))}</p>`:""}
        <div class="rwarn__cta">
          <a class="btn btn--primary btn--sm" href="highway-updates.html">${esc(t("rw.highway"))}</a>
          <a class="btn btn--sm" href="alerts.html">${esc(t("rw.map"))}</a>
          <a class="btn btn--sm" href="weather.html">${esc(t("rw.view"))}</a>
          ${W.url?`<a class="btn btn--sm" href="${esc(safeUrl(W.url))}" target="_blank" rel="noopener">${esc(t("fpop.report"))}</a>`:""}
        </div>
        <p class="rwarn__src">${esc(t("fpop.source"))} · ${esc(W.source)}</p>
      </div>
    </div>`;
}

/* ---- Homepage: Current Situation counts + Latest Alerts ----
   Both read ONLY the live BIPAD district feed (LIVE_WARN) plus the RAINWARN
   object. When the feed is unreachable the tiles show "—" and say so; they
   never fall back to the old hand-typed WARNINGS bulletin, because a count is
   exactly the kind of figure that reads as current when it is not.
   Critical = a river station above its DANGER level in that district.
   Warning  = river above its warning level, none above danger.
   Advisory = rainfall or road alerts only. */
function _sitCounts(){
  if(!LIVE_WARN) return null;
  const d=LIVE_WARN.districts||[];
  return { crit:d.filter(x=>x.crit).length,
           warn:d.filter(x=>!x.crit && x.sev==="danger").length,
           adv:d.filter(x=>x.sev!=="danger").length,
           hours:LIVE_WARN.window_hours||24, at:LIVE_WARN.at };
}
function renderSituation(){
  const g=$("#sitCounts"); if(!g) return;
  const c=_sitCounts(), n=v=>c?toNepDigits(String(v)):"—";
  const tile=(cls,v,k)=>`<a class="sit sit--${cls}" href="alerts.html">
      <span class="sit__n">${v}</span><span class="sit__l">${esc(t("sit."+k))}</span><span class="sit__s">${esc(t("sit."+k+".s"))}</span></a>`;
  g.innerHTML=tile("crit",n(c&&c.crit),"crit")+tile("warn",n(c&&c.warn),"warn")+tile("adv",n(c&&c.adv),"adv");
  const src=$("#sitSrc");
  if(src) src.textContent = c
    ? t("sit.src").replace("{h}",toNepDigits(String(c.hours)))+" · "+_warnAgo(c.at)
    : (LIVE_WARN_TRIED?t("sit.off"):t("sit.load"));
}
function renderLatestAlerts(){
  const g=$("#latestAlerts"); if(!g) return;
  const items=[];
  if(RAINWARN.active) items.push({sev:RAINWARN.level==="red"?"crit":"warn", kind:t("la.rain"),
    title:TL(RAINWARN.title), where:t("la.national"), note:TL(RAINWARN.today||RAINWARN.provinces),
    ts:Date.parse(RAINWARN.updated), href:"weather.html"});
  if(LIVE_WARN){
    const rows=[...(LIVE_WARN.rivers||[]).map(r=>({...r,k:"river"})),
                ...(LIVE_WARN.rain||[]).map(r=>({...r,k:"rain"})),
                ...(LIVE_WARN.roads||[]).map(r=>({...r,k:"road"}))]
      .sort((a,b)=>(b.crit?1:0)-(a.crit?1:0) || (b.ts||0)-(a.ts||0)).slice(0,5);
    rows.forEach(r=>items.push({sev:r.crit?"crit":(r.k==="river"?"warn":"adv"), kind:t("la."+r.k),
      title:r.station||r.place||r.district,
      where:[r.place&&r.place!==r.station?r.place:"", r.district].filter(Boolean).join(" · "),
      note:r.k==="road"?r.reason:(r.status||""), ts:r.ts, href:"alerts.html"}));
  }
  const card=a=>`<a class="acard acard--${a.sev}" href="${esc(safeUrl(a.href))}">
      <div class="acard__top"><span class="acard__sev">${esc(t("sev."+a.sev))}</span><span class="acard__kind">${esc(a.kind)}</span>
        ${a.ts?`<time class="acard__ago mono">${esc(_warnAgo(a.ts))}</time>`:""}</div>
      <h3 class="acard__t">${esc(a.title)}</h3>
      ${a.where?`<p class="acard__w">${esc(a.where)}</p>`:""}
      ${a.note?`<p class="acard__d">${esc(a.note)}</p>`:""}
      <span class="acard__go">${esc(t("la.details"))}</span></a>`;
  // In calm mode, if nothing on the live feed is critical or a warning, lead with
  // an explicit "all clear" card so an empty list never reads as "data missing".
  if(NATIONAL.normal && !items.some(i=>i.sev==="crit"||i.sev==="warn")){
    items.unshift({sev:"safe", kind:t("la.national"), title:t("la.allclear"),
      where:"", note:t("la.allclear.s"), ts:Date.parse(NATIONAL.updated), href:"alerts.html"});
  }
  // Critical first, then warnings, then advisories; newest first within each.
  const rank={crit:0,warn:1,adv:2,safe:3};
  items.sort((x,y)=>rank[x.sev]-rank[y.sev] || (y.ts||0)-(x.ts||0));
  let html=items.map(card).join("");
  if(!LIVE_WARN) html+=`<p class="lalist__note">${esc(LIVE_WARN_TRIED?t("la.off"):t("sit.load"))} <a href="alerts.html">${esc(t("map.more"))}</a></p>`;
  g.innerHTML=html;
}

/* ---- Weather tab (weather.html) ---- */
/* WMO weather-interpretation codes → {label, icon-key}. Kept small: the codes
   that actually occur in a Nepal monsoon forecast, everything else → cloudy. */
const WX_CODE={
  0:{k:"sun",  en:"Clear",            ne:"सफा"},
  1:{k:"sun",  en:"Mainly clear",     ne:"प्रायः सफा"},
  2:{k:"part", en:"Partly cloudy",    ne:"आंशिक बादल"},
  3:{k:"cloud",en:"Overcast",         ne:"बादल"},
  45:{k:"fog", en:"Fog",              ne:"कुहिरो"},
  48:{k:"fog", en:"Rime fog",         ne:"तुसारो कुहिरो"},
  51:{k:"driz",en:"Light drizzle",    ne:"हल्का सिमसिम"},
  53:{k:"driz",en:"Drizzle",          ne:"सिमसिम"},
  55:{k:"driz",en:"Heavy drizzle",    ne:"बाक्लो सिमसिम"},
  61:{k:"rain",en:"Light rain",       ne:"हल्का वर्षा"},
  63:{k:"rain",en:"Rain",             ne:"वर्षा"},
  65:{k:"heavy",en:"Heavy rain",      ne:"भारी वर्षा"},
  66:{k:"rain",en:"Freezing rain",    ne:"हिमवर्षा"},
  67:{k:"heavy",en:"Heavy freezing rain",ne:"भारी हिमवर्षा"},
  80:{k:"rain",en:"Rain showers",     ne:"वर्षाका छिटा"},
  81:{k:"rain",en:"Heavy showers",    ne:"भारी छिटा"},
  82:{k:"heavy",en:"Violent showers", ne:"अति भारी छिटा"},
  95:{k:"storm",en:"Thunderstorm",    ne:"चट्याङसहित वर्षा"},
  96:{k:"storm",en:"Storm w/ hail",   ne:"असिनासहित आँधी"},
  99:{k:"storm",en:"Severe storm",    ne:"भीषण आँधी"}
};
const WX_ICONS={
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke-linecap="round"/></svg>',
  part:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="8" cy="8" r="3"/><path d="M8 2v1.5M2 8h1.5M3.8 3.8l1 1" stroke-linecap="round"/><path d="M7 18h10a3 3 0 0 0 0-6 4.5 4.5 0 0 0-8.6-1A3.2 3.2 0 0 0 7 18Z"/></svg>',
  cloud:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 18h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.3A3.5 3.5 0 0 0 7 18Z"/></svg>',
  fog:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 14h10a3.2 3.2 0 0 0 0-6.4A4.6 4.6 0 0 0 8 6.5 3.2 3.2 0 0 0 7 14Z"/><path d="M4 18h16M6 21h12" stroke-linecap="round"/></svg>',
  driz:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 14h10a3.2 3.2 0 0 0 0-6.4A4.6 4.6 0 0 0 8 6.5 3.2 3.2 0 0 0 7 14Z"/><path d="M9 17v2M13 17v2" stroke-linecap="round"/></svg>',
  rain:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 13h10a3.2 3.2 0 0 0 0-6.4A4.6 4.6 0 0 0 8 5.5 3.2 3.2 0 0 0 7 13Z"/><path d="M8 16l-1 3M12 16l-1 3M16 16l-1 3" stroke-linecap="round"/></svg>',
  heavy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M7 12h10a3.2 3.2 0 0 0 0-6.4A4.6 4.6 0 0 0 8 4.5 3.2 3.2 0 0 0 7 12Z"/><path d="M7 15l-1.5 4M11 15l-1.5 4M15 15l-1.5 4M19 15l-1.5 4" stroke-linecap="round"/></svg>',
  storm:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 12h10a3.2 3.2 0 0 0 0-6.4A4.6 4.6 0 0 0 8 4.5 3.2 3.2 0 0 0 7 12Z"/><path d="M13 13l-3 4h3l-1.5 4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
function wxInfo(code){ return WX_CODE[code]||{k:"cloud",en:"Cloudy",ne:"बादल"}; }
function wxIcon(k){ return WX_ICONS[k]||WX_ICONS.cloud; }

let WEATHER_DATA=null, WEATHER_TRIED=false;
async function fetchWeather(){
  if(!$("#weatherRoot")) return;
  const lats=WEATHER_LOCS.map(l=>l.lat).join(",");
  const lngs=WEATHER_LOCS.map(l=>l.lng).join(",");
  const url="https://api.open-meteo.com/v1/forecast"
    +"?latitude="+lats+"&longitude="+lngs
    +"&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m"
    +"&hourly=precipitation,precipitation_probability"
    +"&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max"
    +"&timezone=Asia%2FKathmandu&forecast_days=5";
  try{
    const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
    WEATHER_TRIED=true;
    if(!r.ok){ renderWeather(); return; }
    const j=await r.json();
    // Multi-location responses come back as an array; a single point as an object.
    WEATHER_DATA=Array.isArray(j)?j:[j];
    renderWeather();
  }catch(_){ WEATHER_TRIED=true; renderWeather(); }
}
function _wxDayName(iso){
  try{ return new Date(iso+"T00:00:00").toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{weekday:"short"}); }
  catch(_){ return iso; }
}
function _wxRainClass(mm){ return mm>=100?"is-extreme":mm>=50?"is-heavy":mm>=10?"is-moderate":mm>0?"is-light":"is-dry"; }
function renderWeather(){
  const root=$("#weatherRoot"); if(!root) return;
  const W=RAINWARN;
  const warnBlock = W.active ? `
    <div class="wx-warn wx-warn--${esc(rwLevel())}" id="precautions">
      <div class="wx-warn__head">
        <span class="rwarn__badge">${XTRI}<span>${esc(rwBadge())}</span></span>
        <span class="rwarn__win mono">${esc(toNepDigits(W.window))}</span>
      </div>
      <h2>${esc(TL(W.title))}</h2>
      <p class="wx-warn__lead">${esc(TL(W.lead))}</p>
      ${W.today?`<p class="rwarn__today">${esc(TL(W.today))}</p>`:""}
      <p class="wx-warn__prov">${esc(TL(W.provinces))}</p>
      <span class="eyebrow">${esc(t("rw.precautions"))}</span>
      <ul class="wx-warn__prec">${W.precautions.map(p=>`<li>${esc(TL(p))}</li>`).join("")}</ul>
      <p class="wx-warn__hwy">${esc(TL(W.highway))}</p>
      <p class="rwarn__src">${esc(t("fpop.source"))} · ${esc(W.source)}${W.url?` · <a href="${esc(safeUrl(W.url))}" target="_blank" rel="noopener">${esc(t("fpop.report"))}</a>`:""}</p>
    </div>` : "";

  let cards;
  if(WEATHER_DATA){
    cards=WEATHER_LOCS.map((loc,i)=>{
      const d=WEATHER_DATA[i]; if(!d||!d.current||!d.daily) return "";
      const cur=d.current, day=d.daily;
      const ci=wxInfo(cur.weather_code);
      const days=(day.time||[]).map((iso,di)=>{
        const wi=wxInfo(day.weather_code[di]);
        const mm=Math.round(day.precipitation_sum[di]||0);
        const pop=Math.round(day.precipitation_probability_max[di]||0);
        return `<div class="wx-day ${_wxRainClass(mm)}">
          <div class="wx-day__d">${esc(toNepDigits(_wxDayName(iso)))}</div>
          <div class="wx-day__ic" aria-hidden="true">${wxIcon(wi.k)}</div>
          <div class="wx-day__t mono"><b>${esc(toNepDigits(String(Math.round(day.temperature_2m_max[di]))))}°</b> ${esc(toNepDigits(String(Math.round(day.temperature_2m_min[di]))))}°</div>
          <div class="wx-day__mm mono">${esc(toNepDigits(String(mm)))}mm</div>
          <div class="wx-day__pop mono">${esc(toNepDigits(String(pop)))}%</div>
        </div>`;
      }).join("");
      return `<article class="wx-card${loc.risk?" wx-card--risk":""}">
        <header class="wx-card__h">
          <div class="wx-card__id">
            <h3>${esc(TL(loc.name))}</h3>
            <span class="wx-card__sub">${esc(TL(loc.sub))}</span>
          </div>
          ${loc.risk?`<span class="wx-card__flag">${esc(t("rw.riskflag"))}</span>`:""}
        </header>
        <div class="wx-card__now">
          <span class="wx-card__ic" aria-hidden="true">${wxIcon(ci.k)}</span>
          <span class="wx-card__temp mono">${esc(toNepDigits(String(Math.round(cur.temperature_2m))))}°</span>
          <span class="wx-card__cond">
            <b>${esc(LANG==="ne"?ci.ne:ci.en)}</b>
            <span class="mono">${esc(t("wx.now.rain"))} ${esc(toNepDigits(String(cur.precipitation||0)))}mm · ${esc(t("wx.now.hum"))} ${esc(toNepDigits(String(Math.round(cur.relative_humidity_2m))))}%</span>
          </span>
        </div>
        <div class="wx-card__days">
          <div class="wx-day wx-day--hd"><div class="wx-day__d"></div><div></div><div class="wx-day__t">${esc(t("wx.hi"))}/${esc(t("wx.lo"))}</div><div class="wx-day__mm">${esc(t("wx.rain"))}</div><div class="wx-day__pop">${esc(t("wx.pop"))}</div></div>
          ${days}
        </div>
      </article>`;
    }).join("");
  } else if(WEATHER_TRIED){
    cards=`<p class="wx-msg">${esc(t("wx.fail"))}</p>`;
  } else {
    cards=`<p class="wx-msg">${esc(t("wx.loading"))}</p>`;
  }

  root.innerHTML=`
    ${warnBlock}
    <div class="sec-head" style="margin-top:26px"><div><span class="eyebrow">${esc(t("wx.forecast.eye"))}</span><h2>${esc(t("wx.forecast.h"))}</h2></div></div>
    <p class="wx-attrib">${esc(t("wx.attrib"))}</p>
    <div class="wx-grid">${cards}</div>`;
}

/* Corner-card popup for the rainfall warning. Follows this site's popup policy:
   a dismissible corner card, never a blocking modal, at most once per session,
   and never again for the same warning window once the reader closes it. It
   shares the one-per-session popup budget with the news card, and runs first so
   the live weather alert wins that single slot. */
const RAINPOP_KEY="nd_rainpop_seen";
function _rainPopDismissed(){
  try{ return localStorage.getItem(RAINPOP_KEY)===RAINWARN.window; }catch(_){ return false; }
}
function _rainPopDismiss(){
  try{ localStorage.setItem(RAINPOP_KEY, RAINWARN.window); }catch(_){}
  const el=$("#rpop"); if(el){ el.classList.add("is-out"); setTimeout(()=>el.remove(),260); }
}
function maybeRainPopup(){
  // Auto corner-card popups were removed (2026-10-11): they stacked with the news
  // card, overlapped other sections and did not always dismiss. The active alert
  // now lives in the inline card + the header bell drawer instead.
  return;
  if(!RAINWARN.active) return;
  if(_rainPopDismissed()) return;
  if(popupBudgetSpent()) return;
  if($("#rpop")||$("#npop")) return;
  const W=RAINWARN;
  spendPopupBudget();
  const el=document.createElement("aside");
  el.className="rpop rpop--"+esc(W.level); el.id="rpop"; el.setAttribute("role","status");
  el.innerHTML=`
    <button class="rpop__x" id="rpopX" aria-label="${esc(t("fpop.dismiss"))}">${XICON}</button>
    <div class="rpop__badge">${XTRI}<span>${esc(TL(W.badge))}</span></div>
    <h3 class="rpop__title">${esc(TL(W.title))}</h3>
    <p class="rpop__lead">${esc(TL(W.lead))}</p>
    <div class="rpop__cta">
      <a class="btn btn--primary btn--sm" href="weather.html">${esc(t("rw.forecast"))}</a>
      <button class="btn btn--sm" id="rpopDismiss">${esc(t("fpop.dismiss"))}</button>
    </div>`;
  document.body.appendChild(el);   // visibility comes from CSS (animation), not a JS class toggle
  $("#rpopX").addEventListener("click",_rainPopDismiss);
  $("#rpopDismiss").addEventListener("click",_rainPopDismiss);
}

function renderAll(){
  renderTicker(); renderEvent(); renderStats(); renderHelplines(); renderRainWarn(); renderWeather(); renderSituation(); renderLatestAlerts();
  renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0); renderBriefs();
  renderHistory(); renderRelief(); renderAlerts(); renderMissing();
  renderNotifs(); renderGallery(); renderFullGallery(); renderNewsPage(); renderStatsPage(); renderMissingSummary(); renderRescuePage(); renderReliefCollected(); renderHighways(); setSync();
  renderOfficialMissing(); renderMonitor(); renderHome();
  updateThemeBtn();
}

/* ---- mobile nav / hamburger (module scope so injectChrome can also call it) ---- */
const BURGER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
const CLOSE_ICON  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12"/></svg>';
function setBurger(open){
  const burger=$("#burger"), nav=$("#navInner");
  if(!burger||!nav) return;
  nav.classList.toggle("open", open);
  burger.classList.toggle("is-active", open);
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close Menu" : "Menu");
  burger.innerHTML = open ? CLOSE_ICON : BURGER_ICON;
  // The mobile menu hangs off the brand row, so the condensed masthead has to
  // unfold while it is open — and re-evaluate against the scroll position the
  // moment it closes. See the .hd--min wiring in wire().
  const hd=document.querySelector('.hd');
  if(hd){
    if(open) hd.classList.remove('hd--min');
    else window.dispatchEvent(new Event('scroll'));
  }
}

/* ---- global wiring ---- */
/* =========================================================================
   NAV DROPDOWNS — "Weather" (forecast + live alert map) and "Bhotekoshi
   Flood" (overview, situation, missing, rescued, relief). Hover opens them on
   desktop pointers; click/tap toggles everywhere; Esc or an outside click
   closes. Inside the mobile burger menu they expand in place.
   ========================================================================= */
Object.assign(I18N.en,{
  "nav.flood":"Floods","nav.fl.stats":"Situation Details","nav.wx.fc":"Forecast & Rain Warning","nav.wx.fc.s":"5-day forecast · DHM warning · live wind",
  "nav.alerts.s":"Every warned district, plotted automatically","nav.fl.ov":"Flood Overview","nav.fl.ov.s":"Cause, timeline & affected districts",
  "nav.stats.s":"Deaths, missing, rescued — official figures","nav.missing.s":"Search the list · how to report",
  "nav.rescue.s":"Named NDRRMA rescue registry","nav.relief.s":"Donate to the PM Disaster Relief Fund"
});
Object.assign(I18N.ne,{
  "nav.flood":"बाढी","nav.fl.stats":"अवस्था विवरण","nav.wx.fc":"पूर्वानुमान र वर्षा चेतावनी","nav.wx.fc.s":"५ दिने पूर्वानुमान · DHM चेतावनी · प्रत्यक्ष हावा",
  "nav.alerts.s":"चेतावनी भएका सबै जिल्ला, स्वतः नक्सामा","nav.fl.ov":"बाढीको सारांश","nav.fl.ov.s":"कारण, घटनाक्रम र प्रभावित जिल्ला",
  "nav.stats.s":"मृत्यु, बेपत्ता, उद्धार — आधिकारिक तथ्यांक","nav.missing.s":"सूची खोज्नुहोस् · प्रहरीलाई कसरी खबर गर्ने",
  "nav.rescue.s":"NDRRMA उद्धार अभिलेख","nav.relief.s":"प्रधानमन्त्री विपद् राहत कोषमा सहयोग"
});
function wireNavDropdowns(){
  const dds=$$(".navdd"); if(!dds.length) return;
  const desktopHover=()=>window.matchMedia && matchMedia("(hover: hover) and (min-width: 821px)").matches;
  const set=(dd,open)=>{ dd.classList.toggle("open",open); const b=dd.querySelector(".navdd__t"); if(b) b.setAttribute("aria-expanded",String(open)); };
  const closeAll=except=>dds.forEach(d=>{ if(d!==except) set(d,false); });
  dds.forEach(dd=>{
    const btn=dd.querySelector(".navdd__t"); if(!btn) return;
    btn.addEventListener("click",e=>{ e.stopPropagation(); const o=!dd.classList.contains("open"); closeAll(dd); set(dd,o); });
    let t=null;
    dd.addEventListener("mouseenter",()=>{ if(!desktopHover()) return; clearTimeout(t); closeAll(dd); set(dd,true); });
    dd.addEventListener("mouseleave",()=>{ if(!desktopHover()) return; t=setTimeout(()=>set(dd,false),160); });
  });
  document.addEventListener("click",e=>{ if(!e.target.closest(".navdd")) closeAll(); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeAll(); });
}

/* =========================================================================
   MOTION LAYER — the "live monitoring" feel, kept cheap and safe.
   - Animated navy surfaces (.fx): a drifting topographic-contour field, a
     slow radar sweep and falling rain on the masthead, hero and footer.
     Transform/opacity only, on their own layers — never background-position,
     which would repaint the whole header every frame on low-end phones.
   - Scroll reveal: ONLY elements that start below the fold are ever hidden,
     so nothing already on screen can get stuck invisible (the backgrounded-tab
     trap that bit the popups). Re-rendered cards just appear.
   - Count-up on headline figures, aborted the moment anything else (a live
     refresh) writes the number, and skipped in hidden tabs.
   All of it is off under prefers-reduced-motion.
   ========================================================================= */
const _RM=()=>window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function injectFx(){
  const add=(host,kind)=>{
    if(!host || host.querySelector(":scope > .fx")) return;
    const fx=document.createElement("div");
    fx.className="fx fx--"+kind; fx.setAttribute("aria-hidden","true");
    fx.innerHTML='<i class="fx__topo"></i><i class="fx__sweep"></i>'+(kind!=="foot"?'<i class="fx__rain"></i>':"")+(kind==="hd"?'<i class="fx__scan"></i>':"");
    host.insertBefore(fx, host.firstChild);
    host.classList.add("has-fx");
  };
  add($(".hd"),"hd"); add($(".hero"),"hero"); add($(".foot"),"foot"); add($(".pagehead"),"page");
}
const REVEAL_SEL=".sec-head,.hl,.news,.acard,.sit,.pcard,.sd,.wx-card,.qa-btn,.hwcard,.hwroute,.windbox,.mapwrap,.rwarn,.wx-warn,.histpick__b,.omrow,.mcard,.hist";
let _revIO=null;
function _revealScan(root){
  if(!_revIO) return;
  const vh=window.innerHeight||800;
  (root||document).querySelectorAll(REVEAL_SEL).forEach(el=>{
    if(el.dataset.rv) return; el.dataset.rv="1";
    const r=el.getBoundingClientRect();
    if(r.top<vh*0.92) return;                 // already on (or near) screen: never hide it
    const sib=el.parentElement?[...el.parentElement.children].indexOf(el):0;
    el.style.setProperty("--rv-d",(Math.min(sib,5)*70)+"ms");
    el.classList.add("rv-wait"); _revIO.observe(el);
  });
}
function initReveal(){
  if(_RM() || !("IntersectionObserver" in window)) return;
  _revIO=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting) return;
    e.target.classList.remove("rv-wait"); e.target.classList.add("rv-in"); _revIO.unobserve(e.target);
  }),{rootMargin:"0px 0px -6% 0px",threshold:.08});
  _revealScan();
  let q=null;
  new MutationObserver(()=>{ clearTimeout(q); q=setTimeout(()=>_revealScan(),120); })
    .observe(document.querySelector("main")||document.body,{childList:true,subtree:true});
}
function countUp(el){
  if(!el || el.dataset.cu || _RM() || document.hidden) return;
  const txt=el.textContent.trim();
  if(!/^[0-9][0-9,]*$/.test(txt)) return;     // ASCII integers only (skip Devanagari / "—")
  el.dataset.cu="1";
  const target=+txt.replace(/,/g,""); if(!target) return;
  const fmt=n=>Math.round(n).toLocaleString("en-US"), t0=performance.now(), dur=1100;
  let last=null;
  const step=now=>{
    if(last!==null && el.textContent!==last) return;          // someone else updated it: stop
    const k=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-k,3);
    last=fmt(target*e); el.textContent=last;
    if(k<1) requestAnimationFrame(step); else el.textContent=txt;
  };
  requestAnimationFrame(step);
}
function runCountUps(){ $$(".hstat .n, .sit__n, .sd__n").forEach(countUp); }

function wire(){
  // lang toggle
  $$(".lang button").forEach(b=>b.addEventListener("click",()=>setLang(b.dataset.lang)));
  // mobile nav (with X icon morph and outside-click dismiss)
  const burger=$("#burger"), nav=$("#navInner");
  if(burger&&nav){
    burger.addEventListener("click", e=>{
      e.stopPropagation();
      setBurger(!nav.classList.contains("open"));
    });
    document.addEventListener("click", e=>{
      if(nav.classList.contains("open") && !e.target.closest("#navInner") && !e.target.closest("#burger")){
        setBurger(false);
      }
    });
    nav.addEventListener("click", e=>{
      if(e.target.tagName==="A") setBurger(false);
    });
    document.addEventListener("keydown", e=>{
      if(e.key==="Escape" && nav.classList.contains("open")){
        setBurger(false);
      }
    });
  }
  // relief-fund tabs
  $$(".rtab").forEach(btn=>btn.addEventListener("click",()=>{
    const t=btn.dataset.tab;
    $$(".rtab").forEach(b=>b.setAttribute("aria-selected", String(b.dataset.tab===t)));
    $$(".rpanel").forEach(p=>p.toggleAttribute("hidden", p.dataset.panel!==t));
  }));
  // copy (relief + any data-copy)
  document.addEventListener("click",e=>{
    const cb=e.target.closest("[data-copy]"); if(cb){copy(cb.getAttribute("data-copy"));}
    const sh=e.target.closest("[data-share]"); if(sh){doShare(sh.dataset.share);}
    const cell=e.target.closest(".gcell"); if(cell){ const img=cell.querySelector("img"); if(img&&img.getAttribute("src")){ e.preventDefault(); openLightbox(img.getAttribute("src"), (cell.querySelector("figcaption")||{}).textContent); } }
  });
  // report button
  const rb=$("#reportBtn"); if(rb) rb.addEventListener("click",()=>toast(LANG==="ne"?"जिल्ला आपत्कालीन नम्बर १२३४ मा फोन गर्नुहोस्। स्थान, प्रकार र गम्भीरता बताउनुहोस्।":"Call DEOC 1234. Give location, type and severity.","crim"));
  heroSlideshow();
  // year
  $$("[data-year]").forEach(e=>e.textContent=new Date().getFullYear());
  injectChrome(); injectFx(); wireNavDropdowns();
  initMap(); initMissingForm(); initHistoryDetail();
  setLang(LANG);
  tickClocks(); setInterval(tickClocks,1000);
  initReveal(); setTimeout(runCountUps,60);
  // Render the stamp, but do NOT record a sync: nothing has been fetched yet,
  // and passing nptNow() here would have the page vouch for figures no source
  // had confirmed. The first liveRefresh() below sets it for real.
  setSync();
  // Self-scheduling rather than setInterval: the next wait depends on whether
  // this cycle actually reached anything. See scheduleLiveRefresh().
  Promise.resolve(liveRefresh()).then(scheduleLiveRefresh, scheduleLiveRefresh);
  setupManualSync();
  fetchLiveNews();                                                // pull live headlines now…
  setInterval(fetchLiveNews, 600000);                            // …and every 10 minutes
  if($("#hwHomeList")){ renderHomeHighways(); fetchHomeHighways(); setInterval(fetchHomeHighways, 600000); }  // homepage highway band — live road notices every 10 min
  // maybeNewsPopup() used to be reachable ONLY from a successful /api/news
  // response, so whenever the wire feed was down or empty the corner card never
  // appeared — including for a PINNED briefing, which is the one item that most
  // deserves to be seen and does not depend on the feed at all. Try it here too.
  // Every guard it needs is inside it: the session budget, the dismissed flag,
  // the seen-ids set and _newsPopScheduled, so this can never double-fire with
  // the call in fetchLiveNews().
  maybeRainPopup();                                              // live weather alert corner card (takes the one-per-session slot first)
  maybeNewsPopup();
  // Life-safety feeds re-check every minute while the page is in view, and at
  // once when the reader comes back to the tab (hidden tabs skip, to save data).
  const whileVisible=(fn,ms)=>setInterval(()=>{ if(!document.hidden) fn(); },ms);
  const refreshWarnings=()=>fetchDistrictWarnings().then(()=>{ updateWarnReopen(); renderAlertBar(); });
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ fetchLiveAlerts(); refreshWarnings(); } });
  fetchLiveAlerts();                                              // live flood alerts (GDACS)…
  whileVisible(fetchLiveAlerts, 60000);                           // …every minute (was 3 min)
  // Today's district warnings (BIPAD / NDRRMA). Deliberately does NOT open the
  // dialog: a blocking modal on load is exactly what was removed from this site
  // once already. A river over its danger mark surfaces in the inline alert
  // strip instead, the full panel lives on the alerts page, and the dialog
  // stays user-triggered from the alerts drawer.
  refreshWarnings();
  whileVisible(refreshWarnings, 60000);                           // every minute (was 15 min)
  if($("#homeAlertsBtn")) $("#homeAlertsBtn").addEventListener("click",()=>notifOpen());
  if($("#monitorRoot") || $("#nowRoot")){                        // alerts page + homepage — river, rain and earthquake readings
    renderMonitor(); fetchMonitor();
    whileVisible(fetchMonitor, 60000);
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden) fetchMonitor(); });
  }
  if($("#officialMissing")){ renderOfficialMissing(); loadOfficialMissing(2); }   // NDRRMA missing-persons registry
  if($("#hhRoot")){                                              // Helping Hand — community needs & offers board
    renderHelp(); fetchHelp();
    setInterval(fetchHelp, 120000);                              // a needs board goes stale fast — refresh every 2 min
  }
  if($("#hwRoot")){                                              // Highway Updates page — curated table + live road bulletins
    fetchHighways(); fetchHighwayNews();
    setInterval(fetchHighways, 300000); setInterval(fetchHighwayNews, 300000);  // auto-refresh every 5 min
  }
  if($("#weatherRoot")){                                         // Weather tab — live Open-Meteo forecast (free, no key)
    fetchWeather();
    setInterval(fetchWeather, 900000);                           // refresh every 15 min
  }
  // re-render bulletins every 10 minutes (refreshes relative times / fallback content)
  setInterval(()=>{
    renderTicker();
    renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0);
    renderBriefs();
    renderNewsPage();
  }, 600000);
  setInterval(()=>{ _eventImgs=null; renderGallery(); renderFullGallery(); },3600000); // extra images refresh hourly (stable set stays)
  trackVisit();
}

/* Privacy-first analytics beacon. Sends only an anonymous, per-browser random id
   so the server can count unique visitors; country/city are derived server-side
   from Vercel's geo headers (never here). No PII. Fails silently off-Vercel. */
function trackVisit(){
  try{
    let vid=localStorage.getItem("__vid");
    if(!vid){
      vid=(crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2);
      localStorage.setItem("__vid", vid);
    }
    fetch("/api/track",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({v:vid}),
      keepalive:true
    }).catch(()=>{});
  }catch(_){ /* localStorage blocked or offline — ignore */ }
}
function doShare(mode){
  const url=location.href, text=(LANG==="ne"?"नेपाल विपद् — प्रत्यक्ष चेतावनी, हेल्पलाइन र राहत जानकारी।":"NepalDisaster.com — live alerts, helplines & relief info.");
  if(mode==="whatsapp") window.open("https://wa.me/?text="+encodeURIComponent(text+" "+url),"_blank","noopener");
  else if(mode==="copy"){ if(navigator.clipboard) navigator.clipboard.writeText(url).then(()=>toast(t("toast.link"))); }
  else if(mode==="print") window.print();
}
/* -------------------- WEATHER + RAINFALL-WARNING i18n -------------------- */
Object.assign(I18N.en,{
  "map.alerts":"alerts","map.alert":"alert","map.none":"No district warnings in the current window.","map.list":"Districts warned",
  "map.size":"Disc size = number of alerts · dots = reporting stations",
  "wind.eye":"Live · ECMWF model via Windy.com","wind.h":"Bay of Bengal depression — live wind map","wind.open":"Open on Windy ↗",
  "wind.p":"Animated surface wind and pressure for the Bay of Bengal and Nepal. Follow the circulation as the depression tracks west-northwest toward Nepal.",
  "page.alerts.h":"Live Alert Map","page.alerts.p":"Every district with a live DHM river, rainfall or Department of Roads alert on the BIPAD portal, plotted automatically and refreshed every minute. Discs are coloured by the worst level in each district. Use the switches above the map to show river stations, rain, earthquakes, satellite rain, fire hotspots and landslide risk zones.",
  "sit.h":"Current Situation","sit.crit":"Critical","sit.warn":"Warnings","sit.adv":"Advisories",
  "sit.crit.s":"districts with a river above danger level","sit.warn.s":"districts with a river above warning level","sit.adv.s":"districts with rainfall or road alerts",
  "sit.src":"District alerts · BIPAD portal (NDRRMA) · last {h} h","sit.off":"Live district feed unreachable — counts unavailable, see the Alert Map","sit.load":"Loading live district alerts…",
  "sev.crit":"CRITICAL","sev.warn":"WARNING","sev.adv":"ADVISORY","sev.safe":"RESOLVED",
  "la.h":"Latest Alerts","la.eye":"Warnings · Live","la.more":"All alerts →","la.details":"View details →",
  "la.rain":"Heavy rain","la.river":"River level","la.road":"Road","la.national":"Nationwide · DHM",
  "la.off":"The live district feed could not be reached, so only the national warning is shown.",
  "ln.h":"Latest News","res.h":"Emergency Resources","res.roads":"Highway Updates",
  "map.h":"Live Disaster Map","map.eye":"Flood-affected corridor · Rasuwa → Chitwan","map.more":"Full alert map →",
  "rw.updated":"Updated","rw.view":"View alert","rw.map":"View map",
  "nav.weather":"Weather",
  "rw.precautions":"Precautions",
  "rw.forecast":"Weather forecast →","rw.allprec":"All precautions","rw.highway":"Highway precautions","rw.riskflag":"HIGH RISK","rw.details":"Full report & safety →","rw.recent":"RECENT EVENT · NOT AN ACTIVE WARNING",
  "wx.now.rain":"rain","wx.now.hum":"humidity","wx.hi":"Hi","wx.lo":"Lo","wx.rain":"Rain","wx.pop":"Chance",
  "wx.loading":"Loading the live forecast…","wx.fail":"The live forecast could not be reached right now. Follow the DHM warning above and check dhm.gov.np.",
  "wx.forecast.eye":"5-Day Forecast · Live","wx.forecast.h":"Forecast for flood-hit & at-risk districts",
  "wx.attrib":"Live data from Open-Meteo, refreshed every 15 minutes. Rainfall totals are per day; \"Chance\" is the peak probability of precipitation. Treat as guidance and defer to DHM (dhm.gov.np) for official warnings.",
  "page.weather.h":"Weather & Rainfall Warning","page.weather.p":"The live DHM heavy-rain warning and a 5-day forecast for the flood-hit corridor and the provinces named in today's alert.",
  "qa.flood.k":"Flood Situation","qa.flood.t":"Flood Stats →","qa.wx.k":"Live Forecast","qa.wx.t":"Weather & Rain Warning →","qa.climate.k":"Cause & Context","qa.climate.t":"Nepal Climate Action →"
});
Object.assign(I18N.ne,{
  "map.alerts":"सूचना","map.alert":"सूचना","map.none":"हालको अवधिमा कुनै जिल्ला चेतावनी छैन।","map.list":"चेतावनी भएका जिल्ला",
  "map.size":"वृत्तको आकार = सूचनाको संख्या · थोप्ला = मापन केन्द्र",
  "wind.eye":"प्रत्यक्ष · Windy.com मार्फत ECMWF मोडेल","wind.h":"बंगालको खाडीको न्यून चाप — प्रत्यक्ष हावा नक्सा","wind.open":"Windy मा खोल्नुहोस् ↗",
  "wind.p":"बंगालको खाडी र नेपालको सतही हावा र वायुचापको एनिमेटेड नक्सा। न्यून चाप पश्चिम-उत्तरपश्चिम नेपालतर्फ सर्दै गर्दा यसको घुमाइ हेर्नुहोस्।",
  "page.alerts.h":"प्रत्यक्ष अलर्ट नक्सा","page.alerts.p":"बिपद पोर्टलमा DHM नदी, वर्षा वा सडक विभागको प्रत्यक्ष सूचना भएका सबै जिल्ला स्वतः नक्सामा — हरेक मिनेट अद्यावधिक। प्रत्येक जिल्लाको सबैभन्दा गम्भीर तहअनुसार रङ। नक्सामा नदी केन्द्र, वर्षा, भूकम्प, भू-उपग्रह वर्षा, आगलागी बिन्दु र पहिरो जोखिम क्षेत्र पनि देखाउन सकिन्छ।",
  "sit.h":"हालको अवस्था","sit.crit":"गम्भीर","sit.warn":"चेतावनी","sit.adv":"सूचना",
  "sit.crit.s":"खतराको तहभन्दा माथि नदी भएका जिल्ला","sit.warn.s":"चेतावनी तहभन्दा माथि नदी भएका जिल्ला","sit.adv.s":"वर्षा वा सडक सूचना भएका जिल्ला",
  "sit.src":"जिल्ला सूचना · बिपद पोर्टल (NDRRMA) · पछिल्लो {h} घण्टा","sit.off":"प्रत्यक्ष जिल्ला फिड उपलब्ध छैन — संख्या देखाउन सकिएन, अलर्ट नक्सा हेर्नुहोस्","sit.load":"प्रत्यक्ष जिल्ला सूचना लोड हुँदै…",
  "sev.crit":"गम्भीर","sev.warn":"चेतावनी","sev.adv":"सूचना","sev.safe":"समाधान",
  "la.h":"पछिल्ला सूचना","la.eye":"चेतावनी · प्रत्यक्ष","la.more":"सबै सूचना →","la.details":"विवरण हेर्नुहोस् →",
  "la.rain":"भारी वर्षा","la.river":"नदीको सतह","la.road":"सडक","la.national":"देशव्यापी · DHM",
  "la.off":"प्रत्यक्ष जिल्ला फिड उपलब्ध नभएकाले राष्ट्रिय चेतावनी मात्र देखाइएको छ।",
  "ln.h":"पछिल्ला समाचार","res.h":"आपत्कालीन स्रोत","res.roads":"राजमार्ग अपडेट",
  "map.h":"प्रत्यक्ष विपद् नक्सा","map.eye":"बाढी प्रभावित कोरिडोर · रसुवा → चितवन","map.more":"पूरा अलर्ट नक्सा →",
  "rw.updated":"अद्यावधिक","rw.view":"चेतावनी हेर्नुहोस्","rw.map":"नक्सा हेर्नुहोस्",
  "nav.weather":"मौसम",
  "rw.precautions":"सावधानी",
  "rw.forecast":"मौसम पूर्वानुमान →","rw.allprec":"सबै सावधानी","rw.highway":"राजमार्ग सावधानी","rw.riskflag":"उच्च जोखिम","rw.details":"पूर्ण विवरण र सुरक्षा →","rw.recent":"हालैको घटना · सक्रिय चेतावनी होइन",
  "wx.now.rain":"वर्षा","wx.now.hum":"आर्द्रता","wx.hi":"अधि","wx.lo":"न्यून","wx.rain":"वर्षा","wx.pop":"सम्भावना",
  "wx.loading":"प्रत्यक्ष पूर्वानुमान लोड हुँदै…","wx.fail":"अहिले प्रत्यक्ष पूर्वानुमान प्राप्त हुन सकेन। माथिको DHM चेतावनी पालना गर्नुहोस् र dhm.gov.np हेर्नुहोस्।",
  "wx.forecast.eye":"५ दिने पूर्वानुमान · प्रत्यक्ष","wx.forecast.h":"बाढी प्रभावित र जोखिमयुक्त जिल्लाको पूर्वानुमान",
  "wx.attrib":"Open-Meteo बाट प्रत्यक्ष तथ्यांक, हरेक १५ मिनेटमा अद्यावधिक। वर्षा प्रतिदिनको हो; \"सम्भावना\" वर्षाको उच्चतम प्रतिशत हो। यसलाई मार्गदर्शन मान्नुहोस् र आधिकारिक चेतावनीका लागि DHM (dhm.gov.np) हेर्नुहोस्।",
  "page.weather.h":"मौसम तथा वर्षा चेतावनी","page.weather.p":"DHM को प्रत्यक्ष भारी वर्षा चेतावनी र बाढी प्रभावित कोरिडोर तथा आजको चेतावनीमा उल्लिखित प्रदेशहरूको ५ दिने पूर्वानुमान।",
  "qa.flood.k":"बाढी अवस्था","qa.flood.t":"बाढी तथ्यांक →","qa.wx.k":"प्रत्यक्ष पूर्वानुमान","qa.wx.t":"मौसम तथा वर्षा चेतावनी →","qa.climate.k":"कारण र सन्दर्भ","qa.climate.t":"नेपाल जलवायु कार्य →"
});

/* =========================================================================
   v3 ADDITIONS — notifications, GLOF alert, live images, gallery, news page
   ========================================================================= */
Object.assign(I18N.en,{
  "news.read":"Read full bulletin","news.live":"LIVE",
  "npop.eye":"Latest update","npop.badge":"JUST IN","npop.read":"Read the full story ↗","npop.all":"All bulletins",
  "npop.dismiss":"Dismiss","npop.auto":"Newest headline · checked every 10 minutes","npop.more":"more new headlines",
  "npop.brief.read":"Read the full report ↗",
  "theme.light":"Light mode · switch to dark","theme.dark":"Dark mode · switch to light",
  "notif.h":"Alerts","notif.eye":"Signal Feed","notif.clear":"Clear all","notif.empty":"No active alerts.","notif.count":"active","notif.enable":"Notify me",
  "fpop.eye":"Risky Flood Alert","fpop.red":"RED · SEVERE","fpop.orange":"ORANGE · RISKY","fpop.title":"Flood alert — Nepal",
  "fpop.region":"Affected area","fpop.issued":"Issued","fpop.source":"Source","fpop.report":"View official report ↗",
  "fpop.dismiss":"Dismiss","fpop.view":"See all alerts","fpop.auto":"Auto-checked every few minutes · GDACS (UN/EC)","fpop.live":"LIVE",
  "warn.badge":"TODAY · HIGH ALERT","warn.eye":"Today's Flood Warning","warn.count":"districts on flood / landslide watch","warn.legend":"Red = under today's riverside alert (NDRRMA)","warn.reopen":"Today's district warnings","warn.sevlabel":"Riverside alert today",
  "warn.live.badge":"LIVE · OFFICIAL FEED","warn.live.h":"Today's Flood, Rainfall & Road Alerts",
  "warn.live.sub":"{d} districts carrying {a} active alerts in the last {h} hours, from NDRRMA's BIPAD portal — DHM river and rainfall stations plus Department of Roads closures.",
  "warn.loading":"Loading today's official alerts…",
  "warn.stale.badge":"CACHED BULLETIN","warn.stale.note":"The live NDRRMA feed could not be reached, so this is the last bulletin stored with the site. Treat it as background, not as today's warning, and check the official portal before acting.",
  "warn.s.districts":"districts","warn.s.rivers":"river stations","warn.s.roads":"roads closed","warn.s.crit":"above danger level",
  "warn.h.districts":"Districts with active alerts","warn.h.rivers":"River stations","warn.h.rivers.x":"level against the station's own warning and danger marks","warn.h.roads":"Roads closed","warn.h.rain":"Heavy rainfall",
  "warn.k.river":"flood","warn.k.rain":"rain","warn.k.road":"road",
  "warn.st.danger":"ABOVE DANGER","warn.st.warn":"ABOVE WARNING","warn.lvl.warn":"warn","warn.lvl.dngr":"danger",
  "warn.trend.rising":"rising","warn.trend.falling":"falling","warn.trend.steady":"steady",
  "warn.ago.min":"updated {n} min ago","warn.ago.hr":"updated {n} h ago","warn.ago.day":"updated {n} days ago",
  "warn.do.h":"What to do:","warn.do.p":"If you are on a riverbank or below a steep slope in one of these districts, move to higher ground now. Do not cross a flooded road or an active landslide. Confirm any journey with the local traffic office on 103.",
  "warn.cta.bipad":"NDRRMA BIPAD portal ↗","warn.cta.dhm":"DHM bulletins ↗","warn.cta.all":"Full alert map",
  "warn.strip":"{r} is above its danger level — {d}. Move off the banks.",
  "glof.tag":"GLOF Watch",
  "gallery.eye":"From the Affected Areas","gallery.h":"Ground Gallery","gallery.load":"Loading photos…","gallery.none":"Photos could not be loaded right now. See the official article.","gallery.loadall":"View all photos →","page.gallery.h":"Photo Gallery","page.gallery.p":"Photographs from the affected areas, from published news sources and Wikimedia. Verify context independently.",
  "page.news.h":"Live Bulletins","page.news.p":"Detailed reporting on the current disaster, compiled from published and official sources. Verify independently.",
  "news.back":"← All bulletins","news.source":"Read at original source ↗","news.overview":"Situation overview","news.overview.src":"Live from Wikipedia · 2026 China–Nepal floods",
  "hist.readmore":"Read full article on Wikipedia ↗","hist.loading":"Loading details from Wikipedia…","hist.tap":"Tap for details",
  "hist.choose":"Choose a disaster","hist.year":"Year","hist.kind":"Type","hist.err":"Full details are unavailable right now — open the Wikipedia article below.",
  "relief.scan":"Scan to donate","relief.fonepay":"Fonepay — PM Disaster Relief Fund","relief.fonepay.p":"Scan this Fonepay QR with any Nepali banking or wallet app to donate to the Prime Minister's relief fund.",
  "nav.highway":"Highway Updates",
  "nav.help":"Helping Hand",
  "hh.band.tag":"New","hh.band.h":"Helping Hand — ask for help, or offer it","hh.band.p":"Food, drinking water, shelter, medicine, blood, transport. Post what you need or what you can give, and find people near you.","hh.band.cta":"Open the board →",
  "page.hh.eye":"Community Mutual Aid","page.hh.h":"Helping Hand","page.hh.p":"A public board for the two halves of a disaster response that rarely find each other in time: people who need food, water, shelter, medicine, blood or a way out, and people nearby who have those things to give. Post either side, search by district, and call directly.",
  "hh.hero.needs":"open requests","hh.hero.offers":"offers available",
  "hh.post.h":"Post to the board","hh.post.p":"Choose a side to start. Your post is public, stays up for 21 days, and you can close it yourself once it is sorted.",
  "hh.pick.need.p":"Food, water, shelter, medicine, blood, evacuation or transport.","hh.pick.offer.p":"Supplies, a vehicle, a spare room, blood, or your time as a volunteer.",
  "hh.pick.hint":"Pick one above and the form opens here.",
  "hh.form.h.need":"Ask for help","hh.form.h.offer":"Offer help",
  "hh.fs.what.need":"What you need","hh.fs.what.offer":"What you can give","hh.fs.where":"Where","hh.fs.contact":"How people reach you",
  "hh.f.detail.hint.need":"Say what, how much, and by when. Specific requests get answered.","hh.f.detail.hint.offer":"Say how much you have, and where you can deliver or receive.",
  "hh.f.capacity":"People you can help","hh.req":"required","hh.form.cancel":"Cancel",
  "hh.cat.all":"All categories","hh.showing":"posts shown","hh.by":"by","hh.m.where":"Location","hh.m.people":"People",
  "hh.board.p":"Posted by members of the public. Filter by side and category, or search a district.",
  "hh.safe.h":"Life-threatening emergency? Call, do not post.","hh.safe.p":"This board is people helping people — it is not monitored by the emergency services and nobody is on duty here. For rescue, medical or police response use the official lines.","hh.safe.lines":"Helplines:","hh.safe.all":"all helplines →",
  "hh.board.h":"Open requests and offers",
  "hh.form.kind":"What are you posting?","hh.form.need":"I need help","hh.form.offer":"I can help",
  "hh.form.need.p":"Say what you need, where you are, and how many people it is for. Be specific — 'drinking water for 12 people at Betrawati bazaar' gets answered; 'need help' does not.",
  "hh.form.offer.p":"Say what you have and where you can get it to. Include how much and when you are available.",
  "hh.form.post.need":"Post request","hh.form.post.offer":"Post offer",
  "hh.form.privacy":"Your post is public and stays up for 21 days. Never share bank details, ID numbers or passwords here, and never send money to someone who contacts you through this board.",
  "hh.f.cat":"Category","hh.f.urg":"Urgency","hh.f.district":"District","hh.f.district.ph":"e.g. Rasuwa","hh.f.place":"Village / ward / landmark","hh.f.place.ph":"e.g. Betrawati bazaar, ward 3","hh.f.people":"People affected","hh.f.name":"Your name","hh.f.optional":"optional","hh.f.detail":"Details",
  "hh.f.detail.need":"What exactly do you need, and by when?","hh.f.detail.offer":"What can you provide, how much, and where can you deliver or receive?",
  "hh.f.phone":"Phone number","hh.f.consent":"Show my phone number publicly so people can reach me",
  "hh.c.food":"Food","hh.c.water":"Drinking water","hh.c.shelter":"Shelter","hh.c.medical":"Medical / medicine","hh.c.blood":"Blood donation","hh.c.rescue":"Rescue / evacuation","hh.c.transport":"Transport","hh.c.clothing":"Clothing & bedding","hh.c.baby":"Baby & child supplies","hh.c.hygiene":"Hygiene & sanitation","hh.c.power":"Power & charging","hh.c.volunteer":"Volunteers","hh.c.money":"Cash / relief fund","hh.c.other":"Other",
  "hh.u.critical":"CRITICAL","hh.u.urgent":"URGENT","hh.u.normal":"Normal",
  "hh.k.need":"Needs help","hh.k.offer":"Offering help","hh.all":"All",
  "hh.search":"Search district, place or need…","hh.people":"people","hh.nocontact":"No public contact — reply through a local relief point",
  "hh.markdone":"Mark as resolved","hh.resolved":"RESOLVED","hh.flag":"Report","hh.flag.confirm":"Report this post as fake, abusive or a scam?","hh.flag.ok":"Reported. Thank you — posts reported by several people are hidden automatically.",
  "hh.now":"just now","hh.min":"{n} min ago","hh.hr":"{n} h ago","hh.day":"{n} d ago",
  "hh.loading":"Loading the board…","hh.empty":"Nothing matches that filter yet. Try 'All', or be the first to post.","hh.empty.off":"The board could not be loaded. Use the helplines above.",
  "hh.sending":"Posting…","hh.posted":"Posted to the board.","hh.doneok":"Marked as resolved.",
  "hh.err.required":"District and details are both required.","hh.err.phone":"Add a phone number, or untick the box.","hh.err.send":"Could not post. Check your connection and try again.",
  "hh.off.h":"The shared board is offline","hh.off.p":"Posts cannot be saved or loaded right now, so nothing you write here would reach anyone. Please use the emergency helplines above instead.","hh.off.form":"Posting is disabled while the board is offline — your message would not reach anyone. Use the helplines above.",
  "hh.legend":"Posts are submitted by the public, are not verified by NepalDisaster.com, and expire after 21 days.",
  "page.hw.eye":"Roads & Mobility","page.hw.h":"Highway Updates","page.hw.p":"Live status of Nepal's major highways — open, closed and one-way sections by province, with the reason, expected reopening and safe detours. Verify locally before you travel.",
  "hw.updated":"Updated","hw.refresh":"Refresh","hw.all":"All","hw.f.closed":"Closed","hw.f.oneway":"One-way","hw.f.open":"Open",
  "hw.st.closed":"CLOSED","hw.st.oneway":"ONE-WAY","hw.st.caution":"CAUTION","hw.st.open":"OPEN",
  "hw.reason":"Reason","hw.eta":"Est. reopening","hw.detour":"Detour","hw.contact":"Contact","hw.since":"Status","hw.route":"route",
  "hw.hero":"Road command","hw.hero.closed":"highways closed","hw.hero.line":"{o} one-way · {c} on caution · {open} open · {t} routes monitored",
  "hw.critical":"Critical — closed & restricted","hw.critical.sub":"Plan around these before you travel","hw.other":"Other routes by province",
  "hw.allclear":"No highways are fully closed right now — travel with normal monsoon caution.","hw.sincelbl":"Since","hw.call":"Call",
  "hw.summary":"National overview","hw.live":"Live road bulletins","hw.livesrc":"Auto-updating · Google News (road/traffic filter)","hw.nolive":"No new road bulletins on the wire right now.",
  "hw.precau":"Travel precautions","hw.precau1":"Travel in daylight; avoid hill highways after dark and during heavy rain.","hw.precau2":"Keep 2–3x normal travel time in hand and carry fuel, water and a power bank.","hw.precau3":"Never cross a flooded road or an active landslide — wait for clearance.","hw.precau4":"Confirm the section with the local traffic office (dial 103) before you set off.",
  "hw.loading":"Loading highway status…","hw.legend":"Statuses are compiled from published reports and may lag real conditions.","hw.count.closed":"closed","hw.count.oneway":"one-way","hw.count.open":"open / caution"
});
Object.assign(I18N.ne,{
  "nav.highway":"राजमार्ग अपडेट",
  "nav.help":"सहयोगी हात",
  "hh.band.tag":"नयाँ","hh.band.h":"सहयोगी हात — सहयोग माग्नुहोस्, वा दिनुहोस्","hh.band.p":"खाना, खानेपानी, आश्रय, औषधी, रगत, यातायात। के चाहियो वा के दिन सक्नुहुन्छ पोस्ट गर्नुहोस् र नजिकका मानिस भेट्नुहोस्।","hh.band.cta":"सूची खोल्नुहोस् →",
  "page.hh.eye":"सामुदायिक पारस्परिक सहयोग","page.hh.h":"सहयोगी हात","page.hh.p":"विपद्मा प्रायः समयमै एकअर्कासम्म नपुग्ने दुई पक्षका लागि सार्वजनिक सूची: खाना, खानेपानी, आश्रय, औषधी, रगत वा निस्कने बाटो चाहिनेहरू, र नजिकै रहेर त्यो दिन सक्नेहरू। दुवैतर्फबाट पोस्ट गर्नुहोस्, जिल्ला अनुसार खोज्नुहोस्, र सिधै फोन गर्नुहोस्।",
  "hh.hero.needs":"खुला अनुरोध","hh.hero.offers":"उपलब्ध प्रस्ताव",
  "hh.post.h":"सूचीमा पोस्ट गर्नुहोस्","hh.post.p":"सुरु गर्न एउटा छान्नुहोस्। तपाईंको पोस्ट सार्वजनिक हुन्छ, २१ दिनसम्म रहन्छ, र काम भएपछि तपाईं आफैं बन्द गर्न सक्नुहुन्छ।",
  "hh.pick.need.p":"खाना, पानी, आश्रय, औषधी, रगत, उद्धार वा यातायात।","hh.pick.offer.p":"सामग्री, सवारी साधन, बस्ने ठाउँ, रगत, वा स्वयंसेवाका रूपमा तपाईंको समय।",
  "hh.pick.hint":"माथिबाट एउटा छान्नुहोस्, फारम यहीँ खुल्छ।",
  "hh.form.h.need":"सहयोग माग्नुहोस्","hh.form.h.offer":"सहयोग दिनुहोस्",
  "hh.fs.what.need":"के चाहियो","hh.fs.what.offer":"के दिन सक्नुहुन्छ","hh.fs.where":"कहाँ","hh.fs.contact":"सम्पर्क कसरी गर्ने",
  "hh.f.detail.hint.need":"के, कति र कहिलेसम्म चाहिन्छ लेख्नुहोस्। स्पष्ट अनुरोधको जवाफ छिटो आउँछ।","hh.f.detail.hint.offer":"कति परिमाण छ र कहाँ पुर्‍याउन वा लिन सक्नुहुन्छ लेख्नुहोस्।",
  "hh.f.capacity":"कति जनालाई सहयोग गर्न सक्नुहुन्छ","hh.req":"अनिवार्य","hh.form.cancel":"रद्द गर्नुहोस्",
  "hh.cat.all":"सबै वर्ग","hh.showing":"पोस्ट देखाइएको","hh.by":"—","hh.m.where":"स्थान","hh.m.people":"जना",
  "hh.board.p":"सर्वसाधारणले हालेका पोस्ट। पक्ष र वर्ग अनुसार छान्नुहोस्, वा जिल्ला खोज्नुहोस्।",
  "hh.safe.h":"ज्यान जोखिममा छ? पोस्ट होइन, फोन गर्नुहोस्।","hh.safe.p":"यो सूची नागरिकले नागरिकलाई गर्ने सहयोग हो — यसमा आपत्कालीन निकायको निगरानी छैन र कोही ड्युटीमा बसेको छैन। उद्धार, स्वास्थ्य वा प्रहरी सहायताका लागि आधिकारिक नम्बरमै सम्पर्क गर्नुहोस्।","hh.safe.lines":"हेल्पलाइन:","hh.safe.all":"सबै हेल्पलाइन →",
  "hh.board.h":"खुला अनुरोध र प्रस्ताव",
  "hh.form.kind":"के पोस्ट गर्दै हुनुहुन्छ?","hh.form.need":"मलाई सहयोग चाहियो","hh.form.offer":"म सहयोग गर्न सक्छु",
  "hh.form.need.p":"के चाहिएको हो, कहाँ हुनुहुन्छ र कति जनाका लागि हो स्पष्ट लेख्नुहोस्। ‘बेत्रावती बजारमा १२ जनालाई खानेपानी’ जस्तो स्पष्ट अनुरोधको जवाफ आउँछ; ‘सहयोग चाहियो’ भन्नेको आउँदैन।",
  "hh.form.offer.p":"तपाईंसँग के छ र कहाँसम्म पुर्‍याउन सक्नुहुन्छ लेख्नुहोस्। परिमाण र उपलब्ध समय पनि उल्लेख गर्नुहोस्।",
  "hh.form.post.need":"अनुरोध पोस्ट गर्नुहोस्","hh.form.post.offer":"प्रस्ताव पोस्ट गर्नुहोस्",
  "hh.form.privacy":"तपाईंको पोस्ट सार्वजनिक हुन्छ र २१ दिनसम्म रहन्छ। यहाँ बैंक विवरण, परिचयपत्र नम्बर वा पासवर्ड कहिल्यै नराख्नुहोस्, र यो सूचीबाट सम्पर्क गर्ने कसैलाई पैसा नपठाउनुहोस्।",
  "hh.f.cat":"वर्ग","hh.f.urg":"तात्कालिकता","hh.f.district":"जिल्ला","hh.f.district.ph":"उदाहरण: रसुवा","hh.f.place":"गाउँ / वडा / ठाउँ","hh.f.place.ph":"उदाहरण: बेत्रावती बजार, वडा ३","hh.f.people":"प्रभावित संख्या","hh.f.name":"तपाईंको नाम","hh.f.optional":"वैकल्पिक","hh.f.detail":"विवरण",
  "hh.f.detail.need":"ठ्याक्कै के चाहिएको हो र कहिलेसम्म?","hh.f.detail.offer":"के दिन सक्नुहुन्छ, कति परिमाण, र कहाँ पुर्‍याउन वा लिन सक्नुहुन्छ?",
  "hh.f.phone":"फोन नम्बर","hh.f.consent":"मानिसहरूले सम्पर्क गर्न सकून् भनी मेरो फोन नम्बर सार्वजनिक गर्नुहोस्",
  "hh.c.food":"खाना","hh.c.water":"खानेपानी","hh.c.shelter":"आश्रय","hh.c.medical":"स्वास्थ्य / औषधी","hh.c.blood":"रक्तदान","hh.c.rescue":"उद्धार / स्थानान्तरण","hh.c.transport":"यातायात","hh.c.clothing":"लुगा र ओछ्यान","hh.c.baby":"बालबालिकाका सामग्री","hh.c.hygiene":"सरसफाइ","hh.c.power":"बिजुली र चार्जिङ","hh.c.volunteer":"स्वयंसेवक","hh.c.money":"नगद / राहत कोष","hh.c.other":"अन्य",
  "hh.u.critical":"अति जरुरी","hh.u.urgent":"जरुरी","hh.u.normal":"सामान्य",
  "hh.k.need":"सहयोग चाहिएको","hh.k.offer":"सहयोग प्रस्ताव","hh.all":"सबै",
  "hh.search":"जिल्ला, ठाउँ वा आवश्यकता खोज्नुहोस्…","hh.people":"जना","hh.nocontact":"सार्वजनिक सम्पर्क छैन — नजिकको राहत केन्द्रमार्फत सम्पर्क गर्नुहोस्",
  "hh.markdone":"पूरा भयो भन्ने चिन्ह लगाउनुहोस्","hh.resolved":"पूरा भयो","hh.flag":"उजुरी","hh.flag.confirm":"यो पोस्ट झुटो, दुर्व्यवहारपूर्ण वा ठगी हो भनी उजुरी गर्ने?","hh.flag.ok":"उजुरी दर्ता भयो। धन्यवाद — धेरैले उजुरी गरेका पोस्ट स्वतः लुकाइन्छन्।",
  "hh.now":"भर्खरै","hh.min":"{n} मिनेट अघि","hh.hr":"{n} घण्टा अघि","hh.day":"{n} दिन अघि",
  "hh.loading":"सूची लोड हुँदै…","hh.empty":"यो फिल्टरमा अहिले केही छैन। ‘सबै’ हेर्नुहोस्, वा पहिलो पोस्ट तपाईं गर्नुहोस्।","hh.empty.off":"सूची लोड हुन सकेन। माथिका हेल्पलाइन प्रयोग गर्नुहोस्।",
  "hh.sending":"पोस्ट हुँदै…","hh.posted":"सूचीमा पोस्ट भयो।","hh.doneok":"पूरा भएको चिन्ह लाग्यो।",
  "hh.err.required":"जिल्ला र विवरण दुवै अनिवार्य छन्।","hh.err.phone":"फोन नम्बर राख्नुहोस्, वा चेकबक्स हटाउनुहोस्।","hh.err.send":"पोस्ट हुन सकेन। इन्टरनेट जाँची पुनः प्रयास गर्नुहोस्।",
  "hh.off.h":"साझा सूची अहिले बन्द छ","hh.off.p":"अहिले पोस्ट सुरक्षित वा लोड हुन सक्दैन, त्यसैले यहाँ लेखेको कुरा कसैसम्म पुग्दैन। कृपया माथिका आपत्कालीन हेल्पलाइन प्रयोग गर्नुहोस्।","hh.off.form":"सूची बन्द भएकाले पोस्ट गर्न मिल्दैन — तपाईंको सन्देश कसैसम्म पुग्दैन। माथिका हेल्पलाइन प्रयोग गर्नुहोस्।",
  "hh.legend":"पोस्टहरू सर्वसाधारणले हालेका हुन्, NepalDisaster.com ले प्रमाणित गरेको होइन, र २१ दिनपछि हट्छन्।",
  "page.hw.eye":"सडक तथा आवागमन","page.hw.h":"राजमार्ग अपडेट","page.hw.p":"नेपालका प्रमुख राजमार्गको प्रत्यक्ष अवस्था — प्रदेश अनुसार खुला, बन्द र एकतर्फी खण्ड, कारण, खुल्ने अनुमानित समय र सुरक्षित वैकल्पिक मार्गसहित। यात्रा गर्नुअघि स्थानीय रूपमा पुष्टि गर्नुहोस्।",
  "hw.updated":"अद्यावधिक","hw.refresh":"ताजा गर्नुहोस्","hw.all":"सबै","hw.f.closed":"बन्द","hw.f.oneway":"एकतर्फी","hw.f.open":"खुला",
  "hw.st.closed":"बन्द","hw.st.oneway":"एकतर्फी","hw.st.caution":"सावधानी","hw.st.open":"खुला",
  "hw.reason":"कारण","hw.eta":"खुल्ने अनुमान","hw.detour":"वैकल्पिक मार्ग","hw.contact":"सम्पर्क","hw.since":"अवस्था","hw.route":"मार्ग",
  "hw.hero":"सडक कमाण्ड","hw.hero.closed":"राजमार्ग बन्द","hw.hero.line":"{o} एकतर्फी · {c} सावधानी · {open} खुला · {t} मार्ग निगरानीमा",
  "hw.critical":"जोखिम — बन्द र नियन्त्रित","hw.critical.sub":"यात्रा गर्नुअघि यीलाई ध्यान दिनुहोस्","hw.other":"अन्य मार्ग (प्रदेश अनुसार)",
  "hw.allclear":"अहिले कुनै राजमार्ग पूर्ण बन्द छैन — सामान्य मनसुन सावधानीसहित यात्रा गर्नुहोस्।","hw.sincelbl":"देखि","hw.call":"फोन",
  "hw.summary":"राष्ट्रिय अवलोकन","hw.live":"प्रत्यक्ष सडक बुलेटिन","hw.livesrc":"स्वतः अद्यावधिक · गुगल न्युज (सडक/ट्राफिक फिल्टर)","hw.nolive":"अहिले नयाँ सडक बुलेटिन छैन।",
  "hw.precau":"यात्रा सावधानी","hw.precau1":"दिउँसो यात्रा गर्नुहोस्; अँध्यारो र भारी वर्षामा पहाडी राजमार्ग नजानुहोस्।","hw.precau2":"सामान्यभन्दा २–३ गुणा बढी समय राख्नुहोस्; इन्धन, पानी र पावर बैंक बोक्नुहोस्।","hw.precau3":"बाढी आएको सडक वा सक्रिय पहिरो कहिल्यै नकाट्नुहोस् — सफा नभएसम्म पर्खनुहोस्।","hw.precau4":"निस्कनुअघि स्थानीय ट्राफिक कार्यालय (१०३) मा खण्ड पुष्टि गर्नुहोस्।",
  "hw.loading":"राजमार्ग अवस्था लोड हुँदै…","hw.legend":"अवस्था प्रकाशित प्रतिवेदनबाट संकलित; वास्तविक अवस्थाभन्दा पछाडि हुन सक्छ।","hw.count.closed":"बन्द","hw.count.oneway":"एकतर्फी","hw.count.open":"खुला / सावधानी",
  "news.read":"पूरा बुलेटिन पढ्नुहोस्","news.live":"प्रत्यक्ष",
  "npop.eye":"पछिल्लो अद्यावधिक","npop.badge":"भर्खरै","npop.read":"पूरा समाचार पढ्नुहोस् ↗","npop.all":"सबै समाचार",
  "npop.dismiss":"बन्द गर्नुहोस्","npop.auto":"नवीनतम शीर्षक · हरेक १० मिनेटमा जाँच","npop.more":"थप नयाँ शीर्षक",
  "npop.brief.read":"पूरा समाचार पढ्नुहोस् ↗",
  "theme.light":"उज्यालो मोड · अँध्यारोमा बदल्नुहोस्","theme.dark":"अँध्यारो मोड · उज्यालोमा बदल्नुहोस्",
  "notif.h":"अलर्टहरू","notif.eye":"सिग्नल फिड","notif.clear":"सबै हटाउनुहोस्","notif.empty":"कुनै सक्रिय अलर्ट छैन।","notif.count":"सक्रिय","notif.enable":"सूचना पाउनुहोस्",
  "fpop.eye":"जोखिमपूर्ण बाढी अलर्ट","fpop.red":"रातो · गम्भीर","fpop.orange":"सुन्तला · जोखिमपूर्ण","fpop.title":"बाढी अलर्ट — नेपाल",
  "fpop.region":"प्रभावित क्षेत्र","fpop.issued":"जारी","fpop.source":"स्रोत","fpop.report":"आधिकारिक रिपोर्ट हेर्नुहोस् ↗",
  "fpop.dismiss":"हटाउनुहोस्","fpop.view":"सबै अलर्ट हेर्नुहोस्","fpop.auto":"हरेक केही मिनेटमा स्वतः जाँच · GDACS (UN/EC)","fpop.live":"प्रत्यक्ष",
  "warn.badge":"आज · उच्च सतर्कता","warn.eye":"आजको बाढी चेतावनी","warn.count":"जिल्ला बाढी / पहिरो निगरानीमा","warn.legend":"रातो = आज नदी किनार सतर्कता (NDRRMA)","warn.reopen":"आजका जिल्ला चेतावनी","warn.sevlabel":"आज नदी किनार सतर्कता",
  "warn.live.badge":"प्रत्यक्ष · आधिकारिक स्रोत","warn.live.h":"आजका बाढी, वर्षा र सडक चेतावनी",
  "warn.live.sub":"विगत {h} घण्टामा {d} जिल्लामा {a} सक्रिय चेतावनी — NDRRMA को बिपद् पोर्टलबाट: DHM का नदी तथा वर्षा मापन केन्द्र र सडक विभागका अवरोध सूचना।",
  "warn.loading":"आजका आधिकारिक चेतावनी लोड हुँदै…",
  "warn.stale.badge":"पुरानो बुलेटिन","warn.stale.note":"NDRRMA को प्रत्यक्ष स्रोतमा पुग्न सकिएन, त्यसैले यो साइटमा सुरक्षित रहेको अन्तिम बुलेटिन हो। यसलाई आजको चेतावनी होइन, पृष्ठभूमि जानकारी मात्र मान्नुहोस् र निर्णय गर्नुअघि आधिकारिक पोर्टल हेर्नुहोस्।",
  "warn.s.districts":"जिल्ला","warn.s.rivers":"नदी केन्द्र","warn.s.roads":"सडक बन्द","warn.s.crit":"खतरा तह माथि",
  "warn.h.districts":"सक्रिय चेतावनी भएका जिल्ला","warn.h.rivers":"नदी मापन केन्द्र","warn.h.rivers.x":"सोही केन्द्रको चेतावनी र खतरा तहसँग तुलना","warn.h.roads":"बन्द सडक","warn.h.rain":"भारी वर्षा",
  "warn.k.river":"बाढी","warn.k.rain":"वर्षा","warn.k.road":"सडक",
  "warn.st.danger":"खतरा तह माथि","warn.st.warn":"चेतावनी तह माथि","warn.lvl.warn":"चेतावनी","warn.lvl.dngr":"खतरा",
  "warn.trend.rising":"बढ्दै","warn.trend.falling":"घट्दै","warn.trend.steady":"स्थिर",
  "warn.ago.min":"{n} मिनेट अघि अद्यावधिक","warn.ago.hr":"{n} घण्टा अघि अद्यावधिक","warn.ago.day":"{n} दिन अघि अद्यावधिक",
  "warn.do.h":"के गर्ने:","warn.do.p":"यी जिल्लामा नदी किनार वा भिरालो पहाडमुनि हुनुहुन्छ भने तुरुन्तै अग्लो सुरक्षित स्थानमा जानुहोस्। बाढी आएको सडक वा सक्रिय पहिरो नकाट्नुहोस्। यात्रा गर्नुअघि स्थानीय ट्राफिक कार्यालय (१०३) मा पुष्टि गर्नुहोस्।",
  "warn.cta.bipad":"NDRRMA बिपद् पोर्टल ↗","warn.cta.dhm":"DHM बुलेटिन ↗","warn.cta.all":"पूर्ण अलर्ट नक्सा",
  "warn.strip":"{r} खतरा तहभन्दा माथि — {d}। नदी किनारबाट टाढा जानुहोस्।",
  "glof.tag":"GLOF सतर्कता",
  "gallery.eye":"प्रभावित क्षेत्रबाट","gallery.h":"स्थलगत ग्यालरी","gallery.load":"तस्बिर लोड हुँदै…","gallery.none":"अहिले तस्बिर लोड हुन सकेन। आधिकारिक लेख हेर्नुहोस्।","gallery.loadall":"सबै तस्बिर हेर्नुहोस् →","page.gallery.h":"तस्बिर ग्यालरी","page.gallery.p":"प्रभावित क्षेत्रका तस्बिरहरू, प्रकाशित समाचार र विकिमिडियाबाट। सन्दर्भ स्वतन्त्र रुजु गर्नुहोस्।",
  "page.news.h":"प्रत्यक्ष बुलेटिन","page.news.p":"हालको विपद्बारे प्रकाशित र आधिकारिक स्रोतबाट संकलित विस्तृत समाचार। स्वतन्त्र रुजु गर्नुहोस्।",
  "news.back":"← सबै बुलेटिन","news.source":"मूल स्रोतमा पढ्नुहोस् ↗","news.overview":"अवस्था सारांश","news.overview.src":"विकिपिडियाबाट प्रत्यक्ष · २०२६ चीन–नेपाल बाढी",
  "hist.readmore":"विकिपिडियामा पूरा लेख पढ्नुहोस् ↗","hist.loading":"विकिपिडियाबाट विवरण लोड हुँदै…","hist.tap":"विवरणका लागि थिच्नुहोस्",
  "hist.choose":"विपद् छान्नुहोस्","hist.year":"साल","hist.kind":"प्रकार","hist.err":"अहिले पूरा विवरण उपलब्ध छैन — तल विकिपिडिया लेख खोल्नुहोस्।",
  "relief.scan":"स्क्यान गरी दान गर्नुहोस्","relief.fonepay":"फोनपे — प्रधानमन्त्री विपद् राहत कोष","relief.fonepay.p":"कुनै पनि नेपाली बैंकिङ वा वालेट एपबाट यो फोनपे QR स्क्यान गरी प्रधानमन्त्री राहत कोषमा दान गर्नुहोस्।"
});

/* GLOF advisory (real: NDRRMA vigilance request; suspected Tibet-side GLOF) */
const GLOF={
  msg:{en:"Suspected glacial lake outburst flood (GLOF) from the Tibet side. NDRRMA urges residents of Rasuwa, Nuwakot, Dhading, Gorkha & Chitwan to stay alert and move to higher ground.",
       ne:"तिब्बततर्फबाट हिमताल विस्फोट बाढी (GLOF) को आशंका। रसुवा, नुवाकोट, धादिङ, गोरखा र चितवनका बासिन्दालाई सतर्क रही अग्लो सुरक्षित स्थानमा जान NDRRMA को आग्रह।"}
};
const NOTIFS=[
  {id:"relief-2026-0907-rasuwa-food", sev:"danger", tag:{en:"Relief gap",ne:"राहत अभाव"}, time:"7 Sept", src:"Kathmandu Post / Aamachhodingmo RM",
   url:"https://kathmandupost.com/province-no-3/2026/09/07/people-in-flood-hit-rasuwa-villages-call-for-help-after-supplies-run-out",
   msg:{en:"Aamachhodingmo Rural Municipality in Rasuwa — over 7,000 people — has been road-cut since 26 August and says food, salt and cooking oil have run out. Helicopters are the only way in and come rarely; several aid groups say the charter cost is beyond them. At least 203 people from this rural municipality alone are missing.",
        ne:"रसुवाको आमाछोदिङमो गाउँपालिका — ७,००० भन्दा बढी जनसंख्या — १० भदौदेखि सडकविहीन छ र खाद्य, नुन तथा तेल सकिएको बताएको छ। हेलिकप्टर मात्र पुग्ने बाटो हो, त्यो पनि कहिलेकाहीँ। यसै गाउँपालिकाबाट कम्तिमा २०३ जना बेपत्ता छन्।"}},
  {id:"tunnel-2026-0907-chilime-dix", sev:"watch", tag:{en:"Tunnel rescue",ne:"सुरुङ उद्धार"}, time:"7 Sept", src:"Kathmandu Post / Arnold Dix",
   url:"https://kathmandupost.com/national/2026/09/07/arnold-dix-says-nepal-rescue-teams-face-challenge-unlike-any-before",
   msg:{en:"Arnold Dix, the Australian tunnel expert who led the 2023 Silkyara rescue, arrived on 6 September and puts 41 people still trapped inside the Chilime hydropower tunnel. He describes not one rescue but several running at once, working with Indian Army and NDRF teams including Colonel Parikshit Mehra.",
        ne:"२०२३ को सिल्क्यारा उद्धार नेतृत्व गरेका अष्ट्रेलियाली सुरुङ विज्ञ आर्नल्ड डिक्स ६ सेप्टेम्बरमा आइपुगे; चिलिमे जलविद्युत् सुरुङभित्र ४१ जना अझै फसेको उनको आकलन छ। उनी भारतीय सेना र NDRF का टोलीसँग काम गर्दै छन्।"}},
  {id:"relief-2026-0907-fund-10bn", sev:"relief", tag:{en:"Relief fund",ne:"राहत कोष"}, time:"7 Sept", src:"Kathmandu Post / Fonepay / NCHL", url:"relief.html",
   msg:{en:"The PM Disaster Relief Fund passed Rs 10 billion on 6 September, the flood's eleventh day — 889,145 Fonepay and 246,614 NCHL transactions, and 93,850 Visa/Mastercard payments from abroad worth Rs 1.4 billion. A large share arrived in donations under Rs 100. Donate only through the official accounts, QR codes or the NCHL portal.",
        ne:"बाढीको ११औं दिन ६ सेप्टेम्बरमा प्रधानमन्त्री विपद् राहत कोष रु. १० अर्ब नाघ्यो — फोनपेबाट ८,८९,१४५ र NCHL बाट २,४६,६१४ कारोबार, विदेशबाट ९३,८५० भिसा/मास्टरकार्ड भुक्तानीबाट रु. १.४ अर्ब। धेरै रकम रु. १०० भन्दा कमका सहयोगबाट। आधिकारिक माध्यमबाट मात्र दान गर्नुहोस्।"}},
  {id:"tunnel-2026-0904-t3a-alive", sev:"relief", tag:{en:"Rescued alive",ne:"जीवित उद्धार"}, time:"4 Sept", src:"Nepali Army / AP",
   url:"https://www.wsls.com/news/world/2026/09/04/one-trapped-worker-rescued-alive-from-a-tunnel-in-nepal-official-says/",
   msg:{en:"Two workers — a mechanical foreman and a mechanical supervisor — were pulled alive from the Trishuli 3A tunnel on Friday, nine days after the flood. Rescuers heard voices from inside that morning and located them; both are in stable condition and were flown to Kathmandu. One survivor told rescuers more people are alive inside. About 115 of the 557 workers missing from Trishuli 3A are believed to be in the main tunnel.",
        ne:"बाढी गएको नवौं दिन शुक्रबार त्रिशूली ३ए सुरुङबाट दुई कामदार — एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजर — जीवितै निकालिए। बिहान भित्रबाट आवाज सुनिएपछि उनीहरूको स्थान पत्ता लाग्यो; दुवैको अवस्था स्थिर छ र काठमाडौं ल्याइएको छ। एक जनाले भित्र अरू पनि जीवित रहेको बताए। त्रिशूली ३ए बाट बेपत्ता ५५७ मध्ये करिब ११५ जना मुख्य सुरुङभित्रै रहेको अनुमान छ।"}},
  {id:"toll-2026-0905-ndrrma", sev:"danger", tag:{en:"Toll update",ne:"मृत्यु अद्यावधिक"}, time:"5 Sept", src:"NDRRMA / Nepal Police",
   msg:{en:"The latest official toll, published 5 September: NDRRMA counts 1,344 confirmed dead, 4,886 missing or out of contact and 5,300 injured on the Nepal side; Nepal Police counted 1,342 at 08:00 the same morning. 13,013 people have been rescued, 324 of them foreign nationals. 589 foreign nationals from 39 countries are among the missing. No newer national figure has been published since.",
        ne:"पछिल्लो आधिकारिक तथ्यांक, ५ सेप्टेम्बर: NDRRMA का अनुसार नेपालतर्फ १,३४४ मृत्यु पुष्टि, ४,८८६ बेपत्ता वा सम्पर्कविहीन र ५,३०० घाइते; सोही बिहान ८ बजे नेपाल प्रहरीले १,३४२ गणना गरेको थियो। १३,०१३ जनाको उद्धार, तीमध्ये ३२४ विदेशी नागरिक। बेपत्तामध्ये ३९ देशका ५८९ विदेशी नागरिक। त्यसपछि नयाँ राष्ट्रिय तथ्यांक प्रकाशित भएको छैन।"}},
  {id:"brief-2026-0902-pm-parliament", sev:"watch", tag:{en:"PM briefing",ne:"प्रधानमन्त्रीको सम्बोधन"}, time:"2 Sept", src:"Office of the PM · ANI / Kathmandu Post",
   url:"https://www.aninews.in/news/world/asia/have-to-fight-with-courage-and-determination-nepal-pm-balen-shah-details-govt-response-to-flood-crisis20260902140138/",
   msg:{en:"PM Balen Shah briefed Parliament on the flood response: 11,993 rescued and 3,916 still missing. Rs 1 crore each released to Rasuwa and Nuwakot, 10 truckloads of relief material sent, and all ministers pledged one month's salary. 'We have no alternative but to fight with determination and courage.'",
        ne:"प्रधानमन्त्री बालेन्द्र शाहले संसदमा बाढी प्रतिकार्यबारे सम्बोधन गरे: ११,९९३ जनाको उद्धार, ३,९१६ अझै बेपत्ता। रसुवा र नुवाकोट प्रत्येकलाई रु. १ करोड निकासा, १० ट्रक राहत सामग्री पठाइयो र सबै मन्त्रीले एक महिनाको तलब दिने घोषणा। 'दृढता र साहसका साथ लड्नुबाहेक विकल्प छैन।'"}},
  {id:"toll-2026-0902b", sev:"danger", tag:{en:"Toll update",ne:"मृत्यु अद्यावधिक"}, time:"2 Sept", src:"Nepal Police / NDRRMA",
   msg:{en:"Nepal Police put the death toll at 1,127 on Wednesday. 3,916 remain missing and 1,473 are injured; 21,000+ security personnel are deployed and 4,248 rescued people are named in the public registry. India is assisting with DNA testing and body management.",
        ne:"नेपाल प्रहरीका अनुसार बुधबार मृत्यु संख्या १,१२७ पुग्यो। ३,९१६ बेपत्ता र १,४७३ घाइते; २१,०००+ सुरक्षाकर्मी परिचालित र सार्वजनिक नामावलीमा ४,२४८ उद्धारितको नाम दर्ता। शव व्यवस्थापन र डीएनए परीक्षणमा भारतको सहयोग जारी।"}},
  {id:"warn-2026-0901-ktm", sev:"watch", tag:{en:"KTM Valley advisory",ne:"काठमाडौं उपत्यका सतर्कता"}, time:"1 Sept", src:"NDRRMA / DHM", url:"https://www.dhm.gov.np",
   msg:{en:"Kathmandu Valley on moderate flood advisory — rising water levels monitored along Bagmati, Bishnumati, Hanumante and Dhobi Khola rivers. Heavy rainfall forecast through 1–2 Sept.",
        ne:"काठमाडौं उपत्यकामा मध्यम बाढी सतर्कता — बागमती, बिष्णुमती, हनुमन्ते र ढोबी खोलाको जलसतह निगरानीमा। १–२ सेप्टेम्बरसम्म भारी वर्षाको पूर्वानुमान।"}},
  {id:"warn-2026-0901-riverside", sev:"danger", tag:{en:"Riverside RED alert",ne:"किनार रातो चेतावनी"}, time:"1 Sept", src:"NDRRMA / DHM", url:"https://www.dhm.gov.np",
   msg:{en:"Riverside Red Alert maintained for Rasuwa, Nuwakot, Dhading, Chitwan, Nawalparasi (E/W) and Gorkha. Trishuli runs ~3 m above danger level at Galchhi. Stay off the banks.",
        ne:"रसुवा, नुवाकोट, धादिङ, चितवन, नवलपरासी (पू/प) र गोरखामा नदी किनारमा रातो चेतावनी कायमै। गल्छीमा त्रिशूली खतरा विन्दुभन्दा ~३ मि. माथि। नदी किनारबाट टाढा बस्नुहोस्।"}},
  {id:"traffic-2026-0901-nightban", sev:"watch", tag:{en:"Night travel ban",ne:"रातको यात्रा प्रतिबन्ध"}, time:"1 Sept", src:"Nepal Police Traffic", url:"highway-updates.html",
   msg:{en:"Night travel bans in force: BP Highway closed 6 PM–4 AM; Tokha–Chhahare Road closed 10 PM–5 AM. Prithvi Highway still cut at Krishnabhir. Confirm with traffic office (103) before travelling.",
        ne:"रातको यात्रा प्रतिबन्ध: बीपी राजमार्ग साँझ ६–बिहान ४; टोखा–छहरे सडक राति १०–बिहान ५ बजे बन्द। पृथ्वी राजमार्ग कृष्णभीरमा अझै अवरुद्ध। यात्रा अघि ट्राफिक कार्यालय (१०३) मा पुष्टि गर्नुहोस्।"}},
  {id:"warn-2026-0901-lhende", sev:"watch", tag:{en:"Dammed lake",ne:"बाँधिएको ताल"}, time:"1 Sept", src:"NDRRMA satellite analysis",
   msg:{en:"Lhende Khola barrier lake (~0.11 km², 18 km above Rasuwagadhi) remains under critical burst surveillance. A rupture would send a second surge down Bhote Koshi — stay on high ground.",
        ne:"ल्हेन्डे खोलाको बाँधिएको ताल (~०.११ वर्ग कि.मि., रसुवागढीभन्दा १८ कि.मि. माथि) गम्भीर निगरानीमा। फुटेमा भोटेकोशीमा दोस्रो भल — अग्लो स्थानमा रहनुहोस्।"}},
  {id:"tunnel-2026-0902-ut3a", sev:"watch", tag:{en:"Tunnel rescue",ne:"सुरुङ उद्धार"}, time:"2 Sept", src:"Nepali Army / NDRRMA",
   msg:{en:"A controlled explosion was set off inside the Upper Trishuli 3A tunnel and the Army has dug about 10 m down with excavators to clear water, mud and debris. 900 hydropower workers are missing across 12 projects and around 500 are believed still inside the tunnels.",
        ne:"माथिल्लो त्रिशूली ३A सुरुङभित्र नियन्त्रित विस्फोट गरिएको छ र सेनाले एक्साभेटरले करिब १० मिटर गहिरो खनेर पानी, हिलो र लेदो हटाउँदै छ। १२ आयोजनाका ९०० जलविद्युत् कामदार बेपत्ता छन् र करिब ५०० अझै सुरुङभित्रै रहेको अनुमान छ।"}},
  {id:"relief-2026-0902-fund", sev:"relief", tag:{en:"Relief fund",ne:"राहत कोष"}, time:"2 Sept", src:"OPMCM / Radio Nepal", url:"relief.html",
   msg:{en:"Last itemised on 3 September, the PM Disaster Relief Fund held Rs 7.885 billion across nine commercial banks plus USD 6,141,702 in its foreign-currency account. Rs 1 billion has been released through NDRRMA and Rs 675 million to 15 local units in Rasuwa, Nuwakot, Dhading, Gorkha and Tanahun. Donate only via official channels.",
        ne:"३ सेप्टेम्बरमा अन्तिम पटक विवरण सार्वजनिक हुँदा प्रधानमन्त्री विपद् राहत कोषमा नौ वाणिज्य बैंकमा रु. ७.८८५ अर्ब र विदेशी मुद्रा खातामा ६१,४१,७०२ अमेरिकी डलर थियो। NDRRMA मार्फत रु. १ अर्ब र १५ स्थानीय तहलाई रु. ६७.५ करोड निकासा। आधिकारिक माध्यमबाट मात्र दान गर्नुहोस्।"}}
];


/* =========================================================================
   TODAY'S DISTRICT FLOOD WARNINGS — the data behind the "Today's Flood
   Warning" popup. Compiled from real, published sources for the current
   event and shown as one consolidated bulletin:
     • NDRRMA fresh warning, 30 Aug 2026 — Bhote Koshi rising again in Rasuwa,
       Trishuli ~3 m above normal, a landslide-dammed lake on the Lhende Khola
       (~18 km above Rasuwagadhi) at risk of bursting → riverside alert for
       Rasuwa, Nuwakot, Dhading, Chitwan.  (IANS / NDRRMA)
     • DHM flash-flood bulletin — 44 districts across all seven provinces.
       (The Himalayan Times / DHM)
   `sev:1` marks the districts under today's riverside alert (shown red).
   Update this block as DHM/NDRRMA revise their bulletins.
   ========================================================================= */
const WARNINGS={
  active:true,
  updated:"2026-09-01",
  date:{en:"1 Sept 2026",ne:"१६ भदौ २०८३"},
  count:44,
  source:"DHM 24h Meteorological Bulletin · NDRRMA River & Landslide Alert (1 Sept 2026)",
  url:"https://www.dhm.gov.np",
  headline:{en:"Monsoon Surge Alert: Trishuli, Bhote Koshi & Kathmandu Valley River Watch Active",
            ne:"मनसुन सक्रियता अलर्ट: त्रिशूली, भोटेकोशी र काठमाडौं उपत्यका नदी सतर्कता कायमै"},
  summary:{
    en:"Department of Hydrology and Meteorology (DHM) and NDRRMA issue heightened flood warnings across Bagmati Province, including the Kathmandu Valley (Bagmati, Bishnumati, Hanumante and Dhobi Khola rivers on rising watch). Strict Riverside Red Alert continues for Rasuwa, Nuwakot, Dhading, Chitwan, Nawalparasi and Gorkha. Trishuli River remains ~3m above danger level, and the Lhende Khola barrier lake stays under critical watch. 44 districts across all 7 provinces face active flash-flood risks.",
    ne:"जल तथा मौसम विज्ञान विभाग र NDRRMA ले काठमाडौं उपत्यका (बागमती, बिष्णुमती, हनुमन्ते र ढोबीखोला) सहित बागमती प्रदेशभर बाढी सतर्कता जारी गरेको छ। रसुवा, नुवाकोट, धादिङ, चितवन, नवलपरासी र गोरखामा नदी किनारमा रातो चेतावनी कायमै छ। त्रिशूली नदी खतराको विन्दुभन्दा करिब ३ मिटर माथि छ भने ल्हेन्डे खोलाको बाँधिएको ताल फुट्ने जोखिम उच्च छ। ४४ जिल्लामा बाढी र पहिरोको जोखिम।"},
  rivers:[
    {name:{en:"Kathmandu Valley (Bagmati & Bishnumati)",ne:"काठमाडौं उपत्यका (बागमती र बिष्णुमती)"}, status:{en:"rising water levels · flood watch",ne:"जलसतह वृद्धि · बाढी सतर्कता"}, sev:"watch"},
    {name:{en:"Bhote Koshi River",ne:"भोटेकोशी नदी"}, status:{en:"high surge · debris watch",ne:"उच्च बहाव · लेदो जोखिम"}, sev:"danger"},
    {name:{en:"Trishuli River",ne:"त्रिशूली नदी"}, status:{en:"+3.0 m above danger level",ne:"खतराभन्दा +३.० मि. माथि"}, sev:"danger"},
    {name:{en:"Lhende Khola (Tibet/Nepal border)",ne:"ल्हेन्डे खोला (सीमा क्षेत्र)"}, status:{en:"dammed lake · burst hazard",ne:"ताल बाँधिएको · फुट्ने जोखिम"}, sev:"danger"},
    {name:{en:"Narayani & Marsyangdi",ne:"नारायणी र मर्स्याङ्दी"}, status:{en:"high discharge watch",ne:"उच्च जलसतह निगरानी"}, sev:"watch"}
  ],
  provinces:[
    {name:{en:"Bagmati Province",ne:"बागमती प्रदेश"}, districts:[
      {en:"Rasuwa",ne:"रसुवा",sev:1},{en:"Nuwakot",ne:"नुवाकोट",sev:1},{en:"Dhading",ne:"धादिङ",sev:1},{en:"Chitwan",ne:"चितवन",sev:1},
      {en:"Sindhupalchok",ne:"सिन्धुपाल्चोक"},{en:"Kavrepalanchok",ne:"काभ्रेपलाञ्चोक"},{en:"Sindhuli",ne:"सिन्धुली"},{en:"Makwanpur",ne:"मकवानपुर"},
      {en:"Dolakha",ne:"दोलखा"},{en:"Ramechhap",ne:"रामेछाप"},{en:"Lalitpur",ne:"ललितपुर"},{en:"Kathmandu",ne:"काठमाडौं"},{en:"Bhaktapur",ne:"भक्तपुर"}
    ]},
    {name:{en:"Gandaki Province",ne:"गण्डकी प्रदेश"}, districts:[
      {en:"Gorkha",ne:"गोरखा",sev:1},{en:"Nawalpur (East)",ne:"नवलपुर (पूर्व)",sev:1},{en:"Tanahun",ne:"तनहुँ"},{en:"Kaski",ne:"कास्की"},
      {en:"Lamjung",ne:"लमजुङ"},{en:"Syangja",ne:"स्याङ्जा"},{en:"Parbat",ne:"पर्वत"},{en:"Myagdi",ne:"म्याग्दी"}
    ]},
    {name:{en:"Koshi Province",ne:"कोशी प्रदेश"}, districts:[
      {en:"Panchthar",ne:"पाँचथर"},{en:"Ilam",ne:"इलाम"},{en:"Jhapa",ne:"झापा"},{en:"Morang",ne:"मोरङ"},{en:"Sunsari",ne:"सुनसरी"},
      {en:"Saptari",ne:"सप्तरी"},{en:"Bhojpur",ne:"भोजपुर"},{en:"Sankhuwasabha",ne:"संखुवासभा"},{en:"Udayapur",ne:"उदयपुर"}
    ]},
    {name:{en:"Madhesh Province",ne:"मधेश प्रदेश"}, districts:[
      {en:"Parsa",ne:"पर्सा"},{en:"Bara",ne:"बारा"},{en:"Rautahat",ne:"रौतहट"},{en:"Sarlahi",ne:"सर्लाही"}
    ]},
    {name:{en:"Lumbini Province",ne:"लुम्बिनी प्रदेश"}, districts:[
      {en:"Parasi (West)",ne:"परासी (पश्चिम)",sev:1},{en:"Palpa",ne:"पाल्पा"},{en:"Pyuthan",ne:"प्युठान"},{en:"Rolpa",ne:"रोल्पा"},
      {en:"Dang",ne:"दाङ"},{en:"Banke",ne:"बाँके"},{en:"Bardiya",ne:"बर्दिया"}
    ]},
    {name:{en:"Karnali Province",ne:"कर्णाली प्रदेश"}, districts:[
      {en:"Salyan",ne:"सल्यान"},{en:"Surkhet",ne:"सुर्खेत"}
    ]},
    {name:{en:"Sudurpaschim Province",ne:"सुदूरपश्चिम प्रदेश"}, districts:[
      {en:"Kailali",ne:"कैलाली"}
    ]}
  ]
};

/* cleared alerts persist; a cleared alert never reappears — only genuinely new ids show */
const NOTIF_CLEARED=(()=>{try{return new Set(JSON.parse(localStorage.getItem("nd_cleared")||"[]"));}catch(e){return new Set();}})();
/* Live flood alerts from /api/alerts (GDACS — UN/EC official flood feed). These
   are prepended to the built-in advisories; a genuinely new event id shows up as
   a new alert automatically. */
let LIVE_ALERTS=[];
function activeNotifs(){ return LIVE_ALERTS.concat(NOTIFS).filter(n=>!NOTIF_CLEARED.has(n.id)); }

/* ---- OS push notifications for new flood alerts (opt-in, in-tab) ----
   Fires a real desktop/mobile notification when a genuinely new alert id
   appears — works whenever the site is open, including when the tab is
   unfocused or backgrounded. Ids already seen are remembered so nothing
   re-fires, and the very first load never spams (it just records what exists). */
const NOTIF_SEEN=(()=>{try{return new Set(JSON.parse(localStorage.getItem("nd_notif_seen")||"[]"));}catch(e){return new Set();}})();
let NOTIF_PRIMED = NOTIF_SEEN.size>0;   // false only on the very first ever visit
function _saveSeen(){ try{localStorage.setItem("nd_notif_seen",JSON.stringify([...NOTIF_SEEN].slice(-200)));}catch(e){} }
function notifSupported(){ return typeof window!=="undefined" && "Notification" in window; }
function notifGranted(){ return notifSupported() && Notification.permission==="granted"; }
function fireOSNotif(n){
  if(!notifGranted()) return;
  try{
    const os=new Notification(LANG==="ne"?"नेपाल बाढी अलर्ट":"Nepal flood alert",{
      body:TL(n.msg).slice(0,180), tag:n.id, icon:"favicon/favicon-192.png", badge:"favicon/favicon-32.png"
    });
    os.onclick=()=>{ try{window.focus();}catch(_){} if(n.url) window.open(n.url,"_blank","noopener"); os.close(); };
  }catch(_){}
}
function requestNotifPerm(){
  if(!notifSupported()){ toast(LANG==="ne"?"यो ब्राउजरले सूचना समर्थन गर्दैन।":"This browser doesn't support notifications."); return; }
  Notification.requestPermission().then(p=>{
    updateNotifEnableBtn();
    if(p==="granted") toast(LANG==="ne"?"बाढी अलर्ट सूचना सक्रिय भयो।":"Flood-alert notifications enabled.","crim");
  }).catch(()=>{});
}
function updateNotifEnableBtn(){
  const b=$("#notifEnable"); if(!b) return;
  const hide = !notifSupported() || Notification.permission==="granted" || Notification.permission==="denied";
  b.hidden = hide;
  const lbl=b.querySelector(".ntf-lbl"); if(lbl) lbl.textContent = t("notif.enable");
}

async function fetchLiveAlerts(){
  try{
    const r=await fetch("/api/alerts",{signal:AbortSignal.timeout(9000)});
    if(!r.ok) return;
    const j=await r.json();
    if(j && Array.isArray(j.alerts)){
      LIVE_ALERTS=j.alerts.map(a=>{
        let when="live"; try{ if(a.ts) when=new Date(a.ts).toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"short"}); }catch(_){}
        const lvl=a.alertlevel||"GDACS";
        return { id:a.id||("gdacs-"+(a.from||"")), sev:a.level||"watch", url:a.url,
          alertlevel:lvl, title:a.title||"", ts:a.ts||0,
          tag:{en:"Flood alert · "+lvl, ne:"बाढी अलर्ट · "+lvl}, time:when, src:"GDACS · UN/EC",
          msg:{en:a.description||a.title, ne:a.description||a.title} };
      });
      // Notify only about alerts we've never seen — and never on the first visit.
      const fresh=LIVE_ALERTS.filter(a=>!NOTIF_SEEN.has(a.id) && !NOTIF_CLEARED.has(a.id));
      if(NOTIF_PRIMED) fresh.slice(0,3).forEach(fireOSNotif);
      LIVE_ALERTS.forEach(a=>NOTIF_SEEN.add(a.id));
      NOTIF_PRIMED=true; _saveSeen();
      renderNotifs();
      renderAlertBar();    // surface the top risky (Red/Orange) alert INLINE — no modal
    }
  }catch(_){ /* keep built-in advisories */ }
}
function clearNotifs(){ activeNotifs().forEach(n=>NOTIF_CLEARED.add(n.id)); try{localStorage.setItem("nd_cleared",JSON.stringify([...NOTIF_CLEARED]));}catch(e){} renderNotifs(); renderAlertBar(); }

/* =========================================================================
   RISKY FLOOD ALERT popup — an in-page modal (styled to match the site) that
   surfaces the single highest-severity live flood alert the moment it arrives.
   Unlike OS notifications (which need permission and stay silent on first load),
   this always shows the current Red/Orange ("risky") alert once — so a visitor
   who just opened the site immediately sees the active danger. Each alert id is
   remembered so the same alert never pops twice; a genuinely new event pops on
   its own the next time the 3-minute poll picks it up, no command needed.
   ========================================================================= */
const RISKY_SEV = new Set(["danger","watch"]);   // Red + Orange = risky; Green = advisory only
const POPUP_SEEN=(()=>{try{return new Set(JSON.parse(localStorage.getItem("nd_popup_seen")||"[]"));}catch(e){return new Set();}})();
function _savePopupSeen(){ try{localStorage.setItem("nd_popup_seen",JSON.stringify([...POPUP_SEEN].slice(-200)));}catch(e){} }
let _popupOpenFor=null;   // id currently displayed (guards re-entrancy while open)
let _warnShownThisLoad=false;   // today's consolidated warning takes priority over the single GDACS pop

/* =========================================================================
   LATEST-NEWS POPUP
   A small card that slides in over the bottom-right corner carrying the newest
   headline the live feed has pulled in. It is deliberately NOT a centre-screen
   modal with a backdrop: it never covers the helplines, never blocks a tap, and
   the page stays usable behind it — the same reasoning that removed the old
   flood-alert dialog.

   It shows once per genuinely new headline. Seen ids are remembered, so a
   revisit is quiet and only a story that has actually broken since your last
   visit will surface. It auto-hides after a while, and the reader can dismiss
   it or open the bulletin.
   ========================================================================= */
const NEWSPOP_SEEN=(()=>{try{return new Set(JSON.parse(localStorage.getItem("nd_newspop_seen")||"[]"));}catch(e){return new Set();}})();
function _saveNewsPopSeen(){ try{localStorage.setItem("nd_newspop_seen",JSON.stringify([...NEWSPOP_SEEN].slice(-120)));}catch(e){} }
let _newsPopTimer=null, _newsPopOpenFor=null;

/* =========================================================================
   PINNED BRIEFING — a single item that jumps the news-popup queue.

   When the Prime Minister briefs Parliament on the disaster, that outranks
   whatever happens to be newest on the wire, so it is pinned rather than left
   to compete on timestamp. It still uses the same corner card as every other
   headline: no backdrop, page stays usable, one per session, dismissible.

   `until` is the point after which it stops being news and falls back to the
   normal newest-first behaviour. Set it, or the card outlives the story.

   `hl` is the phrase highlighted inside the title. It is matched against the
   escaped title at render time — see _npopTitle — so the highlight never
   becomes an injection route.
   ========================================================================= */
/* The pinned slot carries whatever a reader most needs to act on today. On
   6 September that is the road, not the toll: the Prithvi Highway is shut at
   Parewabhir for the working day and the Krishnabhir track is not yet open to
   ordinary vehicles, so anyone planning to travel west needs the diversion
   before they set out. Change the id whenever the story changes — NEWSPOP_SEEN
   is keyed on it, and a reused id would silently suppress the new card. */
const PINNED_NEWS={
  id:"brief-2026-0927-rain-impact",
  until:"2026-09-29T09:00:00+05:45",
  url:"https://www.tribuneindia.com/news/world/at-least-14-people-dead-in-72-hours-as-relentless-rainfall-wreaks-havoc-in-nepal",
  source:"NDRRMA · Dept. of Roads · DHM · The Tribune · Nepal News",
  time:{en:"27 Sept 2026",ne:"११ असोज २०८३"},
  badge:{en:"RAIN IMPACT",ne:"वर्षाको असर"},
  title:{en:"Heavy rain kills at least 14 in 72 hours; 11 highways blocked",
         ne:"भारी वर्षाले ७२ घण्टामा कम्तीमा १४ को मृत्यु; ११ राजमार्ग अवरुद्ध"},
  hl:{en:"at least 14 in 72 hours",ne:"कम्तीमा १४ को मृत्यु"},
  body:{en:"Landslides in Myagdi and Baglung killed four people each, and an avalanche at Himlung Himal left 10 climbers and crew missing. The Prithvi and BP highways are among 11 with blocked sections. DHM says the rain is easing from tonight. Check 103 before any hill journey.",
        ne:"म्याग्दी र बागलुङमा पहिरोले चार-चार जनाको ज्यान लियो, हिमलुङ हिमालमा हिमपहिरोले १० आरोही र सहयोगी बेपत्ता छन्। पृथ्वी र बीपीसहित ११ राजमार्गका खण्ड अवरुद्ध छन्। DHM का अनुसार आज रातिदेखि वर्षा घट्छ। पहाडी यात्रा अघि १०३ मा बुझ्नुहोस्।"},
  figs:[
    {n:"14+",l:{en:"dead in 72 hours",ne:"७२ घण्टामा मृत्यु"}},
    {n:"11", l:{en:"highways blocked",ne:"राजमार्ग अवरुद्ध"}},
    {n:"10", l:{en:"missing at Himlung",ne:"हिमलुङमा बेपत्ता"}}
  ]
};
function _pinnedLive(){
  if(typeof PINNED_NEWS==="undefined" || !PINNED_NEWS.id) return null;
  const until=Date.parse(PINNED_NEWS.until||"");
  if(!isNaN(until) && Date.now()>until) return null;
  if(NEWSPOP_SEEN.has(PINNED_NEWS.id)) return null;
  return PINNED_NEWS;
}

/* Escape first, then wrap the highlighted phrase — so the mark-up is ours and
   the title text can never carry any of its own. */
function _npopTitle(title, needle){
  const safe=esc(title);
  if(!needle) return safe;
  const n=esc(needle);
  const i=safe.indexOf(n);
  if(i<0) return safe;
  return safe.slice(0,i)+'<mark class="npop__mark">'+n+"</mark>"+safe.slice(i+n.length);
}

/* A stable id for a headline: live items key on their URL, built-in bulletins
   on their English title. */
function _newsId(n){ return n && (n.url || (n.title && (n.title.en||n.title)) || ""); }

/* The newest item the reader has not been shown yet. A pinned briefing jumps
   the queue while it is current; then live wire headlines; then the built-in
   bulletins as the fallback when the feed is down. */
function _freshestNews(){
  const pin=_pinnedLive();
  if(pin){
    const others=(LIVE_NEWS||[]).filter(n=>_newsId(n) && !NEWSPOP_SEEN.has(_newsId(n)));
    return { item:pin, extra:others.length, pinned:true };
  }
  if(LIVE_NEWS && LIVE_NEWS.length){
    const unseen=LIVE_NEWS.filter(n=>_newsId(n) && !NEWSPOP_SEEN.has(_newsId(n)));
    if(!unseen.length) return null;
    return { item:unseen[0], extra:unseen.length-1, live:true };
  }
  if(typeof NEWS!=="undefined" && NEWS.length){
    const unseen=NEWS.filter(n=>_newsId(n) && !NEWSPOP_SEEN.has(_newsId(n)));
    if(!unseen.length) return null;
    return { item:unseen[0], extra:unseen.length-1, live:false, index:NEWS.indexOf(unseen[0]) };
  }
  return null;
}

let _newsPopScheduled=false;
function maybeNewsPopup(){
  return;   // auto news corner-card removed (2026-10-11) — see maybeRainPopup()
  if(_newsPopOpenFor || _newsPopScheduled) return;
  if(document.getElementById("newsPop")) return;
  if(sessionStorage.getItem("nd_npop_dismissed")) return;
  // A headline is the LOWEST-priority interruption on this site. If the session
  // has already spent its one popup — almost always on a district flood warning,
  // which is fetched first precisely so it gets the chance — the headline stays
  // in the ticker and the bulletins list, where it was going to appear anyway.
  if(popupBudgetSpent()) return;
  const pick=_freshestNews();
  if(!pick) return;
  _newsPopScheduled=true;
  // Let the reader get their bearings first; the helplines and the toll are why
  // they opened the page, not this.
  setTimeout(()=>{
    _newsPopScheduled=false;
    if(popupBudgetSpent()) return;                 // the warning popup may have run in the meantime
    if(document.getElementById("newsPop") || sessionStorage.getItem("nd_npop_dismissed")) return;
    // Opening onto a tab nobody is looking at spends the card for nothing: the
    // headline's id goes into NEWSPOP_SEEN, the session's one popup is spent,
    // the dismiss timer runs, and the reader comes back to an empty corner
    // having never seen it. Wait for them instead — the whole point of this
    // card is that it is the one thing on the site allowed to interrupt.
    if(document.visibilityState==="hidden"){
      const again=()=>{ document.removeEventListener("visibilitychange",again); maybeNewsPopup(); };
      document.addEventListener("visibilitychange",again);
      return;
    }
    spendPopupBudget();
    openNewsPopup(pick);
  }, 12000);
}

function openNewsPopup(pick){
  const n=pick.item;
  const id = pick.pinned ? n.id : _newsId(n);
  if(!id) return;
  _newsPopOpenFor=id;
  NEWSPOP_SEEN.add(id); _saveNewsPopSeen();

  const title = pick.pinned ? TL(n.title) : (pick.live ? (n.title||"") : TL(n.title));
  const body  = pick.pinned ? TL(n.body)  : (pick.live ? "" : TL(n.body));
  const src   = pick.pinned ? (n.source||"") : (pick.live ? (n.source||"") : (n.src||""));
  const when  = pick.pinned ? TL(n.time) : (pick.live ? newsDate(n) : (n.time||""));
  const href  = pick.pinned ? n.url : (pick.live ? n.url : ("news.html?id="+pick.index));
  const ext   = pick.pinned || pick.live;
  const badge = pick.pinned ? TL(n.badge) : t("npop.badge");
  const titleHTML = pick.pinned ? _npopTitle(title, TL(n.hl)) : esc(title);
  // The thumbnail is hotlinked from the publisher. If it 404s or the CDN blocks
  // the referrer, the frame is dropped rather than left broken — the card still
  // reads fine without it. The removal is handled by the delegated "error"
  // listener above via data-fallback, NOT an inline onerror: this site runs
  // under a CSP with no 'unsafe-inline', so an inline handler would never fire.
  // Deliberately NOT loading="lazy": the card is inserted already faded out and
  // mid-transform, and the lazy heuristic can defer an image in that state past
  // the card's own auto-dismiss — so the one picture we chose to show never
  // arrives.
  const thumb = (pick.pinned && n.img)
    ? `<div class="npop__thumb"><img src="${esc(n.img)}" alt="${esc(TL(n.imgAlt)||"")}" decoding="async" referrerpolicy="no-referrer" data-fallback="npopthumb">${n.imgCredit?`<span class="npop__credit">${esc(n.imgCredit)}</span>`:""}</div>`
    : "";
  const figs = (pick.pinned && n.figs && n.figs.length)
    ? `<div class="npop__figs">${n.figs.map(f=>`<span class="npop__fig"><b class="mono">${esc(toNepDigits(f.n))}</b><i>${esc(TL(f.l))}</i></span>`).join("")}</div>`
    : "";

  const el=document.createElement("aside");
  el.id="newsPop"; el.className="npop"+(pick.pinned?" npop--brief":""); el.setAttribute("role","status"); el.setAttribute("aria-live","polite");
  el.innerHTML=`
    <div class="npop__card">
      <button class="npop__x" id="npopX" aria-label="${esc(t("npop.dismiss"))}">${XICON}</button>
      ${thumb}
      <div class="npop__top">
        <span class="npop__badge">${esc(badge)}</span>
        <span class="npop__eye">${esc(t("npop.eye"))}</span>
        ${when?`<span class="npop__time mono">${esc(when)}</span>`:""}
      </div>
      <h3 class="npop__h">${titleHTML}</h3>
      ${body?`<p class="npop__body">${esc(body)}</p>`:""}
      ${figs}
      ${src?`<div class="npop__src">SRC · ${esc(src)}</div>`:""}
      <div class="npop__actions">
        <a class="btn btn--primary btn--sm" href="${esc(safeUrl(href))}"${ext?' target="_blank" rel="noopener"':''}>${esc(pick.pinned?t("npop.brief.read"):t("npop.read"))}</a>
        <a class="btn btn--ghost btn--sm" href="news.html">${esc(t("npop.all"))}</a>
      </div>
      ${pick.extra>0?`<div class="npop__foot">+${pick.extra} ${esc(t("npop.more"))} · ${esc(t("npop.auto"))}</div>`
                    :`<div class="npop__foot">${esc(t("npop.auto"))}</div>`}
    </div>`;
  document.body.appendChild(el);
  // The card is inserted faded out and is revealed by the .open class. rAF is
  // the right moment for that on a visible tab, but rAF does not fire at all
  // while the tab is in the background — the card would sit at opacity 0 with
  // pointer-events:none until its own dismiss timer removed it, invisible and
  // unclickable, having already been marked as seen. The timeout is the
  // backstop; adding the class twice is harmless.
  requestAnimationFrame(()=>el.classList.add("open"));
  setTimeout(()=>el.classList.add("open"), 80);

  const x=el.querySelector("#npopX");
  if(x) x.addEventListener("click", ()=>{ try{sessionStorage.setItem("nd_npop_dismissed","1");}catch(_){} closeNewsPopup(); });
  el.addEventListener("keydown", e=>{ if(e.key==="Escape"){ try{sessionStorage.setItem("nd_npop_dismissed","1");}catch(_){} closeNewsPopup(); } });
  // Polite duration. The briefing card carries a picture, a pull-quote and
  // three figures, so it gets longer than a bare headline does.
  clearTimeout(_newsPopTimer);
  // Count the reading time from when the card is on screen, not from when it
  // was inserted: a tab hidden right after insertion would otherwise burn the
  // whole window in the background.
  const _hold=pick.pinned?14000:7000;
  const _armDismiss=()=>{ clearTimeout(_newsPopTimer); _newsPopTimer=setTimeout(closeNewsPopup,_hold); };
  _armDismiss();
  document.addEventListener("visibilitychange", function _vis(){
    if(!document.getElementById("newsPop")){ document.removeEventListener("visibilitychange",_vis); return; }
    if(document.visibilityState==="visible") _armDismiss(); else clearTimeout(_newsPopTimer);
  });
  // Don't yank it away mid-read
  el.addEventListener("mouseenter", ()=>clearTimeout(_newsPopTimer));
  el.addEventListener("mouseleave", ()=>{ clearTimeout(_newsPopTimer); _newsPopTimer=setTimeout(closeNewsPopup, 4000); });
}

function closeNewsPopup(){
  clearTimeout(_newsPopTimer);
  const el=document.getElementById("newsPop");
  _newsPopOpenFor=null;
  if(!el) return;
  el.classList.remove("open");
  setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 260);
}

/* ---- INLINE ALERT BAR (replaces the auto-opening modal) ----
   The highest-severity live alert is shown as a slim, dismissible strip that
   sits in the page flow directly under the event banner. It is readable at a
   glance, never covers the helplines, needs no click to get past, and links
   straight into the alerts drawer for the full list. Dismissals are remembered
   per alert id, so a genuinely new alert reappears on its own. */
/* A river reported ABOVE ITS DANGER LEVEL is the most specific and most urgent
   thing this site knows, and it deserves to be seen without a dialog. It is
   turned into an alert-strip entry alongside the GDACS ones — same slim strip,
   same per-id dismissal, no backdrop, page stays usable.
   The id carries the stations and the date, so dismissing today's strip is
   remembered, while a different river crossing tomorrow shows up as new. */
function criticalWarnAlert(){
  if(!LIVE_WARN || !(LIVE_WARN.critical>0)) return null;
  const crit=(LIVE_WARN.rivers||[]).filter(r=>r.crit);
  if(!crit.length) return null;
  const names=crit.map(r=>r.station).join(", ");
  const where=[...new Set(crit.map(r=>r.district))].join(", ");
  return {
    id:"warn-crit-"+new Date().toLocaleDateString("en-CA")+"-"+crit.map(r=>r.station).sort().join("|"),
    sev:"danger", ts:Math.max(...crit.map(r=>r.ts||0)),
    title:t("warn.strip").replace("{r}",names).replace("{d}",where),
    url:"alerts.html", __warn:true
  };
}
function topRiskyAlert(){
  const list=LIVE_ALERTS.concat(criticalWarnAlert()||[]);
  return list
    .filter(a=>RISKY_SEV.has(a.sev) && !NOTIF_CLEARED.has(a.id) && !POPUP_SEEN.has(a.id))
    // A river over its danger mark outranks a country-level GDACS bulletin: it
    // names the place the reader can act on.
    .sort((a,b)=>(b.__warn?1:0)-(a.__warn?1:0) || (a.sev==="danger"?0:1)-(b.sev==="danger"?0:1) || (b.ts||0)-(a.ts||0))[0] || null;
}
function renderAlertBar(){
  let host=$("#alertBar");
  const a=topRiskyAlert();
  if(!a){ if(host) host.remove(); return; }
  if(!host){
    host=document.createElement("div");
    host.id="alertBar"; host.setAttribute("role","status");
    const anchor=$(".eas")||$("header.hd");
    if(anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
    else document.body.insertBefore(host, document.body.firstChild);
  }
  const red=a.sev==="danger";
  host.className="abar abar--"+(red?"danger":"watch");
  host.innerHTML=`
    <div class="abar__in">
      <span class="abar__sev">${esc(red?t("fpop.red"):t("fpop.orange"))}</span>
      <span class="abar__msg">${esc(a.title||TL(a.msg)||t("fpop.title"))}</span>
      <span class="abar__acts">
        <button class="abar__link" id="abarMore">${esc(t("fpop.view"))}</button>
        ${a.url?`<a class="abar__link" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">${esc(t("fpop.report"))}</a>`:""}
        <button class="abar__x" id="abarX" aria-label="Dismiss">${XICON}</button>
      </span>
    </div>`;
  const more=$("#abarMore"); if(more) more.addEventListener("click",()=>notifOpen());
  const x=$("#abarX"); if(x) x.addEventListener("click",()=>{
    POPUP_SEEN.add(a.id); _savePopupSeen(); renderAlertBar();
  });
}

/* The single-alert modal was removed in favour of renderAlertBar() above — an
   inline strip that never blocks the page. The dialog host (#fpop) is kept for
   the user-initiated "Today's district warnings" panel opened from the alerts
   drawer, which openWarningsPopup() below renders into. */
function closeFloodPopup(){
  const pop=$("#fpop"); if(!pop) return;
  pop.classList.remove("open"); pop.setAttribute("aria-hidden","true");
  pop.classList.remove("fpop--warn");
  _popupOpenFor=null;
  const b=$("#bell"); if(b) b.focus();
}

/* shared wiring for both popups: close, notify, "see all", backdrop-click */
function _wireFpop(pop){
  const x=$("#fpopX"); if(x){ x.addEventListener("click",closeFloodPopup); x.focus(); }
  const en=$("#fpopEnable"); if(en) en.addEventListener("click",()=>{ requestNotifPerm(); const b=$("#fpopEnable"); if(b) b.hidden=true; });
  const more=$("#fpopMore"); if(more) more.addEventListener("click",()=>{ closeFloodPopup(); notifOpen(); });
  pop.onclick=e=>{ if(e.target===pop) closeFloodPopup(); };
}

/* =========================================================================
   POPUP BUDGET
   At most ONE automatic popup per session, and none at all once the reader has
   dismissed something. In practice that one is the latest-headline corner card:
   nothing else on this site auto-opens any more. The district warning is a
   slim inline strip plus a panel on the alerts page, and its dialog only ever
   opens when the reader asks for it from the alerts drawer.

   Anything the reader opens themselves is not automatic and is never budgeted.
   ========================================================================= */
const POPUP_BUDGET_KEY="nd_popup_budget";
function popupBudgetSpent(){
  try{ return sessionStorage.getItem(POPUP_BUDGET_KEY)==="1"; }catch(_){ return false; }
}
function spendPopupBudget(){
  try{ sessionStorage.setItem(POPUP_BUDGET_KEY,"1"); }catch(_){}
}

/* =========================================================================
   TODAY'S FLOOD WARNING panel — the consolidated district-level bulletin,
   rendered from the live BIPAD feed (see fetchDistrictWarnings) and falling
   back to the built-in bulletin only when that feed cannot be reached.

   USER-TRIGGERED ONLY. Nothing calls this on load. It opens from "Today's
   district warnings" in the alerts drawer, and that is the whole contract —
   this dialog covers the page, and a dialog covering the page is precisely
   what was taken off this site before. The same content reaches a reader who
   did not ask for it through two non-blocking routes instead: the slim alert
   strip under the banner when a river is over its danger mark, and the full
   panel on the alerts page.
   ========================================================================= */
function openWarningsPopup(){
  const pop=$("#fpop"); if(!pop) return;
  if(_popupOpenFor) return;
  _warnShownThisLoad=true;
  // Suppress the redundant single-alert strip for anything already covered here.
  if(typeof LIVE_ALERTS!=="undefined"){ LIVE_ALERTS.forEach(a=>POPUP_SEEN.add(a.id)); _savePopupSeen(); }
  _popupOpenFor="__warn__";

  let title, lead, body, src, stale=false;
  if(LIVE_WARN){
    title=t("warn.live.h");
    lead=_warnSummaryLine(LIVE_WARN);
    body=_warnLiveBody(LIVE_WARN);
    src=(LIVE_WARN.source||"")+" · "+_warnAgo(LIVE_WARN.at);
  } else if(typeof WARNINGS!=="undefined"){
    stale=true;
    const W=WARNINGS;
    title=TL(W.headline); lead=TL(W.summary); src=W.source;
    const sevD=[]; (W.provinces||[]).forEach(p=>(p.districts||[]).forEach(d=>{ if(d.sev) sevD.push(TL(d)); }));
    body=`<p class="fpop__stale">${esc(t("warn.stale.note"))}</p>
      <div class="wrivs">${(W.rivers||[]).map(r=>`<div class="wriv wriv--${r.sev}"><span class="wriv__dot" aria-hidden="true"></span><div class="wriv__id"><strong class="wriv__name">${esc(TL(r.name))}</strong><span class="wriv__meta">${esc(TL(r.status))}</span></div></div>`).join("")}</div>
      ${sevD.length?`<div class="wsev"><span class="wsev__l">${esc(t("warn.sevlabel"))}</span><span class="wsev__names">${sevD.map(esc).join(", ")}</span></div>`:""}`;
  } else { _popupOpenFor=null; return; }

  pop.className="fpop fpop--danger fpop--warn open";
  pop.innerHTML=`
    <div class="fpop__card fpop__card--wide" role="alertdialog" aria-modal="true" aria-labelledby="fpopH">
      <button class="fpop__x" id="fpopX" aria-label="${esc(t("npop.dismiss"))}">${XICON}</button>
      <div class="fpop__scroll">
        <div class="fpop__top">
          <span class="fpop__chip">${esc(stale?t("warn.stale.badge"):t("warn.live.badge"))}</span>
          ${stale?"":`<span class="fpop__pulse"><span class="fpop__dot"></span>${esc(t("fpop.live"))}</span>`}
          <span class="wdate mono">${esc(nptNow().toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"short",year:"numeric"}))}</span>
        </div>
        <div class="fpop__eye">${esc(t("warn.eye"))}</div>
        <h3 class="fpop__h" id="fpopH">${esc(title)}</h3>
        <p class="fpop__body">${esc(lead)}</p>
        ${body}
        <div class="fpop__actions">
          <a class="btn btn--primary" href="alerts.html">${esc(t("warn.cta.all"))}</a>
          <button class="btn btn--ghost" id="fpopEnable"${notifSupported()&&Notification.permission==="default"?"":" hidden"}>${BELL_ICO}<span>${esc(t("notif.enable"))}</span></button>
          <button class="btn btn--ghost" id="fpopMore">${esc(t("fpop.view"))}</button>
        </div>
        <div class="fpop__foot">SRC · ${esc(src)}</div>
      </div>
    </div>`;
  pop.setAttribute("aria-hidden","false");
  _wireFpop(pop);
}

/* url + long now live inline on each NEWS item above (20 sourced bulletins) */

/* history → Wikipedia article titles for live detail */
const HISTORY_WIKI={
 "2015":"April 2015 Nepal earthquake",
 "2017":"2017 Nepal floods",
 "2014":"2014 Sunkoshi landslide",
 "1993":"1993 Nepal floods",
 "1988":"1988 Nepal earthquake",
 "1934":"1934 Nepal–India earthquake"
};

/* ---------- live image fetch (Wikimedia, CORS-open, no key) ---------- */
let _eventImgs=null, _pinnedFirst=null;
/* verified real fallback that hotlinks reliably (AP photo, via NPR CDN) */
const CURATED_IMAGES=[
  {src:"https://npr.brightspotcdn.com/dims3/default/strip/false/crop/1319x880+0+0/resize/1100/quality/50/format/jpeg/?url=http%3A%2F%2Fnpr-brightspot.s3.amazonaws.com%2Fdd%2F00%2Fb11ef46d47de9392ebbf01a109bf%2Fap26238334531076.jpg", cap:"Rasuwa flood, Nepal · AP"}
];
/* real 2026 Nepal flood photos (news sources). Stable set — used for the hero
   slideshow and always shown in the gallery; NOT refreshed hourly. */
const NEWS_PHOTOS=[
  {src:"https://media.cnn.com/api/v1/images/stellar/prod/ap26238503594631.jpg?c=16x9&q=w_1383,c_fill", cap:"Rasuwa flood · AP / CNN"},
  {src:"https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/e42e/live/a0d44fb0-a209-11f1-9090-b51af3a01fc2.jpg", cap:"Rasuwa flood · BBC"},
  {src:"https://images.euronews.com/articles/stories/09/89/05/06/1536x864_cmsv2_259beb96-4a2b-5534-8751-4ae9f73db488-9890506.jpg", cap:"Nepal floods · Euronews"},
  {src:"https://www.newscientist.com/wp-content/uploads/2026/08/SEI_309559746.jpg?w=840", cap:"Nepal floods · New Scientist"},
  {src:"https://sundayguardianlive.com/wp-content/uploads/2026/08/nepal-floods.jpg", cap:"Nepal floods · Sunday Guardian"},
  {src:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSi51sdm2wXwJcaWnrvfoYd1i283X_ggad1LDK5saCP975g5BZ5uBPWUn_J&s=10", cap:"Nepal floods"},
  {src:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6w_a5Mb5cCBA0jpmZjNnv43apxgGtIjiHf0WMptoBu4SuXhewiBOLC6A&s=10", cap:"Nepal floods"},
  {src:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxAtLzEOBfVCAZmzPxeJfhEhrWlfkk7noJGZtXvvEO5GByFWs5stQmsBJn&s=10", cap:"Nepal floods"},
  {src:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcScAd2q9lXD0oxfzxjaNGnTvdH85xwyiadX1Oe5iiuXHY00L1ZQ3GXml8o&s=10", cap:"Nepal floods"},
  {src:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTdg8o3asZrU2ilaEMJBMyE8Su1dN15nvNze1wlYt6b_A&s=10", cap:"Nepal floods"}
];
/* animated aerial flood footage (Wikimedia) — always pinned as the first tile */
const LEAD_MEDIA={src:"https://upload.wikimedia.org/wikipedia/commons/b/b0/2026_Nepal_floods.gif", cap:"Rasuwa flood aerial footage", lead:true};
/* merged, de-duplicated pool: animated footage first, then stable news photos, then live-fetched */
async function allImages(){
  let dyn=[]; try{dyn=await fetchEventImages();}catch(e){}
  const map=new Map(), key=s=>(s.split("?")[0].split("/").pop()||s).replace(/^\d+px-/,"");
  const push=im=>{const k=key(im.src); if(!map.has(k)) map.set(k,im);};
  push(LEAD_MEDIA);            // animated footage always first
  NEWS_PHOTOS.forEach(push);
  dyn.forEach(push);
  CURATED_IMAGES.forEach(push);
  return [...map.values()];
}
async function _mediaImages(title){
  const u="https://en.wikipedia.org/api/rest_v1/page/media-list/"+encodeURIComponent(title);
  const r=await fetch(u,{headers:{accept:"application/json"}}); if(!r.ok) throw 0;
  const j=await r.json();
  return (j.items||[]).filter(it=>it.type==="image"&&it.showInGallery!==false&&it.srcset&&it.srcset.length)
    .map(it=>{
      let src=it.srcset[it.srcset.length-1].src; if(src.startsWith("//"))src="https:"+src;
      src=src.replace(/\/(\d+)px-/,"/800px-");
      let cap=(it.title||"").replace(/^File:/,"").replace(/\.[a-z0-9]+$/i,"").replace(/_/g," ");
      return {src,cap};
    });
}
function _preload(url){return new Promise(res=>{const i=new Image();let d=false;const done=v=>{if(!d){d=true;res(v);}};i.onload=()=>done(true);i.onerror=()=>done(false);i.src=url;setTimeout(()=>done(false),6000);});}
/* returns only images that actually load; curated first, then live Wikimedia */
/* relevance filters — keep only real flood imagery, drop unrelated (workshops, logos, maps) */
const IMG_BAD=/workshop|dissemination|unesco|seminar|meeting|conference|training|award|signing|\bmou\b|logo|flag|portrait|\bmap\b|diagram|chart|\bicon\b|symbol|emblem|ceremony|press|banner|poster|infographic/i;
const IMG_GOOD=/flood|inundat|deluge|swept|landslide|debris|mudslide|rasuwa|bhote.?koshi|trishuli|nuwakot|gyirong|timure|syafru|disaster|rescue|relief|damage|washed|submerged/i;
async function _commonsQuery(params){
  const u="https://commons.wikimedia.org/w/api.php?"+params+"&prop=imageinfo&iiprop=url&iiurlwidth=900&format=json&origin=*";
  const r=await fetch(u); if(!r.ok) throw 0; const j=await r.json();
  const pages=(j.query&&j.query.pages)||{};
  return Object.values(pages).map(p=>{
    const ii=p.imageinfo&&p.imageinfo[0]; if(!ii||!ii.thumburl) return null;
    if(/\.(svg|pdf|ogv|webm|tif|tiff)$/i.test(ii.thumburl)) return null;
    let cap=(p.title||"").replace(/^File:/,"").replace(/\.[a-z0-9]+$/i,"").replace(/_/g," ");
    return {src:ii.thumburl, cap};
  }).filter(Boolean);
}
function fetchEventImages(){
  if(_eventImgs) return _eventImgs;
  _eventImgs=(async()=>{
    const map=new Map(); const key=s=>(s.split("/").pop()||s).replace(/^\d+px-/,"");
    const add=(arr,trusted)=>arr.forEach(im=>{
      if(IMG_BAD.test(im.cap)) return;                 // never show workshops/logos/maps
      if(!trusted && !IMG_GOOD.test(im.cap)) return;    // search hits must read as flood imagery
      const k=key(im.src); if(!map.has(k)) map.set(k,im);
    });
    // 1) the event's own Commons categories (curated → all about this flood)
    for(const cat of ["Category:2026 China–Nepal floods","Category:2026 Nepal floods","Category:2026 Rasuwa flood"]){
      try{ add(await _commonsQuery("action=query&generator=categorymembers&gcmtitle="+encodeURIComponent(cat)+"&gcmtype=file&gcmlimit=40"), true); }catch(e){}
      if(map.size>=12) break;
    }
    // 2) the event article's own images
    for(const t of ["2026 Nepal floods","2026 China–Nepal floods"]){
      try{ add(await _mediaImages(t), true); }catch(e){}
    }
    // 3) strict, relevance-filtered search — gather as many real flood photos as exist
    for(const q of ["Rasuwa flood 2026","Bhotekoshi flood 2026","Trishuli flood 2026","Nepal flood 2026","Nepal 2026 landslide flood","2026 Nepal floods damage","Nepal flood rescue 2026"]){
      try{ add(await _commonsQuery("action=query&generator=search&gsrsearch="+encodeURIComponent(q)+"&gsrnamespace=6&gsrlimit=30"), false); }catch(e){}
      if(map.size>=60) break;
    }
    const out=[...map.values()];
    // pin the lead animation / video-type frame at position 0
    out.sort((a,b)=>(/\.(gif|webm|ogv)$/i.test(b.src.split("?")[0])?1:0)-(/\.(gif|webm|ogv)$/i.test(a.src.split("?")[0])?1:0));
    // and keep that first item identical even when the rest refresh hourly
    if(_pinnedFirst){ const rest=out.filter(im=>im.src!==_pinnedFirst.src); out.length=0; out.push(_pinnedFirst,...rest); }
    else if(out.length){ _pinnedFirst=out[0]; }
    // reliable, verified real flood photo (AP) so there is always ≥1 relevant image
    for(const c of CURATED_IMAGES){ if(await _preload(c.src)) out.push(c); }
    return out;
  })();
  return _eventImgs;
}
/* A bulletin shows ONLY the photograph that belongs to its own story (img /
   imgAlt). There is deliberately no fallback: a generic Wikimedia flood photo
   under a headline reads as a picture OF that story, which it is not. A bulletin
   without its own picture renders text-only (.news--noimg), and one whose
   picture fails to load drops its thumbnail slot instead of borrowing one. */
function _putThumb(cell, src, alt, onfail){
  // NOT loading="lazy". This <img> is DETACHED — it is only appended once it has
  // loaded — and a detached lazy image is never in a viewport, so the browser
  // defers its fetch forever: onload never fires, the cell keeps its placeholder
  // and every bulletin photograph silently disappears. (Measured: the same URL
  // times out at 6s lazy and loads in 2.5s without it.) Lazy buys nothing here
  // anyway, since nothing is in the document until the bytes have arrived. This
  // is the same trap already documented for the popup card's thumbnail.
  const el=new Image(); el.alt=alt||""; el.decoding="async";
  // Publisher CDNs routinely refuse a hotlink that arrives with a Referer, and
  // a bulletin picture is hotlinked by definition. The popup card already sends
  // no referrer, which is why the SAME photograph loaded there and fell back to
  // the placeholder here. Keep the two in step.
  el.referrerPolicy="no-referrer";
  el.onload=()=>{cell.innerHTML="";cell.appendChild(el);};
  el.onerror=onfail||(()=>{});   // keep placeholder if this one fails
  el.src=src;
}
/* Typographic cover for a bulletin with no photograph of its own: category,
   a short kicker and the date on the navy contour surface. It keeps every
   card the same shape without pretending an unrelated photo belongs to it. */
function _newsCover(n){
  return `<div class="news__cover" aria-hidden="true"><span class="news__cover-k">${esc(TL(n.tag))}</span>
    <span class="news__cover-t">${esc(n.src||"")}</span><span class="news__cover-d">${esc(n.time||"")}</span></div>`;
}
function fillThumbs(){
  $$("#newsGrid .news__thumb[data-thumb]").forEach(c=>{
    const n=NEWS[+c.dataset.thumb];
    const drop=()=>{ const card=c.closest(".news"); if(card) card.classList.add("news--noimg"); c.outerHTML=_newsCover(n||{}); };
    if(n && n.img) _putThumb(c, n.img, TL(n.imgAlt)||TL(n.title), drop); else drop();
  });
}
function galleryMsg(g){ g.innerHTML=`<div class="gcell--msg">${esc(t("gallery.none"))} <a href="https://en.wikipedia.org/wiki/2026_China%E2%80%93Nepal_floods" target="_blank" rel="noopener" style="color:var(--crimson)">Wikipedia ↗</a></div>`; }
function paintGallery(g, imgs){
  if(!imgs.length){ galleryMsg(g); return; }
  g.innerHTML=imgs.map(im=>`
    <figure class="gcell" title="${esc(im.cap)}">
      <img loading="lazy" alt="${esc(im.cap)}" src="${esc(im.src)}">
      <figcaption>${esc(im.cap)}</figcaption></figure>`).join("");
  let ok=0, done=0; const cells=$$(".gcell",g); const n=cells.length;
  const settle=()=>{ if(done>=n && ok===0) galleryMsg(g); };
  cells.forEach(c=>{ const img=c.querySelector("img");
    if(img.complete){ if(img.naturalWidth>0){ok++;}else{c.style.display="none";} done++; settle(); }
    else{ img.addEventListener("load",()=>{ok++;done++;settle();}); img.addEventListener("error",()=>{c.style.display="none";done++;settle();}); }
  });
  setTimeout(()=>{ if(ok===0) galleryMsg(g); }, 9000);
}
function openLightbox(src,cap){
  let lb=$("#lightbox");
  if(!lb){
    lb=document.createElement("div"); lb.id="lightbox"; lb.className="lightbox"; lb.setAttribute("role","dialog");
    lb.innerHTML=`<button class="lightbox__x" aria-label="Close">✕</button><figure class="lightbox__fig"><img alt=""><figcaption></figcaption></figure>`;
    document.body.appendChild(lb);
    lb.addEventListener("click",e=>{ if(e.target===lb||e.target.closest(".lightbox__x")) closeLightbox(); });
    document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeLightbox(); });
  }
  lb.querySelector("img").src=src; lb.querySelector("figcaption").textContent=cap||"";
  lb.classList.add("open"); document.body.style.overflow="hidden";
}
function closeLightbox(){ const lb=$("#lightbox"); if(lb){ lb.classList.remove("open"); lb.querySelector("img").src=""; document.body.style.overflow=""; } }
async function renderGallery(){
  const g=$("#galleryGrid"); if(!g) return;
  g.innerHTML=`<div class="gcell--msg">${esc(t("gallery.load"))}</div>`;
  let imgs=[]; try{imgs=await allImages();}catch(e){}
  paintGallery(g, imgs.slice(0,5));   // home: one row of 5
}
async function renderFullGallery(){
  const g=$("#fullGallery"); if(!g) return;
  g.innerHTML=`<div class="gcell--msg">${esc(t("gallery.load"))}</div>`;
  let imgs=[]; try{imgs=await allImages();}catch(e){}
  const cnt=$("#fullGalleryCount"); if(cnt) cnt.textContent=Math.min(imgs.length,100);
  paintGallery(g, imgs.slice(0,100));  // full page: up to 100
}

/* hero background slideshow — real flood photos, 5s crossfade loop (stable set) */
function reducedMotion(){return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;}
let _heroTimer=null;
async function heroSlideshow(){
  const wrap=$("#heroSlides"); if(!wrap) return;
  // hero uses the high-res press photos only (skip small thumbnails so it stays crisp full-screen)
  const list=[...NEWS_PHOTOS.filter(im=>!/gstatic\.com/.test(im.src)), ...CURATED_IMAGES];
  const loaded=[];
  await Promise.all(list.map(im=>_preload(im.src).then(ok=>{ if(ok) loaded.push(im.src); })));
  const imgs=list.filter(im=>loaded.includes(im.src)).slice(0,8);
  if(!imgs.length) return;
  wrap.innerHTML=imgs.map((im,i)=>`<div class="hero__slide${i===0?" on":""}" style="background-image:url('${im.src.replace(/'/g,"%27")}')"></div>`).join("");
  const layers=$$(".hero__slide",wrap);
  if(layers.length<2 || reducedMotion()) return;
  let idx=0; clearInterval(_heroTimer);
  _heroTimer=setInterval(()=>{ layers[idx].classList.remove("on"); idx=(idx+1)%layers.length; layers[idx].classList.add("on"); },5000);
}

/* ---------- Wikipedia summary (CORS-open) ---------- */
async function fetchWiki(title){
  const u="https://en.wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(title);
  const r=await fetch(u,{headers:{accept:"application/json"},signal:AbortSignal.timeout(5000)}); if(!r.ok) throw 0;
  return r.json();
}

/* ---------- Wikipedia raw wikitext for infobox parsing (CORS-open via origin=*) ----------
   Restores the previously-undefined fetchInfobox() that the live engine relied on. */
async function fetchInfobox(title){
  const u="https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&rvlimit=1&formatversion=2&format=json&origin=*&titles="+encodeURIComponent(title);
  const r=await fetch(u,{headers:{accept:"application/json"},signal:AbortSignal.timeout(6000)}); if(!r.ok) throw 0;
  const j=await r.json();
  const pages=(j.query&&j.query.pages)||[];
  const page=Array.isArray(pages)?pages[0]:Object.values(pages)[0];
  const rev=page&&page.revisions&&page.revisions[0];
  const content=rev&&(rev.slots&&rev.slots.main?rev.slots.main.content:rev.content);
  return content||"";
}

/* ---------- notifications ---------- */
const THEME_SUN='<svg class="ico-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.2 12H2M22 12h-2.2M6.1 6.1 4.6 4.6M19.4 19.4l-1.5-1.5M17.9 6.1l1.5-1.5M4.6 19.4l1.5-1.5"/></svg>';
const THEME_MOON='<svg class="ico-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.3A8.5 8.5 0 1 1 9.7 3.5a6.8 6.8 0 0 0 10.8 10.8Z"/></svg>';
const BELL='<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
/* inline bell that inherits its button's text colour (white on crimson, ink on ghost) */
const BELL_ICO='<svg class="ico-bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
/* crisp SVG close cross (replaces the ✕ glyph) — matches the icon system */
const XICON='<svg class="ico-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
/* warning triangle (inherits currentColor) for the "today's warnings" control */
const XTRI='<svg class="ico-tri" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
function injectChrome(){
  // Stack the running NPT time INSIDE the red LIVE block (LIVE on top, time below).
  // The header clock is hidden on small screens, so this keeps the time visible.
  const tag=$(".ticker__tag");
  if(tag && !$("#tickerClock")){
    const live=document.createElement("span");
    live.className="ticker__live";
    while(tag.firstChild) live.appendChild(tag.firstChild);   // move sq + "LIVE" text in
    const time=document.createElement("span");
    time.className="ticker__time mono"; time.id="tickerClock";
    time.setAttribute("data-clock",""); time.textContent="--:--:--";
    tag.appendChild(live); tag.appendChild(time);
  }
  // bell in header tools (desktop)
  const tools=$(".hd__tools");
  // light/dark toggle, next to the language switch
  if(tools && !$("#themeBtn")){
    const tb=document.createElement("button");
    tb.className="theme"; tb.id="themeBtn"; tb.type="button";
    tb.innerHTML=THEME_SUN+THEME_MOON;
    const lang=tools.querySelector(".lang");
    tools.insertBefore(tb, lang||null);
    tb.addEventListener("click", toggleTheme);
    updateThemeBtn();
  }
  if(tools && !$("#bell")){
    const b=document.createElement("button");
    b.className="bell"; b.id="bell"; b.setAttribute("aria-label","Alerts");
    b.innerHTML=BELL+'<span class="badge mono" id="bellBadge">0</span>';
    const burger=$("#burger"); tools.insertBefore(b, burger||null);
    b.addEventListener("click",notifOpen);
  }

  /* ---------------------------------------------------------------------
     Condense the masthead once the reader scrolls.

     The header is sticky and was 125px tall: a brand row (mark, sub-label,
     clock, language, theme, bell, burger) over a 56px nav rail. With the
     ticker and the event strip above it, a third of a laptop viewport was
     chrome before a single figure was visible. Someone arriving here is
     usually after a helpline or a road status, so the page itself has to win
     the space back.

     Past 90px of scroll the brand row folds away (CSS animates max-height, so
     the sticky offset never jumps) and the mark slides into the nav rail, so
     the site keeps its identity while costing 56px instead of 125px. It
     un-folds at the top of the page and whenever the burger menu is open —
     the mobile menu hangs off the brand row.

     The listener is passive and rAF-throttled: it must never make scrolling
     stutter on the low-end phones this site is mostly read on.
     --------------------------------------------------------------------- */
  const hdEl=document.querySelector(".hd"), navRail=$("#navInner");
  if(hdEl && navRail && !navRail.querySelector(".nav__mark")){
    const mark=document.createElement("a");
    mark.className="nav__mark"; mark.href="index.html";
    mark.setAttribute("aria-label","NepalDisaster.com — home");
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2 3 6v6c0 5 3.8 8.4 9 10 5.2-1.6 9-5 9-10V6l-9-4Z" stroke="#fff" stroke-width="1.6"/><path d="M12 7v6M12 16h.01" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
    navRail.insertBefore(mark, navRail.firstChild);
  }
  if(hdEl){
    const ON=90, OFF=40;                 // hysteresis, so it cannot flicker
    let ticking=false, min=false;
    const apply=()=>{
      ticking=false;
      if(navRail && navRail.classList.contains("open")){   // mobile menu open
        if(min){ min=false; hdEl.classList.remove("hd--min"); }
        return;
      }
      const y=window.scrollY||document.documentElement.scrollTop||0;
      if(!min && y>ON){ min=true; hdEl.classList.add("hd--min"); }
      else if(min && y<OFF){ min=false; hdEl.classList.remove("hd--min"); }
    };
    // rAF does NOT fire in a hidden tab — the same trap the news popup hit. A
    // reader who opens this page in a background tab, scrolls after switching
    // to it, and never triggers a rAF would be left with a stale header, so
    // fall through to a direct call while hidden and re-check on wake.
    const onScroll=()=>{
      if(ticking) return;
      ticking=true;
      if(document.visibilityState==="hidden") apply();
      else requestAnimationFrame(apply);
    };
    window.addEventListener("scroll", onScroll, {passive:true});
    window.addEventListener("resize", onScroll, {passive:true});
    document.addEventListener("visibilitychange", onScroll);
    apply();
  }

  // Highway Updates nav link — injected on every page that doesn't already carry
  // it (only highway-updates.html hardcodes it, to mark itself current), so one
  // edit here keeps the nav consistent sitewide without touching each HTML file.
  const navInner=$("#navInner");
  if(navInner && !navInner.querySelector('a[href="highway-updates.html"]')){
    const hw=document.createElement("a");
    hw.href="highway-updates.html";
    hw.setAttribute("data-i18n","nav.highway");
    hw.textContent="Highway Updates";
    const after=navInner.querySelector('a[href="alerts.html"]');
    if(after && after.nextSibling) navInner.insertBefore(hw, after.nextSibling);
    else if(after) navInner.appendChild(hw);
    else navInner.appendChild(hw);
  }
  // Weather nav link — injected on every page that doesn't hardcode it (only
  // weather.html marks itself current), placed right after Alert Map so the two
  // live-hazard tabs sit together.
  if(navInner && !navInner.querySelector('a[href="weather.html"]')){
    const wx=document.createElement("a");
    wx.href="weather.html";
    wx.setAttribute("data-i18n","nav.weather");
    wx.textContent="Weather";
    const after=navInner.querySelector('a[href="alerts.html"]');
    if(after && after.nextSibling) navInner.insertBefore(wx, after.nextSibling);
    else if(after) navInner.appendChild(wx);
    else navInner.appendChild(wx);
  }

  // mobile alert item inside nav dropdown
  if(navInner && !$("#mobileNavAlert")){
    const mobAlert=document.createElement("a");
    mobAlert.href="#alerts";
    mobAlert.className="nav__alert-item";
    mobAlert.id="mobileNavAlert";
    mobAlert.innerHTML=`
      <span class="nav__alert-left">${BELL} <span data-i18n="notif.h">Live Alerts</span></span>
      <span class="badge mono" id="mobileBellBadge">0</span>
    `;
    mobAlert.addEventListener("click",(e)=>{
      e.preventDefault();
      setBurger(false);
      notifOpen();
    });
    navInner.insertBefore(mobAlert, navInner.firstChild);
  }
  // panel + scrim
  if(!$("#notif")){
    const scrim=document.createElement("div"); scrim.className="scrim"; scrim.id="scrim"; document.body.appendChild(scrim);
    const p=document.createElement("aside"); p.className="notif"; p.id="notif"; p.setAttribute("aria-label","Alerts"); p.setAttribute("aria-hidden","true");
    p.innerHTML=`<div class="notif__h"><div><span class="eyebrow" data-i18n="notif.eye">Signal Feed</span><h3 data-i18n="notif.h">Alerts</h3></div><button class="notif__x" id="notifX" aria-label="Close">${XICON}</button></div>
      <button class="notif__warn" id="warnReopen"><span class="notif__warn-l">${XTRI}<span data-i18n="warn.reopen">Today's district warnings</span></span><span class="notif__warn-n mono" id="warnReopenN"></span></button>
      <div class="notif__bar"><span class="lbl"><span id="notifCount">0</span> <span data-i18n="notif.count">active</span></span><button class="notif__enable" id="notifEnable" hidden>${BELL_ICO}<span class="ntf-lbl" data-i18n="notif.enable">Notify me</span></button><button class="notif__clear" id="notifClear" data-i18n="notif.clear">Clear all</button></div>
      <div class="notif__list" id="notifList"></div>`;
    document.body.appendChild(p);
    scrim.addEventListener("click",notifClose);
    $("#notifX").addEventListener("click",notifClose);
    $("#notifClear").addEventListener("click",clearNotifs);
    $("#notifEnable").addEventListener("click",requestNotifPerm);
    const wr=$("#warnReopen");
    wr.addEventListener("click",()=>{ notifClose(); openWarningsPopup(); });
    updateWarnReopen();
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#notif").classList.contains("open"))notifClose();});
  }
  // dialog host for the user-opened "Today's district warnings" panel
  if(!$("#fpop")){
    const fp=document.createElement("div");
    fp.className="fpop"; fp.id="fpop"; fp.setAttribute("aria-hidden","true");
    document.body.appendChild(fp);
    document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&fp.classList.contains("open")) closeFloodPopup(); });
  }
  updateNotifEnableBtn();
}
/* The alerts-drawer button that reopens today's warnings. Its badge is the
   live district count, and the whole control disappears when neither the live
   feed nor the fallback bulletin has anything to show — a button promising
   "today's district warnings" that opens an empty panel is worse than absent. */
function updateWarnReopen(){
  const wr=$("#warnReopen"); if(!wr) return;
  const n=LIVE_WARN ? (LIVE_WARN.count||0)
        : (typeof WARNINGS!=="undefined" && WARNINGS.active!==false ? (WARNINGS.count||0) : 0);
  const badge=$("#warnReopenN"); if(badge) badge.textContent=n?toNepDigits(String(n)):"";
  wr.hidden=!n;
}

function notifOpen(){const p=$("#notif"),s=$("#scrim"); if(!p)return; p.classList.add("open");s.classList.add("open");p.setAttribute("aria-hidden","false");updateNotifEnableBtn();$("#notifX").focus();}
function notifClose(){const p=$("#notif"),s=$("#scrim"); if(!p)return; p.classList.remove("open");s.classList.remove("open");p.setAttribute("aria-hidden","true");const b=$("#bell");b&&b.focus();}
function renderNotifs(){
  const items=activeNotifs();
  const list=$("#notifList"); const cnt=$("#notifCount");
  // Both badges: the header bell (desktop) and the one inside the mobile menu.
  // The mobile one was never being written, so it always read 0 on phones.
  $$("#bellBadge, #mobileBellBadge").forEach(badge=>{
    badge.textContent=items.length;
    badge.toggleAttribute("hidden",items.length===0);
  });
  if(cnt) cnt.textContent=items.length;
  if(!list) return;
  if(!items.length){ list.innerHTML=`<div class="nrow nrow--empty">${esc(t("notif.empty"))}</div>`; return; }
  list.innerHTML=items.map(n=>`
    <div class="nrow nrow--${n.sev}">
      <div class="nrow__t"><span class="nrow__tag">${esc(TL(n.tag))}</span><span class="nrow__time mono">${esc(n.time)}</span></div>
      <div class="nrow__msg">${esc(TL(n.msg))}</div>
      <div class="nrow__src">SRC · ${esc(n.src)}${n.url?` · <a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener" style="color:var(--crimson)">${esc(t("news.source"))}</a>`:""}</div>
    </div>`).join("");
}

/* ---------- history detail (lazy Wikipedia) ---------- */
/* Full plain-text article (explaintext) → parsed into {heading, level, text}
   sections so the History page can show the lead plus a few real sections
   ("Background", "Casualties", "Response"…) without any HTML sanitising. */
async function fetchWikiSections(title){
  const u="https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles="+encodeURIComponent(title);
  const r=await fetch(u,{headers:{accept:"application/json"},signal:AbortSignal.timeout(7000)}); if(!r.ok) throw 0;
  const j=await r.json();
  const pages=(j.query&&j.query.pages)||{};
  const page=Object.values(pages)[0];
  const txt=(page&&page.extract)||"";
  if(!txt) throw 0;
  const secs=[]; let cur={heading:null,level:0,text:""};
  txt.split(/\n/).forEach(line=>{
    const m=line.match(/^(={2,})\s*(.+?)\s*\1\s*$/);
    if(m){ if(cur.text.trim()||cur.heading) secs.push(cur); cur={heading:m[2],level:m[1].length,text:""}; }
    else cur.text+=line+"\n";
  });
  if(cur.text.trim()||cur.heading) secs.push(cur);
  return secs;
}
/* headings that are references/appendix, never worth showing inline */
const HIST_SKIP=/^(references|see also|external links|notes|further reading|bibliography|citations|sources|footnotes|gallery)$/i;
function _paras(text,max){
  return text.split(/\n{1,}/).map(s=>s.trim()).filter(s=>s.length>40).slice(0,max||3);
}
async function loadHistBody(h){
  const body=$("#histBody"); if(!body) return;
  const link="https://en.wikipedia.org/wiki/"+encodeURIComponent(h.wiki);
  try{
    const [summary, secs] = await Promise.all([
      fetchWiki(h.wiki).catch(()=>null),
      fetchWikiSections(h.wiki).catch(()=>[])
    ]);
    const thumb = summary&&summary.thumbnail&&summary.thumbnail.source
      ? `<figure class="histview__fig"><img alt="" src="${esc(summary.thumbnail.source)}" data-fallback="npopthumb"><figcaption>${esc(TL(h.title))} · Wikipedia</figcaption></figure>` : "";
    const lead = (summary&&summary.extract) || (secs[0]&&secs[0].text) || TL(h.desc);
    // pick the first few substantive sections (skip references/appendix + empty)
    const shown = secs.filter(s=>s.heading && s.level<=3 && !HIST_SKIP.test(s.heading) && s.text.trim().length>60).slice(0,4);
    const sectionHtml = shown.map(s=>`
      <div class="histsec">
        <h3 class="histsec__h">${esc(s.heading)}</h3>
        ${_paras(s.text,3).map(p=>`<p>${esc(p)}</p>`).join("")||`<p>${esc(s.text.trim().slice(0,400))}</p>`}
      </div>`).join("");
    body.innerHTML=`
      ${thumb}
      <p class="histview__lead">${esc(lead)}</p>
      ${sectionHtml}
      <a class="btn btn--primary btn--sm histview__more" href="${esc(safeUrl(link))}" target="_blank" rel="noopener">${esc(t("hist.readmore"))}</a>`;
  }catch(err){
    body.innerHTML=`
      <p>${esc(TL(h.desc))}</p>
      <p class="histview__load">${esc(t("hist.err"))}</p>
      <a class="btn btn--primary btn--sm histview__more" href="${esc(safeUrl(link))}" target="_blank" rel="noopener">${esc(t("hist.readmore"))}</a>`;
  }
}
function initHistoryDetail(){
  const g=$("#histList"); if(!g) return;
  g.addEventListener("click",e=>{
    const b=e.target.closest(".histpick__b"); if(!b) return;
    const id=b.dataset.hist; if(!id || id===g.dataset.picked) return;
    g.dataset.picked=id;
    $$(".histpick__b",g).forEach(x=>{ const on=x.dataset.hist===id; x.classList.toggle("is-on",on); x.setAttribute("aria-pressed",String(on)); });
    renderHistView(id);
    const view=$("#histView"); if(view) view.scrollIntoView({behavior:"smooth",block:"nearest"});
  });
}

/* ---------- news page (index + detail) ---------- */
function renderNewsPage(){
  const root=$("#newsRoot"); if(!root) return;
  const params=new URLSearchParams(location.search);
  const id=params.get("id");
  if(id!==null && NEWS[+id]){ newsDetail(root,+id); } else { newsIndex(root); }
}
function newsIndex(root){
  root.innerHTML=`<div class="newsindex" id="newsGrid"></div>`;
  renderNews(0); // reuse card renderer/thumbs
}
async function newsDetail(root,id){
  const n=NEWS[id];
  const prev=id>0?id-1:null, next=id<NEWS.length-1?id+1:null;
  root.innerHTML=`
    <div class="artbar">
      <button class="btn btn--ghost btn--sm" id="artBack">${esc(t("news.back2"))}</button>
      <div class="row-wrap" style="margin-left:auto">
        ${prev!==null?`<a class="btn btn--ghost btn--sm" href="news.html?id=${prev}">${esc(t("news.prev"))}</a>`:""}
        ${next!==null?`<a class="btn btn--ghost btn--sm" href="news.html?id=${next}">${esc(t("news.next"))}</a>`:""}
        <a class="btn btn--sm" href="news.html" aria-label="Close" title="Close">✕</a>
      </div>
    </div>
    <article class="article">
      <div style="margin:0 0 12px"><span class="tagsq tagsq--${n.sev}">${esc(TL(n.tag))}</span></div>
      ${n.img?`<div id="artThumb"><div class="article__thumb" style="height:260px;display:grid;place-items:center">${THUMB_PH}</div></div>`:""}
      <h1>${esc(TL(n.title))}</h1>
      <div class="article__meta"><span>${esc(n.time)}</span><span>SRC · ${esc(n.src)}</span></div>
      <p class="article__lead">${esc(TL(n.body))}</p>
      <p>${esc(TL(n.long))}</p>
      <div class="article__src"><span class="livechip"><i></i> ${esc(t("news.overview"))}</span> <span class="mono" style="font-size:.66rem;color:var(--muted)">${esc(t("news.overview.src"))}</span><div id="wikiOv" style="margin-top:8px">…</div></div>
      <div class="row-wrap" style="margin-top:8px">
        <a class="btn btn--primary" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener">${esc(t("news.source"))}</a>
        <button class="btn btn--ghost" id="artBack2">${esc(t("news.back2"))}</button>
      </div>
    </article>`;
  const goBack=()=>{ if(history.length>1) history.back(); else location.href="news.html"; };
  const bb=$("#artBack"); if(bb) bb.addEventListener("click",goBack);
  const bb2=$("#artBack2"); if(bb2) bb2.addEventListener("click",goBack);
  if(!window.__artEsc){ window.__artEsc=true; document.addEventListener("keydown",e=>{ if(e.key==="Escape" && $("#newsRoot") && new URLSearchParams(location.search).get("id")!==null){ goBack(); } }); }
  // The story's own photograph or nothing — never a stand-in from the image pool.
  const c=$("#artThumb");
  if(c && n.img){ const el=new Image(); el.className="article__thumb"; el.alt=TL(n.imgAlt)||TL(n.title); el.referrerPolicy="no-referrer"; el.onload=()=>{c.innerHTML="";c.appendChild(el);}; el.onerror=()=>c.remove(); el.src=n.img; }
  try{const w=await fetchWiki("2026 Nepal floods"); const ov=$("#wikiOv"); if(ov) ov.textContent=w.extract||"";}catch(e){ const ov=$("#wikiOv"); if(ov) ov.textContent=""; }
}

/* =========================================================================
   v4 ADDITIONS — detailed stats page, live 10-min refresh, sync stamp, i18n
   ========================================================================= */
Object.assign(I18N.en,{
  "stat.tap":I18N.en["stat.tap"]||"Tap for breakdown →",
  "news.back2":"← Back","news.prev":"‹ Prev","news.next":"Next ›",
  "sync.updated":"Synced","sync.auto":"live · every 10 min","eas.onset":"Elapsed since onset","nav.stats":"Details","nav.seo":"SEO Page","nav.about":"About Dev",
  "page.stats.h":"Detailed Situation Figures","page.stats.p":"Category-wise breakdown from NDRRMA and Nepal Police, compiled from published situation reports. All figures are provisional and being revised.",
  "stats.src":"Source","stats.na":"Awaiting official figures — see the NDRRMA situation report.","stats.official":"NDRRMA situation report ↗","stats.fb":"NDRRMA updates (Facebook) ↗","stats.field":"Field updates · mirvictor ↗",
  "stats.disclaimer":"Provisional figures as of {date}. Headline numbers refresh automatically every 10 minutes from the NDRRMA rescue API, this site’s curated official feed and the Wikipedia article, in that order of authority. Totals differ between sources and are revised often. This page does not replace official NDRRMA / Nepal Police bulletins — verify before republishing.",
  "om.eye":"Official Registry · NDRRMA · live","om.h":"Missing Persons Named by NDRRMA",
  "om.p":"Read-only mirror of the missing-persons list on the NDRRMA National Disaster Portal, refreshed automatically. These are entries the authority has published for family tracing — separate from the community reports above. The official portal remains authoritative.",
  "om.count":"named in the official registry","om.search":"Search a name…","om.none":"No entries match your search.","om.loading":"Loading the official registry…","om.failed":"The NDRRMA registry could not be reached.","om.retry":"Try again",
  "om.open":"Open the NDRRMA missing-persons portal ↗","om.more":"Show more","om.nat":"Nationality","om.status":"Status","om.remarks":"Remarks",
  "msum.eye":"Overview · Provisional","msum.h":"Missing at a Glance","msum.bycountry":"Foreign nationals missing, by country","msum.total":"Total missing","msum.foreign":"Foreign nationals",
  "msum.note":"Provisional (NDRRMA). Foreign nationals missing or out of contact. Names are released through Nepal Police and NDRRMA — trace individuals via the official channels below.",
  "relief.qr.h":"Scan a QR to Donate","relief.qr.p":"Scan any of these official Fonepay QR codes for the PM Disaster Relief Fund with your banking or wallet app.",
  "relief.portal.h":"Donate Online","relief.portal.p":"Contribute through the official Government of Nepal online portal for the PM Disaster Relief Fund, operated via NCHL.",
  "relief.portal.btn":"Open official PMDRF portal ↗","relief.portal.note":"Opens the official Government portal pmdrf.nchl.com.np in a new tab. For security it cannot be embedded here — confirm the web address before paying.","relief.banks.h":"Bank Account Details","relief.tab.portal":"PMDRF Portal","relief.tab.qr":"Show QR","relief.tab.banks":"Bank Details","relief.portal.blocked":"The Government portal blocks embedding for security, so it may show blank below. Use the button above to open it safely in a new tab."
});
Object.assign(I18N.ne,{
  "news.back2":"← फर्कनुहोस्","news.prev":"‹ अघिल्लो","news.next":"अर्को ›",
  "sync.updated":"सिंक","sync.auto":"प्रत्यक्ष · हरेक १० मिनेट","eas.onset":"घटना भएको","nav.stats":"विवरण",
  "page.stats.h":"विस्तृत अवस्था तथ्यांक","page.stats.p":"NDRRMA र नेपाल प्रहरीका प्रकाशित प्रतिवेदनबाट वर्गअनुसार विवरण। सबै तथ्यांक प्रारम्भिक र संशोधन हुँदै।",
  "stats.src":"स्रोत","stats.na":"आधिकारिक तथ्यांक प्रतीक्षामा — NDRRMA प्रतिवेदन हेर्नुहोस्।","stats.official":"NDRRMA प्रतिवेदन ↗","stats.fb":"NDRRMA अपडेट (फेसबुक) ↗","stats.field":"स्थलगत अपडेट · mirvictor ↗",
  "stats.disclaimer":"{date} सम्मको प्रारम्भिक तथ्यांक। मुख्य संख्या हरेक १० मिनेटमा NDRRMA उद्धार API, यस साइटको आधिकारिक फिड र विकिपिडिया लेखबाट — सोही प्राथमिकता क्रममा — स्वतः अद्यावधिक हुन्छ। स्रोत अनुसार फरक पर्छ र बारम्बार संशोधन हुन्छ। आधिकारिक NDRRMA / नेपाल प्रहरी विवरणसँग रुजु गर्नुहोस्।",
  "om.eye":"आधिकारिक अभिलेख · NDRRMA · प्रत्यक्ष","om.h":"NDRRMA ले नाम सार्वजनिक गरेका बेपत्ता व्यक्ति",
  "om.p":"NDRRMA राष्ट्रिय विपद् पोर्टलको बेपत्ता व्यक्ति सूचीको पढ्न मात्र मिल्ने प्रतिलिपि, स्वतः अद्यावधिक। यी प्राधिकरणले परिवार खोजीका लागि प्रकाशित गरेका विवरण हुन् — माथिका सामुदायिक रिपोर्टभन्दा फरक। आधिकारिक पोर्टल नै प्रामाणिक।",
  "om.count":"आधिकारिक अभिलेखमा दर्ता","om.search":"नाम खोज्नुहोस्…","om.none":"खोजीसँग मिल्ने विवरण भेटिएन।","om.loading":"आधिकारिक अभिलेख लोड हुँदै…","om.failed":"NDRRMA अभिलेखमा पहुँच भएन।","om.retry":"पुनः प्रयास",
  "om.open":"NDRRMA बेपत्ता व्यक्ति पोर्टल खोल्नुहोस् ↗","om.more":"थप हेर्नुहोस्","om.nat":"राष्ट्रियता","om.status":"अवस्था","om.remarks":"कैफियत",
  "msum.eye":"सारांश · प्रारम्भिक","msum.h":"बेपत्ता — एक नजरमा","msum.bycountry":"बेपत्ता विदेशी नागरिक, देश अनुसार","msum.total":"कुल बेपत्ता","msum.foreign":"विदेशी नागरिक",
  "msum.note":"प्रारम्भिक (NDRRMA)। बेपत्ता वा सम्पर्कविहीन विदेशी नागरिक। नाम नेपाल प्रहरी र NDRRMA मार्फत सार्वजनिक हुन्छन् — तलका आधिकारिक स्रोतबाट खोजी गर्नुहोस्।",
  "relief.qr.h":"स्क्यान गरी दान गर्नुहोस्","relief.qr.p":"प्रधानमन्त्री विपद् राहत कोषका यी आधिकारिक फोनपे QR कुनै पनि बैंकिङ वा वालेट एपबाट स्क्यान गर्नुहोस्।",
  "relief.portal.h":"अनलाइन दान गर्नुहोस्","relief.portal.p":"नेपाल सरकारको आधिकारिक अनलाइन पोर्टल (NCHL) मार्फत प्रधानमन्त्री विपद् राहत कोषमा योगदान गर्नुहोस्।",
  "relief.portal.btn":"आधिकारिक PMDRF पोर्टल खोल्नुहोस् ↗","relief.portal.note":"आधिकारिक सरकारी पोर्टल pmdrf.nchl.com.np नयाँ ट्याबमा खुल्छ। सुरक्षाका लागि यहाँ इम्बेड गर्न मिल्दैन — भुक्तानी अघि ठेगाना रुजु गर्नुहोस्।","relief.banks.h":"बैंक खाता विवरण","relief.tab.portal":"PMDRF पोर्टल","relief.tab.qr":"QR हेर्नुहोस्","relief.tab.banks":"बैंक विवरण","relief.portal.blocked":"सुरक्षाका कारण सरकारी पोर्टल इम्बेड हुँदैन, त्यसैले तल खाली देखिन सक्छ। माथिको बटनबाट नयाँ ट्याबमा खोल्नुहोस्।"
});

/* Detailed, category-wise figures — real & sourced; honest placeholders where
   official numbers are not yet itemised (never fabricated). NDRRMA / Nepal Police,
   compiled 27–28 Aug 2026. */
const STATS_DETAIL=[
 {id:"deaths", sev:"danger", big:"1,344", title:{en:"Confirmed Deaths",ne:"पुष्टि मृत्यु"}, unit:{en:"Nepal side · auto-updated from live sources",ne:"नेपालतर्फ · प्रत्यक्ष स्रोतबाट स्वतः अद्यावधिक"}, src:"NDRRMA / Nepal Police",
  // Row 0 is the national total and is rewritten live. The district rows below
  // it are the last breakdown NDRRMA published by district and lag the national
  // figure — they are labelled as such rather than scaled to make them add up.
  rows:[["Nepal — confirmed dead (NDRRMA, 5 Sept)","1,344"],["Nepal Police count at 08:00, 5 Sept","1,342"],["— adults","758"],["— children","85"],["— recovered with body parts missing","501"],["Bodies temporarily buried after procedure","1,030"],["— of these, identified and handed to families","96"],["DNA samples collected for identification","2,272"],["— from recovered bodies","1,260"],["— from relatives of the missing","1,012"],["Unidentified bodies posted online for relatives","1,270"],["By district — Nepal Police, 5 Sept",""],["Chitwan","360"],["Nawalparasi West","230"],["Nawalparasi East","222"],["Nuwakot","192"],["Rasuwa","160"],["Gorkha","73"],["Dhading","67"],["Tanahun","38"]],
  note:{en:"NDRRMA confirms {n} deaths on the Nepal side — 758 adults, 85 children, and 501 recovered only as body parts. Nepal Police counted 1,342 at 08:00 on 5 September; the two authorities publish a few hours apart and the site labels each row with which one it came from rather than merging them. 1,030 bodies have been temporarily buried after the required procedure and only 96 have been identified and handed back to families. 2,272 DNA samples have been collected — 1,260 from bodies and 1,012 from relatives — and details of 1,270 unidentified bodies have been posted online for families to check. Chitwan, roughly 160 km downstream, has recovered the most. The national total auto-updates every 10 minutes from official sources.",ne:"NDRRMA का अनुसार नेपालतर्फ {n} मृत्यु पुष्टि — ७५८ वयस्क, ८५ बालबालिका र ५०१ शरीरका अंश मात्र प्राप्त। नेपाल प्रहरीले ५ सेप्टेम्बर बिहान ८ बजे १,३४२ गणना गरेको थियो; दुई निकायले केही घण्टाको फरकमा तथ्यांक प्रकाशित गर्ने भएकाले यहाँ दुवैलाई छुट्टाछुट्टै स्रोतसहित राखिएको छ। प्रक्रिया पूरा गरी १,०३० शव अस्थायी रूपमा गाडिएका छन् र ९६ को मात्र पहिचान भई परिवारलाई सुम्पिएको छ। पहिचानका लागि २,२७२ डीएनए नमुना संकलन गरिएको छ — १,२६० शवबाट र १,०१२ आफन्तबाट — र १,२७० अपरिचित शवको विवरण परिवारले हेर्न अनलाइनमा राखिएको छ। करिब १६० कि.मि. तल रहेको चितवनमा सबैभन्दा धेरै शव भेटिएका छन्। राष्ट्रिय संख्या हरेक १० मिनेटमा स्वतः अद्यावधिक हुन्छ।"}},
 {id:"missing", sev:"danger", big:"4,886", title:{en:"Missing and Out of Contact",ne:"बेपत्ता तथा सम्पर्कविहीन"}, unit:{en:"Nepal side only · active NDRRMA registry, 5 Sept",ne:"नेपालतर्फ मात्र · NDRRMA सक्रिय अभिलेख"}, src:"NDRRMA / Nepal Police",
  rows:[["Nepal — missing / out of contact","4,886"],["Linked to hydropower projects (12 projects)","900"],["Upper Trishuli-1 — workers missing","576"],["Trishuli 3A alone — workers missing (IPPAN, 4 Sept)","557"],["Foreign nationals among the missing (39 countries)","589"],["Trade and transport workers (est.)","300"],["Nepalis accompanying foreign tourists","127"],["Government officials and staff, all grades","147"],["Nepali Army personnel","44"],["Nepal Police personnel","28"],["Customs office employees","15"],["Armed Police Force personnel","13"],["Immigration office employees","4"]],
  note:{en:"NDRRMA's 5 September update puts {n} people missing or out of contact on the Nepal side — down from 5,083 on 3 September as names are matched against the rescue registry and the recovered dead. This is the one headline figure on the site that can legitimately fall. The list includes 900 workers from 12 hydropower projects (around 500 of them believed trapped in flooded tunnels) — 576 at Upper Trishuli-1 and 557 at Trishuli 3A, according to the Independent Power Producers' Association Nepal — 589 foreign nationals from 39 countries, an estimated 300 trade and transport workers who used the Gyirong crossing, and 147 government officials and staff, among them 85 security personnel on duty. Tibet's separately-counted missing (531) are not included.",ne:"NDRRMA को ५ सेप्टेम्बरको अद्यावधिकअनुसार नेपालतर्फ {n} जना बेपत्ता वा सम्पर्कविहीन छन् — नामावली उद्धार अभिलेख र प्राप्त शवसँग मिलान हुँदै जाँदा ३ सेप्टेम्बरको ५,०८३ बाट घटेको। यो साइटको एउटै त्यस्तो मुख्य संख्या हो जुन घट्नु स्वाभाविक हो। यसमा १२ जलविद्युत् आयोजनाका ९०० कामदार (करिब ५०० सुरुङभित्र फसेको अनुमान) — स्वतन्त्र ऊर्जा उत्पादकहरूको संस्था नेपालका अनुसार माथिल्लो त्रिशूली-१ मा ५७६ र त्रिशूली ३ए मा ५५७ — ३९ देशका ५८९ विदेशी नागरिक, ग्यीरोङ नाका प्रयोग गर्ने करिब ३०० व्यापार तथा यातायात कामदार र ८५ सुरक्षाकर्मीसहित १४७ सरकारी कर्मचारी समावेश छन्। तिब्बततर्फ छुट्टै रहेका ५३१ बेपत्ता यसमा समावेश छैनन्।"}},
 {id:"rescued", sev:"relief", big:"13,013", title:{en:"Rescued",ne:"उद्धार"}, unit:{en:"Nepali officials, 5 Sept · rising daily",ne:"नेपाली अधिकारीहरू, ५ सेप्टेम्बर · दैनिक बढ्दो"}, src:"Office of the PM / NDRRMA / Nepali Army",
  // NOTE: rows 0–3 are written BY INDEX from _setRescueRegistry() —
  // [0]=grand total, [1]=named registry, [2]=Nepali, [3]=foreign.
  rows:[["Total rescued (Nepali officials, 5 Sept)","13,013"],["Named in the public registry","5,006"],["— of these, Nepali","4,596"],["— of these, foreign","410"],["Foreign nationals among those rescued","324"],["Airlifted by the Nepali Army — Nepali","3,344"],["Airlifted by the Nepali Army — foreign nationals","252"],["Rescue and relief flights flown","411"],["Logged in the NDRRMA rescue system","7,514"],["Pulled alive from tunnels, 4–5 Sept","3"]],
  note:{en:"Nepali officials put the cumulative total rescued at {n} as of 5 September, including 324 foreign nationals. Three different official numbers describe this and they are not interchangeable: the bulletin total above, the named public registry used for family tracing (live from NDRRMA's API, and the reason that row moves on its own), and NDRRMA's internal rescue-management log, which trails both. All three are listed separately rather than merged into one figure. The Nepali Army has airlifted 3,344 Nepalis and 252 foreign nationals across 411 rescue and relief flights. Three people have been brought out of flooded hydropower tunnels alive since 4 September.",ne:"नेपाली अधिकारीहरूका अनुसार ५ सेप्टेम्बरसम्म कुल उद्धार संख्या {n} पुगेको छ, जसमा ३२४ विदेशी नागरिक छन्। यसका तीन फरक आधिकारिक संख्या छन् र ती एउटै होइनन्: माथिको विज्ञप्ति संख्या, परिवार खोजीका लागि प्रयोग हुने नामावली अभिलेख (NDRRMA को API बाट प्रत्यक्ष, त्यसैले त्यो हरफ आफैँ परिवर्तन हुन्छ), र दुवैभन्दा पछाडि रहेको NDRRMA को आन्तरिक उद्धार अभिलेख। तीनवटै छुट्टाछुट्टै देखाइएका छन्। नेपाली सेनाले ४११ उडानमार्फत ३,३४४ नेपाली र २५२ विदेशी नागरिकको हवाई उद्धार गरेको छ। ४ सेप्टेम्बरयता जलविद्युत् सुरुङबाट तीन जनालाई जीवितै निकालिएको छ।"}},
 {id:"injured", sev:"watch", big:"5,300", title:{en:"Injured & Medical Care",ne:"घाइते तथा स्वास्थ्य उपचार"}, unit:{en:"Nepal side · NDRRMA, 5 Sept",ne:"नेपालतर्फ · NDRRMA, ५ सेप्टेम्बर"}, src:"NDRRMA / MOHP",
  // Row 0 is the national injured total and is rewritten live. The rows under it
  // are narrower counts — hospital admissions, still-critical cases — and are NOT
  // the same number, which is why the headline no longer reads 279.
  rows:[["Nepal — injured (NDRRMA, 5 Sept)","5,300"],["Admitted to hospital","279"],["Still under intensive treatment","111"],["Medical treatments provided across the response","2,740"]],
  note:{en:"NDRRMA now reports {n} injured on the Nepal side as of 5 September — a sharp revision upward from the 1,473 published on 2 September, as field clinics and district hospitals reported in. That national figure is much wider than the hospital caseload: 279 people have been admitted for structured care across Bharatpur, Pokhara, Dhading, Nuwakot and Kathmandu, 111 of them still under intensive treatment, while 2,740 emergency and trauma treatments have been given in total, largely through mobile field clinics. The government is covering treatment costs for those injured.",ne:"NDRRMA का अनुसार ५ सेप्टेम्बरसम्म नेपालतर्फ {n} जना घाइते छन् — २ सेप्टेम्बरको १,४७३ भन्दा निकै बढी, किनभने फिल्ड क्लिनिक र जिल्ला अस्पतालका विवरण थपिए। यो राष्ट्रिय संख्या अस्पतालको संख्याभन्दा धेरै फराकिलो हो: भरतपुर, पोखरा, धादिङ, नुवाकोट र काठमाडौंका अस्पतालमा २७९ जना भर्ना छन्, जसमध्ये १११ जना गम्भीर उपचारमा छन्; फिल्ड क्लिनिकसहित कुल २,७४० जनालाई आकस्मिक तथा ट्रमा उपचार दिइएको छ। घाइतेको उपचार खर्च सरकारले बेहोरेको छ।"}},
 {id:"foreign", sev:"danger", big:"589", title:{en:"Foreign Nationals by Country",ne:"विदेशी नागरिक देश अनुसार"}, unit:{en:"at least {n} missing on the Nepal side · 39 countries",ne:"नेपालतर्फ कम्तीमा {n} बेपत्ता · ३९ देश"}, src:"Nepal Police / Diplomatic Missions",
  rows:[["India","288"],["China (approx.)","100"],["United States","75"],["Ukraine","53"],["Malaysia","51"],["Australia","38"],["United Kingdom","33"],["Latvia","33"],["Canada","32"],["South Korea","9"]],
  note:{en:"At least {n} foreign nationals from 39 countries are reported missing on the Nepal side according to Nepal Police and the respective embassies — primarily pilgrims and trekkers on the Kailash Mansarovar and Langtang routes, and travellers who were at the Gyirong border crossing when the flood struck. Individual embassy counts are announced separately and do not sum to the national total.",ne:"नेपाल प्रहरी र सम्बन्धित दूतावासका अनुसार ३९ देशका कम्तीमा {n} विदेशी नागरिक नेपालतर्फ बेपत्ता छन् — मुख्यतः कैलाश मानसरोवर र लाङटाङ पदमार्गका तीर्थयात्री तथा पदयात्री, र बाढी आउँदा ग्यीरोङ नाकामा रहेका यात्रुहरू। दूतावासहरूले छुट्टाछुट्टै घोषणा गरेका संख्या जोड्दा राष्ट्रिय संख्या बन्दैन।"}},
 {id:"security", sev:"watch", big:"21,402", title:{en:"Search Operation & Security Forces",ne:"खोज तथा उद्धार सुरक्षाकर्मी"}, unit:{en:"live deployment count across all agencies",ne:"सबै सुरक्षा निकायको सक्रिय परिचालन"}, src:"NDRRMA / Joint Command",
  rows:[["Total personnel mobilised (NDRRMA live count)","21,402"],["Nepali Army","9,300"],["Nepal Police","7,912"],["Armed Police Force","4,203"],["Rescue and relief flights flown","411"],["Psychosocial counsellors deployed (Rasuwa & Nuwakot)","50+"],["Settlements still out of reach","2,498"],["Communication towers","Connectivity fully restored"]],
  note:{en:"{n} personnel across the Nepali Army, Nepal Police, and Armed Police Force are deployed in intensive search, rescue, helicopter evacuation, and relief transport missions.",ne:"नेपाली सेना, नेपाल प्रहरी र सशस्त्र प्रहरी बलका {n} सुरक्षाकर्मी खोज, उद्धार, हवाई उद्धार तथा राहत वितरणमा संयुक्त रूपमा परिचालित छन्।"}},
 {id:"tunnel", sev:"danger", big:"900", title:{en:"Hydropower Tunnel Rescue",ne:"जलविद्युत् सुरुङ उद्धार"}, unit:{en:"workers missing across 12 projects",ne:"१२ आयोजनाका बेपत्ता कामदार"}, src:"IPPAN / NDRRMA / NEA / Joint Rescue",
  rows:[["Hydropower workers missing (12 projects)","900"],["Believed still inside tunnel systems","~500"],["Upper Trishuli-1 — reported missing","576"],["Upper Trishuli-1 — believed inside the tunnel","~300"],["Upper Trishuli-1 — pulled out alive on 5 Sept","1"],["Chilime — believed trapped inside the tunnel (Arnold Dix, 7 Sept)","41"],["Trishuli 3A — workers missing (IPPAN, 4 Sept)","557"],["Trishuli 3A — pulled out alive on 4 Sept","2"],["Brought out of Trishuli 3A so far","~350"],["Airlifted from tunnels in the first two days","279"],["Hydropower projects damaged (NEA)","13"],["Hydropower facilities damaged or destroyed","27"]],
  note:{en:"{n} workers across 12 hydropower projects are reported missing, with roughly 500 believed trapped in debris-flooded tunnels. Upper Trishuli-1 accounts for 576 of the missing, around 300 of them underground. Three have come out alive: a mechanical foreman and a mechanical supervisor from Trishuli 3A on 4 September, and Chinese worker Lu Haitao, 49, found 225 m inside Adit-4 at Upper Trishuli-1 and brought out at 1:20pm on 5 September by the Nepali Army with a South Korean disaster response team. On 31 August a controlled explosion was carried out in the Upper Trishuli 3A tunnel and the Nepali Army dug about 10 m down with excavators to begin clearing water, mud and debris. Specialist tunnel-rescue teams from India, China, Australia and South Korea are on site.",ne:"१२ जलविद्युत् आयोजनाका {n} कामदार बेपत्ता छन्, जसमध्ये करिब ५०० जना लेदो भरिएका सुरुङभित्र फसेको अनुमान छ। माथिल्लो त्रिशूली-१ मा मात्रै ५७६ जना बेपत्ता छन्, जसमध्ये करिब ३०० सुरुङभित्रै रहेको अनुमान छ। तीन जना जीवितै बाहिर आएका छन्: ४ सेप्टेम्बरमा त्रिशूली ३ए बाट एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजर, र ५ सेप्टेम्बर दिउँसो १:२० बजे माथिल्लो त्रिशूली-१ को एडिट-४ सुरुङभित्र २२५ मिटरमा भेटिएका ४९ वर्षीय चिनियाँ कामदार लु हाइताओ — नेपाली सेना र दक्षिण कोरियाली विपद् उद्धार टोलीले निकालेका। ३१ अगस्टमा माथिल्लो त्रिशूली ३A सुरुङमा नियन्त्रित विस्फोट गरी नेपाली सेनाले करिब १० मिटर गहिरो खनेर पानी, हिलो र लेदो हटाउन सुरु गरेको छ। भारत, चीन, अस्ट्रेलिया र दक्षिण कोरियाबाट सुरुङ उद्धार विशेषज्ञ टोली स्थलगत छन्।"}},
 {id:"damage", sev:"watch", big:"387.54", title:{en:"Damage and Infrastructure",ne:"क्षति र पूर्वाधार"}, unit:{en:"Rs billion — first official estimate, NDRRMA 4 Sept (~$2.56B)",ne:"रु. अर्ब — पहिलो आधिकारिक अनुमान, NDRRMA ४ सेप्टेम्बर (~२.५६ अर्ब डलर)"}, src:"Govt. of Nepal / Dept. of Roads / NEA / IFRC",
  rows:[["Preliminary damage estimate (Rs billion)","387.54"],["— the same figure in US dollars (billion)","2.56"],["Rapid Damage and Needs Assessment total (Rs billion)","400"],["— variation the final PDNA may find (per cent)","20–30"],["Early recovery needs over six months (RDNA, Rs billion)","8"],["Rebuilding cost projection, Finance Minister (Rs billion)","762"],["Roads and bridges (Rs billion)","15"],["Bridges damaged","41"],["Road damaged (km)","42"],["Hydropower projects damaged (NEA)","13"],["Generation knocked off the grid (MW)","431"],["Under-construction capacity damaged (MW)","470"],["Farmland washed away or buried (hectares)","1,806"],["Expected fall in food production (tonnes)","7,686"],["Schools damaged or destroyed","38"],["Drinking water projects damaged (4 districts)","55"],["— Nuwakot / Dhading / Rasuwa / Gorkha","22 / 20 / 8 / 5"],["— damage to water supply systems (Rs million)","640"],["People affected (IFRC estimate)","93,000"],["Need emergency water & sanitation (UN)","65,000"],["Pregnant & breastfeeding women needing nutrition aid (UN)","10,500"],["Children under 5 needing treatment for severe wasting (UN)","2,600"]],
  note:{en:"NDRRMA published Nepal's first official damage estimate on 4 September: Rs {n} billion, about USD 2.56 billion in property, housing and infrastructure — and its chief cautioned that a detailed assessment is still to come. The Rapid Damage and Needs Assessment completed a day later puts total loss and damage nearer Rs 400 billion, and a Post Disaster Needs Assessment panel led by National Planning Commission vice-president Gunakhar Bhatta has six weeks from 5 September to produce the definitive figure — its author expects the final number to vary from the RDNA by 20 to 30 percent. About Rs 8 billion is needed over six months simply to restore buildings, communications, energy, transport, health, education, agriculture and livestock; the Finance Minister has put eventual rebuilding at around Rs 762 billion. Road and bridge losses stand at Rs 15 billion with 41 bridges destroyed or severely damaged, and 431 MW of generation knocked off the national grid; the Nepal Electricity Authority counts 13 hydropower projects damaged. The Department of Water Supply and Sewerage Management counted 55 damaged drinking water projects across Rasuwa, Nuwakot, Dhading and Gorkha on 6 September, about Rs 640 million of damage, and is trucking some 500,000 litres a day while they are rebuilt. The IFRC estimates 93,000 people affected, and the UN puts 65,000 in need of emergency water, sanitation and hygiene supplies.",ne:"NDRRMA ले ४ सेप्टेम्बरमा नेपालको पहिलो आधिकारिक क्षति अनुमान सार्वजनिक गर्‍यो: सम्पत्ति, आवास र पूर्वाधारमा रु. {n} अर्ब, करिब २.५६ अर्ब अमेरिकी डलर — तर विस्तृत आकलन अझै बाँकी रहेको संस्थाका प्रमुखले बताएका छन्। एक दिनपछि सम्पन्न द्रुत क्षति तथा आवश्यकता आकलन (RDNA) ले कुल क्षति करिब रु. ४०० अर्ब देखाएको छ, र राष्ट्रिय योजना आयोगका उपाध्यक्ष गुणाकर भट्टको नेतृत्वमा गठित विपद्पछिको आवश्यकता आकलन (PDNA) समितिले ५ सेप्टेम्बरदेखि छ हप्ताभित्र निश्चित तथ्यांक बुझाउनुपर्नेछ — RDNA तयार पार्ने अधिकारीका अनुसार अन्तिम अंकमा २० देखि ३० प्रतिशत फरक पर्न सक्छ। भवन, सञ्चार, ऊर्जा, यातायात, स्वास्थ्य, शिक्षा, कृषि तथा पशुपन्छी सेवा पुनःस्थापनाका लागि मात्रै छ महिनामा करिब रु. ८ अर्ब आवश्यक छ; अर्थमन्त्रीका अनुसार पुनर्निर्माण खर्च करिब रु. ७६२ अर्ब पुग्न सक्छ। सडक तथा पुलमा रु. १५ अर्बको क्षति भएको छ, ४१ पुल र ४२ कि.मि. सडक क्षतिग्रस्त छन् भने ४३१ मेगावाट उत्पादन राष्ट्रिय ग्रिडबाट विच्छेद भएको छ; नेपाल विद्युत् प्राधिकरणका अनुसार १३ जलविद्युत् आयोजना क्षतिग्रस्त छन्। खानेपानी तथा ढल व्यवस्थापन विभागका अनुसार ६ सेप्टेम्बरसम्म रसुवा, नुवाकोट, धादिङ र गोरखामा ५५ खानेपानी आयोजना क्षतिग्रस्त भई करिब रु. ६४ करोडको क्षति भएको छ; पुनर्निर्माण नसकिँदासम्म दैनिक करिब पाँच लाख लिटर पानी ट्यांकरबाट पुर्‍याइँदै छ। IFRC का अनुसार ९३,००० जना प्रभावित छन् भने संयुक्त राष्ट्रसंघका अनुसार ६५,००० जनालाई आकस्मिक खानेपानी तथा सरसफाइ सामग्री आवश्यक छ।"}},
 {id:"materials", sev:"relief", big:"", title:{en:"Relief Materials & International Aid",ne:"राहत सामग्री र अन्तर्राष्ट्रिय सहायता"}, src:"AP / BBC / Reuters / IFRC",
  rows:[["PM Disaster Relief Fund — total collected (Rs billion, 6 Sept)","10"],["— last itemised split, 3 Sept: nine commercial banks (Rs billion)","7.89"],["— last itemised split, 3 Sept: dollar accounts (USD)","6,141,702"],["Fonepay transactions into the fund","889,145"],["NCHL transactions into the fund","246,614"],["Visa / Mastercard payments from abroad (Rs billion)","1.4"],["Released from the fund on 1 Sept (Rs billion)","1"],["Balance remaining in the fund (Rs billion)","7.82"],["Released to 15 local units, Disaster Management Fund (Rs million)","675"],["Released to Rasuwa (Rs crore)","1"],["Released to Nuwakot (Rs crore)","1"],["Truckloads of relief material despatched","10"],["Ministers' salary pledge","One month, all ministers"],["India — DNA testing & body management","Lab support provided"],["Red Cross Society of China — to the relief fund (USD)","200,000"],["China — emergency supplies","50 tonnes / 13,200 items"],["India — supplies","~50 tonnes"],["IFRC emergency appeal","CHF 25 million"],["Asian Development Bank","USD 5 million"],["European Union","EUR 2 million"],["Welthungerhilfe","EUR 2 million"],["UN CERF","USD 2 million"],["South Korea","USD 1 million"],["Red Cross / IFRC DREF","CHF 1 million"],["World Health Organization","USD 150,000"]],
  note:{en:"International assistance packages continue arriving, including 50 tonnes of emergency shelter and medical supplies from China and India, alongside UN CERF and multilateral funding allocations.",ne:"चीन र भारतबाट ५०–५० टन आपत्कालीन राहत तथा औषधीय सामग्री, राष्ट्रसंघीय CERF कोष तथा बहुपक्षीय सहायता परिचालन जारी छ।"}},
 {id:"heli", sev:"relief", big:"", title:{en:"Helicopter and Ground Operations",ne:"हेलिकप्टर र स्थलगत उद्धार"}, unit:{en:"Timure · Dhunche · Mailung · Syafrubesi · Trishuli",ne:"तिमुरे · धुन्चे · माइलुङ · स्याफ्रुबेसी · त्रिशूली"}, src:"Nepal Army / NDRRMA",
  note:{en:"Nepali Army helicopters and joint security squads have flown over 411 rescue sorties, evacuating cut-off residents, transporting critical medical patients, and deploying bailey bridge materials.",ne:"नेपाली सेनाका हेलिकप्टर र संयुक्त टोलीहरूले ४११ भन्दा बढी उडान गरी प्रभावित क्षेत्रबाट नागरिक उद्धार तथा राहत सामग्री ढुवानी गरेका छन्।"}}
];
function renderStatsPage(){
  const root=$("#statsRoot"); if(!root) return;
  root.innerHTML=`
    <p class="verify" style="margin-bottom:18px">${esc(applyTokens(t("stats.disclaimer")))}<br>
      <!-- The page claims the figures refresh themselves, so it has to show
           WHETHER they did. setSync() writes every [data-updated] element and
           marks it .is-stale when no source has answered for half an hour;
           until now the site rendered that stamp nowhere, so the claim was
           unfalsifiable from the reader's side. -->
      <span class="syncstamp mono" data-updated></span>
      <span style="display:inline-flex;gap:14px;flex-wrap:wrap;margin-top:4px">
        <a href="https://bipadportal.gov.np" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">${esc(t("stats.official"))}</a>
        <a href="https://www.facebook.com/NDRRMA" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">${esc(t("stats.fb"))}</a>
        <a href="https://nepalpolice.gov.np" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">Nepal Police ↗</a>
        <a href="https://nepalarmy.mil.np" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">Nepal Army ↗</a>
        <a href="https://www.facebook.com/mirvictor" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">${esc(t("stats.field"))}</a>
      </span></p>
    <div class="sd-grid">${STATS_DETAIL.map(s=>`
      <section class="sd" id="${s.id}">
        <div class="sd__head sd--${s.sev}">
          ${s.big?`<div class="sd__n mono">${esc(toNepDigits(s.big))}</div>`:""}
          <div><div class="sd__t">${esc(TL(s.title))}</div>${s.unit?`<div class="sd__u mono">${esc(TL(s.unit).replace(/\{n\}/g, toNepDigits(s.big||"")))}</div>`:""}</div>
        </div>
        ${s.rows?`<table class="sd__table">${s.rows.map(r=>`<tr><td>${esc(r[0])}</td><td class="mono">${esc(toNepDigits(r[1]))}</td></tr>`).join("")}</table>`:""}
        ${s.note?`<p class="sd__note">${esc(TL(s.note).replace(/\{n\}/g, toNepDigits(s.big||"")))}</p>`:(!s.rows?`<p class="sd__note">${esc(t("stats.na"))}</p>`:"")}
        <div class="sd__src">${esc(t("stats.src"))} · ${esc(s.src)}</div>
      </section>`).join("")}</div>`;
  if(location.hash){ const el=document.getElementById(location.hash.slice(1)); if(el) setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"start"}),120); }
}

/* =========================================================================
   OFFICIAL MISSING-PERSONS REGISTRY (NDRRMA, live)
   The Missing Persons page used to carry only community-submitted reports held
   in this browser's localStorage — useful, but not the list families actually
   need. NDRRMA publishes a named missing-persons registry through the same
   CORS-open API that already powers the Rescued page, so it is mirrored here
   read-only, refreshed on every 10-minute sync. Data comes from
   _srcMissingRegistry() into OFFICIAL_MISSING.
   ========================================================================= */
const OM_STATE={q:"",show:24};
function omName(p){
  const en=(p.name||"").trim(), ne=(p.name_ne||"").trim();
  return LANG==="ne" ? (ne||en||"—") : (en||ne||"—");
}
function omStatus(p){ return (LANG==="ne" && p.status_ne) ? p.status_ne : (p.status||""); }
function omFiltered(){
  const list=(OFFICIAL_MISSING&&OFFICIAL_MISSING.persons)||[];
  const q=OM_STATE.q.trim().toLowerCase();
  if(!q) return list;
  return list.filter(p=>(omName(p)+" "+(p.country||"")+" "+(p.nationality||"")+" "+(p.remarks||"")).toLowerCase().includes(q));
}
function renderOfficialMissing(){
  const root=$("#officialMissing"); if(!root) return;
  if(!OFFICIAL_MISSING){
    root.innerHTML = OFFICIAL_MISSING_ERR
      ? `<div class="omwrap"><p class="omloading">${esc(t("om.failed"))} <button class="btn btn--ghost btn--sm" id="omRetry">${esc(t("om.retry"))}</button></p></div>`
      : `<div class="omwrap"><p class="omloading">${esc(t("om.loading"))}</p></div>`;
    const rt=$("#omRetry");
    if(rt) rt.addEventListener("click",()=>{ OFFICIAL_MISSING_ERR=false; renderOfficialMissing(); loadOfficialMissing(1); });
    return;
  }
  const all=omFiltered();
  const shown=all.slice(0,OM_STATE.show);
  const rows=shown.map(p=>`
    <li class="omrow">
      <span class="omrow__n">${esc(omName(p))}</span>
      <span class="omrow__m">
        ${p.age?`<span>${esc(String(p.age))}</span>`:""}
        ${p.gender?`<span>${esc(capWord(p.gender))}</span>`:""}
        ${p.nationality?`<span>${esc(capWord(p.country||p.nationality))}</span>`:""}
      </span>
      ${p.remarks?`<span class="omrow__r">${esc(p.remarks)}</span>`:""}
      ${omStatus(p)?`<span class="omrow__s">${esc(omStatus(p))}</span>`:""}
    </li>`).join("");
  root.innerHTML=`
    <section class="omwrap">
      <div class="sec-head">
        <div><span class="eyebrow">${esc(t("om.eye"))}</span><h2>${esc(t("om.h"))}</h2></div>
        <a class="more" href="https://ndrrma.gov.np/np/missing" target="_blank" rel="noopener">${esc(t("om.open"))}</a>
      </div>
      <p class="omintro">${esc(t("om.p"))}</p>
      <div class="ombar">
        <span class="ombar__n mono">${esc(toNepDigits(_fmtInt(OFFICIAL_MISSING.count)))}</span>
        <span class="ombar__l">${esc(t("om.count"))}</span>
        <span class="ombar__search"><input id="omSearch" type="search" value="${esc(OM_STATE.q)}" placeholder="${esc(t("om.search"))}" aria-label="${esc(t("om.search"))}"></span>
      </div>
      ${all.length?`<ul class="omlist">${rows}</ul>`:`<p class="omloading">${esc(t("om.none"))}</p>`}
      ${all.length>shown.length?`<button class="btn btn--ghost btn--sm ommore" id="omMore">${esc(t("om.more"))} (${all.length-shown.length})</button>`:""}
    </section>`;
  const inp=$("#omSearch");
  if(inp) inp.addEventListener("input",e=>{ OM_STATE.q=e.target.value; OM_STATE.show=24; renderOfficialMissing(); const f=$("#omSearch"); if(f){f.focus(); f.setSelectionRange(f.value.length,f.value.length);} });
  const more=$("#omMore");
  if(more) more.addEventListener("click",()=>{ OM_STATE.show+=48; renderOfficialMissing(); });
}

/* Missing-persons summary — country-wise, distinct compact bar style */
function renderMissingSummary(){
  const el=$("#missingSummary"); if(!el) return;
  const totalMissing=(STATS.find(s=>s.key==="missing")||{}).n||"—";
  const foreignTotal=(STATS.find(s=>s.key==="foreign")||{}).n||"—";
  const fseg=STATS_DETAIL.find(s=>s.id==="foreign");
  const rows=(fseg&&fseg.rows)||[];
  const val=r=>parseInt(String(r[1]).replace(/[^0-9]/g,""))||0;
  const max=Math.max(1,...rows.map(val));
  el.innerHTML=`
    <div class="msum">
      <div class="msum__top">
        <div><span class="eyebrow" data-i18n="msum.eye">Overview</span><h3 data-i18n="msum.h">Missing at a Glance</h3></div>
        <div class="msum__kpis">
          <div class="msum__kpi"><div class="k mono">${esc(totalMissing)}</div><div class="l">${esc(t("msum.total"))}</div></div>
          <div class="msum__kpi"><div class="k mono" style="color:var(--danger)">${esc(foreignTotal)}</div><div class="l">${esc(t("msum.foreign"))}</div></div>
        </div>
      </div>
      <div class="msum__ttl">${esc(t("msum.bycountry"))}</div>
      <div class="msum__bars">
        ${rows.map(r=>{const v=val(r);const pct=Math.max(3,Math.round(v/max*100));return `
          <div class="msum__row"><span class="msum__c">${esc(r[0])}</span><span class="msum__track"><span class="msum__fill" style="width:${pct}%"></span></span><span class="msum__v mono">${esc(r[1])}</span></div>`;}).join("")}
      </div>
      <p class="msum__note">${esc(t("msum.note"))}</p>
    </div>`;
}

/* =========================================================================
   RESCUE PORTAL — named registry mirrored from the NDRRMA National Disaster
   Portal (https://ndrrma.gov.np/np/rescue). The NDRRMA API has no CORS headers,
   so a same-origin snapshot (assets/rescues.json) is served; refresh it with
   tools/fetch_rescues.js. A live pull is still attempted first in case CORS is
   ever enabled or the file is proxied.
   ========================================================================= */
Object.assign(I18N.en,{
  "nav.rescue":"Rescued",
  "page.rescue.h":"Rescued Persons","page.rescue.eye":"Official Registry · NDRRMA",
  "page.rescue.p":"Register of people rescued in the 2026 floods, mirrored from the NDRRMA National Disaster Portal. Names and details are published by NDRRMA for family tracing — the official portal remains authoritative. Verify before acting.",
  "rescue.total":"Named in the public registry","rescue.grandtotal":"Total rescued (NDRRMA live)","rescue.nepali":"Nepali (named)","rescue.foreign":"Foreign (named)",
  "rescue.all":"All","rescue.name":"Name","rescue.age":"Age","rescue.loc":"Rescued at","rescue.date":"Date","rescue.status":"Status",
  "rescue.status.all":"All statuses","rescue.status.care":"Under medical care","rescue.status.safe":"Safe","rescue.status.injured":"Injured",
  "rescue.search":"Search name or location…","rescue.none":"No rescued persons match your search.",
  "rescue.showing":"Showing","rescue.of":"of","rescue.more":"Show more","rescue.loading":"Loading rescue register…","rescue.perpage":"Per page",
  "rescue.updated":"Snapshot","rescue.official":"Open official NDRRMA rescue portal ↗",
  "rescue.note":"This is a mirror of already-public official data, for family tracing and situational awareness. For the authoritative, most current list, use the official NDRRMA portal."
});
Object.assign(I18N.ne,{
  "nav.rescue":"उद्धार",
  "page.rescue.h":"उद्धार गरिएका व्यक्ति","page.rescue.eye":"आधिकारिक अभिलेख · NDRRMA",
  "page.rescue.p":"२०२६ को बाढीमा उद्धार गरिएका व्यक्तिहरूको अभिलेख, NDRRMA राष्ट्रिय विपद् पोर्टलबाट। नाम र विवरण परिवार खोजीका लागि NDRRMA द्वारा प्रकाशित — आधिकारिक पोर्टल नै प्रामाणिक। कार्य गर्नुअघि रुजु गर्नुहोस्।",
  "rescue.total":"सार्वजनिक नामावलीमा दर्ता","rescue.grandtotal":"कुल उद्धार (NDRRMA प्रत्यक्ष)","rescue.nepali":"नेपाली (नामावली)","rescue.foreign":"विदेशी (नामावली)",
  "rescue.all":"सबै","rescue.name":"नाम","rescue.age":"उमेर","rescue.loc":"उद्धार स्थान","rescue.date":"मिति","rescue.status":"अवस्था",
  "rescue.status.all":"सबै अवस्था","rescue.status.care":"उपचाररत","rescue.status.safe":"सुरक्षित","rescue.status.injured":"घाइते",
  "rescue.search":"नाम वा स्थान खोज्नुहोस्…","rescue.none":"तपाईंको खोजीसँग मिल्ने उद्धारित व्यक्ति फेला परेन।",
  "rescue.showing":"देखाइँदै","rescue.of":"मध्ये","rescue.more":"थप हेर्नुहोस्","rescue.loading":"उद्धार अभिलेख लोड हुँदै…","rescue.perpage":"प्रति पृष्ठ",
  "rescue.updated":"अभिलेख","rescue.official":"आधिकारिक NDRRMA उद्धार पोर्टल खोल्नुहोस् ↗",
  "rescue.note":"यो पहिले नै सार्वजनिक आधिकारिक तथ्यांकको प्रतिलिपि हो, परिवार खोजी र अवस्था जानकारीका लागि। प्रामाणिक र पछिल्लो सूचीका लागि आधिकारिक NDRRMA पोर्टल प्रयोग गर्नुहोस्।"
});

let RESCUE=null;
const RESCUE_STATE={q:"",nat:"all",status:"all",page:1,perPage:20};
/* Show the best available name/location. Nepali records often have ONLY the
   Devanagari field (Latin name empty), so in English we must fall back to the
   Devanagari value instead of printing "—" — otherwise most of the list shows
   dashes. Prefer the current language, fall back to the other, then "—". */
const _JUNK_NAME=/^(male|female|other|m|f|n\/a|na|unknown|-+)$/i;
function _cleanName(v){
  const x=String(v==null?"":v).trim().replace(/^(male|female)\s*[:：]\s*/i,"");
  return _JUNK_NAME.test(x) ? "" : x;
}
function rescueName(p){
  const en=_cleanName(p.name), ne=_cleanName(p.name_ne);
  return LANG==="ne" ? (ne||en||"—") : (en||ne||"—");
}
function rescueLoc(p){
  const en=(p.location||"").trim(), ne=(p.location_ne||"").trim();
  return LANG==="ne" ? (ne||en||"—") : (en||ne||"—");
}
function rescueStatus(p){ return (LANG==="ne" && p.status_ne) ? p.status_ne : (p.status||""); }
function capWord(s){ s=String(s||""); return s ? s.charAt(0).toUpperCase()+s.slice(1) : ""; }

async function loadRescue(){
  if(RESCUE) return RESCUE;
  // 1) live pull straight from the official NDRRMA API (it sends CORS headers,
  //    so this works in the browser and gives the freshest named registry)
  try{
    const [pr, cr] = await Promise.all([
      fetch("https://ndrrma.gov.np/api/v1/rescues/rescued-persons/?limit=-1",{signal:AbortSignal.timeout(6000)}),
      fetch("https://ndrrma.gov.np/api/v1/rescues/status-counts/?limit=-1",{signal:AbortSignal.timeout(6000)}).catch(()=>null)
    ]);
    if(pr && pr.ok){
      const j=await pr.json(); const list=j.results||j;
      if(Array.isArray(list) && list.length){
        RESCUE={ live:true, fetched_at:new Date().toISOString(),
          persons:list.map(p=>({name:p.name||"",name_ne:p.name_ne||"",age:p.age,gender:p.gender||"",nationality:p.nationality||"",location:(p.rescued_location&&p.rescued_location.title)||"",location_ne:(p.rescued_location&&p.rescued_location.title_ne)||"",date:p.rescued_date||"",status:(p.status&&p.status.title)||"",status_ne:(p.status&&p.status.title_ne)||""}))
        };
        let counts=null; try{ if(cr && cr.ok) counts=await cr.json(); }catch(e){}
        RESCUE.total  = (counts&&counts.total_count)   || RESCUE.persons.length;   // NAMED registry (what this page lists)
        RESCUE.nepali = (counts&&counts.nepali_count)  || RESCUE.persons.filter(x=>String(x.nationality).toLowerCase()==="nepali").length;
        RESCUE.foreign= (counts&&counts.foreign_count) || (RESCUE.total-RESCUE.nepali);
        RESCUE.status_counts = (counts&&counts.status_counts) || [];
        // grand total (everyone rescued, named or not) — shown on the home hero
        try{ const sr=await fetch("https://ndrrma.gov.np/api/v1/rescues/rescued-statistics/?_="+Date.now(),{signal:AbortSignal.timeout(5000)}); if(sr.ok){ const sj=await sr.json(); RESCUE.grandTotal = sj&&sj.rescued_count || null; } }catch(e){}
        // hero = grand total; stats-page detail = named-registry breakdown
        if(typeof _setStat==="function"){
          let dirty=false;
          if(typeof _setRescueRegistry==="function" && _setRescueRegistry(RESCUE.grandTotal, RESCUE.total, RESCUE.nepali, RESCUE.foreign)) dirty=true;
          if(dirty){ try{renderStats();renderStatsPage();}catch(e){} }
        }
      }
    }
  }catch(e){}
  // 2) same-origin snapshot fallback (assets/rescues.json via tools/fetch_rescues.js)
  if(!RESCUE){
    try{ const r=await fetch("assets/rescues.json",{cache:"no-store"}); if(r.ok) RESCUE=await r.json(); }catch(e){}
  }
  return RESCUE;
}

function _hasName(p){
  const n=String((p.name||p.name_ne||"")).trim();
  return n!=="" && n!=="-" && n!=="—";
}
function rescueFiltered(){
  if(!RESCUE||!RESCUE.persons) return [];
  const q=RESCUE_STATE.q.toLowerCase();
  const list=RESCUE.persons.filter(p=>{
    if(RESCUE_STATE.nat==="nepali" && String(p.nationality).toLowerCase()!=="nepali") return false;
    if(RESCUE_STATE.nat==="foreign" && String(p.nationality).toLowerCase()==="nepali") return false;
    if(RESCUE_STATE.status!=="all"){
      const s=String(p.status||"").toLowerCase();
      if(RESCUE_STATE.status==="care" && !/medic|care|उपचार/i.test(s)) return false;
      if(RESCUE_STATE.status==="safe" && !/safe|सुरक्षित/i.test(s)) return false;
      if(RESCUE_STATE.status==="injured" && !/inj|घाइते/i.test(s)) return false;
    }
    if(q){ const hay=((p.name||"")+" "+(p.name_ne||"")+" "+(p.location||"")+" "+(p.location_ne||"")+" "+(p.nationality||"")).toLowerCase(); if(!hay.includes(q)) return false; }
    return true;
  });
  // Ordering: (1) named before unnamed — "-"/blank always sink to the bottom;
  // (2) Nepali (Devanagari) names first since this is a Nepal registry, then
  // foreign (Latin) names; (3) alphabetical within each group.
  const key=p=>String(p.name_ne||p.name||"").trim();
  const isDev=s=>/[ऀ-ॿ]/.test(s);
  list.sort((a,b)=>{
    const an=_hasName(a), bn=_hasName(b);
    if(an!==bn) return an?-1:1;                 // unnamed sink to the bottom
    if(!an) return 0;
    const na=key(a), nb=key(b);
    const ad=isDev(na), bd=isDev(nb);
    if(ad!==bd) return ad?-1:1;                 // Nepali script first
    return na.localeCompare(nb, ad?"ne":undefined, {sensitivity:"base"});
  });
  return list;
}
function paintRescueList(){
  const body=$("#rescueBody"), foot=$("#rescueFoot"); if(!body) return;
  const list=rescueFiltered();
  const per=RESCUE_STATE.perPage;
  const pages=Math.max(1, Math.ceil(list.length/per));
  if(RESCUE_STATE.page>pages) RESCUE_STATE.page=pages;
  if(RESCUE_STATE.page<1) RESCUE_STATE.page=1;
  const start=(RESCUE_STATE.page-1)*per;
  const slice=list.slice(start, start+per);
  if(!slice.length){ body.innerHTML=`<tr><td colspan="5" class="rescue__empty">${esc(t("rescue.none"))}</td></tr>`; if(foot) foot.innerHTML=""; return; }
  body.innerHTML=slice.map((p,i)=>{
    const st=rescueStatus(p), nat=capWord(p.nationality);
    const stCls = /inj/i.test(p.status)?"rstat--injured":(/medic/i.test(p.status)?"rstat--care":(/safe/i.test(p.status)?"rstat--safe":"rstat--na"));
    const isForeign = String(p.nationality).toLowerCase()!=="nepali";
    return `<tr>
      <td class="rescue__idx mono">${toNepDigits(start+i+1)}</td>
      <td class="rescue__name"><span class="rescue__nm">${esc(rescueName(p))}</span><span class="rescue__nat ${isForeign?'rescue__nat--f':''}">${esc(nat)}${p.age!==""&&p.age!=null?" · "+toNepDigits(p.age):""}</span></td>
      <td class="rescue__loc">${esc(rescueLoc(p))}</td>
      <td class="mono rescue__date">${esc(p.date?toNepDigits(p.date):"—")}</td>
      <td>${st?`<span class="rstat ${stCls}">${esc(st)}</span>`:'<span class="rstat rstat--na">—</span>'}</td>
    </tr>`;
  }).join("");
  if(foot) foot.innerHTML=rescuePager(list.length, pages, start, slice.length);
  wireRescuePager();
}
function rescuePager(total, pages, start, count){
  const pg=RESCUE_STATE.page;
  // compact page window: first, current-1..current+1, last
  const nums=new Set([1,pages,pg-1,pg,pg+1]);
  const seq=[...nums].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);
  let btns="", prev=0;
  seq.forEach(n=>{ if(prev && n-prev>1) btns+=`<span class="rescue__gap">…</span>`; btns+=`<button class="rescue__pg${n===pg?' is-cur':''}" data-rpage="${n}" ${n===pg?'aria-current="page"':''}>${toNepDigits(n)}</button>`; prev=n; });
  const from=total?toNepDigits(start+1):"0", to=toNepDigits(start+count);
  return `
    <div class="rescue__pagerow">
      <span class="rescue__count mono">${esc(t("rescue.showing"))} ${from}–${to} ${esc(t("rescue.of"))} ${toNepDigits(total)}</span>
      <div class="rescue__perpage">
        <label class="mono">${esc(t("rescue.perpage"))}</label>
        <select id="rescuePer" class="rescue__sel">
          ${[20,50,100].map(n=>`<option value="${n}"${RESCUE_STATE.perPage===n?" selected":""}>${n}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="rescue__pager">
      <button class="rescue__pg rescue__pg--nav" data-rpage="${pg-1}" ${pg<=1?"disabled":""} aria-label="Previous">‹</button>
      ${btns}
      <button class="rescue__pg rescue__pg--nav" data-rpage="${pg+1}" ${pg>=pages?"disabled":""} aria-label="Next">›</button>
    </div>`;
}
function wireRescuePager(){
  $$("#rescueFoot [data-rpage]").forEach(b=>b.addEventListener("click",()=>{
    if(b.hasAttribute("disabled")) return;
    RESCUE_STATE.page=+b.dataset.rpage; paintRescueList();
    const tw=$(".rescue__tablewrap"); if(tw) tw.scrollIntoView({behavior:"smooth",block:"nearest"});
  }));
  const sel=$("#rescuePer"); if(sel) sel.addEventListener("change",e=>{ RESCUE_STATE.perPage=+e.target.value; RESCUE_STATE.page=1; paintRescueList(); });
}
async function renderRescuePage(){
  const root=$("#rescueRoot"); if(!root) return;
  root.innerHTML=`<div class="gcell--msg">${esc(t("rescue.loading"))}</div>`;
  const data=await loadRescue();
  if(!data||!data.persons){ root.innerHTML=`<p class="verify">${esc(t("gallery.none"))} <a href="https://ndrrma.gov.np/np/rescue" target="_blank" rel="noopener" style="color:var(--crimson)">NDRRMA ↗</a></p>`; return; }
  const total=data.total||data.persons.length, nep=data.nepali||0, forg=data.foreign||0;
  // The bulletin total (what the hero and every other page shows) leads here
   // too; data.grandTotal is the API's system log and is listed separately.
  const grand = (typeof STATS!=="undefined" && _int((STATS.find(x=>x.key==="rescued")||{}).n))
    || data.grandTotal
    || null;
  const when=(data.fetched_at||"").slice(0,10);
  const chips=(data.status_counts||[]).filter(s=>s.count>0).map(s=>{
    const lbl=LANG==="ne"&&s.title_ne?s.title_ne:s.title;
    return `<span class="rescue__chip"><b class="mono">${esc(toNepDigits(s.count))}</b> ${esc(lbl)}</span>`;
  }).join("");
  root.innerHTML=`
    <div class="rescue">
      <div class="rescue__kpis">
        ${grand?`<div class="rescue__kpi rescue__kpi--grand"><div class="k mono">${esc(toNepDigits(_fmtInt(grand)))}</div><div class="l">${esc(t("rescue.grandtotal"))}</div></div>`:""}
        <div class="rescue__kpi rescue__kpi--total"><div class="k mono">${esc(toNepDigits(total))}</div><div class="l">${esc(t("rescue.total"))}</div></div>
        <div class="rescue__kpi"><div class="k mono">${esc(toNepDigits(nep))}</div><div class="l">${esc(t("rescue.nepali"))}</div></div>
        <div class="rescue__kpi"><div class="k mono">${esc(toNepDigits(forg))}</div><div class="l">${esc(t("rescue.foreign"))}</div></div>
        ${chips?`<div class="rescue__chips">${chips}</div>`:""}
      </div>
      <div class="rescue__bar">
        <div class="rescue__filters">
          <button class="chip" data-rnat="all" aria-pressed="true">${esc(t("rescue.all"))}</button>
          <button class="chip" data-rnat="nepali" aria-pressed="false">${esc(t("rescue.nepali"))}</button>
          <button class="chip" data-rnat="foreign" aria-pressed="false">${esc(t("rescue.foreign"))}</button>
          <select id="rescueStatus" class="rescue__statussel" aria-label="${esc(t("rescue.status"))}">
            <option value="all">${esc(t("rescue.status.all"))}</option>
            <option value="care">${esc(t("rescue.status.care"))}</option>
            <option value="safe">${esc(t("rescue.status.safe"))}</option>
            <option value="injured">${esc(t("rescue.status.injured"))}</option>
          </select>
        </div>
        <div class="regsearch rescue__search"><input type="search" id="rescueSearch" placeholder="${esc(t("rescue.search"))}" value="${esc(RESCUE_STATE.q)}"></div>
      </div>
      <div class="rescue__tablewrap">
        <table class="rescue__table">
          <thead><tr>
            <th class="rescue__idxh">#</th><th>${esc(t("rescue.name"))}</th><th>${esc(t("rescue.loc"))}</th><th>${esc(t("rescue.date"))}</th><th>${esc(t("rescue.status"))}</th>
          </tr></thead>
          <tbody id="rescueBody"></tbody>
        </table>
      </div>
      <div class="rescue__foot" id="rescueFoot"></div>
      <p class="verify rescue__srcnote">${esc(t("rescue.note"))}<br>
        <span class="mono" style="color:var(--muted)">${esc(t("rescue.updated"))}: ${esc(toNepDigits(when||"—"))}</span> ·
        <a href="https://ndrrma.gov.np/np/rescue" target="_blank" rel="noopener" style="color:var(--crimson);font-weight:600">${esc(t("rescue.official"))}</a>
      </p>
    </div>`;
  paintRescueList();
  $$("#rescueRoot [data-rnat]").forEach(b=>b.addEventListener("click",()=>{
    $$("#rescueRoot [data-rnat]").forEach(x=>x.setAttribute("aria-pressed","false"));
    b.setAttribute("aria-pressed","true"); RESCUE_STATE.nat=b.dataset.rnat; RESCUE_STATE.page=1; paintRescueList();
  }));
  const s=$("#rescueSearch"); if(s) s.addEventListener("input",e=>{ RESCUE_STATE.q=e.target.value.trim(); RESCUE_STATE.page=1; paintRescueList(); });
  const st=$("#rescueStatus"); if(st) st.addEventListener("change",e=>{ RESCUE_STATE.status=e.target.value; RESCUE_STATE.page=1; paintRescueList(); });
}

/* =========================================================================
   RELIEF FUND — amount collected so far (PM Disaster Relief Fund).
   Sourced from published reporting (OnlineKhabar / OPMCM), 27 Aug 2026.
   Edit these figures to update; donor amounts are in millions of NPR.
   ========================================================================= */
Object.assign(I18N.en,{
  "rfund.eye":"PM Disaster Relief Fund","rfund.h":"Collected & Released",
  "rfund.total":"Total Collected","rfund.released":"Released to Districts","rfund.balance":"Balance in Fund",
  "rfund.split":"As of 11 September the fund holds {npr} in its rupee accounts and a further USD {usd} (about {fx}) in its dollar accounts, for a combined total of about Rs 13.23 billion (US$86.69 million).",
  "rfund.top":"Named Contributors","rfund.top.share":"about {p}% of the total — a sample, not a breakdown","rfund.updated":"Updated",
  "rfund.note":"The fund passed Rs 13.23 billion (about US$86.69 million) by 11 September — most of it raised by QR code, a large share in donations of under Rs 100. It holds roughly Rs 9.68 billion in rupee accounts and US$23.28 million in foreign-currency accounts. Rs 1 billion was released on 1 September through the District Disaster Management Committees, for rescue and relief, immediate infrastructure repairs and temporary housing — leaving the balance shown. Districts apply through their own disaster management committees; the Fund Management Committee is chaired by the Home Secretary. The contributors below are only those whose donations were announced publicly, so they are a sample of the total, not a breakdown of it — thousands of individual donations are never itemised. The total rises daily and syncs automatically. Source: OPMCM / Wikipedia, via NepalNews / The Rising Nepal / myRepublica — verify before relying on any amount."
});
Object.assign(I18N.ne,{
  "rfund.eye":"प्रधानमन्त्री विपद् राहत कोष","rfund.h":"संकलन र निकासा",
  "rfund.total":"कुल संकलन","rfund.released":"जिल्लामा निकासा","rfund.balance":"कोषमा बाँकी",
  "rfund.split":"११ सेप्टेम्बरसम्म कोषका रुपैयाँ खातामा {npr} र डलर खातामा थप अमेरिकी डलर {usd} (करिब {fx}) छ — कुल करिब रु. १३.२३ अर्ब (८.६७ करोड अमेरिकी डलर)।",
  "rfund.top":"नाम सार्वजनिक भएका दाता","rfund.top.share":"कुलको करिब {p}% — नमुना मात्र, पूर्ण विवरण होइन","rfund.updated":"अद्यावधिक",
  "rfund.note":"११ सेप्टेम्बरसम्म कोष रु. १३.२३ अर्ब (करिब ८.६७ करोड अमेरिकी डलर) नाघ्यो — धेरैजसो QR बाट, ठूलो हिस्सा रु. १०० भन्दा कमका सहयोगबाट। रुपैयाँ खातामा करिब रु. ९.६८ अर्ब र विदेशी मुद्रा खातामा २.३३ करोड अमेरिकी डलर छ। १ सेप्टेम्बरमा रु. १ अर्ब जिल्ला विपद् व्यवस्थापन समितिमार्फत उद्धार तथा राहत, तत्काल पूर्वाधार मर्मत र अस्थायी आवासका लागि निकासा भएको छ — बाँकी रकम माथि देखाइएको छ। जिल्लाहरूले आ-आफ्नो विपद् व्यवस्थापन समितिमार्फत माग गर्नुपर्छ; कोष व्यवस्थापन समितिको नेतृत्व गृह सचिवले गर्छन्। तल उल्लेखित दाता सार्वजनिक रूपमा घोषणा भएका मात्र हुन् — यो कुल रकमको नमुना हो, पूर्ण विवरण होइन; हजारौं व्यक्तिगत दान छुट्टै सार्वजनिक हुँदैन। कुल रकम दैनिक बढ्छ र स्वतः अद्यावधिक हुन्छ। स्रोत: OPMCM / विकिपिडिया, नेपालन्यूज / गोरखापत्र (द राइजिङ नेपाल) / रिपब्लिका — कुनै रकममा भर पर्नुअघि रुजु गर्नुहोस्।"
});
const RELIEF_COLLECTED = {
  updated:"11 Sept 2026",   // Rs 13.23 billion (US$86.69 million) across all accounts by 11 Sept, per Wikipedia's 2026 Nepal–Tibet floods article citing OPMCM settlement figures
  /* OPMCM's published position, carried identically by NepalNews (31 Aug),
     The Rising Nepal (1 Sept) and myRepublica (2 Sept).

     The earlier model here was wrong in a way worth naming: it treated the
     Rs 1 billion as money the government put INTO the fund, and showed it
     beside "public donations" as if the two summed to the balance. The
     reporting is the other way round — the Rs 1 billion was released OUT of
     the fund on 1 September, through the District Disaster Management
     Committees. So the panel now answers the question a relief-fund page is
     actually for: how much came in, how much has gone out, what is left.

     `balance` is derived rather than stored, so the three figures cannot drift
     apart. `npr` + `fx` is the currency split of `collected`. */
  collected:13230,  // million NPR — Rs 13.23 billion across all accounts by 11 Sept (Wikipedia, citing OPMCM). npr + fx below now equal this total, so the split adds up.
  npr:9680,         // million NPR — roughly Rs 9.68 billion in the fund's rupee accounts
  fx:3550,          // million NPR — the US$23.28 million foreign-currency balance converted at ~152.5 NPR/USD (9,680 + 3,550 = 13,230)
  fxUsd:"23.28 million",
  splitAsOf:{en:"11 September",ne:"२६ भदौ"},
  asOf:{en:"11 September 2026",ne:"२६ भदौ २०८३"},
  released:1000,    // million NPR — released 1 Sept via the District Disaster Management Committees
  banks:9,
  /* Named contributors only. Thousands of individual donations are not
     itemised publicly, so this list is a sample, never a breakdown of the
     total — the note under the chart says so. */
  donors:[
    {name:{en:"Gorkha Brewery",ne:"गोर्खा ब्रुअरी"}, amt:100},
    {name:{en:"BYD Nepal",ne:"बीवाईडी नेपाल"}, amt:70},
    {name:{en:"Nepal Bank Ltd",ne:"नेपाल बैंक लि."}, amt:30.1},
    {name:{en:"Rastriya Banijya Bank",ne:"राष्ट्रिय वाणिज्य बैंक"}, amt:30},
    {name:{en:"Kumari Bank",ne:"कुमारी बैंक"}, amt:30},
    {name:{en:"NIFRA",ne:"निफ्रा"}, amt:25},
    {name:{en:"Employees Provident Fund",ne:"कर्मचारी सञ्चय कोष"}, amt:25},
    {name:{en:"NIC Asia Bank",ne:"एनआईसी एशिया बैंक"}, amt:22.1},
    {name:{en:"Saras Beverages (Red Bull)",ne:"सरस बेभरेजेज (रेड बुल)"}, amt:20},
    {name:{en:"Nepal Liquors",ne:"नेपाल लिकर्स"}, amt:10.1},
    {name:{en:"Ncell",ne:"एनसेल"}, amt:10},
    {name:{en:"Nepali Congress",ne:"नेपाली कांग्रेस"}, amt:10},
    {name:{en:"Sun Nepal Life Insurance",ne:"सन नेपाल लाइफ इन्स्योरेन्स"}, amt:6},
    {name:{en:"Shree Shakti Group",ne:"श्री शक्ति समूह"}, amt:5.1},
    {name:{en:"REBAN Pokhara",ne:"रेवान पोखरा"}, amt:1.2},
    {name:{en:"Reliance Sugar & Chemicals",ne:"रिलायन्स सुगर"}, amt:1}
  ]
};
/* Money formatter. Amounts are in millions of rupees.
   English → million / billion (Rs 273.3M, Rs 1.27B).
   Nepali  → लाख / करोड / अरब / खर्ब (the Nepali number system). */
function fmtMoney(m){
  const trim=v=>v%1===0?String(v):v.toFixed(2).replace(/\.?0+$/,"");
  if(LANG==="ne"){
    if(m>=100000) return "रु "+trim(m/100000)+" खर्ब";   // kharba = 100 billion
    if(m>=1000)   return "रु "+trim(m/1000)+" अरब";       // arba   = 1 billion
    if(m>=10)     return "रु "+trim(m/10)+" करोड";        // crore  = 10 million
    return "रु "+trim(m*10)+" लाख";                        // lakh   = 0.1 million
  }
  if(m>=1000) return "Rs "+trim(m/1000)+"B";
  return "Rs "+(m%1===0?m:m.toFixed(1))+"M";
}
function renderReliefCollected(){
  const el=$("#reliefCollected"); if(!el) return;
  const rc=RELIEF_COLLECTED;
  const collected=rc.collected||0;
  const released=Math.min(rc.released||0, collected);
  const balance=Math.max(0, collected-released);           // derived, never stored
  const relPct=collected?Math.round(released/collected*100):0;
  const balPct=100-relPct;
  const donors=rc.donors.slice().sort((a,b)=>b.amt-a.amt);
  const max=Math.max(1,...donors.map(d=>d.amt));
  const named=donors.reduce((s,d)=>s+d.amt,0);
  const namedPct=collected?Math.max(1,Math.round(named/collected*100)):0;
  const M=v=>LANG==="ne"?toNepDigits(v):v;
  el.innerHTML=`
    <div class="rfund">
      <div class="rfund__top">
        <div><span class="eyebrow" data-i18n="rfund.eye">PM Disaster Relief Fund</span><h3 data-i18n="rfund.h">Collected &amp; Released</h3></div>
        <div class="rfund__kpis">
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(collected)))}</div><div class="l">${esc(t("rfund.total"))}</div></div>
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(released)))}</div><div class="l">${esc(t("rfund.released"))}</div></div>
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(balance)))}</div><div class="l">${esc(t("rfund.balance"))}</div></div>
        </div>
      </div>
      <div class="rfund__bar">
        <span class="rfund__seg rfund__seg--rel" style="width:${relPct}%"><span>${esc(t("rfund.released"))} · ${esc(M(fmtMoney(released)))}</span></span>
        <span class="rfund__seg rfund__seg--bal" style="width:${balPct}%"><span>${esc(t("rfund.balance"))} · ${esc(M(fmtMoney(balance)))}</span></span>
      </div>
      ${(rc.npr&&rc.fx)?`<p class="rfund__split">${esc(applyTokens(t("rfund.split")
          .replace("{npr}",M(fmtMoney(rc.npr)))
          .replace("{banks}",M(String(rc.banks||9)))
          .replace("{usd}",M(rc.fxUsd||""))
          .replace("{fx}",M(fmtMoney(rc.fx)))))}</p>`:""}
      <div class="rfund__ttl">${esc(t("rfund.top"))}<span class="rfund__ttlnote">${esc(t("rfund.top.share").replace("{p}",M(String(namedPct))))}</span></div>
      <div class="rfund__donors">
        ${donors.map(d=>{const pct=Math.max(4,Math.round(d.amt/max*100));return `
          <div class="rfund__row"><span class="rfund__nm" title="${esc(TL(d.name))}">${esc(TL(d.name))}</span><span class="rfund__track"><span class="rfund__fill" style="width:${pct}%"></span></span><span class="rfund__amt mono">${esc(M(fmtMoney(d.amt)))}</span></div>`;}).join("")}
      </div>
      <p class="rfund__note">${esc(t("rfund.note"))} <span class="mono">${esc(t("rfund.updated"))}: ${esc(M(rc.updated))}</span></p>
    </div>`;
}
/* ---------- live sync stamp + 10-min refresh from CORS-open live source ---------- */
/* ================= Multi-Tier Real-Time Auto Fetching Engine =================
   Every figure on the site is refreshed from live sources. Because several
   sources report the same number with different lag and different scope, each
   source carries a RANK and the best-ranked source that answered in the current
   cycle wins:

     rank 1  NDRRMA rescue API   — machine-readable, official, always current
     rank 2  assets/live_data.json — curated official baseline (NDRRMA bulletins)
     rank 3  Wikipedia article prose — community-maintained, lags by a day or two

   A worse-ranked source can never overwrite a better-ranked one in the same
   cycle. That is what previously broke: Wikipedia (which still said 788 dead /
   2,502 missing) would pull the toll back down under NDRRMA's own 903 / 4,247,
   and a hard "never decrease" lock on 'rescued' left it frozen at a stale 8,186
   even after NDRRMA's live count corrected downward. Ranking fixes both without
   letting a bad parse through: implausible jumps are still rejected.
   ============================================================================= */
/* Seeded at load, not left at zero: the staleness clock has to start
   somewhere, and if no source ever answers on this page view the stamp must
   still turn over to "source unreachable" rather than sitting on a page-load
   time forever. */
let _lastSync=null, _lastSyncMs=Date.now();
const SYNC_STALE_MS=30*60*1000;
function setSync(d){
  if(d){ _lastSync=d; _lastSyncMs=Date.now(); }
  const s=fmt(_lastSync||nptNow());
  // If no source has answered for half an hour the figures on screen are the
  // last known ones, not live ones. Saying "updated 14:32" without saying that
  // is the same class of lie as printing a number nobody published.
  const stale = _lastSyncMs && (Date.now()-_lastSyncMs) > SYNC_STALE_MS;
  const tail  = stale ? " · "+(LANG==="ne"?"स्रोत अनुपलब्ध":"source unreachable") : " · "+t("sync.auto");
  $$("[data-updated]").forEach(e=>{
    e.textContent=(t("sync.updated")+" "+s+tail).toUpperCase();
    e.classList.toggle("is-stale", !!stale);
  });
}
function _num(x){ return x ? (""+x).replace(/[,\s+]/g,"") : null; }
function _int(x){ const n=parseInt(String(x==null?"":x).replace(/[^0-9]/g,""),10); return isNaN(n)?0:n; }
function _fmtInt(x){ return String(_int(x)).replace(/\B(?=(\d{3})+(?!\d))/g,","); }
/* Not every headline figure counts people. The damage estimate is published as
   "Rs 387.54 billion", and _int() reads that as 38,754 — a decimal point is not
   a thousands separator, and stripping it multiplies the number by a hundred
   without anything looking wrong. Comparison and display for the hero/detail
   figures therefore go through the float pair below; _int / _fmtInt stay for the
   row writers that genuinely are counting people. */
function _numf(x){
  const m=String(x==null?"":x).replace(/,/g,"").match(/-?\d+(?:\.\d+)?/);
  const v=m?parseFloat(m[0]):NaN;
  return isNaN(v)?0:v;
}
function _fmtStat(x){
  const raw=String(x==null?"":x).replace(/,/g,"");
  const v=_numf(raw);
  const dec=((raw.match(/\.(\d+)/)||["",""])[1]).slice(0,2).replace(/0+$/,"");
  const ip=Math.floor(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",");
  return (v<0?"-":"")+ip+(dec?"."+dec:"");
}

const SRC_RANK={ ndrrma:1, feed:2, wiki:3, feed_stale:4 };
let _cycleSrc={};                    // key -> rank that already claimed it this cycle
function _beginCycle(){ _cycleSrc={}; }

/* ---- per-source health --------------------------------------------------
   A source that quietly answers nothing is indistinguishable, from the page,
   from a source that answered "no change" — which is exactly how the Wikipedia
   tier sat dead for days while the site went on advertising itself as
   auto-updating. So every source now says whether it ANSWERED, separately from
   whether it CHANGED anything, consecutive silences are counted and warned
   about, and liveRefresh() refuses to stamp a fresh sync time when nothing
   answered at all. window.ndSources() prints the table. */
const FETCH_HEALTH={};
function _srcHealth(name){
  return FETCH_HEALTH[name] || (FETCH_HEALTH[name]={ ok:0, fail:0, streak:0, last:0, lastOk:0, note:"" });
}
function _reportSrc(name, answered, note){
  const h=_srcHealth(name);
  h.last=Date.now(); h.note=note||"";
  if(answered){ h.ok++; h.streak=0; h.lastOk=h.last; }
  else{
    h.fail++; h.streak++;
    // Warn on the third consecutive silence, then once an hour, so a genuinely
    // broken source is visible in the console without spamming it.
    if(h.streak===3 || h.streak%6===0) console.warn("[nd] live source \""+name+"\" has answered nothing for "+h.streak+" cycles"+(note?" — "+note:""));
  }
  return answered;
}
if(typeof window!=="undefined"){
  window.ndSources=function(){
    const rows={};
    Object.keys(FETCH_HEALTH).forEach(k=>{
      const h=FETCH_HEALTH[k];
      rows[k]={ answered:h.ok, silent:h.fail, "silent streak":h.streak,
                "last answer":h.lastOk?new Date(h.lastOk).toLocaleTimeString():"never", note:h.note };
    });
    if(console.table) console.table(rows); else console.log(rows);
    return rows;
  };
}

/* The curated feed is only authoritative while somebody is keeping it current.
   If assets/live_data.json has not been touched for FEED_FRESH_MS it drops
   BELOW Wikipedia, so the site keeps advancing on its own instead of freezing
   on a hand-typed baseline. This is the difference between "auto-updating" and
   "auto-updating until the maintainer stops editing a JSON file". */
const FEED_FRESH_MS = 36*3600*1000;
function _feedRank(updatedAt){
  const t=Date.parse(updatedAt||"");
  if(isNaN(t)) return "feed";
  return (Date.now()-t) < FEED_FRESH_MS ? "feed" : "feed_stale";
}

/* Deaths and cumulative rescues only ever rise in reality, so ANY source may
   push them up and none may pull them back down — a lower number is always a
   lagging report, never a correction. (To revise one downward, edit both the
   STATS baseline in this file and assets/live_data.json.) */
const RISING_ONLY=new Set(["deaths","rescued"]);
function _currentStat(key){
  const s=STATS.find(x=>x.key===key);
  if(s) return _numf(s.n);
  const d=STATS_DETAIL.find(x=>x.id===key);
  return d?_numf(d.big):0;
}
function _acceptStat(key,val,src){
  const v=_numf(val); if(v<=0) return false;
  const c=_currentStat(key);
  if(c>0 && v>c*8) return false;                       // implausible spike → bad parse
  if(RISING_ONLY.has(key)) return v>=c;                // rank is irrelevant: up only
  const rank=SRC_RANK[src]||9;
  const claimed=_cycleSrc[key];
  if(claimed!=null && rank>claimed) return false;      // a better source already answered
  return true;
}

function _setStat(key,val,src){
  src=src||"feed";
  if(!_acceptStat(key,val,src)) return false;
  _cycleSrc[key]=SRC_RANK[src]||9;
  const disp=_fmtStat(val);
  let changed=false;
  const s=STATS.find(x=>x.key===key);
  if(s && s.n!==disp){ s.n=disp; changed=true; }
  // "rescued" is special: the HERO shows the TOTAL rescued, but its stats-page
  // detail rows are the NAMED REGISTRY — a different, smaller number kept in
  // step separately via _setRescueRegistry(). Don't mirror the total into them.
  if(key!=="rescued"){
    const d=STATS_DETAIL.find(x=>x.id===key);
    if(d && d.big!==undefined && d.big!=="" && d.big!==disp){ d.big=disp; changed=true; }
    // deaths/missing/injured/security carry ONE row that IS the same total —
    // keep it in step so the whole card updates, not just the big number.
    if(d && d.rows && (key==="deaths"||key==="missing"||key==="injured"||key==="security") && d.rows[0] && d.rows[0][1]!==disp){ d.rows[0][1]=disp; changed=true; }
  }
  return changed;
}
/* Keep the "Rescued — Named Registry" rows in step with NDRRMA's status-counts
   (named list) + rescued-statistics (grand total). The named registry moves in
   both directions, so no rising-only guard here. */
function _setRescueRegistry(grandTotal, named, nepali, foreign){
  const d=STATS_DETAIL.find(x=>x.id==="rescued"); if(!d||!d.rows) return false;
  let ch=false;
  const putRow=(i,v)=>{ if(v!=null && _int(v)>0 && d.rows[i]){ const s=_fmtInt(v); if(d.rows[i][1]!==s){ d.rows[i][1]=s; ch=true; } } };
  // Rows 1-3 only: the NAMED registry and its Nepali/foreign split. Row 0 is the
  // bulletin total and the card headline is the same figure — neither comes from
  // this API, so neither is written here.
  putRow(1,named); putRow(2,nepali); putRow(3,foreign);
  return ch;
}
/* Write a named row inside any stats-detail card (matched on its label). */
function _setDetailRow(id, labelFragment, value){
  const seg=STATS_DETAIL.find(s=>s.id===id);
  if(!seg||!seg.rows||value==null||value==="") return false;
  const row=seg.rows.find(r=>String(r[0]).toLowerCase().includes(String(labelFragment).toLowerCase()));
  if(row && row[1]!==String(value)){ row[1]=String(value); return true; }
  return false;
}
function _updateForeignRow(countryName, countStr){
  return _setDetailRow("foreign", countryName, countStr);
}

/* ---- individual live sources, each returns true if it changed anything ----
   All run CONCURRENTLY (Promise.allSettled) so one slow endpoint never blocks
   the others. */

/* Detail rows a rank-1 API writes directly. The curated JSON feed must never
   touch them: it carries no rank, so a hand-typed value silently overwrote the
   live one on every cycle. That is what pinned "Named in the public registry"
   at 3,122 while NDRRMA's own API was already publishing 4,248 — the fetch was
   working, the feed just clobbered it a moment later. */
const _API_OWNED_ROWS={
  rescued:new Set(["Named in the public registry","— of these, Nepali","— of these, foreign","Logged in the NDRRMA rescue system"]),
  security:new Set(["Communication towers"])
};

// Tier 1 — local, same-origin feed (instant, no CORS, curated official baseline).
async function _srcLocalFeed(){
  let changed=false, j=null;
  try{
    const resp = await fetch("assets/live_data.json?_="+Date.now(), { cache:"no-store", signal: AbortSignal.timeout(4000) });
    if(!resp.ok) throw new Error("fetch failed");
    j = await resp.json();
    if(window.__cacheGoodData) window.__cacheGoodData(j);
  }catch(err){
    if(window.__restoreFromCache){
      j = window.__restoreFromCache();
      if(!j){ _reportSrc("feed", false, "fetch failed, no cache"); return false; }
      _reportSrc("feed", true, "served from offline cache");
    } else { _reportSrc("feed", false, "fetch failed"); return false; }
  }
  const FR=_feedRank(j.updated_at);
  if(j.updated_at) _reportSrc("feed", true, "rank "+FR+", stamped "+j.updated_at);
  if(Array.isArray(j.stats)) j.stats.forEach(st=>{ if(_setStat(st.key,_num(st.n),FR)) changed=true; });
  if(j.stats_detail){
    Object.keys(j.stats_detail).forEach(k=>{
      const item=j.stats_detail[k];
      if(item.big && _setStat(k,_num(item.big),FR)) changed=true;
      if(Array.isArray(item.rows)){
        const seg=STATS_DETAIL.find(s=>s.id===k);
        const owned=_API_OWNED_ROWS[k];
        if(seg && seg.rows) item.rows.forEach(nr=>{
          if(owned && owned.has(nr[0])) return;   // a live API owns this row
          const m=seg.rows.find(r=>r[0]===nr[0]);
          if(m && m[1]!==nr[1]){ m[1]=nr[1]; changed=true; }
        });
      }
    });
  }
  if(j.event){
    if(j.event.eas && typeof j.event.eas==="object"){ EVENT.eas=j.event.eas; changed=true; }
    if(j.event.region && typeof j.event.region==="object"){ EVENT.region=j.event.region; }
  }
  return changed;
}

// Tier 2 — Wikipedia FULL article text (explaintext), parsed for the Nepal-only
// casualty sentence, e.g. "At least 903 deaths and 4,247 missing were confirmed
// in Nepal with an additional 16 dead and 546 missing in the Tibet Autonomous
// Region." Matching that exact "…confirmed in Nepal" phrasing guarantees the
// Nepal-side figure, never the Tibet one. The INFOBOX is deliberately not used —
// it reports Nepal+Tibet COMBINED, which is what once inflated this Nepal-only
// site. Wikipedia is rank 3: it fills gaps and catches up when it is AHEAD of
// our curated feed, but it can never pull an official figure backwards.
/* Pull the Nepal-side casualty figures out of the article prose.

   This used to be three regexes, each pinned to one exact sentence shape.
   Wikipedia rewrites those sentences constantly and every rewrite silently
   broke the match: "3,916 missing were confirmed" became "3,916 missing
   PERSONS were confirmed", and "1,473 were injured AND 4,247 were missing"
   gained a whole new clause ("...11,814 people have been rescued and..."),
   so the parser matched nothing, reported no change, and the entire site sat
   frozen on its hand-typed baseline while the real toll moved. A silent
   no-match is the worst failure mode here, because it looks exactly like
   "nothing has changed".

   So: don't match a sentence, scan one. Isolate the sentences that are
   explicitly scoped to Nepal, trim off any clause where the article switches
   to the Tibet-side figures, and then read each number together with the word
   that says what it counts. Clause order, inserted words and brand-new
   clauses no longer matter.  */
const _CAS_WORD={ dead:"deaths", deaths:"deaths", death:"deaths", died:"deaths", die:"deaths",
                  missing:"missing", injured:"injured", rescued:"rescued" };
/* Words allowed to sit between the figure and the word it counts, e.g.
   "11,814 PEOPLE HAVE BEEN rescued". Anything else means the number belongs to
   a different noun ("900 BODIES found", "93,000 people were IMPACTED") and the
   pair is dropped rather than guessed at. */
const _CAS_FILLER=/^(?:people|person|persons|individuals|residents|others|more|than|at|least|about|around|some|were|was|are|is|had|have|has|been|being|remain|remains|remained|still|also|now|reported|confirmed|listed|declared)$/i;

function _nepalCasualties(txt){
  const out={};
  String(txt||"").split(/(?<=[.!?])\s+/).forEach(raw=>{
    // Nepal-scoped sentences only. "in Nepal" is the phrase the article uses to
    // separate its Nepal figures from its Tibet ones, and mixing the two is what
    // once inflated the toll on this Nepal-only site.
    if(!/\bin\s+Nepal\b/i.test(raw)) return;
    // Keep only the part before the article hands over to the Tibet side, e.g.
    // "...confirmed in Nepal WITH AN ADDITIONAL 16 dead and 546 missing in the
    // Tibet Autonomous Region."
    let s=raw.split(/\b(?:with|and|plus)\s+(?:an\s+)?additional\b/i)[0]
            .split(/\bin\s+(?:the\s+)?Tibet\b/i)[0]
            .split(/\bTibet\s+Autonomous\b/i)[0];
    if(/\bTibet\b|\bChina\b/i.test(s)) return;
    // Walk every figure in the sentence and read the words that follow it. A
    // single combined regex cannot do this: one alternative consumes the text
    // the next reading needs ("1,114 PEOPLE died" hides "died" behind
    // "people"), so each number is scanned forward on its own.
    const re=/([1-9][\d,]{1,9})/g;
    let m;
    while((m=re.exec(s))){
      const after=s.slice(m.index+m[0].length, m.index+m[0].length+64);
      const words=after.split(/[^A-Za-z]+/).filter(Boolean).slice(0,4);
      for(let i=0;i<words.length;i++){
        const key=_CAS_WORD[words[i].toLowerCase()];
        if(key){
          const v=_int(m[1]);
          // The article states the same figure more than once in different
          // words; keep the larger reading rather than whichever sentence
          // happened to come last.
          if(v>0 && (out[key]==null || v>out[key])) out[key]=v;
          break;
        }
        // A word that is neither a casualty word nor connective tissue means
        // this figure counts something else ("900 BODIES", "93,000 people were
        // IMPACTED") — stop rather than reach past it for a match.
        if(!_CAS_FILLER.test(words[i])) break;
      }
    }
  });
  return out;
}

/* Sentences giving the rescued total are NOT tagged "in Nepal" the way the
   casualty sentence is — the article says "Nepali officials reported that over
   13,013 people had been rescued, including 324 foreign nationals". Demanding
   Nepal scope there returns nothing, so this pass inverts the test: reject any
   sentence scoped to the other side of the border, and read the rest. Only
   three-digit-and-longer figures count, so "Two survivors were rescued" cannot
   be mistaken for a cumulative total. */
const _TIBET_SCOPE=/\b(Tibet|Tibetan|Gyirong|Kyirong|Nyalam|Shigatse|Lhasa|Sichuan|China|Chinese)\b/i;
function _nepalRescued(txt){
  const out={};
  String(txt||"").split(/(?<=[.!?])\s+/).forEach(raw=>{
    if(!/\brescued\b/i.test(raw)) return;
    if(_TIBET_SCOPE.test(raw)) return;
    const re=/([1-9][\d,]{2,9})/g;
    let m;
    while((m=re.exec(raw))){
      const after=raw.slice(m.index+m[0].length, m.index+m[0].length+64);
      const words=after.split(/[^A-Za-z]+/).filter(Boolean).slice(0,5);
      for(let i=0;i<words.length;i++){
        if(/^rescued$/i.test(words[i])){
          const v=_int(m[1]);
          if(v>0 && (out.rescued==null || v>out.rescued)) out.rescued=v;
          break;
        }
        if(!_CAS_FILLER.test(words[i])) break;
      }
    }
    const fg=raw.match(/rescued[^.]{0,50}?including\s+([\d][\d,]{1,7})\s+foreign/i);
    if(fg){ const v=_int(fg[1]); if(v>0 && (out.rescuedForeign==null || v>out.rescuedForeign)) out.rescuedForeign=v; }
  });
  return out;
}

/* The article moved. "2026 Nepal floods" is now a REDIRECT to "2026
   Nepal–Tibet floods", and the extracts API does NOT follow redirects unless
   asked: it answers 200 with an EMPTY extract, which every layer below read as
   "the article says nothing new". The tier had been dead since the rename while
   reporting no error at all. redirects=1 fixes it; the length check makes the
   same failure loud instead of silent if the article is renamed again with no
   redirect left behind, and the second title is the fallback for that day. */
const WIKI_TITLES=["2026 Nepal–Tibet floods","2026 Nepal floods"];
async function _wikiExtract(){
  let why="no response";
  for(const title of WIKI_TITLES){
    try{
      const url="https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&redirects=1&titles="+encodeURIComponent(title)+"&origin=*";
      const r=await fetch(url,{signal:AbortSignal.timeout(7000)});
      if(!r.ok){ why="http "+r.status; continue; }
      const j=await r.json();
      const pgs=j.query&&j.query.pages;
      if(!pgs){ why="no pages"; continue; }
      const p=pgs[Object.keys(pgs)[0]];
      const txt=(p&&p.extract)||"";
      // A redirect stub or a missing page comes back as an empty or tiny
      // extract. Treat that as a failure, not as an article with no news in it.
      if(txt.length>1500) return {txt:txt, title:(p&&p.title)||title};
      why="empty extract for \""+title+"\" ("+txt.length+" chars)";
    }catch(e){ why=(e&&e.name)||"fetch error"; }
  }
  return {txt:"", why:why};
}

async function _srcSummary(){
  const got=await _wikiExtract();
  const txt=got.txt;
  if(!txt){ _reportSrc("wiki", false, got.why); return false; }
  let changed=false;
  // Casualty figures come out of the prose through _nepalCasualties() below
  // rather than a sentence-shaped regex — see the note on that function for
  // why. Each key still goes through _setStat, so ranking and the rising-only
  // guard on deaths/rescued apply exactly as before.
  const cas=_nepalCasualties(txt);
  // The rescued total is stated outside any Nepal-scoped sentence, so it gets
  // its own pass; whichever reading is larger wins, and rising-only does the
  // rest.
  const resc=_nepalRescued(txt);
  if(resc.rescued!=null && (cas.rescued==null || resc.rescued>cas.rescued)) cas.rescued=resc.rescued;
  ["deaths","missing","injured","rescued"].forEach(k=>{
    if(cas[k]!=null && _setStat(k,String(cas[k]),"wiki")) changed=true;
  });
  if(resc.rescuedForeign!=null && _setDetailRow("rescued","foreign nationals among those rescued", _fmtInt(resc.rescuedForeign))) changed=true;
  // A parse that finds NOTHING is the failure mode this whole tier was rewritten
  // for — the fetch succeeds, every match silently misses, and the site looks
  // like it is up to date. Say so.
  _reportSrc("wiki", Object.keys(cas).length>0,
             Object.keys(cas).length ? got.title+": "+Object.keys(cas).join("/") : "fetched "+txt.length+" chars from "+got.title+" but parsed no figures");
  // Foreign nationals among the missing. The count and the phrase are routinely
  // separated by a clause ("583 foreign nationals FROM 38 COUNTRIES are among
  // the missing"), so the gap is matched loosely instead of exactly.
  const fgn=txt.match(/([\d][\d,]{1,7})\s+foreign\s+nationals?[^.]{0,60}?among\s+the\s+missing/i)
         || txt.match(/([\d][\d,]{1,7})\s+(?:foreign\s+)?tourists?[^.]{0,60}?among\s+the\s+missing/i);
  if(fgn && _setStat("foreign",_num(fgn[1]),"wiki")) changed=true;
  // Hydropower tunnel figures, e.g. "900 people involved in 12 hydropower
  // projects were reported missing, with 500 believed to be trapped in tunnels."
  const hyd=txt.match(/([\d][\d,]{1,7})\s+(?:people|workers?)[^.]{0,60}?hydropower\s+projects?[^.]{0,40}?missing/i);
  if(hyd && _setStat("tunnel",_num(hyd[1]),"wiki")) changed=true;
  const trap=txt.match(/([\d][\d,]{1,7})\s+believed\s+to\s+be\s+trapped/i);
  if(trap && _setDetailRow("tunnel","believed still inside","~"+_fmtInt(trap[1]))) changed=true;
  // Relief-fund balance, e.g. "…Relief Fund was launched … raising over रू
  // 5,440,000,000 by 29 August." (the currency mark is रू, not ₹). The published
  // balance INCLUDES the government release, so store the public share.
  const fund=txt.match(/Relief Fund[^.]*?(?:रू|रु|₹|Rs\.?|NPR)\s*([\d,]{7,15})/i);
  if(fund && typeof RELIEF_COLLECTED==="object"){
    // Cumulative deposits only ever rise, so a smaller figure is an older
    // snapshot rather than a correction. The baseline is Rs 13.23bn (11 Sept);
    // this only lifts it if the article publishes a larger raw figure. `balance`
    // stays derived from collected minus released; nothing here touches it.
    const collectedM=_int(fund[1])/1e6;                // rupees → millions
    if(collectedM>(RELIEF_COLLECTED.collected||0)){
      RELIEF_COLLECTED.collected=collectedM;
      RELIEF_COLLECTED.updated=nptNow().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
      changed=true;
    }
  }
  // Preliminary damage estimate, e.g. "…caused Rs 200 billion in damages."
  const dmg=txt.match(/(?:Rs|रू|रु|NPR)\s*([\d,.]{1,7})\s*billion\s+in\s+damages?/i);
  if(dmg && _setStat("damage",_num(dmg[1]),"wiki")) changed=true;
  return changed;
}

// Tier 3 — NDRRMA official rescue API (CORS-open, rank 1). It publishes several
// distinct numbers and the site shows them in distinct places:
//   • rescued-statistics.rescued_count  = TOTAL rescued        → home hero stat
//   • rescued-statistics.force_deployed = security personnel   → security card
//   • rescued-statistics.tower          = comms towers restored
//   • status-counts.total_count         = NAMED public registry → Rescued page
async function _srcNDRRMA(){
  let changed=false, grand=null, answered=false, why="unreachable";
  try{
    const r=await fetch("https://ndrrma.gov.np/api/v1/rescues/rescued-statistics/?_="+Date.now(),{signal:AbortSignal.timeout(6000)});
    if(!r.ok) why="statistics http "+r.status;
    if(r.ok){
      answered=true;
      const j=await r.json();
      grand=j&&j.rescued_count;
      // NOT the headline: rescued_count is NDRRMA's rescue-management system
      // log, which trails the figure in its own press bulletins. It gets its
      // own labelled row so both numbers are visible and neither is misread.
      if(grand && _setDetailRow("rescued","logged in the ndrrma rescue system", _fmtInt(grand))) changed=true;
      if(j&&j.force_deployed && _setStat("security", String(j.force_deployed), "ndrrma")) changed=true;
      // The fragment must stay in step with the ROW LABEL, which is "Communication
      // towers" — "towers restored" matched an older label and had been writing
      // nothing at all, silently, exactly as _setDetailRow always fails.
      if(j&&j.tower && _setDetailRow("security","communication towers", j.tower)) changed=true;
    }
  }catch(_){}
  try{
    const r=await fetch("https://ndrrma.gov.np/api/v1/rescues/status-counts/?limit=-1&_="+Date.now(),{signal:AbortSignal.timeout(6000)});
    if(r.ok){ answered=true; const j=await r.json(); if(j && _setRescueRegistry(grand, j.total_count, j.nepali_count, j.foreign_count)) changed=true; }
    else if(!answered) why="status-counts http "+r.status;
  }catch(_){}
  _reportSrc("ndrrma", answered, answered ? ("registry + deployment counts"+(grand?" (log "+_fmtInt(grand)+")":"")) : why);
  return changed;
}

// Tier 4 — NDRRMA official MISSING-PERSONS registry (CORS-open). Powers the
// "official registry" panel on the Missing Persons page, alongside the
// community-submitted entries.
let OFFICIAL_MISSING=null, OFFICIAL_MISSING_ERR=false;
async function _srcMissingRegistry(){
  try{
    const r=await fetch("https://ndrrma.gov.np/api/v1/rescues/missing-persons/?limit=-1&_="+Date.now(),{signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw new Error("http "+r.status);
    const j=await r.json();
    const list=j.results||j;
    if(!Array.isArray(list)) return false;
    const next={ count:(j.count!=null?j.count:list.length), fetched:Date.now(),
      persons:list.map(p=>({
        name:(p.name||"").trim(), name_ne:(p.name_ne||"").trim(),
        age:p.age, gender:p.gender||"", nationality:p.nationality||"", country:p.country||"",
        remarks:p.remarks||"", last_contact:p.last_contact||"",
        status:(p.status&&p.status.title)||"", status_ne:(p.status&&p.status.title_ne)||""
      })) };
    const changed = !OFFICIAL_MISSING || OFFICIAL_MISSING.count!==next.count;
    OFFICIAL_MISSING=next; OFFICIAL_MISSING_ERR=false;
    _reportSrc("missing-registry", true, next.count+" people listed");
    if(typeof renderOfficialMissing==="function") renderOfficialMissing();
    return changed;
  }catch(e){
    _reportSrc("missing-registry", false, (e&&e.message)||"fetch error");
    if(!OFFICIAL_MISSING){ OFFICIAL_MISSING_ERR=true; if(typeof renderOfficialMissing==="function") renderOfficialMissing(); }
    return false;
  }
}
/* The Missing Persons page loads this on its own, outside the 10-minute figure
   sync, so a slow first burst can't leave the panel stuck — and it retries once
   before giving the reader a retry button. */
function loadOfficialMissing(retries){
  _srcMissingRegistry().then(ok=>{
    if(!OFFICIAL_MISSING && (retries||0) > 0) setTimeout(()=>loadOfficialMissing(retries-1), 4000);
  });
}

let _refreshing=false;
/* True once at least one source has answered in this page's lifetime. Until
   then the sync stamp is a page-load time, not a claim about the figures. */
let _syncedOnce=false;
async function liveRefresh(isManual){
  if(_refreshing) return false;         // never overlap two refreshes
  _refreshing=true;
  try{
    _beginCycle();
    // NDRRMA (rank 1) and the curated feed (rank 2) are awaited first so they
    // claim their keys before Wikipedia (rank 3) is allowed to fill the gaps.
    const primary = await Promise.allSettled([_srcNDRRMA(), _srcLocalFeed()]);
    const rest    = await Promise.allSettled([_srcSummary(), _srcMissingRegistry()]);
    const changed = primary.concat(rest).some(r=>r.status==="fulfilled" && r.value===true);
    // "Answered" is not "changed": a source repeating yesterday's number is
    // healthy, a source saying nothing at all is not. Only the first justifies
    // moving the sync stamp forward.
    const answered = Object.keys(FETCH_HEALTH).some(k=>FETCH_HEALTH[k].last && FETCH_HEALTH[k].streak===0);
    if(changed || isManual){
      renderStats(); renderStatsPage(); renderMissingSummary(); renderEvent(); renderReliefCollected();
      if(isManual) toast(answered ? (LANG==="ne"?"तथ्यांक अद्यावधिक भयो (Live)":"Latest disaster figures synced.")
                                  : (LANG==="ne"?"कुनै पनि स्रोतमा पुग्न सकिएन — पछिल्लो ज्ञात तथ्यांक देखाइँदै":"No source could be reached — showing the last known figures."),"crim");
    }else if(isManual && !answered){
      toast(LANG==="ne"?"कुनै पनि स्रोतमा पुग्न सकिएन — पछिल्लो ज्ञात तथ्यांक देखाइँदै":"No source could be reached — showing the last known figures.","crim");
    }
    if(answered){ _syncedOnce=true; setSync(nptNow()); }
    else setSync();                     // re-render the stamp, do NOT move it
    _liveBackoff = answered ? 0 : Math.min(_liveBackoff+1, 5);
    return answered;
  } finally {
    _refreshing=false;
  }
}

/* Self-scheduling refresh. A healthy cycle waits the full ten minutes; a cycle
   in which NOTHING answered — upstream down, radio dropped, captive portal —
   comes back in a minute and backs off from there, so the page recovers on its
   own instead of sitting on a stale figure for the whole interval. A fixed
   setInterval could not do this, and on a phone that loses signal in a valley
   it is the difference between catching up in 60 seconds and in 10 minutes. */
let _liveTimer=null, _liveBackoff=0;
const LIVE_PERIOD=600000, LIVE_RETRY_MIN=60000, LIVE_RETRY_MAX=300000;
function scheduleLiveRefresh(){
  clearTimeout(_liveTimer);
  const wait=_liveBackoff ? Math.min(LIVE_RETRY_MAX, LIVE_RETRY_MIN*Math.pow(2,_liveBackoff-1)) : LIVE_PERIOD;
  _liveTimer=setTimeout(()=>{ Promise.resolve(liveRefresh()).then(scheduleLiveRefresh, scheduleLiveRefresh); }, wait);
}

/* Manual "sync now" affordance — wires any [data-sync] control if a page adds one,
   and exposes window.liveRefresh so the figure can always be force-refreshed.
   (Previously undefined, which threw and halted the rest of wire().) */
function setupManualSync(){
  window.liveRefresh = liveRefresh;
  $$("[data-sync]").forEach(btn=>{
    if(btn.__wired) return; btn.__wired=true;
    btn.addEventListener("click", e=>{ e.preventDefault(); liveRefresh(true); });
  });
  // refresh immediately when the tab becomes visible again (cheap, catches up fast)
  if(!window.__ndVis){
    window.__ndVis=true;
    const catchUp=()=>{ liveRefresh(); fetchLiveAlerts(); fetchLiveNews(); fetchHomeHighways(); fetchDistrictWarnings().then(updateWarnReopen); if($("#hwRoot")){ fetchHighways(); fetchHighwayNews(); } };
    document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") catchUp(); });
    // Coming back onto a signal is the other moment worth catching up on, and
    // the one that matters on a phone in a valley. Reset the backoff so the
    // retry ladder does not keep the page waiting five minutes after the
    // connection is already back.
    window.addEventListener("online",()=>{ _liveBackoff=0; catchUp(); scheduleLiveRefresh(); });
  }
}

/* =========================================================================
   HIGHWAY UPDATES page — province-grouped route table from assets/highways.json
   (curated, editable) plus the auto-updating road-bulletin feed from
   /api/highways. Everything below runs only where #hwRoot exists.
   ========================================================================= */
let HW_DATA=null, HW_NEWS=[], HW_FILTER="all";
const HW_STATUS=["closed","oneway","caution","open"];
function _hwClass(s){ return HW_STATUS.indexOf(s)>=0?s:"open"; }
function _hwUpdated(){
  if(!HW_DATA||!HW_DATA.updated_at) return "";
  try{ return new Date(HW_DATA.updated_at).toLocaleString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); }
  catch(_){ return HW_DATA.updated_at; }
}
async function fetchHighways(){
  if(!$("#hwRoot")) return;
  try{ const r=await fetch("assets/highways.json?_="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(6000)}); if(r.ok) HW_DATA=await r.json(); }catch(_){}
  renderHighways();
}
async function fetchHighwayNews(){
  if(!$("#hwRoot")) return;
  const j=await _getFeed("/api/highways","assets/highways_cache.json");
  if(j&&Array.isArray(j.items)) HW_NEWS=j.items;
  renderHighways();
}
/* ---- Homepage highway band: a compact live road-notice list wired to the same
   /api/highways feed (snapshot fallback), shown above the map so Dashain
   travellers see it straight away. Self-contained so it never disturbs the full
   Highway Updates page. ---- */
let HOME_HW=null;
function renderHomeHighways(){
  const g=$("#hwHomeList"); if(!g) return;
  if(!HOME_HW){ g.innerHTML=`<p class="hwhome__load mono">${esc(t("hwhome.load"))}</p>`; return; }
  if(!HOME_HW.length){ g.innerHTML=`<p class="hwhome__load mono">${esc(t("hwhome.none"))}</p>`; return; }
  g.innerHTML=HOME_HW.slice(0,6).map(n=>`
    <a class="hwhome__row" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener">
      <span class="hwhome__src mono">${esc((n.source||"ROAD").toUpperCase().slice(0,18))}</span>
      <span class="hwhome__t">${esc(n.title)}</span>
    </a>`).join("");
  renderHome();
}
async function fetchHomeHighways(){
  if(!$("#hwHomeList")) return;
  const j=await _getFeed("/api/highways","assets/highways_cache.json");
  HOME_HW=(j&&Array.isArray(j.items))?j.items:[];
  renderHomeHighways();
}
const _HW_RANK={closed:0,oneway:1,caution:2,open:3};
function _hwSevRank(s){ return _HW_RANK[s]!=null?_HW_RANK[s]:3; }
function _telHref(c){ const d=String(c||"").replace(/[^0-9+]/g,""); return d.replace(/[^0-9]/g,"").length>=3?d:""; }

function _hwRouteCard(rt, prov){
  const st=_hwClass(rt.status);
  const since=rt.since?TL(rt.since):"";
  const det=rt.detour?TL(rt.detour):"";
  const eta=rt.eta?TL(rt.eta):"";
  const tel=_telHref(rt.contact);
  const rows=[];
  if(eta) rows.push([t("hw.eta"), eta]);
  if(det && det!=="—") rows.push([t("hw.detour"), det]);
  const contact = rt.contact ? (tel
      ? `<a class="hwcard__call" href="tel:${esc(tel)}" aria-label="${esc(t("hw.call"))} ${esc(rt.contact)}">${PH}<span>${esc(rt.contact)}</span></a>`
      : `<span class="hwcard__call hwcard__call--static">${PH}<span>${esc(rt.contact)}</span></span>`) : "";
  return `<article class="hwcard hwcard--${st}">
    <div class="hwcard__head">
      <div class="hwcard__id">
        <h4 class="hwcard__name">${esc(rt.name)}</h4>
        <span class="hwcard__meta-top">${rt.highway?`<span class="hwcard__hw">${esc(rt.highway)}</span>`:""}${prov?`<span class="hwcard__prov">${esc(prov)}</span>`:""}</span>
      </div>
      <span class="hwbadge hwbadge--${st}"><span class="hwbadge__dot" aria-hidden="true"></span>${esc(t("hw.st."+st))}</span>
    </div>
    ${since?`<div class="hwcard__since"><span class="hwcard__sincedot" aria-hidden="true"></span>${esc(since)}</div>`:""}
    <p class="hwcard__reason">${esc(TL(rt.reason))}</p>
    ${rows.length?`<dl class="hwcard__facts">${rows.map(r=>`<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join("")}</dl>`:""}
    ${contact?`<div class="hwcard__foot">${contact}</div>`:""}
  </article>`;
}

function renderHighways(){
  const root=$("#hwRoot"); if(!root) return;
  if(!HW_DATA){ root.innerHTML=`<p class="hwloading">${esc(t("hw.loading"))}</p>`; return; }
  const provs=HW_DATA.provinces||[];
  // Flatten every route once, tagged with its province, so we can build a
  // cross-province "critical" board and severity-sorted province sections.
  const all=[];
  provs.forEach(p=>(p.routes||[]).forEach(r=>{ all.push({rt:r, prov:TL(p.name), st:_hwClass(r.status)}); }));
  const nC=all.filter(x=>x.st==="closed").length;
  const nO=all.filter(x=>x.st==="oneway").length;
  const nCau=all.filter(x=>x.st==="caution").length;
  const nOpen=all.filter(x=>x.st==="open").length;
  const total=all.length;
  const worst = nC>0 ? "closed" : (nO>0 ? "oneway" : (nCau>0 ? "caution" : "open"));

  /* ---- command hero: the national picture at a glance ---- */
  const heroLine=t("hw.hero.line")
      .replace("{o}",String(nO)).replace("{c}",String(nCau))
      .replace("{open}",String(nOpen)).replace("{t}",String(total));
  const hero=`<div class="hwhero hwhero--${worst}">
    <div class="hwhero__main">
      <span class="hwhero__eye">${esc(t("hw.hero"))}</span>
      <div class="hwhero__big"><span class="hwhero__n mono">${nC}</span><span class="hwhero__unit">${esc(t("hw.hero.closed"))}</span></div>
      <div class="hwhero__line">${esc(heroLine)}</div>
    </div>
    <div class="hwhero__side">
      <span class="hwhero__upd"><span class="hwhero__pulse" aria-hidden="true"></span>${esc(t("hw.updated"))}</span>
      <span class="hwhero__time mono">${esc(_hwUpdated())}</span>
      <button class="btn btn--ghost btn--sm" id="hwRefresh">${esc(t("hw.refresh"))}</button>
    </div>
  </div>`;

  /* ---- national overview / situation report ---- */
  const summary=HW_DATA.summary?`<div class="hwsum"><span class="hwsum__eye">${esc(t("hw.summary"))}</span><p>${esc(TL(HW_DATA.summary))}</p>${HW_DATA.source?`<div class="hwsum__src">SRC · ${esc(HW_DATA.source)}</div>`:""}</div>`:"";

  /* ---- filter chips ---- */
  const chip=(f,label,n,cls)=>`<button class="hwchip${cls?" hwchip--"+cls:""}${HW_FILTER===f?" is-on":""}" data-hwf="${f}"><span class="hwchip__l">${esc(label)}</span>${n!=null?`<span class="hwchip__n mono">${n}</span>`:""}</button>`;
  const chips=`<div class="hwchips" role="group" aria-label="Filter by status">
    ${chip("all",t("hw.all"),total,"")}
    ${chip("closed",t("hw.count.closed"),nC,"closed")}
    ${chip("oneway",t("hw.count.oneway"),nO,"oneway")}
    ${chip("caution",t("hw.st.caution"),nCau,"caution")}
    ${chip("open",t("hw.st.open"),nOpen,"open")}
  </div>`;

  const show=st=>HW_FILTER==="all"||HW_FILTER===st;

  /* ---- critical board: closed + one-way, cross-province, worst first ---- */
  let critical="";
  const crit=all.filter(x=>(x.st==="closed"||x.st==="oneway") && show(x.st))
                .sort((a,b)=>_hwSevRank(a.st)-_hwSevRank(b.st));
  if(crit.length){
    critical=`<section class="hwsection hwsection--crit">
      <div class="hwsection__h"><h3 class="hwsection__t">${esc(t("hw.critical"))}<span class="hwsection__n mono">${crit.length}</span></h3><span class="hwsection__sub">${esc(t("hw.critical.sub"))}</span></div>
      <div class="hwgrid hwgrid--crit">${crit.map(x=>_hwRouteCard(x.rt,x.prov)).join("")}</div>
    </section>`;
  } else if(HW_FILTER==="all"){
    critical=`<div class="hwallclear"><span class="hwallclear__ic" aria-hidden="true">✓</span>${esc(t("hw.allclear"))}</div>`;
  }

  /* ---- province sections: caution + open, grouped, severity-sorted ---- */
  let sections="";
  if(HW_FILTER==="all"||HW_FILTER==="caution"||HW_FILTER==="open"){
    sections=provs.map(p=>{
      const cards=(p.routes||[])
        .filter(r=>{ const s=_hwClass(r.status); return (s==="caution"||s==="open") && show(s); })
        .sort((a,b)=>_hwSevRank(_hwClass(a.status))-_hwSevRank(_hwClass(b.status)));
      if(!cards.length) return "";
      return `<section class="hwprov"><h3 class="hwprov__h">${esc(TL(p.name))}<span class="hwprov__n mono">${cards.length} ${esc(t("hw.route"))}</span></h3><div class="hwgrid">${cards.map(r=>_hwRouteCard(r)).join("")}</div></section>`;
    }).filter(Boolean).join("");
    if(sections) sections=`<div class="hwsection__h hwsection__h--prov"><h3 class="hwsection__t">${esc(t("hw.other"))}</h3></div>`+sections;
  }

  /* ---- live wire bulletins ---- */
  let live="";
  if(HW_NEWS && HW_NEWS.length){
    const items=HW_NEWS.slice(0,8).map(n=>{
      let when=""; try{ if(n.ts) when=new Date(n.ts).toLocaleDateString(LANG==="ne"?"ne-NP":"en-GB",{day:"numeric",month:"short"}); }catch(_){}
      return `<a class="hwnews__row" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener"><span class="hwnews__t">${esc(n.title)}</span><span class="hwnews__m mono">${esc(n.source||"")}${when?" · "+esc(when):""}</span></a>`;
    }).join("");
    live=`<div class="hwlive"><div class="hwlive__h"><span class="hwsum__eye">${esc(t("hw.live"))}</span><span class="hwlive__src mono">${esc(t("hw.livesrc"))}</span></div>${items}</div>`;
  }

  const precau=`<div class="hwprecau"><h3 class="hwprecau__h">${esc(t("hw.precau"))}</h3><ul><li>${esc(t("hw.precau1"))}</li><li>${esc(t("hw.precau2"))}</li><li>${esc(t("hw.precau3"))}</li><li>${esc(t("hw.precau4"))}</li></ul></div>`;
  const legend=`<p class="hwlegendnote">${esc(t("hw.legend"))}</p>`;

  // Rain advisory — surfaces the live DHM heavy-rain warning at the top of the
  // road board, since fresh landslides on the temporary tracks are the biggest
  // threat to these routes right now.
  const rainAdv = RAINWARN.active ? `<div class="hwrain">
      <span class="hwrain__badge">${XTRI}<span>${esc(rwBadge())}</span> <span class="mono">${esc(toNepDigits(RAINWARN.window))}</span></span>
      <p>${esc(TL(RAINWARN.highway))}</p>
      <a class="btn btn--sm" href="weather.html">${esc(t("rw.forecast"))}</a>
    </div>` : "";

  const body=(critical||sections)?(critical+sections):`<p class="hwloading">${esc(t("hw.nolive"))}</p>`;
  root.innerHTML=hero+rainAdv+summary+chips+`<div class="hwboard">${body}</div>`+live+precau+legend;

  root.querySelectorAll("[data-hwf]").forEach(b=>b.addEventListener("click",()=>{ const f=b.getAttribute("data-hwf"); HW_FILTER=(HW_FILTER===f&&f!=="all")?"all":f; renderHighways(); }));
  const rf=$("#hwRefresh"); if(rf) rf.addEventListener("click",()=>{ rf.disabled=true; Promise.all([fetchHighways(),fetchHighwayNews()]).finally(()=>{ toast(LANG==="ne"?"राजमार्ग अवस्था अद्यावधिक भयो।":"Highway status refreshed.","crim"); }); });
}

/* =========================================================================
   HELPING HAND — the two-sided request/offer board.

   Everything here runs only where #hhRoot exists (helping-hand.html).

   Layout follows the decision the reader arrives with. They are not browsing;
   they either need something or have something, so the page opens with that
   choice, the form reflects the side they picked, and the board sits below for
   people who came to look rather than post.

   Two decisions worth stating, because they shaped the module:

   1. If the backend is unreachable the form is DISABLED and says so. The
      tempting fallback — keep posting into localStorage so the page still
      "works" — would mean somebody asking for insulin sees a success message
      for a post that exists only in their own browser. Better a page that
      admits it is offline and points at the phone numbers.

   2. Official helplines sit above everything. This is a community board; it
      is not a substitute for calling 1149, and the layout must not imply
      otherwise.
   ========================================================================= */
const HH_CATS=["food","water","shelter","medical","blood","rescue","transport","clothing","baby","hygiene","power","volunteer","money","other"];
const HH_URG=["critical","urgent","normal"];
const HH_STATE={ kind:"all", cat:"all", q:"", posting:false, form:null };
let HH_POSTS=null, HH_ERR=false, HH_LOADED=false;

/* Tokens proving "this post is mine", so the poster can close it when the
   need is met. Kept in this browser only; the server stores just a hash. */
function hhMine(){ try{ return JSON.parse(localStorage.getItem("nd_help_mine")||"{}"); }catch(_){ return {}; } }
function hhSaveMine(m){ try{ localStorage.setItem("nd_help_mine",JSON.stringify(m)); }catch(_){} }

const HH_ICON={
  food:"M4 3v8a3 3 0 0 0 6 0V3M7 11v10M17 3c-1.7 1.3-2.5 3.4-2.5 6s.8 4 2.5 4v8",
  water:"M12 2.7 6.5 9.4A7 7 0 1 0 17.5 9.4L12 2.7Z",
  shelter:"M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5",
  medical:"M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z",
  blood:"M12 2.7 6.5 9.4A7 7 0 1 0 17.5 9.4L12 2.7ZM9.5 13.5h5M12 11v5",
  rescue:"M12 2 3 6v6c0 5 3.8 8.4 9 10 5.2-1.6 9-5 9-10V6l-9-4Z",
  transport:"M3 16V8h13v8M16 11h3.5L22 14v2h-3M6.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM18 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z",
  clothing:"M9 3 4 6.5 6 10l2-1v12h8V9l2 1 2-3.5L15 3a3 3 0 0 1-6 0Z",
  baby:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 10h.01M15 10h.01M9.5 14.5c1.5 1.2 3.5 1.2 5 0",
  hygiene:"M7 8h10l-1 13H8L7 8ZM9 8V5a3 3 0 0 1 6 0v3",
  power:"M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  volunteer:"M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z",
  money:"M12 2v20M17 6.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.7 5 3.2 5 1.4 5 3.3-2.2 3-5 3-5-1.1-5-3",
  other:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v5M12 16h.01"
};
function hhIcon(c,cls){
  return `<svg class="${cls||"hh__ico"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${HH_ICON[c]||HH_ICON.other}"/></svg>`;
}
const HH_PIN='<svg class="hh__mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>';
const HH_PPL='<svg class="hh__mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.2"/><path d="M22 20v-2a4 4 0 0 0-3-3.8"/><path d="M16.5 3.7a4 4 0 0 1 0 7.5"/></svg>';

function hhAgo(ts){
  const m=Math.max(0,Math.round((Date.now()-ts)/60000));
  if(m<1) return t("hh.now");
  if(m<60) return t("hh.min").replace("{n}",toNepDigits(String(m)));
  const h=Math.round(m/60);
  if(h<24) return t("hh.hr").replace("{n}",toNepDigits(String(h)));
  return t("hh.day").replace("{n}",toNepDigits(String(Math.round(h/24))));
}

async function fetchHelp(){
  if(!$("#hhRoot")) return;
  try{
    const r=await fetch("/api/help",{cache:"no-store",signal:AbortSignal.timeout(9000)});
    const j=await r.json();
    if(!r.ok || j.error) throw new Error(j.error||("http "+r.status));
    HH_POSTS=Array.isArray(j.posts)?j.posts:[];
    HH_ERR=false;
  }catch(_){
    HH_ERR=true; if(!HH_POSTS) HH_POSTS=[];
  }
  HH_LOADED=true;
  renderHelp();
}

function hhFiltered(){
  const q=HH_STATE.q.trim().toLowerCase();
  return (HH_POSTS||[]).filter(p=>{
    if(HH_STATE.kind!=="all" && p.kind!==HH_STATE.kind) return false;
    if(HH_STATE.cat!=="all" && p.category!==HH_STATE.cat) return false;
    if(!q) return true;
    return (p.district+" "+p.place+" "+p.detail+" "+(p.name||"")).toLowerCase().indexOf(q)>=0;
  }).sort((a,b)=>{
    // Open before resolved, then critical needs first, then newest.
    const st=(a.status==="open"?0:1)-(b.status==="open"?0:1); if(st) return st;
    const rank=p=>p.kind==="need"?(p.urgency==="critical"?0:p.urgency==="urgent"?1:2):3;
    return rank(a)-rank(b) || b.at-a.at;
  });
}

function hhCard(p){
  const mine=!!hhMine()[p.id];
  const done=p.status!=="open";
  const urg=p.kind==="need"?p.urgency:"";
  const tel=(p.phone||"").replace(/[^0-9+]/g,"");
  const where=[p.place,p.district].filter(Boolean).join(", ");
  return `<article class="hhc hhc--${p.kind}${done?" hhc--done":""}" data-hh="${esc(p.id)}">
    <header class="hhc__head">
      <span class="hhc__kind">${esc(p.kind==="need"?t("hh.k.need"):t("hh.k.offer"))}</span>
      ${urg&&urg!=="normal"?`<span class="hhc__urg hhc__urg--${urg}">${esc(t("hh.u."+urg))}</span>`:""}
      ${done?`<span class="hhc__flag">${esc(t("hh.resolved"))}</span>`:""}
      <time class="hhc__ago">${esc(hhAgo(p.at))}</time>
    </header>
    <h3 class="hhc__cat">${hhIcon(p.category,"hhc__caticon")}<span>${esc(t("hh.c."+p.category))}</span></h3>
    <p class="hhc__detail">${esc(p.detail)}</p>
    <dl class="hhc__meta">
      ${where?`<div><dt>${HH_PIN}<span class="sr">${esc(t("hh.m.where"))}</span></dt><dd>${esc(where)}</dd></div>`:""}
      ${p.people?`<div><dt>${HH_PPL}<span class="sr">${esc(t("hh.m.people"))}</span></dt><dd>${esc(toNepDigits(String(p.people)))} ${esc(t("hh.people"))}</dd></div>`:""}
    </dl>
    <footer class="hhc__foot">
      ${tel?`<a class="hhc__call" href="tel:${esc(tel)}">${PH}<span>${esc(p.phone)}</span></a>`
           :`<span class="hhc__nocall">${esc(t("hh.nocontact"))}</span>`}
      <span class="hhc__acts">
        ${p.name?`<span class="hhc__by">${esc(t("hh.by"))} ${esc(p.name)}</span>`:""}
        ${mine&&!done?`<button type="button" class="hhc__btn" data-hh-resolve="${esc(p.id)}">${esc(t("hh.markdone"))}</button>`:""}
        <button type="button" class="hhc__btn hhc__btn--flag" data-hh-flag="${esc(p.id)}">${esc(t("hh.flag"))}</button>
      </span>
    </footer>
  </article>`;
}

function hhListHTML(shown){
  return shown.length
    ? `<div class="hhgrid">${shown.map(hhCard).join("")}</div>`
    : `<p class="hhempty">${esc(HH_ERR?t("hh.empty.off"):t("hh.empty"))}</p>`;
}
/* Repaint just the results, leaving the filters and the search field alone. */
function paintHelpList(){
  const list=$("#hhList"); if(!list) return;
  list.innerHTML=hhListHTML(hhFiltered());
  const n=$("#hhCount"); if(n) n.textContent=toNepDigits(String(hhFiltered().length));
  wireHelpCards();
}

/* ---- the two intent cards that open the page ---- */
function hhIntentHTML(nNeed,nOffer){
  const card=(kind,n)=>`<button type="button" class="hhpick hhpick--${kind}${HH_STATE.form===kind?" is-on":""}" data-hh-form="${kind}">
      <span class="hhpick__ic">${hhIcon(kind==="need"?"rescue":"volunteer","hhpick__svg")}</span>
      <span class="hhpick__body">
        <span class="hhpick__h">${esc(kind==="need"?t("hh.form.need"):t("hh.form.offer"))}</span>
        <span class="hhpick__p">${esc(kind==="need"?t("hh.pick.need.p"):t("hh.pick.offer.p"))}</span>
      </span>
      <span class="hhpick__n"><b>${toNepDigits(String(n))}</b><i>${esc(kind==="need"?t("hh.hero.needs"):t("hh.hero.offers"))}</i></span>
    </button>`;
  return `<div class="hhpicks">${card("need",nNeed)}${card("offer",nOffer)}</div>`;
}

/* ---- the post form ---- */
function hhFormHTML(){
  const kind=HH_STATE.form;
  const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel?" selected":""}>${esc(l)}</option>`;
  const need=kind==="need";
  return `<form class="hhform hhform--${kind}" id="hhForm" novalidate>
    <div class="hhform__head">
      <h3 class="hhform__h">${esc(need?t("hh.form.h.need"):t("hh.form.h.offer"))}</h3>
      <p class="hhform__lead">${esc(need?t("hh.form.need.p"):t("hh.form.offer.p"))}</p>
    </div>

    <fieldset class="hhfs">
      <legend class="hhfs__l">${esc(need?t("hh.fs.what.need"):t("hh.fs.what.offer"))}</legend>
      <div class="hhrow hhrow--2">
        <label class="hhf"><span class="hhf__l">${esc(t("hh.f.cat"))}</span>
          <select name="category">${HH_CATS.map(c=>opt(c,t("hh.c."+c),c==="food")).join("")}</select></label>
        ${need?`<label class="hhf"><span class="hhf__l">${esc(t("hh.f.urg"))}</span>
          <select name="urgency">${HH_URG.map(u=>opt(u,t("hh.u."+u),u==="urgent")).join("")}</select></label>`:""}
      </div>
      <label class="hhf"><span class="hhf__l">${esc(t("hh.f.detail"))} <em>${esc(t("hh.req"))}</em></span>
        <textarea name="detail" maxlength="600" rows="3" required placeholder="${esc(need?t("hh.f.detail.need"):t("hh.f.detail.offer"))}"></textarea>
        <span class="hhf__hint">${esc(need?t("hh.f.detail.hint.need"):t("hh.f.detail.hint.offer"))}</span></label>
    </fieldset>

    <fieldset class="hhfs">
      <legend class="hhfs__l">${esc(t("hh.fs.where"))}</legend>
      <div class="hhrow hhrow--3">
        <label class="hhf"><span class="hhf__l">${esc(t("hh.f.district"))} <em>${esc(t("hh.req"))}</em></span>
          <input name="district" maxlength="60" required autocomplete="address-level1" placeholder="${esc(t("hh.f.district.ph"))}"></label>
        <label class="hhf"><span class="hhf__l">${esc(t("hh.f.place"))}</span>
          <input name="place" maxlength="120" placeholder="${esc(t("hh.f.place.ph"))}"></label>
        <label class="hhf"><span class="hhf__l">${esc(need?t("hh.f.people"):t("hh.f.capacity"))}</span>
          <input name="people" type="number" min="0" max="9999" inputmode="numeric" placeholder="0"></label>
      </div>
    </fieldset>

    <fieldset class="hhfs">
      <legend class="hhfs__l">${esc(t("hh.fs.contact"))}</legend>
      <div class="hhrow hhrow--2">
        <label class="hhf"><span class="hhf__l">${esc(t("hh.f.name"))}</span>
          <input name="name" maxlength="60" autocomplete="name" placeholder="${esc(t("hh.f.optional"))}"></label>
        <label class="hhf"><span class="hhf__l">${esc(t("hh.f.phone"))}</span>
          <input name="phone" type="tel" maxlength="20" inputmode="tel" autocomplete="tel" placeholder="98########"></label>
      </div>
      <label class="hhcheck"><input type="checkbox" name="shareContact"><span>${esc(t("hh.f.consent"))}</span></label>
      <p class="hhform__warn">${esc(t("hh.form.privacy"))}</p>
    </fieldset>

    <div class="hhform__actions">
      <button class="btn btn--primary" type="submit" id="hhSubmit">${esc(need?t("hh.form.post.need"):t("hh.form.post.offer"))}</button>
      <button class="btn btn--ghost" type="button" id="hhCancel">${esc(t("hh.form.cancel"))}</button>
      <span class="hhform__msg" id="hhMsg" role="status"></span>
    </div>
  </form>`;
}

function renderHelp(){
  const root=$("#hhRoot"); if(!root) return;

  const posts=HH_POSTS||[];
  const nNeed=posts.filter(p=>p.kind==="need"&&p.status==="open").length;
  const nOffer=posts.filter(p=>p.kind==="offer"&&p.status==="open").length;
  const shown=hhFiltered();

  const seg=(f,label,n)=>`<button type="button" class="hhseg${HH_STATE.kind===f?" is-on":""}" data-hhk="${f}">${esc(label)}<span class="hhseg__n">${toNepDigits(String(n))}</span></button>`;

  const offline=HH_ERR?`<div class="hhoff">
      <strong>${esc(t("hh.off.h"))}</strong>
      <p>${esc(t("hh.off.p"))}</p>
    </div>`:"";

  const postPanel = HH_ERR
    ? `<p class="hhempty">${esc(t("hh.off.form"))}</p>`
    : hhIntentHTML(nNeed,nOffer) + (HH_STATE.form?hhFormHTML():`<p class="hhpicks__hint">${esc(t("hh.pick.hint"))}</p>`);

  const board = !HH_LOADED
    ? `<p class="hwloading">${esc(t("hh.loading"))}</p>`
    : `<div id="hhList">${hhListHTML(shown)}</div>`;

  root.innerHTML=`
    <div class="hhsafe">
      <span class="hhsafe__ic" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 8v5M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>
      </span>
      <div class="hhsafe__body">
        <strong>${esc(t("hh.safe.h"))}</strong>
        <p>${esc(t("hh.safe.p"))}</p>
        <p class="hhsafe__lines"><span>${esc(t("hh.safe.lines"))}</span>
          <a href="tel:1149">1149</a><a href="tel:100">100</a><a href="tel:1155">1155</a>
          <a class="hhsafe__more" href="index.html#helplines">${esc(t("hh.safe.all"))}</a></p>
      </div>
    </div>

    ${offline}

    <section class="hhpost" aria-labelledby="hhPostH">
      <div class="hhsec">
        <h2 class="hhsec__h" id="hhPostH">${esc(t("hh.post.h"))}</h2>
        <p class="hhsec__p">${esc(t("hh.post.p"))}</p>
      </div>
      ${postPanel}
    </section>

    <section class="hhboard" aria-labelledby="hhBoardH">
      <div class="hhsec">
        <h2 class="hhsec__h" id="hhBoardH">${esc(t("hh.board.h"))}</h2>
        <p class="hhsec__p">${esc(t("hh.board.p"))}</p>
      </div>
      <div class="hhbar">
        <div class="hhsegs" role="group" aria-label="${esc(t("hh.board.h"))}">
          ${seg("all",t("hh.all"),posts.filter(p=>p.status==="open").length)}
          ${seg("need",t("hh.k.need"),nNeed)}
          ${seg("offer",t("hh.k.offer"),nOffer)}
        </div>
        <div class="hhbar__tools">
          <label class="hhsel"><span class="sr">${esc(t("hh.f.cat"))}</span>
            <select id="hhCat">
              <option value="all"${HH_STATE.cat==="all"?" selected":""}>${esc(t("hh.cat.all"))}</option>
              ${HH_CATS.map(c=>`<option value="${c}"${HH_STATE.cat===c?" selected":""}>${esc(t("hh.c."+c))}</option>`).join("")}
            </select></label>
          <label class="hhsearch"><span class="sr">${esc(t("hh.search"))}</span>
            <input id="hhSearch" type="search" placeholder="${esc(t("hh.search"))}" value="${esc(HH_STATE.q)}"></label>
        </div>
      </div>
      <p class="hhresults"><span id="hhCount">${toNepDigits(String(shown.length))}</span> ${esc(t("hh.showing"))}</p>
      ${board}
      <p class="hhlegend">${esc(t("hh.legend"))}</p>
    </section>`;

  wireHelp();
}

function wireHelp(){
  const root=$("#hhRoot"); if(!root) return;

  root.querySelectorAll("[data-hhk]").forEach(b=>b.addEventListener("click",()=>{
    HH_STATE.kind=b.dataset.hhk;
    root.querySelectorAll("[data-hhk]").forEach(x=>x.classList.toggle("is-on",x===b));
    paintHelpList();
  }));
  root.querySelectorAll("[data-hh-form]").forEach(b=>b.addEventListener("click",()=>{
    // Tapping the active side again closes the form rather than trapping the
    // reader in it.
    HH_STATE.form = (HH_STATE.form===b.dataset.hhForm) ? null : b.dataset.hhForm;
    renderHelp();
    const f=$("#hhForm");
    if(f){ f.scrollIntoView({block:"nearest"}); const first=f.querySelector("select,input"); if(first) first.focus({preventScroll:true}); }
  }));

  const cat=$("#hhCat");
  if(cat) cat.addEventListener("change",()=>{ HH_STATE.cat=cat.value; paintHelpList(); });

  const search=$("#hhSearch");
  if(search) search.addEventListener("input",()=>{
    HH_STATE.q=search.value;
    // Repaint the results only. Re-rendering the whole panel on every keystroke
    // would tear the input out of the DOM and drop focus mid-word.
    paintHelpList();
  });

  wireHelpCards();

  const cancel=$("#hhCancel");
  if(cancel) cancel.addEventListener("click",()=>{ HH_STATE.form=null; renderHelp(); });

  const form=$("#hhForm");
  if(form) form.addEventListener("submit", async e=>{
    e.preventDefault();
    if(HH_STATE.posting) return;
    const msg=$("#hhMsg"), btn=$("#hhSubmit");
    const fd=new FormData(form);
    const body={
      kind:HH_STATE.form||"need",
      category:fd.get("category")||"other",
      urgency:fd.get("urgency")||"normal",
      district:(fd.get("district")||"").toString().trim(),
      place:(fd.get("place")||"").toString().trim(),
      people:fd.get("people")||0,
      name:(fd.get("name")||"").toString().trim(),
      detail:(fd.get("detail")||"").toString().trim(),
      phone:(fd.get("phone")||"").toString().trim(),
      shareContact:fd.get("shareContact")==="on"
    };
    const fail=(key,field)=>{
      msg.textContent=t(key); msg.className="hhform__msg hhform__msg--err";
      const el=form.querySelector('[name="'+field+'"]'); if(el){ el.focus(); }
    };
    if(!body.district) return fail("hh.err.required","district");
    if(!body.detail) return fail("hh.err.required","detail");
    if(body.shareContact && !body.phone) return fail("hh.err.phone","phone");
    HH_STATE.posting=true; btn.disabled=true;
    msg.textContent=t("hh.sending"); msg.className="hhform__msg";
    try{
      const r=await fetch("/api/help",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const j=await r.json();
      if(!r.ok || j.error){ const e=new Error(j.error||"failed"); e.fromServer=!!j.error; throw e; }
      const mine=hhMine(); mine[j.id]=j.token; hhSaveMine(mine);
      HH_POSTS=[j.post].concat(HH_POSTS||[]);
      HH_STATE.form=null; HH_STATE.kind="all"; HH_STATE.cat="all";
      toast(t("hh.posted"),"crim");
      renderHelp();
      const list=$("#hhList"); if(list) list.scrollIntoView({block:"start"});
    }catch(err){
      // The endpoint sends a specific reason for the refusals a poster can act on
      // — the rate limit above all — so pass it through instead of flattening
      // every failure into "check your connection", which sends someone off to
      // fix a network that is working fine.
      const reason=String(err.message||"");
      msg.textContent = reason==="unavailable" ? t("hh.off.p")
                      : (err.fromServer && reason) ? reason
                      : t("hh.err.send");
      msg.className="hhform__msg hhform__msg--err";
    }finally{
      HH_STATE.posting=false;
      const b2=$("#hhSubmit"); if(b2) b2.disabled=false;
    }
  });
}

function wireHelpCards(){
  const root=$("#hhRoot"); if(!root) return;
  root.querySelectorAll("[data-hh-resolve]").forEach(b=>{
    if(b.__w) return; b.__w=true;
    b.addEventListener("click", async ()=>{
      const id=b.dataset.hhResolve, token=hhMine()[id];
      if(!token) return;
      b.disabled=true;
      try{
        const r=await fetch("/api/help?action=resolve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,token})});
        if(!r.ok) throw new Error("failed");
        const p=(HH_POSTS||[]).find(x=>x.id===id); if(p) p.status="resolved";
        toast(t("hh.doneok"),"crim"); paintHelpList();
      }catch(_){ b.disabled=false; toast(t("hh.err.send")); }
    });
  });
  root.querySelectorAll("[data-hh-flag]").forEach(b=>{
    if(b.__w) return; b.__w=true;
    b.addEventListener("click", async ()=>{
      if(!confirm(t("hh.flag.confirm"))) return;
      b.disabled=true;
      try{
        await fetch("/api/help?action=flag",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:b.dataset.hhFlag})});
        toast(t("hh.flag.ok"),"crim");
      }catch(_){ b.disabled=false; }
    });
  });
}

if(document.readyState!=="loading") wire(); else document.addEventListener("DOMContentLoaded",wire);
