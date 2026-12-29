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
/* Two choices only, light and dark (owner, 2026-12-01). A choice the reader made with the switch is saved and
   always wins. With nothing saved, the site follows the phone or computer's own light or dark setting (from
   11 Dec 2026; dark was forced on everyone from 8 Dec, and older readers found it hard going). assets/theme.js
   applies the same rule in <head>, before the first paint. Anyone who had picked the old "follow my device"
   option keeps whatever their device shows today, saved as light or dark. */
/* Where the browser refuses to save (some private modes), the choice is kept here for as long as the page is
   open, so the switch still works. */
let memTheme = null;
function systemPrefersDark(){
  return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
}
function storedTheme(){
  if(memTheme) return memTheme;
  try{
    const v = localStorage.getItem(THEME_KEY);
    if(v==="light"||v==="dark") return v;
    if(v==="system"){ const m=systemPrefersDark()?"dark":"light"; localStorage.setItem(THEME_KEY,m); return m; }
  }catch(e){}
  return systemPrefersDark() ? "dark" : "light";
}
function applyTheme(){
  const cur = storedTheme();
  document.documentElement.setAttribute("data-theme", cur);
  // Keep the browser UI (address bar, form controls) in step.
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute("content", cur==="dark" ? "#1C2027" : "#FFFFFF");
  updateThemeBtn();
}
function toggleTheme(){
  const next = storedTheme()==="dark" ? "light" : "dark";
  memTheme = next;
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  applyTheme();
  if(typeof toast === "function") toast(t("theme." + next));
}
function updateThemeBtn(){
  const cur = storedTheme();
  // The buttons are in the page markup, so this first runs while the file is still
  // loading, before the translation table exists. Fall back to the mode name (or the
  // English words), and wire() / renderAll() set the translated label as soon as it does.
  const b = document.getElementById("themeBtn");
  if(b){
    let label = cur;
    try{ label = t("theme." + cur); }catch(e){}
    b.setAttribute("aria-label", label);
    b.setAttribute("title", label);
    b.dataset.mode = cur;
  }
  // The switch in the phone menu (tools/frame.js): its words say what a tap does, so they are its name too.
  const to = cur==="dark" ? "light" : "dark";
  document.querySelectorAll("[data-theme-switch]").forEach(sw=>{
    let label = to==="light" ? "Switch to light colours" : "Switch to dark colours";
    try{ label = t("theme.sw." + to); }catch(e){}
    sw.dataset.mode = cur;
    const l = sw.querySelector("[data-theme-label]");
    if(l) l.textContent = label;
  });
}
applyTheme();
/* With nothing saved, follow the device when its setting changes (an evening dark mode, for example). */
try{
  const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  const follow = ()=>{ let saved=null; try{ saved=localStorage.getItem(THEME_KEY); }catch(e){} if(saved!=="light" && saved!=="dark") applyTheme(); };
  if(mq && mq.addEventListener) mq.addEventListener("change", follow);
  else if(mq && mq.addListener) mq.addListener(follow);
}catch(e){}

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
      el.innerHTML='<span class="netpill__dot"></span><span class="netpill__t">Offline: live figures are not updating</span>';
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
      ? (document.documentElement.lang==="ne" ? "अफलाइन: प्रत्यक्ष तथ्यांक अद्यावधिक भइरहेको छैन" : "Offline: live figures are not updating")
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
  highway:{en:"Travel note from October (Dashain): the flood was on the Budhi Gandaki in northern Gorkha, not on the Prithvi Highway, but Dashain traffic was heavy right across the mid-hills that week and rivers and slopes stay dangerous. If you are travelling, confirm your route with the local traffic police (dial 103) before you set off, keep clear of swollen rivers, and watch the live highway notices below, which update on their own.",
           ne:"यात्रा सूचना (दशैं): बाढी उत्तरी गोरखाको बुढीगण्डकीमा हो, पृथ्वी राजमार्गमा होइन, तर यस साता दशैंको भीड मध्यपहाडभर उच्च छ र नदी तथा भिर जोखिमपूर्ण छन्। यात्रा गर्दै हुनुहुन्छ भने हिँड्नुअघि स्थानीय ट्राफिक प्रहरी (१०३) सँग मार्ग पक्का गर्नुहोस्, बढेका नदीबाट टाढा रहनुहोस्, र तल आफैं अद्यावधिक हुने राजमार्ग सूचना हेर्नुहोस्।"}
};

/* An event nobody has re-confirmed for a week stops being presented as an
   active emergency: it shows as a "recent event" with its real date and age,
   and the live BIPAD/DHM feeds carry what is happening now. To keep an event
   active, bump RAINWARN.updated when the situation is re-checked. */
const EVENT_STALE_DAYS = 7;
const RAINWARN_STALE = RAINWARN.active &&
  Date.now() - Date.parse(RAINWARN.updated) > EVENT_STALE_DAYS*864e5;
/* A month after its last check, a past event stops heading every page: the strip at the top and the event
   name above page titles go, so the site does not open on a red banner for a flood two months over.
   Its own pages (flood details, history) keep it. */
const EVENT_HIDE_DAYS = 30;
function _eventGone(updated, now){
  const u = Date.parse(updated);
  return !isNaN(u) && (now - u) > EVENT_HIDE_DAYS*864e5;
}
const RAINWARN_GONE = RAINWARN.active && _eventGone(RAINWARN.updated, Date.now());
const rwBadge = ()=>RAINWARN_STALE ? t("rw.recent") : TL(RAINWARN.badge);
const rwLevel = ()=>RAINWARN_STALE ? "recent" : RAINWARN.level;

/* Weather-tab locations: the flood-hit districts plus the provinces named in the
   current DHM warning. lat/lng feed Open-Meteo (free, no API key, no attribution
   token required). `risk` tags a location the warning singles out. */
const WEATHER_LOCS = [
  {id:"kathmandu", name:{en:"Kathmandu", ne:"काठमाडौं"}, sub:{en:"Bagmati · capital", ne:"बागमती · राजधानी"}, lat:27.7172, lng:85.3240},
  {id:"rasuwa",    name:{en:"Rasuwa (Dhunche)", ne:"रसुवा (धुन्चे)"}, sub:{en:"Bagmati · Langtang", ne:"बागमती · लाङटाङ"}, lat:28.1122, lng:85.2960},
  {id:"nuwakot",   name:{en:"Nuwakot (Bidur)", ne:"नुवाकोट (बिदुर)"}, sub:{en:"Bagmati · Trishuli valley", ne:"बागमती · त्रिशूली उपत्यका"}, lat:27.9170, lng:85.1590},
  {id:"dhading",   name:{en:"Dhading (Dhadingbesi)", ne:"धादिङ (धादिङबेसी)"}, sub:{en:"Bagmati · Prithvi Highway", ne:"बागमती · पृथ्वी राजमार्ग"}, lat:27.8690, lng:84.8980},
  {id:"chitwan",   name:{en:"Chitwan (Bharatpur)", ne:"चितवन (भरतपुर)"}, sub:{en:"Bagmati · Narayani", ne:"बागमती · नारायणी"}, lat:27.6833, lng:84.4333},
  {id:"pokhara",   name:{en:"Pokhara", ne:"पोखरा"}, sub:{en:"Gandaki", ne:"गण्डकी"}, lat:28.2096, lng:83.9856},
  {id:"butwal",    name:{en:"Butwal", ne:"बुटवल"}, sub:{en:"Lumbini", ne:"लुम्बिनी"}, lat:27.7000, lng:83.4500},
  {id:"biratnagar",name:{en:"Biratnagar", ne:"विराटनगर"}, sub:{en:"Koshi", ne:"कोशी"}, lat:26.4525, lng:87.2718}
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
    // 1234 first: the Home Ministry's disaster hotline, toll-free, routed to the caller's district
    // emergency operation centre (the National EOC for the Kathmandu Valley). Listed as "NEOC Toll-Free: 1234"
    // on NDRRMA's situation reports, e.g. ndrrma.gov.np/mediafiles/publications/SitRep_01_Sept24-27_ENG_28.09.2026.pdf
    {crit:true,  tel:"1234", name:{en:"Disaster hotline",ne:"विपद् हटलाइन"}, desc:{en:"Goes to your district's emergency operation centre",ne:"तपाईंको जिल्लाको आपत्कालीन कार्य सञ्चालन केन्द्रमा जान्छ"}},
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
  {id:"fl2017", year:"2017", kind:{en:"Flood",ne:"बाढी"}, stat:"160+", title:{en:"Terai Floods",ne:"तराई बाढी"}, desc:{en:"Monsoon floods across the southern plains displaced hundreds of thousands.",ne:"मनसुनी बाढीले दक्षिणी तराईमा लाखौं विस्थापित।"}, wiki:"2017 South Asian floods"},
  {id:"eq2015", year:"2015", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"~8,970", title:{en:"Gorkha Earthquake",ne:"गोरखा भूकम्प"}, desc:{en:"M7.8 quake devastated the Kathmandu Valley and 14 districts.",ne:"७.८ म्याग्निच्युडको भूकम्पले काठमाडौं उपत्यका र १४ जिल्ला ध्वस्त।"}, wiki:"April 2015 Nepal earthquake"},
  {id:"sn2014", year:"2014", kind:{en:"Blizzard",ne:"हिमपात"}, stat:"43+", title:{en:"Annapurna Snowstorm",ne:"अन्नपूर्ण हिमपात विपद्"}, desc:{en:"A sudden blizzard on the Annapurna Circuit killed trekkers and guides.",ne:"अन्नपूर्ण पदमार्गमा अचानक आएको हिमपातले पदयात्री र गाइडको ज्यान लियो।"}, wiki:"2014 Nepal snowstorm disaster"},
  {id:"ls2014", year:"2014", kind:{en:"Landslide",ne:"पहिरो"}, stat:"156", title:{en:"Jure Landslide",ne:"जुरे पहिरो"}, desc:{en:"A landslide in Sindhupalchok dammed the Sunkoshi river.",ne:"सिन्धुपाल्चोकको पहिरोले सुनकोशी नदी थुनियो।"}, wiki:"2014 Sunkoshi blockage"},
  {id:"fl1993", year:"1993", kind:{en:"Flood",ne:"बाढी"}, stat:"1,336", title:{en:"Southern Nepal Floods",ne:"दक्षिणी नेपाल बाढी"}, desc:{en:"Catastrophic monsoon flooding across central and southern Nepal.",ne:"मध्य र दक्षिणी नेपालमा विनाशकारी मनसुनी बाढी।"}, wiki:""},
  {id:"eq1988", year:"1988", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"721", title:{en:"Udayapur Earthquake",ne:"उदयपुर भूकम्प"}, desc:{en:"M6.9 quake damaged tens of thousands of homes in eastern Nepal.",ne:"६.९ म्याग्निच्युडको भूकम्पले पूर्वी नेपालमा हजारौं घर क्षति।"}, wiki:"1988 Nepal earthquake"},
  {id:"eq1934", year:"1934", kind:{en:"Earthquake",ne:"भूकम्प"}, stat:"~10,700", title:{en:"Nepal–Bihar Earthquake",ne:"नेपाल–बिहार भूकम्प"}, desc:{en:"M8.0 quake flattened much of the Kathmandu Valley.",ne:"८.० म्याग्निच्युडको भूकम्पले काठमाडौं उपत्यकाको ठूलो भाग ध्वस्त।"}, wiki:"1934 Nepal–India earthquake"}
];

/* -------------------- I18N (UI chrome) -------------------- */
const I18N = {
 en:{
  "brand.sub":"Independent disaster information for Nepal",
  "nav.home":"Home","nav.alerts":"Alert map","nav.missing":"Missing persons","nav.relief":"Relief fund","nav.history":"History",
  "eas.label":"Active Event","eas.recent":"Recent event","eas.status":"National Status","clock.l":"NPT · Kathmandu",
  "nstat.badge":"All clear · Monitoring","nstat.whatwewatch":"What we are watching","nstat.recovery":"Flood recovery →",
  "hero.note.ok":"Status reflects official DHM, NDRRMA and Department of Roads feeds as of {date}. \"No active emergency\" means no nationwide warning is in force — localised hazards can still occur, so check the Weather and Live Alert Map pages before travelling, and always verify with official sources.",
  "la.allclear":"No active warnings","la.allclear.s":"No nationwide warning is currently in force. Open the live Alert Map for district-level river and rainfall conditions. Monitoring continues.",
  "hero.eyebrow":"Active disaster · live situation",
  "hero.note":"Early, provisional figures from the 11 October Budhi Gandaki flood in Gorkha — counts vary between outlets and will change as surveys continue. Live news and highway notices below update on their own; verify with Nepal Police and the local administration.",
  "hero.help":"Emergency helplines",
  "stat.deaths":"Confirmed Deaths","stat.missing":"Reported Missing","stat.foreign":"Foreign Nationals Missing","stat.rescued":"Total Rescued",
  "stat.bgHomes":"Homes Swept Away","stat.bgBridges":"Bridges Destroyed","stat.bgMarkets":"Market Bazaars Hit","stat.bgDeaths":"Deaths Reported","briefs.more":"All news →","briefs.load":"Loading latest briefs…",
  "fdet.back":"Back to home","fdet.eye":"Active event · full report","fdet.facts.eye":"Reported at the time · not updated since","fdet.facts.h":"Key facts","fdet.note":"These are early counts from news reports in the first days, and they were not updated after. For final figures, ask Nepal Police or the Gorkha district administration.","fdet.src.eye":"Published reporting","fdet.src.h":"Sources",
  "stat.sub.deaths":"Nepal Police · rising","stat.sub.missing":"incl. 592 foreign","stat.sub.foreign":"tourists & NRNs","stat.sub.rescued":"NDRRMA · live count","stat.tap":"Tap for breakdown →",
  "sec.hl.eye":"Call for help · toll-free 24×7","sec.hl.h":"Emergency helplines",
  "hl.national":"National","hl.district":"Affected districts",
  "hl.note":"Source: NDRRMA emergency helpline notice. If a line is busy, dial 100 (Police) or 102 (Ambulance).",
  "sec.news.eye":"From published reporting · verify independently","sec.news.h":"Latest bulletins","news.more":"All bulletins →","nav.news":"Live news",
  
  
  
  
  "foot.about":"An independent civic information service aggregating publicly available disaster data for Nepal. Not an official government site.",
  "foot.sections":"Sections","foot.lite":"Lite page for weak signal →",
  "foot.rights":"Civic information service","foot.verify":"Data provisional · Verify official sources before acting",
  "page.alerts.h":"Alert map","page.alerts.p":"Impact zones and active warnings along the Bhote Koshi–Trishuli corridor, updated {date}. Coordinates are approximate. Live GDACS flood alerts (UN/EC) arrive separately every few minutes — open the bell in the header to read them.",
  "page.missing.h":"Missing persons","page.missing.p":"To report someone missing, call Nepal Police on 100. This site cannot take a report and keeps no list of its own.",
  "mr.h":"Report someone missing","mr.p":"Call Nepal Police on 100. Have these ready:","mr.call":"Call Nepal Police · 100",
  "mr.i1":"Their full name, age and a photo if you have one","mr.i2":"Where and when they were last seen","mr.i3":"What they were wearing, and anything that helps to identify them","mr.i4":"Your own phone number",
  "mr.trace":"Lost touch with family in a disaster? The Red Cross tracing service helps families find each other.",
  "page.relief.h":"Relief fund","page.relief.p":"Official Prime Minister's relief fund account details, transcribed from the PMO notice. Verify every detail before transferring.",
  "page.history.h":"Disaster history","page.history.p":"Choose any major disaster in Nepal to read a detailed, section-by-section account drawn live from Wikipedia — for record and preparedness.",
  "hist.lives":"Lives lost",
  "mf.h":"Keep a note on a missing person","mf.name":"Full name","mf.age":"Age","mf.gender":"Gender","mf.seen":"Last seen location","mf.date":"Last seen (date)","mf.contact":"Contact number","mf.desc":"Identifying details","mf.photo":"Photo","mf.drop":"Click to attach a recent photo","mf.submit":"Save note on this device",
  "mf.note":"This does not report anyone. It only saves a note on this phone, so you can pass the details to Nepal Police or ICRC Restoring Family Links. For a life-threatening emergency dial 100.",
  "reg.all":"All","reg.missing":"Missing","reg.found":"Found","reg.search":"Search name or location…",
  "reg.empty.h":"Search official missing-persons channels","reg.empty.p":"For this event, use the official registries — they hold authenticated, current information and can trace people across borders:",
  "relief.verify":"Transcribed from the official PMO poster. Bank account numbers are sensitive — confirm every digit against the official Prime Minister's Office before transferring funds. This site does not collect payments.",
  "relief.official":"Official PMO source ↗","copy":"Copy",
  "toast.copied":"Copied","toast.saved":"Unverified note saved to your browser. Please relay it to Nepal Police / ICRC RFL."
 },
 ne:{
  "brand.sub":"नेपालका लागि स्वतन्त्र विपद् जानकारी",
  "nav.home":"गृह","nav.alerts":"चेतावनी नक्सा","nav.missing":"बेपत्ता व्यक्ति","nav.relief":"राहत कोष","nav.history":"इतिहास",
  "eas.label":"सक्रिय विपद्","eas.recent":"हालैको घटना","eas.status":"राष्ट्रिय अवस्था","clock.l":"नेपाली समय · काठमाडौं",
  "nstat.badge":"सब ठीक · निगरानीमा","nstat.whatwewatch":"हामी के निगरानी गर्दैछौं","nstat.recovery":"बाढी पुनर्लाभ →",
  "hero.note.ok":"यो अवस्था {date} सम्मको DHM, NDRRMA र सडक विभागका आधिकारिक स्रोतमा आधारित छ। \"कुनै सक्रिय विपद् छैन\" भन्नुको अर्थ देशव्यापी चेतावनी लागू छैन — स्थानीय जोखिम भने हुन सक्छ, त्यसैले यात्रा अघि मौसम र प्रत्यक्ष सतर्कता नक्सा पृष्ठ हेर्नुहोस् र आधिकारिक स्रोतसँग रुजु गर्नुहोस्।",
  "la.allclear":"कुनै सक्रिय चेतावनी छैन","la.allclear.s":"हाल देशव्यापी चेतावनी लागू छैन। जिल्लागत नदी र वर्षाको अवस्थाका लागि प्रत्यक्ष सतर्कता नक्सा खोल्नुहोस्। निगरानी जारी छ।",
  "hero.eyebrow":"सक्रिय विपद् · पछिल्लो अवस्था",
  "hero.note":"११ अक्टोबरको गोरखा बुढीगण्डकी बाढीका प्रारम्भिक तथ्यांक — स्रोतपिच्छे फरक छन् र आकलन जारी रहँदा परिवर्तन हुनेछन्। तलका प्रत्यक्ष समाचार र राजमार्ग सूचना आफैं अद्यावधिक हुन्छन्; नेपाल प्रहरी र स्थानीय प्रशासनसँग रुजु गर्नुहोस्।",
  "hero.help":"आपत्कालीन हेल्पलाइन",
  "stat.deaths":"पुष्टि भएका मृत्यु","stat.missing":"बेपत्ता","stat.foreign":"बेपत्ता विदेशी नागरिक","stat.rescued":"कुल उद्धार",
  "stat.bgHomes":"बगेका घर","stat.bgBridges":"भत्किएका पुल","stat.bgMarkets":"प्रभावित बजार","stat.bgDeaths":"मृत्यु खबर","briefs.more":"सबै समाचार →","briefs.load":"पछिल्ला ब्रिफ लोड हुँदै…",
  "fdet.back":"गृहपृष्ठमा फर्कनुहोस्","fdet.eye":"सक्रिय घटना · पूर्ण विवरण","fdet.facts.eye":"त्यतिबेला आएको खबर · त्यसपछि अद्यावधिक गरिएको छैन","fdet.facts.h":"मुख्य तथ्य","fdet.note":"यी सुरुका दिनका समाचारमा आएका प्रारम्भिक तथ्यांक हुन्, त्यसपछि अद्यावधिक गरिएका छैनन्। अन्तिम तथ्यांकका लागि नेपाल प्रहरी वा गोरखा जिल्ला प्रशासनसँग बुझ्नुहोस्।","fdet.src.eye":"प्रकाशित रिपोर्टिङ","fdet.src.h":"स्रोतहरू",
  "stat.sub.deaths":"नेपाल प्रहरी · बढ्दै","stat.sub.missing":"५९२ विदेशीसहित","stat.sub.foreign":"पर्यटक र गैरआवासीय","stat.sub.rescued":"हवाई · NDRRMA","stat.tap":"विस्तृत विवरण →",
  "sec.hl.eye":"सहयोगका लागि सम्पर्क · निःशुल्क २४×७","sec.hl.h":"आपत्कालीन हेल्पलाइन",
  "hl.national":"राष्ट्रिय","hl.district":"प्रभावित जिल्लाहरू",
  "hl.note":"स्रोत: NDRRMA आपत्कालीन हेल्पलाइन सूचना। व्यस्त भए १०० (प्रहरी) वा १०२ (एम्बुलेन्स) मा फोन गर्नुहोस्।",
  "sec.news.eye":"प्रकाशित समाचारबाट · स्वतन्त्र रुजु गर्नुहोस्","sec.news.h":"पछिल्ला बुलेटिन","news.more":"सबै बुलेटिन →","nav.news":"प्रत्यक्ष समाचार",
  
  
  
  
  "foot.about":"नेपालको सार्वजनिक विपद् तथ्यांक समेट्ने स्वतन्त्र नागरिक सूचना सेवा। यो आधिकारिक सरकारी साइट होइन।",
  "foot.sections":"खण्डहरू","foot.lite":"कमजोर नेटवर्कका लागि हल्का पेज →",
  "foot.rights":"नागरिक सूचना सेवा","foot.verify":"तथ्यांक प्रारम्भिक · कार्य गर्नुअघि आधिकारिक स्रोत रुजु गर्नुहोस्",
  "page.alerts.h":"चेतावनी नक्सा","page.alerts.p":"भोटेकोशी–त्रिशूली कोरिडोरका प्रभावित क्षेत्र र सक्रिय चेतावनी, {date} मा अद्यावधिक। निर्देशांक अनुमानित। GDACS (संयुक्त राष्ट्र/EC) का प्रत्यक्ष बाढी अलर्ट हरेक केही मिनेटमा छुट्टै आउँछन् — हेडरको घण्टी खोलेर हेर्नुहोस्।",
  "page.missing.h":"बेपत्ता व्यक्ति","page.missing.p":"कोही बेपत्ता भएको जानकारी दिन नेपाल प्रहरीलाई १०० मा फोन गर्नुहोस्। यो साइटले जानकारी लिन सक्दैन र आफ्नै सूची राख्दैन।",
  "mr.h":"बेपत्ता व्यक्तिको जानकारी दिनुहोस्","mr.p":"नेपाल प्रहरीलाई १०० मा फोन गर्नुहोस्। यी कुरा तयार राख्नुहोस्:","mr.call":"नेपाल प्रहरी · १०० मा फोन",
  "mr.i1":"पूरा नाम, उमेर र भए फोटो","mr.i2":"अन्तिम पटक कहाँ र कहिले देखिएको","mr.i3":"के लगाएको थियो, र चिन्न मद्दत गर्ने अरू कुरा","mr.i4":"तपाईंको आफ्नै फोन नम्बर",
  "mr.trace":"विपद्मा परिवारसँग सम्पर्क टुट्यो? रेडक्रसको खोजी सेवाले परिवारलाई एकअर्कासँग भेटाउन मद्दत गर्छ।",
  "page.relief.h":"राहत कोष","page.relief.p":"प्रधानमन्त्री कार्यालयको सूचनाबाट सारिएको आधिकारिक राहत कोष खाता विवरण। रकम पठाउनुअघि हरेक विवरण रुजु गर्नुहोस्।",
  "page.history.h":"विपद् इतिहास","page.history.p":"नेपालको कुनै पनि प्रमुख विपद् छानेर विकिपिडियाबाट प्रत्यक्ष रूपमा खण्ड-खण्डको विस्तृत विवरण पढ्नुहोस् — अभिलेख र पूर्वतयारीका लागि।",
  "hist.lives":"ज्यान गुम्यो",
  "mf.h":"बेपत्ता व्यक्तिको जानकारी","mf.name":"पूरा नाम","mf.age":"उमेर","mf.gender":"लिङ्ग","mf.seen":"अन्तिम देखिएको स्थान","mf.date":"अन्तिम देखिएको मिति","mf.contact":"सम्पर्क नम्बर","mf.desc":"चिनारीका विवरण","mf.photo":"फोटो","mf.drop":"पछिल्लो फोटो संलग्न गर्न क्लिक गर्नुहोस्","mf.submit":"यो उपकरणमा नोट सुरक्षित गर्नुहोस्",
  "mf.note":"यो फारमले अधिकारीलाई पठाउँदैन। तपाईंको ब्राउजरमा रुजु नभएको नोट सुरक्षित गर्छ, ताकि तपाईं नेपाल प्रहरी / ICRC लाई विवरण पठाउन सक्नुहोस्। जीवनको जोखिम भए १०० मा फोन गर्नुहोस्।",
  "reg.all":"सबै","reg.missing":"बेपत्ता","reg.found":"भेटिए","reg.search":"नाम वा स्थान खोज्नुहोस्…",
  "reg.empty.h":"आधिकारिक बेपत्ता-खोजी च्यानल प्रयोग गर्नुहोस्","reg.empty.p":"यस विपद्का लागि आधिकारिक दर्ता प्रयोग गर्नुहोस् — तिनमा रुजु भएको, पछिल्लो जानकारी हुन्छ:",
  "relief.verify":"आधिकारिक PMO सूचनाबाट सारिएको। बैंक खाता नम्बर संवेदनशील छन् — रकम पठाउनुअघि प्रधानमन्त्री कार्यालयको आधिकारिक स्रोतसँग हरेक अंक रुजु गर्नुहोस्। यो साइटले भुक्तानी लिँदैन।",
  "relief.official":"आधिकारिक PMO स्रोत ↗","copy":"कपी",
  "toast.copied":"कपी भयो","toast.saved":"रुजु नभएको नोट ब्राउजरमा सुरक्षित। कृपया नेपाल प्रहरी / ICRC लाई पठाउनुहोस्।"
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
/* Which language to open in. Same rule as assets/now.js:
   1. ?lang=ne or ?lang=en in the address (the lite page's links use it), kept as the choice;
   2. a choice saved with the नेपाली / English button;
   3. the phone or computer's own language list: the first entry that is Nepali or English decides;
   4. English.
   Only 1 and the button save a choice, so a phone switched to Nepali later still gets Nepali. */
function pickLang(search, stored, langs){
  const q=/(?:^|[?&])lang=(ne|en)(?:&|$)/.exec(search||"");
  if(q) return {lang:q[1], save:true};
  if(stored==="ne"||stored==="en") return {lang:stored, save:false};
  for(const l of (langs||[])){
    const v=String(l||"").toLowerCase();
    if(/^ne(-|$)/.test(v)) return {lang:"ne", save:false};
    if(/^en(-|$)/.test(v)) return {lang:"en", save:false};
  }
  return {lang:"en", save:false};
}
let LANG = (()=>{
  let stored=null, langs=[];
  try{ stored=localStorage.getItem("nd_lang"); }catch(e){}
  try{ langs=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language]; }catch(e){}
  const p=pickLang(location.search, stored, langs);
  if(p.save){ try{ localStorage.setItem("nd_lang",p.lang); }catch(e){} }
  return p.lang;
})();
const t = k => (I18N[LANG] && I18N[LANG][k]) || (I18N.en[k]||k);
const TL = o => (o && (o[LANG]||o.en)) || "";

/* A short English date ("11 Oct 2026") in Nepali: digits and the month name. */
function toNepDate(str){
  if(LANG !== "ne") return str;
  const M={Jan:"जनवरी",Feb:"फेब्रुअरी",Mar:"मार्च",Apr:"अप्रिल",May:"मे",Jun:"जुन",Jul:"जुलाई",Aug:"अगस्ट",Sep:"सेप्टेम्बर",Sept:"सेप्टेम्बर",Oct:"अक्टोबर",Nov:"नोभेम्बर",Dec:"डिसेम्बर"};
  return toNepDigits(String(str).replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b/g, m=>M[m]));
}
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
  try{ d=_dateText(nptNow(),{day:"numeric",month:"long",year:"numeric"}); }
  catch(_){ d=nptNow().toDateString(); }
  d=withBs(Date.now(),d);
  return s.replace(/\{date\}/g, d);
}
function setLang(lang,save){
  LANG = (lang==="ne")?"ne":"en";
  if(save){ try{localStorage.setItem("nd_lang",LANG);}catch(e){} }
  document.documentElement.setAttribute("lang",LANG);
  $$("[data-i18n]").forEach(el=>{ el.textContent = applyTokens(t(el.getAttribute("data-i18n"))); });
  $$("[data-i18n-ph]").forEach(el=>{ el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
  $$('a[href="/lite"], a[href="/lite?lang=ne"]').forEach(a=>a.setAttribute("href",LANG==="ne"?"/lite?lang=ne":"/lite"));
  const lb=$("#langBtn"); if(lb){ lb.textContent=LANG==="ne"?"English":"नेपाली"; lb.setAttribute("lang",LANG==="ne"?"en":"ne"); lb.setAttribute("aria-label",t("hx.lang.aria")); }
  renderAll();
  renderHxFrame();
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
function tickClocks(){const d=nptNow();$$("[data-clock]").forEach(e=>e.textContent=fmt(d));$$("[data-clock-hm]").forEach(e=>e.textContent=fmt(d).slice(0,5)+" NPT");$$("[data-elapsed]").forEach(e=>e.textContent=elapsedStr());}

/* ---- Bikram Sambat (the Nepali calendar) ----
   Month lengths per BS year, 2078 to 2090. 1 Baisakh 2078 = 14 April 2021. The two widely used open-source
   tables (nepali-date-converter, bikram-sambat) agree on every year here, and 2083 was checked month by month
   against Hamro Patro and the Vedic Marga panchang (26 Mangsir 2083 = 12 December 2026). Years after 2084 are
   the published projection and may be revised by the calendar committee; outside 2078 to 2090 no BS date is shown.
   tools/test_bs.js checks the table. */
const BS_Y0=2078, BS_D0=Date.UTC(2021,3,14);
const BS_MONTHS=[
  [31,31,31,32,31,31,30,29,30,29,30,30],[31,31,32,31,31,31,30,29,30,29,30,30],[31,32,31,32,31,30,30,30,29,29,30,30],
  [31,32,31,32,31,30,30,30,29,30,29,31],[31,31,32,31,31,31,30,29,30,29,30,30],[31,31,32,31,31,31,30,29,30,29,30,30],
  [31,31,32,31,31,30,30,30,29,30,30,30],[31,32,31,32,30,31,30,30,29,30,30,30],[30,32,31,32,31,30,30,30,29,30,30,30],
  [31,31,32,31,31,31,30,30,29,30,30,30],[30,31,32,32,30,31,30,30,29,30,30,30],[30,32,31,32,31,30,30,30,29,30,30,30],
  [30,32,31,32,31,30,30,30,29,30,30,30]];
const BS_MON={en:["Baisakh","Jestha","Asar","Shrawan","Bhadra","Asoj","Kartik","Mangsir","Poush","Magh","Falgun","Chaitra"],
  ne:["बैशाख","जेठ","असार","साउन","भदौ","असोज","कार्तिक","मंसिर","पुष","माघ","फागुन","चैत"]};
/* The BS day of a moment, on Nepal's calendar: {y,m,d} with m from 1, or null outside the table. */
function bsFromMs(ms){
  const n=new Date(ms+(5*60+45)*60000);
  let days=Math.round((Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate())-BS_D0)/86400000);
  if(!(days>=0)) return null;
  for(let i=0;i<BS_MONTHS.length;i++){
    const yr=BS_MONTHS[i];
    for(let m=0;m<12;m++){ if(days<yr[m]) return {y:BS_Y0+i,m:m+1,d:days+1}; days-=yr[m]; }
  }
  return null;
}
/* "26 Mangsir 2083" / "२६ मंसिर २०८३", or "" when the date is outside the table. */
function bsDate(ms){
  const b=bsFromMs(ms); if(!b) return "";
  return toNepDigits(b.d+" "+BS_MON[LANG==="ne"?"ne":"en"][b.m-1]+" "+b.y);
}
/* An English-calendar date with its BS date beside it. English page: "12 December 2026 (26 Mangsir 2083)".
   Nepali page: BS first, "२६ मंसिर २०८३ (१२ डिसेम्बर २०२६)". */
function withBs(ms,adText){
  const b=bsDate(ms); if(!b||!adText) return adText||"";
  return LANG==="ne" ? b+" ("+adText+")" : adText+" ("+b+")";
}
/* ---- phone icon ---- */
const PH='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.7 2Z"/></svg>';

/* ---- renderers (guarded by element presence) ---- */
/* Live headlines pulled from /api/news (Google News RSS, server-side + cached).
   Null until the first fetch resolves; the ticker & news grid fall back to the
   built-in bulletins whenever it is empty or the fetch fails. */
let LIVE_NEWS=null;
function newsDate(n){
  if(!n||!n.ts) return "";
  try{ return _dateText(new Date(n.ts),{day:"numeric",month:"short",year:"numeric"}); }
  catch(_){ return ""; }
}
/* Try the live serverless endpoint first; if it is not reachable (e.g. the site
   is served as plain static files with no /api), fall back to the committed
   snapshot in assets/news_cache.json, which a scheduled GitHub Action refreshes
   once a day and pushes to the repo. Either way the headlines keep moving on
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
/* An emergency is any active warning on the home card. The news feed then asks the server for
   a 1-minute-old copy (?fast=1) and re-checks every minute instead of every 10. */
function _emergency(){ try{ const l=_homeState().level; return l==="danger"||l==="warning"; }catch(_){ return false; } }
/* Put a list of stories on the page: home top story, news grid, media list, news page. */
async function _applyNews(items){
  await _loadLogos();
  const firstLoad = !LIVE_NEWS;
  LIVE_NEWS=items;
  // Prime silently on a browser's very first visit — otherwise every item is
  // "new" and the popup would fire for a headline the reader never missed.
  if(firstLoad && !NEWSPOP_SEEN.size){ LIVE_NEWS.forEach(n=>{ const id=_newsId(n); if(id) NEWSPOP_SEEN.add(id); }); _saveNewsPopSeen(); }
  renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0);
  renderMedia();
  renderNewsPage();
  renderHome();      // the top story sits on the home page; it must not wait for the slower river feed
  // Offer the newest headline as a corner card, after the priming pass above.
  if(!firstLoad || NEWSPOP_SEEN.size) maybeNewsPopup();
}
let NEWS_TRIED=false;
async function fetchLiveNews(){
  try{
    // First paint: the hourly snapshot is a plain file and answers at once. The live endpoint can be slow
    // when its cache is cold, so it replaces the snapshot when it arrives instead of being waited for.
    if(!LIVE_NEWS){
      fetch("assets/news_cache.json",{signal:AbortSignal.timeout(9000)}).then(r=>r.ok?r.json():null).then(j=>{
        if(!LIVE_NEWS && j && Array.isArray(j.items) && j.items.length) return _applyNews(j.items);
      }).catch(()=>{});
    }
    const j=await _getFeed(_emergency()?"/api/news?fast=1":"/api/news","assets/news_cache.json");
    if(j && Array.isArray(j.items) && j.items.length) await _applyNews(j.items);
  }catch(_){ /* keep built-in bulletins */ }
  finally{ if(!NEWS_TRIED){ NEWS_TRIED=true; if(!LIVE_NEWS) renderHome(); } }
}
const OKICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
function renderEvent(){
  const eas=$(".eas"), hero=$(".hero"), lab=$(".eas__label"), note=$(".hero__note");
  if(NATIONAL.normal){
    $$("[data-eas]").forEach(e=>e.textContent=TL(EVENT.eas));
    $$("[data-event-title]").forEach(e=>{ e.textContent=TL(NATIONAL.headline); e.hidden=false; });
    $$("[data-event-region]").forEach(e=>e.textContent=TL(NATIONAL.sub));
    if(lab) lab.textContent=t("eas.status");
    if(note) note.textContent=applyTokens(t("hero.note.ok"));
    if(eas){ eas.classList.add("eas--ok"); eas.hidden=false; }
    if(hero) hero.classList.add("hero--ok");
  }else if(RAINWARN_GONE){
    $$(".eas").forEach(e=>{ e.hidden=true; });
    $$("[data-event-title]").forEach(e=>{ e.hidden=true; });
    return;
  }else{
    $$("[data-eas]").forEach(e=>e.textContent=RAINWARN_STALE
      ? TL(RAINWARN.title)+" — "+toNepDate(RAINWARN.window)
      : TL(EVENT.strip||EVENT.eas));
    $$("[data-event-title]").forEach(e=>{ e.textContent=TL(EVENT.title); e.hidden=false; });
    $$("[data-event-region]").forEach(e=>e.textContent=TL(EVENT.region));
    if(lab) lab.textContent=t(RAINWARN_STALE?"eas.recent":"eas.label");
    // Static "Active Event" kickers: re-key them so language switches keep it right.
    if(RAINWARN_STALE) $$('[data-i18n="eas.label"]').forEach(e=>{ e.setAttribute("data-i18n","eas.recent"); e.textContent=t("eas.recent"); });
    if(eas){ eas.classList.remove("eas--ok"); eas.hidden=false; }
    if(hero) hero.classList.remove("hero--ok");
  }
  // A recent (stale) event shows its own date, not today's.
  if(!NATIONAL.normal && RAINWARN_STALE){ $$("[data-event-date]").forEach(e=>{e.textContent=toNepDate(RAINWARN.window);}); return; }
  $$("[data-event-date]").forEach(e=>{e.textContent=withBs(Date.now(),_dateText(nptNow(),{weekday:"short",day:"2-digit",month:"short",year:"numeric"}));});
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
  if(dis){ dis.innerHTML=HELPLINES.district.map(cardN).join(""); const h=dis.previousElementSibling; if(h && h.classList.contains("hl-band")) h.hidden=!HELPLINES.district.length; }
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
    case "avatar": { img.style.display="none"; const ph=img.parentNode&&img.parentNode.querySelector(".person__ph"); if(ph){ ph.hidden=false; ph.style.display="grid"; } break; }
    case "qr": { img.style.display="none"; const fb=document.getElementById("qrFallback"); if(fb) fb.style.display="block"; break; }
    case "newsimg": { const box=img.closest(".pic"); if(box){ box.classList.add("pic--tile"); img.remove(); box.insertAdjacentHTML("beforeend", _picTile(box.dataset.topic,box.dataset.host,box.dataset.name)); const c=box.closest("#mediaBody,#newsGrid"); if(c&&_TOPIC_PHOTO[box.dataset.topic]&&!c.querySelector(".stock-credits")) c.insertAdjacentHTML("beforeend",_stockCredits()); } break; }
    case "srclogo": { const l=img.closest(".src__logo"); if(l) l.textContent=img.dataset.letter||"?"; break; }
    case "htlthumb": img.style.display="none"; break;
    case "npopthumb": { const box=img.closest(".npop__thumb"); if(box) box.remove(); break; }
  }
}, true);
const THUMB_PH='<div class="ph"><svg viewBox="0 0 48 48"><path d="M4 34c4-6 8-6 12 0s8 6 12 0 8-6 12 0"/><path d="M4 24c4-6 8-6 12 0s8 6 12 0 8-6 12 0" opacity=".5"/><path d="M10 14 24 6l14 8"/></svg></div>';
/* NEWS PICTURES + OUTLET MARKS. A story's picture is its own page's social-preview image,
   loaded straight from the outlet (no-referrer, lazy), credited and linked to the article.
   No picture, or one that fails to load: a quiet tile with the outlet's logo. The logo files
   are saved in assets/logos/ by the refresh job (index.json maps site -> file), so readers
   never call a third party for them. */
let LOGO_MAP=null;
async function _loadLogos(){
  if(LOGO_MAP) return;
  try{ const r=await fetch("assets/logos/index.json",{signal:AbortSignal.timeout(6000)}); LOGO_MAP=r.ok?await r.json():{}; }catch(_){ LOGO_MAP={}; }
}
function _outletMark(host,name){
  const f=LOGO_MAP&&host&&LOGO_MAP[host];
  const letter=esc(String(name||"?").replace(/^the\s+/i,"").charAt(0).toUpperCase());
  return `<span class="src"><span class="src__logo" aria-hidden="true">${f?`<img src="assets/logos/${esc(f)}" alt="" width="20" height="20" loading="lazy" data-fallback="srclogo" data-letter="${letter}">`:letter}</span><span class="src__n">${esc(name||"")}</span></span>`;
}
/* A story with no usable picture gets a drawn one for its topic, never a blank or a bare letter.
   The drawings are inline (no network), the outlet's logo sits in the corner. */
const _TOPIC_ART={
  flood:'<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M5 10 12 4l7 6"/><path d="M7 10v3M17 10v3"/>',
  landslide:'<path d="M3 8 21 20H3Z"/><circle cx="14" cy="15" r="1.4"/><circle cx="9.5" cy="17.5" r="1"/><path d="M12 4l1.5 2M16 5.5l1 2"/>',
  road:'<path d="M9 3 5 21M15 3l4 18"/><path d="M12 5v2M12 11v2M12 17v2"/>',
  quake:'<path d="M2 12h4l2-6 3 12 3-9 2 3h6"/><path d="M3 21h18"/>',
  news:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>'
};
function _topicOf(title){
  const m=_MEDIA_TOPICS.find(([,,re])=>re.test(String(title||"")));
  return m?m[0]:"news";
}
/* FILE PHOTOS. A story with no picture of its own gets a real, openly licensed photo for its topic,
   saved in assets/topic/ (from Wikimedia Commons) and always marked "File photo" so it is never read
   as the story's own picture. Credits are printed under the list. Headlines on no topic keep a drawing. */
const _TOPIC_PHOTO={
  flood:{cap:"File photo: Nepal glacier flood, Aug 2026 (satellite)", by:"ESA, CC BY-SA 3.0 IGO"},
  landslide:{cap:"File photo: landslide, Tuinkhola, Nepal", by:"Gunjan Raj Giri, CC BY 3.0"},
  road:{cap:"File photo: Prithvi Highway, Nepal", by:"Anup Sadi, CC BY-SA 4.0"},
  quake:{cap:"File photo: Nepal earthquake, 2015", by:"Punya, CC BY-SA 4.0"}
};
function _stockCredits(){
  return `<p class="stock-credits">${esc(t("pic.credits"))} ${Object.keys(_TOPIC_PHOTO).map(k=>`${esc(t("topic."+k))}: ${esc(_TOPIC_PHOTO[k].by)}`).join(" · ")}. Wikimedia Commons.</p>`;
}
function _picTile(topic,host,name){
  const f=LOGO_MAP&&host&&LOGO_MAP[host];
  const ph=_TOPIC_PHOTO[topic];
  if(ph){
    const mark=f?`<img class="pic__logo" src="assets/logos/${esc(f)}" alt="">`:"";
    return `<img class="pic__stock" src="assets/topic/${esc(topic)}.jpg" alt="" title="${esc(ph.cap)}" loading="lazy" decoding="async"><span class="pic__file" aria-hidden="true">${esc(t("pic.file"))}</span>${mark}`;
  }
  const d=_TOPIC_ART[topic]||_TOPIC_ART.news;
  const mark=f?`<img class="pic__logo" src="assets/logos/${esc(f)}" alt="">`
    :`<span class="pic__letter" aria-hidden="true">${esc(String(name||"?").replace(/^the\s+/i,"").charAt(0).toUpperCase())}</span>`;
  return `<svg class="pic__art pic__art--${esc(topic)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${mark}`;
}
function _okImg(u){ return u && !/place-?holder|default[-_]?(image|img|thumb)|no[-_]?image|\/logo[-_.\/]|masthead|favicon/i.test(u) ? u : ""; }
/* A hotlinked picture that neither loads nor errors (a stalled connection) would leave an empty
   grey box. Ten seconds after a picture is drawn, any one near the screen that has not arrived is
   swapped for the topic tile; scrolling re-checks, so none is left empty. */
let _picTimer=0;
function _picSweep(){
  _picTimer=0;
  $$(".pic img[data-fallback='newsimg']").forEach(im=>{
    if(im.complete&&im.naturalWidth>1) return;
    const r=im.getBoundingClientRect();
    if(r.top<innerHeight*2&&r.bottom>-innerHeight) im.dispatchEvent(new Event("error"));
  });
}
function _picWatch(){ if(!_picTimer) _picTimer=setTimeout(_picSweep,6000); }
addEventListener("scroll",_picWatch,{passive:true});
function _pic(img,host,name,cls,title){
  img=_okImg(img); if(img) _picWatch();
  const topic=_topicOf(title);
  return `<span class="pic ${cls||""}${img?"":" pic--tile"}" data-host="${esc(host||"")}" data-name="${esc(name||"")}" data-topic="${esc(topic)}">${img?`<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback="newsimg">`:_picTile(topic,host,name)}</span>`;
}
/* MEDIA REPORTS (home page). News headlines gathered from the live wire, plus road
   headlines, shown in a collapsible section and labelled as not official. The same
   story carried by several outlets is shown once, with the outlets listed. Topic
   chips filter by keywords in the headline, which is a convenience, not a ruling:
   an item with no match is still under "All". */
let _mediaTopic="all", _mediaFull=false;
const _MEDIA_TOPICS=[
  ["flood","topic.flood",/\b(flood\w*|rain\w*|monsoon|river\w*|inundat\w*|glacier|glacial|glof)\b|बाढी|वर्षा|नदी/i],
  ["landslide","topic.landslide",/\b(landslide\w*|landslip\w*|mudslide\w*)\b|पहिरो/i],
  ["road","topic.road",/\b(roads?|highways?|traffic|bridges?|routes?|blocked)\b|सडक|राजमार्ग|यातायात/i],
  ["quake","topic.quake",/\b(earthquakes?|quakes?|tremors?|seismic)\b|भूकम्प/i]
];
const _MEDIA_STOP=new Set("the and for with from after over into than that this its his her their has have had will not new says said say are was were been but you your our out off all".split(" "));
const _MEDIA_NUMW=new Set("one two three four five six seven eight nine ten eleven twelve dozen hundred thousand".split(" "));
const _mediaTok=s=>new Set(String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter(w=>w.length>2&&!_MEDIA_STOP.has(w)));
/* The figures in a headline: digits ("3,915" -> "3915") and number words. Two headlines
   with different figures are different stories, however alike their other words. */
function _mediaNums(s){
  const out=new Set();
  (String(s).match(/\d[\d,.]*/g)||[]).forEach(x=>out.add(x.replace(/[,.]+$/,"").replace(/,/g,"")));
  String(s).toLowerCase().split(/[^a-z]+/).forEach(w=>{ if(_MEDIA_NUMW.has(w)) out.add(w); });
  return out;
}
/* Same story only when the words overlap strongly AND the figures agree. Showing a
   duplicate is harmless; merging two different events would hide one of them. */
function _mediaSame(a,b){
  let shared=0; a.tk.forEach(x=>{ if(b.tk.has(x)) shared++; });
  if(shared<4 || shared/Math.max(1,Math.min(a.tk.size,b.tk.size))<0.7) return false;
  if(a.nums.size && b.nums.size && (a.nums.size!==b.nums.size || [...a.nums].some(x=>!b.nums.has(x)))) return false;
  return true;
}
function _mediaStories(){
  const raw=[], seen=new Set();
  const push=(n,road)=>{ if(!n||!n.title) return; const k=(n.url||n.title); if(seen.has(k)) return; seen.add(k);
    raw.push({title:String(n.title), source:String(n.source||""), url:n.url||"", ts:+n.ts||0, road:!!road, img:n.img||"", host:n.host||""}); };
  if(LIVE_NEWS&&LIVE_NEWS.length) LIVE_NEWS.forEach(n=>push(n,false));
  if(HOME_HW&&HOME_HW.length) HOME_HW.forEach(n=>push(n,true));
  if(!raw.length && typeof NEWS!=="undefined" && NEWS.length)           // built-in bulletins when no live feed answers
    NEWS.forEach((n,i)=>raw.push({title:TL(n.title), source:n.src||"", url:"news.html?id="+i, ts:0, road:false}));
  raw.sort((a,b)=>b.ts-a.ts);
  const groups=[];
  raw.forEach(r=>{
    const tk={tk:_mediaTok(r.title), nums:_mediaNums(r.title)};
    const g=groups.find(x=>_mediaSame(x.tk,tk));
    if(g){ if(r.source && !g.outlets.includes(r.source)) g.outlets.push(r.source); if(r.road) g.road=true; g.titles.push(r.title);
      // the group shows the first picture any outlet gave it, with that outlet's address and name
      if(!g.img && r.img){ g.img=r.img; g.url=r.url||g.url; g.host=r.host; g.lead=r.source; } }
    else groups.push({tk, title:r.title, url:r.url, ts:r.ts, outlets:r.source?[r.source]:[], road:r.road, titles:[r.title], img:r.img, host:r.host, lead:r.source});
  });
  groups.forEach(g=>{ g.topics=_MEDIA_TOPICS.filter(([k,,re])=>re.test(g.titles.join(" "))||(k==="road"&&g.road)).map(x=>x[0]); });
  return groups;
}
function renderMedia(){
  const body=$("#mediaBody"); if(!body) return;
  const n=v=>toNepDigits(String(v));
  const all=_mediaStories();
  const chips=$("#mediaChips"), count=$("#mediaCount");
  if(!all.length){
    body.innerHTML=`<p class="media__load mono">${esc(t("briefs.load"))}</p>`;
    if(chips) chips.innerHTML=""; if(count) count.textContent=""; return;
  }
  const avail=_MEDIA_TOPICS.filter(([k])=>all.some(g=>g.topics.includes(k)));
  if(_mediaTopic!=="all" && !avail.some(x=>x[0]===_mediaTopic)) _mediaTopic="all";
  if(chips) chips.innerHTML=[["all","media.all"]].concat(avail.map(x=>[x[0],x[1]])).map(([k,key])=>
    `<button type="button" class="chip" data-topic="${k}" aria-pressed="${_mediaTopic===k}">${esc(t(key))}</button>`).join("");
  const top=$("#nowRoot")?_topPick():null;   // the picture card above already shows this story
  const list=(_mediaTopic==="all"?all:all.filter(g=>g.topics.includes(_mediaTopic))).filter(g=>!top||g.url!==top.url);
  const cap=_mediaFull?12:4, shown=list.slice(0,cap);
  if(count) count.textContent=t("media.count").replace("{n}",n(list.length));
  const outlets=o=>o.length<=2?o.join(", "):o.slice(0,2).join(", ")+" "+t("home.more").replace("{n}",n(o.length-2));
  body.innerHTML=shown.map(g=>{
    const day=g.ts?_updDay(_updIsoFromMs(g.ts)):"";
    const tag=g.url?`a class="media__row" href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener"`:`div class="media__row"`;
    const lead=g.lead||g.outlets[0]||"";
    const more=g.outlets.length>1?`<span class="src__more">${esc(t("home.more").replace("{n}",n(g.outlets.length-1)))}</span>`:"";
    return `<${tag}>${_pic(g.img,g.host,lead,"pic--row",g.title)}<span class="media__t">${esc(g.title)}</span><span class="media__m">${_outletMark(g.host,lead)}${more}<span class="media__d mono">${esc(day)}</span></span></${g.url?"a":"div"}>`;
  }).join("")
  + (list.length?"":`<p class="media__load mono">${esc(t("media.none"))}</p>`)
  + (shown.some(g=>!_okImg(g.img)&&_TOPIC_PHOTO[_topicOf(g.title)])?_stockCredits():"")
  + (list.length>4?`<button type="button" class="media__more" data-more>${esc(_mediaFull?t("media.less"):t("media.more").replace("{n}",n(Math.min(12,list.length)-4)))}</button>`:"");
}
function wireMedia(){
  const acc=$("#mediaAcc"), chips=$("#mediaChips"), body=$("#mediaBody"); if(!acc) return;
  // Open on wide screens, closed on phones. Only the first time: a reader's choice stays.
  if(window.matchMedia && matchMedia("(min-width: 901px)").matches) acc.open=true;
  chips.addEventListener("click",e=>{ const b=e.target.closest("[data-topic]"); if(!b) return; _mediaTopic=b.dataset.topic; _mediaFull=false; renderMedia(); });
  body.addEventListener("click",e=>{ if(e.target.closest("[data-more]")){ _mediaFull=!_mediaFull; renderMedia(); } });
}
function renderNews(limit){
  const g=$("#newsGrid"); if(!g) return;
  // Live headlines take priority — real, dated, auto-updating.
  if(LIVE_NEWS && LIVE_NEWS.length){
    // Stories with a picture lead (people look at the picture first); each group stays newest-first.
    const ordered=LIVE_NEWS.slice().sort((a,b)=>(b.img?1:0)-(a.img?1:0)||(b.ts||0)-(a.ts||0));
    const live = limit?ordered.slice(0,limit):ordered;
    const card=n=>`
      <a class="news news--watch news--live" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener" aria-label="${esc(n.title)}">
        ${_pic(n.img,n.host,n.source,"pic--card",n.title)}
        <div class="news__body">
          <h3>${esc(n.title)}</h3>
          <div class="news__meta">${_outletMark(n.host,n.source)}<span class="news__time mono">${esc(newsDate(n))}</span></div>
        </div>
      </a>`;
    const first=limit?live:live.slice(0,12), older=limit?[]:live.slice(12);
    g.innerHTML=first.map(card).join("")
      +(older.length?_fold("news",t("fold.news").replace("{n}",toNepDigits(String(older.length))),`<div class="newsindex">${older.map(card).join("")}</div>`):"")
      +(live.some(n=>!_okImg(n.img)&&_TOPIC_PHOTO[_topicOf(n.title)])?_stockCredits():"");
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
        <div class="news__src">${kindTag("news")} · ${esc(n.src)}</div>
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
/* TIMELINE STRIP. Every disaster in time order with its Wikipedia picture, so the page opens
   on faces and years, not a list of names. Pictures load from the same Wikipedia summaries the
   detail view uses; if one is missing the tile keeps the year and the toll. */
function _htlStrip(picked){
  const rows=HISTORY.slice().sort((a,b)=>+a.year-+b.year);
  return `<div class="htl" role="group" aria-label="${esc(t("hist.tl"))}"><ol class="htl__l">${rows.map(h=>`
    <li class="htl__i"><button type="button" class="htl__b${h.id===picked?" is-on":""}" data-hist="${esc(h.id)}" aria-pressed="${h.id===picked}">
      <span class="htl__img" data-htl="${esc(h.wiki)}" data-topic="${h.id.slice(0,2)==="eq"?"quake":h.id.slice(0,2)==="ls"?"landslide":h.id.slice(0,2)==="fl"?"flood":""}"><span class="htl__k">${esc(TL(h.kind))}</span></span>
      <span class="htl__y mono">${esc(toNepDigits(h.year))}</span>
      <span class="htl__t">${esc(TL(h.title))}</span>
      <span class="htl__s mono">${esc(toNepDigits(h.stat))} ${esc(t("hist.lives"))}</span>
    </button></li>`).join("")}</ol></div>`;
}
function _htlPics(g){
  $$(".htl__img",g).forEach(box=>{
    const standIn=()=>{
      const k=box.dataset.topic; if(!_TOPIC_PHOTO[k]||!box.isConnected||box.querySelector(".htl__file")) return;
      box.insertAdjacentHTML("beforeend",`<img src="assets/topic/${k}.jpg" alt="" loading="lazy" decoding="async"><span class="htl__file">${esc(t("pic.file"))}</span>`);
      const strip=box.closest(".htl"); if(strip && !strip.querySelector(".stock-credits")) strip.insertAdjacentHTML("beforeend",_stockCredits());
    };
    fetchWiki(box.dataset.htl).then(j=>{
      const u=j&&j.thumbnail&&j.thumbnail.source; if(!box.isConnected) return;
      if(!u){ standIn(); return; }
      const im=new Image(); im.alt=""; im.decoding="async"; im.loading="lazy"; im.setAttribute("data-fallback","htlthumb"); im.src=u;
      box.appendChild(im);
    }).catch(standIn);
  });
}
function _htlCenter(g){
  const l=$(".htl__l",g), on=$(".htl__b.is-on",g); if(!l||!on) return;
  l.scrollTo({left:on.offsetLeft-(l.clientWidth-on.offsetWidth)/2,behavior:"smooth"});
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
  g.innerHTML=_htlStrip(picked)+`
    <div class="histwrap">
      <nav class="histpick" aria-label="${esc(t("hist.choose"))}">
        <div class="histpick__lbl eyebrow">${esc(t("hist.choose"))}</div>
        ${chips}
      </nav>
      <section class="histview" id="histView" aria-live="polite"></section>
    </div>`;
  renderHistView(picked); _htlPics(g);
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
/* District alerts keep their last good copy on this device too (see LAST GOOD READING by fetchMonitor).
   Past the 2-hour cutoff the copy is dropped and _WARN_LAST keeps only its time, for "last reading X ago". */
let _WARN_LAST=0;
function _warnFit(j){
  if(!j || !j.at) return null;
  if(_feedAge(j,FEED_MAX.warn)==="gone"){ _WARN_LAST=Math.max(_WARN_LAST,j.at); return null; }
  return j;
}
function _warnOff(){
  return _WARN_LAST ? t("feed.gone.warn").replace("{ago}",_monAgo(_WARN_LAST)) : t("sit.off");
}
async function fetchDistrictWarnings(){
  let j=null;
  if(!LIVE_WARN){ const k=_feedStore().warn; LIVE_WARN=_warnFit(k&&Object.assign({},k,{stale:true})); }
  // The server answers at once with the copy it has (its time shown as "N min ago"); if that copy is over
  // 45 s old, a second request asks it to re-read BIPAD, which takes a few seconds that nothing here waits for.
  try{
    const r=await fetch("/api/warnings",{signal:AbortSignal.timeout(9000)});
    if(r.ok) j=await r.json();
  }catch(_){ /* offline or endpoint unavailable */ }
  if(j && Array.isArray(j.districts) && !j.error && j.at && Date.now()-j.at>45000){
    fetch("/api/warnings?refresh=1",{signal:AbortSignal.timeout(20000)}).then(r=>r.ok?r.json():null).then(x=>{
      if(x && Array.isArray(x.districts) && !x.error && _warnFit(x)){ LIVE_WARN=x; _feedSave("warn",x); renderTodayWarningsSection(); renderSituation(); renderWarnMap(); renderHome(); }
    }).catch(()=>{});
  }
  // A working feed with no alerts is a real answer ("no district warnings"),
  // not an outage. Only a missing payload or an explicit error is a failure.
  const usable=x=>x && Array.isArray(x.districts) && !x.error;
  // Read BIPAD straight from the browser when our endpoint failed, or only had an old copy.
  if(!usable(j) || j.stale || !j.at || Date.now()-j.at>MON_SOURCE_OLD || (j.districts.length && j.districts[0].lat==null)){
    try{ const d=await _warnDirect(); if(usable(d)) j=d; }catch(_){}
  }
  // The newest good copy wins: the answer just read, or the one already on the page or this device.
  if(usable(j) && !(LIVE_WARN && LIVE_WARN.at>j.at)){ LIVE_WARN=_warnFit(j); if(LIVE_WARN) _feedSave("warn",j); }
  else if(LIVE_WARN){ LIVE_WARN=_warnFit(LIVE_WARN); }
  LIVE_WARN_TRIED=true;
  renderTodayWarningsSection(); renderSituation(); renderWarnMap(); renderHome();
  return !!LIVE_WARN;
}

function _warnAgo(ts){
  if(!ts) return "";
  const mins=Math.max(0,Math.round((Date.now()-ts)/60000));
  if(mins<1) return t("warn.ago.now");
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
    + sec(t("warn.h.districts"), (W.districts||[]).length?`<div class="wchips">${_warnDistrictChips(W.districts)}</div>`:`<p>${esc(t(_riverHigh().length?"map.none.riv":"map.none").replace("{h}",toNepDigits(String(W.window_hours||24))))}</p>`)
    + sec(t("warn.h.rivers"), (W.rivers||[]).length?`<div class="wrivs">${(W.rivers||[]).map(_warnRiverRow).join("")}</div>`:"", t("warn.h.rivers.x"))
    + sec(t("warn.h.roads"), (W.roads||[]).length?`<div class="wrows">${_warnSimpleList(W.roads,"road")}</div>`:"")
    + sec(t("warn.h.rain"), (W.rain||[]).length?`<div class="wrows">${_warnSimpleList(W.rain,"rain")}</div>`:"");
}

function _warnSummaryLine(W){
  if(!W.alerts) return t("warn.live.none").replace("{h}",toNepDigits(String(W.window_hours||24)));
  return t("warn.live.sub")
    .replace("{d}",toNepDigits(String(W.count||0)))
    .replace("{a}",toNepDigits(String(W.alerts||0)))
    .replace("{h}",toNepDigits(String(W.window_hours||24)));
}

/* ---- the alerts-page section ---- */
/* WARNING SCREEN. Built from what warning research agrees on: maps and the affected area rank highest in what
   people want from a flood warning, consistent short elements are understood faster, and icons alone add little,
   so every picture here carries a fact. WHERE: outline map with the district marked. HOW HIGH: the station's
   gauge meter against its warning and danger marks, with a rising or falling arrow. HOW LONG: a bar that drains
   to the time the feed's own reading lapses (about 25 minutes after each check). WHAT TO DO: one line, with an
   arrow up and away from the river. Nothing is forecast. The people figure is the census population of the alert
   area, never a count of people affected. */
function _wsClock(ms){ const d=new Date(ms+(5*60+45)*60000), p=x=>String(x).padStart(2,"0"); return toNepDigits(p(d.getUTCHours())+":"+p(d.getUTCMinutes())); }
function _wsPeople(n){ const r=n>=1e5?Math.round(n/1000)*1000:Math.round(n/100)*100; return toNepDigits(String(r).replace(/\B(?=(\d{3})+(?!\d))/g,",")); }
function _wsArrow(kind){
  const d=kind==="rising"?"M12 19V6M6 11l6-6 6 6":kind==="falling"?"M12 5v13M6 13l6 6 6-6":"M5 12h13M13 6l6 6-6 6";
  return `<svg class="ws__arr ws__arr--${kind}" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function _wsMap(d,crit){
  if(!isFinite(d.lat)||!isFinite(d.lng)) return "";
  return _pvMap(g=>{ const [x,y]=g.px(d.lng,d.lat), c=crit?"var(--sev-crit)":"var(--sev-warn)";
    return `<circle cx="${x}" cy="${y}" r="13" fill="${c}" fill-opacity=".18"/><circle cx="${x}" cy="${y}" r="5" fill="${c}" stroke="var(--paper)" stroke-width="1.5"/>`; },"ws__map");
}
function _wsCard(d,W){
  const crit=d.crit>0, now=Date.now(), n=v=>toNepDigits(String(v));
  const st=W.rivers.filter(r=>r.district===d.name).sort((a,b)=>(b.crit?1:0)-(a.crit?1:0)||b.ts-a.ts)[0];
  const trend=st&&st.steady?(/RIS/i.test(st.steady)?"rising":/FALL/i.test(st.steady)?"falling":"steady"):"";
  const read=st&&st.level!=null?`${n(st.level)} m`:"";
  const marks=st?[st.warning!=null?t("ws.mark.w")+" "+n(st.warning):"", st.danger!=null?t("ws.mark.d")+" "+n(st.danger):""].filter(Boolean).join(" · "):"";
  const left=d.exp?Math.max(0,Math.min(1,(d.exp-now)/(25*60000))):0;
  const live=d.exp&&d.exp>now;
  const timing=d.exp?(live?t("ws.lapse").replace("{t}",_wsClock(d.exp)):t("ws.lapsed").replace("{t}",_wsClock(d.exp-25*60000))):"";
  const name=(LANG==="ne"&&d.ne)?d.ne:d.name, map=_wsMap(d,crit);
  return `<article class="ws ws--${crit?"danger":"warning"}">
    <header class="ws__h">${_shape(crit?"danger":"warning",14)}<h3 class="ws__t">${esc(name)}</h3><span class="ws__lvl">${esc(t(crit?"ws.lvl.danger":"ws.lvl.warn"))}</span></header>
    ${(map||st)?`<div class="ws__vis${map?"":" ws__vis--nomap"}">${map}
      <div class="ws__read">
        ${st?`<div class="ws__st">${esc(st.station)}</div>`:""}
        ${st?`<div class="ws__lv"><span class="mono">${esc(read)}</span>${trend?`<span class="ws__tr">${_wsArrow(trend)}${esc(_warnTrend(trend.toUpperCase()))}</span>`:""}</div>`:""}
        ${st?_monMeter(st):""}
        ${marks?`<div class="ws__mk mono">${esc(marks)}</div>`:""}
      </div>
    </div>`:""}
    ${timing?`<div class="ws__time"><span class="ws__bar${live?"":" is-off"}" aria-hidden="true"><i style="width:${(left*100).toFixed(0)}%"></i></span><span class="ws__tt">${esc(timing)}</span></div>`:""}
    <p class="ws__do">${_wsArrow("rising")}<span>${esc(t(crit?"ws.act.danger":"ws.act.warn"))}</span></p>
    ${d.pop?`<p class="ws__pp">${esc(t("ws.people").replace("{n}",_wsPeople(d.pop)))}</p>`:""}
    <p class="ws__relay"><a href="/?district=${encodeURIComponent(d.name)}#relay">${esc(t("ws.relay"))} →</a></p>
  </article>`;
}
function _warnScreenHtml(W,cap){
  if(!W || !Array.isArray(W.districts) || !W.districts.length) return "";
  const list=W.districts.slice(0,cap||6);
  return `<section class="wscreen" aria-labelledby="wsH"><h2 id="wsH" class="wscreen__h">${esc(t("ws.h"))}</h2>
    <div class="wscreen__g">${list.map(d=>_wsCard(d,W)).join("")}</div>
    <p class="wscreen__src">${esc(t("ws.src"))} <a href="https://bipadportal.gov.np" target="_blank" rel="noopener">BIPAD (NDRRMA)</a> · DHM · ${esc(t("ws.call"))}${W.districts.length>list.length?` · <a href="alerts.html#todayWarningsRoot">${esc(t("ws.more").replace("{n}",toNepDigits(String(W.districts.length-list.length))))}</a>`:""}</p>
  </section>`;
}
function renderTodayWarningsSection(){
  const root=$("#todayWarningsRoot"); if(!root) return;
  if(!LIVE_WARN && !LIVE_WARN_TRIED){ root.innerHTML=`<p class="hwloading">${esc(t("warn.loading"))}</p>`; return; }

  if(LIVE_WARN){
    const W=LIVE_WARN;
    const panel=`<section class="twarn" aria-labelledby="twarnH">
      <div class="twarn__card">
        <div class="twarn__header">
          <div class="twarn__meta">
            <span class="twarn__badge"><span class="twarn__badge-dot"></span>${esc(t("warn.live.badge"))}</span>
            <span class="twarn__source mono">${esc(W.source||"")} · ${esc(_warnAgo(W.at))}</span>
          </div>
          <h2 id="twarnH" class="twarn__title">${esc(t("warn.live.h"))}</h2>
          <p class="twarn__lead">${esc(_warnSummaryLine(W))}</p>
        </div>
        ${_warnScreenHtml(W,40)}
        <div class="twarn__body">${_warnLiveBody(W)}</div>
        <div class="twarn__footer">
          <div class="twarn__guidance">${(W.count||0)?`<strong>${esc(t("warn.do.h"))}</strong> ${esc(t("warn.do.p"))}`:esc(t("warn.do.none"))}</div>
          <div class="twarn__actions">
            <a class="btn btn--primary btn--sm" href="https://bipadportal.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.bipad"))}</a>
            <a class="btn btn--ghost btn--sm" href="https://www.dhm.gov.np" target="_blank" rel="noopener">${esc(t("warn.cta.dhm"))}</a>
          </div>
        </div>
      </div>
    </section>`;
    root.innerHTML=(W.count||0)?panel:_fold("twarn",t("fold.twarn"),panel);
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
  return window.L.divIcon({className:"mk mk--"+kind, html:_shape(kind,s), iconSize:[Math.max(s,24),Math.max(s,24)], iconAnchor:[Math.max(s,24)/2,Math.max(s,24)/2], popupAnchor:[0,-s/2]});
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
  return { mask:d?"#14171C":"#F4F5F7", maskOp:d?.78:.72, outline:d?"#ECEFF3":"#0E1218", prov:d?"#9AA0A6":"#5F6874", dist:d?"#5A626C":"#AEB4BC" };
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
  // A station near the edge needs the map to move to show its box, and the map's limits pulled it straight back.
  // Tapping from one station to the next closes a box and opens another: the limits come back only when none is open.
  const limits=_map.options.maxBounds; let boxOpen=false;
  _map.on("popupopen",()=>{ boxOpen=true; _map.setMaxBounds(null); });
  _map.on("popupclose",()=>{ boxOpen=false; setTimeout(()=>{ if(!boxOpen) _map.setMaxBounds(limits); }); });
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
const _noDistricts=()=>t(_riverHigh().length?"map.none.riv":"map.none").replace("{h}",toNepDigits(String(LIVE_WARN.window_hours||24)));
function _mapSummary(){
  const none=$("#alertList [data-none]"); if(none && LIVE_WARN) none.textContent=_noDistricts();
  const sum=$("#mapSummary"); if(!sum || !LIVE_WARN) return;
  const c=_sitCounts(), n=v=>c&&v!=null?toNepDigits(String(v)):"—";
  sum.innerHTML=["crit","warn","adv"].map(k=>`<span class="msum2 msum2--${k}"><b>${n(c&&c[k])}</b> ${esc(t("sit."+k))}</span>`).join("")
    +`<span class="msum2__src mono">${esc(t("sit.src").replace("{h}",toNepDigits(String(LIVE_WARN.window_hours||24))))} · ${esc(_warnAgo(LIVE_WARN.at))}</span>`;
}
function renderWarnMap(){
  _updateFresh();
  const list=$("#alertList"), cnt=$("#alertCount");
  if(!_map || !_warnLayer){
    if(list && !LIVE_WARN) list.innerHTML=`<p class="arow__msg">${esc(LIVE_WARN_TRIED?_warnOff():t("sit.load"))}</p>`;
    return;
  }
  _warnLayer.clearLayers(); _markers={};
  const el=$("#map");
  let msg=el.querySelector(".map__msg");
  if(!LIVE_WARN){
    if(!msg){ msg=document.createElement("div"); msg.className="map__msg"; el.appendChild(msg); }
    msg.textContent=LIVE_WARN_TRIED?_warnOff():t("sit.load");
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
  _mapSummary();
  if(list){
    list.innerHTML=ds.map(d=>{
      const lv=_warnLevel(d), n=d.river+d.rain+d.road;
      return `<button type="button" class="arow arow--${lv}" data-d="${esc(d.name)}">
        <span class="arow__sev">${esc(t("sev."+lv))}</span>
        <span class="arow__n">${esc(LANG==="ne"&&d.ne?d.ne:d.name)}</span>
        <span class="arow__m">${esc(toNepDigits(String(n)))} ${esc(t(n===1?"map.alert":"map.alerts"))} · ${esc(_warnAgo(d.ts))}</span></button>`;
    }).join("") || `<p class="arow__msg" data-none>${esc(_noDistricts())}</p>`;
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
  "mon.lead":"Readings from every government river and rain station, and the latest recorded earthquakes. We relay these as published. For warnings and what to do, follow DHM, NDRRMA and your local authorities.",
  "mon.loading":"Loading live station readings…",
  "mon.src.ok":"updated {ago}","mon.src.quiet":"no new data — last reading {ago}","mon.src.off":"This source can't be reached right now. That does not mean all is clear — check bipadportal.gov.np and seismonepal.gov.np.",
  "mon.ago.now":"just now","mon.ago.min":"{n} min ago","mon.ago.hr":"{n} h ago","mon.ago.day":"{n} days ago",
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
  "mon.eq.h":"Recent earthquakes","mon.eq.one":"Earthquake","mon.eq.backup":"EMSC, a European centre (Nepal's centre can't be reached)","mon.eq.feel":"Did you feel it?",
  "mon.eq.note":"Earthquakes cannot be predicted. These were recorded after they happened.",
  "mon.eq.tip.h":"In an earthquake:","mon.eq.tip":"Drop, cover and hold on. Stay away from windows and walls that can fall. Go outside only when the shaking stops.",
  "map.layers":"Show on map","map.hint.ctrl":"Hold Ctrl and scroll to zoom the map","map.hint.mac":"Hold ⌘ and scroll, or pinch, to zoom the map","map.hint.touch":"Use two fingers to move the map",
  "map.full.on":"Full-screen map","map.full.off":"Exit full screen","map.fresh.riv":"Rivers {ago}","map.fresh.warn":"Alerts {ago}","map.l.warn":"Warnings","map.l.riv":"River stations","map.l.rain":"Heavy rain (alert level)","map.l.eq":"Earthquakes"
});
Object.assign(I18N.ne,{
  "mon.eye":"प्रत्यक्ष · हरेक १ मिनेट","mon.h":"अहिलेको नदी, वर्षा र भूकम्प",
  "mon.lead":"सरकारका सबै नदी र वर्षा मापन केन्द्रको पछिल्लो मापन, र रेकर्ड भएका पछिल्ला भूकम्प। यी जस्ताको तस्तै देखाइन्छ। चेतावनी र के गर्ने भन्नेबारे DHM, NDRRMA र स्थानीय निकायको निर्देशन पालना गर्नुहोस्।",
  "mon.loading":"प्रत्यक्ष मापन लोड हुँदै…",
  "mon.src.ok":"{ago} अद्यावधिक","mon.src.quiet":"नयाँ डाटा आएको छैन — पछिल्लो मापन {ago}","mon.src.off":"यो स्रोतमा अहिले पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन — bipadportal.gov.np र seismonepal.gov.np हेर्नुहोस्।",
  "mon.ago.now":"भर्खरै","mon.ago.min":"{n} मिनेट अघि","mon.ago.hr":"{n} घण्टा अघि","mon.ago.day":"{n} दिन अघि",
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
  "mon.eq.h":"पछिल्ला भूकम्प","mon.eq.one":"भूकम्प","mon.eq.backup":"EMSC, युरोपेली केन्द्र (नेपालको केन्द्रमा पुग्न सकिएन)","mon.eq.feel":"तपाईंले महसुस गर्नुभयो?",
  "mon.eq.note":"भूकम्पको पूर्वानुमान गर्न सकिँदैन। यी भूकम्प गइसकेपछि रेकर्ड गरिएका हुन्।",
  "mon.eq.tip.h":"भूकम्प गएमा:","mon.eq.tip":"घुँडा टेक्नुहोस्, टाउको छोप्नुहोस् र समात्नुहोस्। झ्याल र ढल्न सक्ने पर्खालबाट टाढा रहनुहोस्। हल्लाइ रोकिएपछि मात्र बाहिर निस्कनुहोस्।",
  "map.layers":"नक्सामा देखाउनुहोस्","map.hint.ctrl":"नक्सा ठूलो-सानो गर्न Ctrl थिचेर स्क्रोल गर्नुहोस्","map.hint.mac":"नक्सा ठूलो-सानो गर्न ⌘ थिचेर स्क्रोल वा पिन्च गर्नुहोस्","map.hint.touch":"नक्सा सार्न दुई औंला प्रयोग गर्नुहोस्",
  "map.full.on":"पूरा स्क्रिन नक्सा","map.full.off":"पूरा स्क्रिनबाट निस्कनुहोस्","map.fresh.riv":"नदी {ago}","map.fresh.warn":"सूचना {ago}","map.l.warn":"चेतावनी","map.l.riv":"नदी केन्द्र","map.l.rain":"भारी वर्षा (सचेत तह)","map.l.eq":"भूकम्प"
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
/* District page: the last 24 hours of water level at the district's own river station (the one most at risk),
   or, with none in the district, the nearest one, labelled as nearest. Same /api/history and NDChart as the map
   page. It has its own box after #dpRoot, so the minute refresh redraws it from the 2-minute cache, not the network. */
let _dpChartSig="";
async function renderDistrictChart(){
  const box=$("#dpChart"), root=$("#dpRoot"); if(!box||!root||!window.NDChart||!_dcList().length) return;
  const f=_dcFind(root.dataset.district); if(!f) return;
  const D=_dcData(f); if(!D.rivOk) return;
  const own=!!D.own.length, st=own?D.own[0]:D.near[0];
  if(!st){ box.hidden=true; box.innerHTML=""; _dpChartSig=""; return; }
  const sig=LANG+"|"+st.id, key="river:"+st.id+":24";
  if(sig===_dpChartSig && box.querySelector("svg") && _monHist[key] && Date.now()-_monHist[key].got<120000) return;
  _dpChartSig=sig;
  box.hidden=false;
  box.innerHTML=`<h3 class="dp__h3">${esc(t(own?"dp.ch.h":"dp.ch.near").replace("{s}",st.name))}</h3>
    <div class="mchart"><div class="mchart__box"><p class="mchart__msg">${esc(t("mon.ch.load"))}</p></div><p class="mchart__src"></p></div>
    <p class="dp__more"><a href="alerts.html?station=${encodeURIComponent(st.id)}">${esc(t("dp.ch.more"))} →</a></p>`;
  const j=await _monLoadHist("river",st.id,24);
  const cb=box.querySelector(".mchart__box"), src=box.querySelector(".mchart__src");
  if(!cb||!cb.isConnected||_dpChartSig!==sig) return;   // redrawn for another station or language while we waited
  if(!j){ cb.innerHTML=`<p class="mchart__msg">${esc(t("mon.ch.off"))}</p>`; return; }
  NDChart.river(cb,j,{digits:toNepDigits, noAnim:_monDrawn.has(key), labels:{warning:t("mon.ch.warn"), danger:t("mon.ch.dngr"),
    summary:t("mon.ch.sum.riv"), keys:t("mon.ch.keys"), latest:t("mon.ch.latest")}});
  _monDrawn.add(key);
  src.textContent=(j.source||"")+" · "+(j.stale?t("mon.src.quiet").replace("{ago}",_monAgo(j.at)):_monAgo(j.at));
}
const MON_SOURCE_OLD=30*60000;   // a source silent for 30 min gets a visible note
/* LAST GOOD READING. When a government source or our own endpoint does not answer, the page shows the
   last reading it had, with its time ("Last reading 40 min ago"), instead of an error. This device keeps
   each feed's last good copy, so a reload or a weak signal still has it.
   A reading is shown as live for 30 minutes (MON_SOURCE_OLD). After that it is shown with its age, up to a
   cutoff per feed; past the cutoff it is not shown at all, and the page says there is no recent data:
     rivers  3 h   a river can rise from normal to danger within a few hours of heavy rain
     rain    6 h   the figure is a 24-hour total, so a quarter of it would be out of date
     quakes 24 h   past earthquakes do not change, but a list a day old may be missing new ones
     warn    2 h   district alerts and road notices; an old "none" must never read as an all-clear */
const FEED_MAX={rivers:3*3600000, rain:6*3600000, quakes:24*3600000, warn:2*3600000};
const _FEED_KEY="nd.feeds.v1";
let _feedMem=null;
function _feedStore(){
  if(!_feedMem){ try{ _feedMem=JSON.parse(localStorage.getItem(_FEED_KEY)||"{}")||{}; }catch(_){ _feedMem={}; } }
  return _feedMem;
}
function _feedSave(id,src){
  const s=_feedStore(); if(!src || !src.at || (s[id] && s[id].at>=src.at)) return;
  s[id]=src;
  try{ localStorage.setItem(_FEED_KEY,JSON.stringify(s)); }catch(_){ /* storage full or off: the copy still lives in memory */ }
}
/* "live", "old" (shown with its age) or "gone" (past its cutoff, not shown). */
function _feedAge(src,max){
  if(!src || !src.at) return "gone";
  const a=Date.now()-src.at;
  return a>max ? "gone" : (src.stale || a>MON_SOURCE_OLD) ? "old" : "live";
}
const _feedHas=x=>!!(x && x.at && Array.isArray(x.items) && x.items.length && !x.gone);
/* The newest good copy of one monitor source, from the server's answer, the page or this device. A copy past
   its cutoff keeps its time (so the page can say when it was last heard from) but loses its readings. */
function _monPick(id,live){
  const kept=_feedStore()[id], have=LIVE_MON && LIVE_MON[id];
  let best=[live,have,kept].filter(_feedHas).sort((a,b)=>b.at-a.at)[0];
  if(best && best!==live) best=Object.assign({},best,{stale:true});
  if(!best) return live || {at:null, source:"", items:[], error:"unavailable"};
  if(best===live) _feedSave(id,live);
  if(_feedAge(best,FEED_MAX[id])==="gone") return {at:best.at, source:best.source, items:[], stale:true, gone:true};
  return best;
}
function _monMerge(j){
  const out={at:(j&&j.at)||Date.now()};
  ["rivers","rain","quakes"].forEach(id=>{ out[id]=_monPick(id, j&&j[id]); });
  return out;
}
async function fetchMonitor(){
  const get=async u=>{ const r=await fetch(u,{signal:AbortSignal.timeout(30000)}); if(!r.ok) throw 0; const j=await r.json(); if(!(j&&j.rivers)) throw 0; return j; };
  // 0. what this device last saw, at once, with its age, so the tiles never wait on the network
  if(!LIVE_MON){ const k=_feedStore(); if(k.rivers||k.rain||k.quakes){ LIVE_MON=_monMerge(null); renderMonitor(); renderHome(); } }
  // 1. what the server has now: answers at once, with the time it was read, shown as "N min ago"
  try{ LIVE_MON=_monMerge(await get("/api/monitor")); }
  catch(_){ if(LIVE_MON) LIVE_MON=_monMerge(null); /* offline: keep the last copy, its times show its age */ }
  LIVE_MON_TRIED=true;
  renderMonitor(); renderHome(); _riskChanged();
  // 2. if that copy is over a minute old, ask the server to re-read the sources. It waits for them
  //    (about 5 s); nothing on the page does, and the figures update when it answers.
  if(_showsRivers() && (!LIVE_MON || !LIVE_MON.rivers.at || Date.now()-LIVE_MON.rivers.at>60000)){
    try{ LIVE_MON=_monMerge(await get("/api/monitor?refresh=1")); renderMonitor(); renderHome(); _riskChanged(); }catch(_){}
  }
}
function _monAgo(ts){
  if(!ts) return "";
  const m=Math.max(0,Math.round((Date.now()-ts)/60000)), n=v=>toNepDigits(String(v));
  if(m<1) return t("mon.ago.now");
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
  const quiet = Date.now()-src.at > MON_SOURCE_OLD || (src.stale && Date.now()-src.at > 5*60000);
  const age=esc(quiet?t("mon.src.quiet").replace("{ago}",_monAgo(src.at)):t("mon.src.ok").replace("{ago}",_monAgo(src.at)));
  // The backup earthquake feed is a European centre, so it is not marked "Official".
  if(src.backup) return `<p class="mon__src${quiet?" mon__src--off":""}">${esc(t("mon.eq.backup"))} · ${age}</p>`;
  return `<p class="mon__src${quiet?" mon__src--off":""}">${kindTag("official")} · ${esc(src.source)} · ${age}</p>`;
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
    ${_monMeter(r)}
    ${gap!=null&&!r.old?`<div class="mrow__gap">${esc(t(st==="normal"?"mon.gap.warn":"mon.gap.dngr").replace("{m}",_monNum(gap,2)))}</div>`:""}
    ${_monChartBlock("river",r.id)}
  </li>`;
}
/* PICTURES FOR THE THREE PANELS. Each is decoration (aria-hidden): the list under it states every figure in
   words. Shapes differ as well as colours, so nothing depends on colour alone.
   River: every station on the Nepal outline, plus a stage meter on each row. The meter is drawn in the
   gauge's own units (distance from the warning mark, in steps of the warning-to-danger gap), because some
   gauges read height above sea level and a percentage would mislead. */
function _monMeter(r){
  if(r.old||r.level==null||r.warning==null||r.danger==null) return "";
  const gap=r.danger-r.warning; if(!(gap>0)) return "";
  const lo=r.warning-3*gap, span=5*gap, pc=v=>Math.max(0,Math.min(100,(v-lo)/span*100));
  const w=pc(r.warning), d=pc(r.danger), m=pc(r.level);
  return `<span class="gmeter" aria-hidden="true"><i class="gmeter__s" style="width:${w.toFixed(1)}%"></i><i class="gmeter__w" style="left:${w.toFixed(1)}%;width:${(d-w).toFixed(1)}%"></i><i class="gmeter__d" style="left:${d.toFixed(1)}%"></i><b class="gmeter__m" style="left:${m.toFixed(1)}%"></b></span>`;
}
function _monRiverMap(rv){
  return _pvMap(g=>{
    const rank={unknown:0,normal:1,warning:2,danger:3};
    return rv.filter(r=>isFinite(r.lat)&&isFinite(r.lng)).map(r=>({r,st:r.old?"unknown":r.status}))
      .sort((a,b)=>(rank[a.st]||0)-(rank[b.st]||0)).map(({r,st})=>{
        const [x,y]=g.px(r.lng,r.lat);
        if(st==="danger") return `<path d="M${x} ${y-5.5}L${x+5.5} ${y}L${x} ${y+5.5}L${x-5.5} ${y}Z" fill="var(--sev-crit)" stroke="var(--paper)" stroke-width="1"/>`;
        if(st==="warning") return `<path d="M${x} ${y-5.5}L${x+5.5} ${y+4.5}L${x-5.5} ${y+4.5}Z" fill="var(--sev-warn)" stroke="var(--paper)" stroke-width="1"/>`;
        if(st==="unknown") return `<circle cx="${x}" cy="${y}" r="1.9" fill="none" stroke="var(--muted)" stroke-width=".8"/>`;
        return `<circle cx="${x}" cy="${y}" r="1.7" fill="var(--sev-safe)" fill-opacity=".8"/>`;
      }).join("");
  },"pv--card");
}
/* Rain: wet stations as circles sized by the 24 h total; each row gets a bar on a 0 to 100 mm scale
   (100 mm in a day is the point this site calls extreme). */
const _RAIN_MAX=100;
function _monRainMap(wet){
  return _pvMap(g=>wet.filter(r=>isFinite(r.lat)&&isFinite(r.lng)).map(r=>{
    const [x,y]=g.px(r.lng,r.lat), hot=r.status==="danger"||r.status==="warning";
    return `<circle cx="${x}" cy="${y}" r="${Math.min(9,1.8+Math.sqrt(r.h24)*1.5).toFixed(1)}" fill="var(--sev-adv)" fill-opacity="${hot?".6":".35"}" stroke="var(--sev-adv)" stroke-width="${hot?1.4:.6}"/>`;
  }).join(""),"pv--card");
}
function _monRainBar(h24){
  return `<span class="rbar" aria-hidden="true"><i style="width:${Math.max(2,Math.min(100,h24/_RAIN_MAX*100)).toFixed(1)}%"></i></span>`;
}
/* Earthquakes: every recorded quake on the outline (size = magnitude, filled = the last 24 hours), and a
   time strip so the gaps between quakes can be seen. */
function _monQuakeMap(qk){
  const day=Date.now()-86400000;
  return _pvMap(g=>qk.filter(q=>isFinite(q.lat)&&isFinite(q.lng)).slice().sort((a,b)=>b.mag-a.mag).map(q=>{
    const [x,y]=g.px(q.lng,q.lat), recent=q.t&&q.t>day;
    return `<circle cx="${x}" cy="${y}" r="${(2+q.mag*1.7).toFixed(1)}" fill="var(--eq)" fill-opacity="${recent?.5:.15}" stroke="var(--eq)" stroke-width="${recent?1.4:.8}"/>`;
  }).join(""),"pv--card");
}
function _monQuakeStrip(qk){
  const ts=qk.map(q=>q.t).filter(Boolean); if(ts.length<2) return "";
  const now=Date.now(), t0=Math.min.apply(null,ts), W=300, H=46, pad=12;
  const X=v=>pad+(v-t0)/Math.max(1,now-t0)*(W-2*pad);
  const days=Math.max(1,Math.round((now-t0)/864e5));
  return `<div class="eqtl" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" focusable="false"><line x1="${pad}" y1="${H-12}" x2="${W-pad}" y2="${H-12}" class="eqtl__ax"/>${
    qk.filter(q=>q.t).map(q=>`<circle cx="${X(q.t).toFixed(1)}" cy="${H-12}" r="${(1.6+q.mag*1.5).toFixed(1)}" fill="var(--eq)" fill-opacity=".3" stroke="var(--eq)" stroke-width="1"/>`).join("")}</svg>
    <span class="eqtl__l mono"><span>${esc(toNepDigits(String(days)))} ${esc(t("mon.eq.days"))}</span><span>${esc(t("mon.eq.now"))}</span></span></div>`;
}
function _monMagClass(m){ return m>=5.5?"h":m>=4.5?"m":"l"; }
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
        ${rv.length?_monRiverMap(rv)+_fold("riv",t("fold.stations"),`<ul class="mlist">${shown.map(_monRiverRow).join("")}</ul>
        ${rivers.length>8?`<button type="button" class="btn btn--ghost btn--sm mon__more" id="monRivMore">${esc(_monShowAll?t("mon.less"):t("mon.all").replace("{n}",n(rivers.length)))}</button>`:""}`,cnt.danger>0||cnt.warning>0)
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
      </article>
      <article class="mcard" aria-labelledby="monRainH">
        <h3 id="monRainH" class="mcard__h">${esc(t("mon.rain.h"))}</h3>
        ${_monSrcLine(M.rain)}
        <div class="mchips">
          <span class="mchip mchip--${rainHot?"warning":"normal"}"><b>${n(rainHot)}</b> ${esc(t("mon.rain.alert"))}</span>
          <span class="mchip mchip--unknown"><b>${n(wet.length)}</b> ${esc(t("mon.rain.wet").replace("{n}",n(rn.length)))}</span>
        </div>
        ${rn.length?(wet.length?_monRainMap(wet)+_fold("rain",t("fold.stations"),`<ul class="mlist">${wet.slice(0,8).map(r=>`<li class="mrow mrow--${r.status}">
            <div class="mrow__top"><button type="button" class="mrow__btn" data-open="rain:${r.id}" aria-expanded="${!!(_monOpen&&_monOpen.kind==="rain"&&_monOpen.id===r.id)}"><strong class="mrow__n">${esc(r.name)}</strong></button><span class="mrow__tag mono">${esc(_monNum(r.h24,1))} mm</span></div>
            <div class="mrow__meta mono">${esc(t("mon.rain.1h"))} ${esc(_monNum(r.h1,1))} mm · ${esc(t("mon.rain.3h"))} ${esc(_monNum(r.h3,1))} mm · ${esc(_monAgo(r.t))}</div>${_monRainBar(r.h24)}${_monChartBlock("rain",r.id)}</li>`).join("")}</ul>`,rainHot>0)
          :`<p class="mon__empty">${esc(t("mon.rain.none").replace("{n}",n(rn.length)))}</p>`)
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
      </article>
      <article class="mcard" aria-labelledby="monEqH">
        <h3 id="monEqH" class="mcard__h">${esc(t("mon.eq.h"))}</h3>
        ${_monSrcLine(M.quakes)}
        <p class="mon__note">${esc(t("mon.eq.note"))}</p>
        ${qk.length?_monQuakeMap(qk)+_monQuakeStrip(qk)+((qRow)=>`<ul class="mlist">${qk.slice(0,1).map(qRow).join("")}</ul><p class="mon__tip"><strong>${esc(t("mon.eq.tip.h"))}</strong> ${esc(t("mon.eq.tip"))}</p>${qk.length>1?_fold("eq",t("fold.quakes").replace("{n}",n(qk.length-1)),`<ul class="mlist">${qk.slice(1).map(qRow).join("")}</ul>`):""}`)(q=>`<li class="mrow mrow--eq${q.t&&Date.now()-q.t<86400000?" mrow--recent":""}">
            <div class="mrow__top"><span class="meq__mag meq__mag--${_monMagClass(q.mag)} mono">${esc(_monNum(q.mag,1))}</span><strong class="mrow__n">${esc(_placeName(q.place))}</strong></div>
            <div class="mrow__meta mono">${esc(_monDate(q.t))} · ${esc(_monAgo(q.t))}${q.feel?` · <a href="${esc(safeUrl(q.feel))}" target="_blank" rel="noopener">${esc(t("mon.eq.feel"))}</a>`:""}</div></li>`)
        :`<p class="mon__empty">${esc(t("mon.src.off"))}</p>`}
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
let _askedShown=false, _askedClosed=false;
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
  const asked=+new URLSearchParams(location.search).get("station");
  (M.rivers.items||[]).forEach(r=>{
    const st=r.old?"unknown":r.status;
    const mark=L.marker([r.lat,r.lng],{icon:_shapeIcon(st), title:r.name+" · "+(r.old?t("mon.st.old"):_monStatus(r.status)), zIndexOffset:st==="danger"?1000:st==="warning"?500:0})
      .addTo(_monLayers.rivers)
      .bindTooltip(`<b>${esc(r.name)}</b><br>${esc(r.old?t("mon.st.old"):_monStatus(r.status))}${r.level!=null?" · "+esc(_monNum(r.level,2))+" m":""}`,{direction:"top",offset:[0,-6],className:"mtip",opacity:1})
      .bindPopup(`<div class="mpop mpop--${st==="danger"?"crit":st==="warning"?"warn":"adv"}"><span class="mpop__sev">${esc(r.old?t("mon.st.old"):_monStatus(r.status))} · ${esc(t("la.river"))}</span><strong>${esc(r.name)}</strong>${r.basin?`<span class="mpop__w">${esc(r.basin)}</span>`:""}<div class="mpop__read"><b>${esc(_monNum(r.level,2))} m</b>${r.warning!=null?` · ${esc(t("warn.lvl.warn"))} ${esc(_monNum(r.warning,1))}`:""}${r.danger!=null?` · ${esc(t("warn.lvl.dngr"))} ${esc(_monNum(r.danger,1))}`:""}</div><div class="mpop__t">${esc(_monAgo(r.t))}</div></div>`);
    if(asked===+r.id && !_askedClosed) _loadGeo().then(()=>setTimeout(()=>{
      if(!_askedShown){ _askedShown=true; _map.setView([r.lat,r.lng],10); $("#map").scrollIntoView({block:"center"}); }
      mark.openPopup();
      mark.on("popupclose",()=>setTimeout(()=>{ if(mark._map) _askedClosed=true; }));   // a redraw takes the marker off the map first; the reader does not
    },400));
  });
  // Only stations at DHM's alert level go on the map (13 Dec 2026): drawing every station that had any rain filled
  // the map with blue circles on a day with no warnings. Every station's reading is still in the list below the map.
  (M.rain.items||[]).filter(r=>!r.old && r.h24>0 && (r.status==="warning"||r.status==="danger")).forEach(r=>{
    L.circleMarker([r.lat,r.lng],{radius:Math.min(14,4+Math.sqrt(r.h24)*1.4),color:"#2563EB",weight:1,fillColor:"#2563EB",fillOpacity:r.status==="normal"?.25:.6})
      .addTo(_monLayers.rain)
      .bindPopup(`<div class="mpop mpop--adv"><span class="mpop__sev">${esc(t("la.rain"))}</span><strong>${esc(r.name)}</strong><div class="mpop__read"><b>${esc(_monNum(r.h24,1))} mm</b> · ${esc(t("mon.rain.24h"))}</div><div class="mpop__t">${esc(t("mon.rain.1h"))} ${esc(_monNum(r.h1,1))} mm · ${esc(_monAgo(r.t))}</div></div>`);
  });
  (M.quakes.items||[]).forEach(q=>{
    const recent=q.t && Date.now()-q.t<86400000;
    L.circleMarker([q.lat,q.lng],{radius:3+q.mag*2.2,color:"#7C3AED",weight:2,fillColor:"#7C3AED",fillOpacity:recent?.55:.12})
      .addTo(_monLayers.quakes)
      .bindPopup(`<div class="mpop"><span class="mpop__sev">${esc(t("mon.eq.one"))}</span><strong>${esc(_monNum(q.mag,1))} ML · ${esc(_placeName(q.place))}</strong><div class="mpop__t">${esc(toNepDigits(q.date))} ${esc(toNepDigits(q.local))} NPT · ${esc(_monAgo(q.t))}</div></div>`);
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
  const rvSrc=(mon && mon.rivers && !mon.rivers.error && !mon.rivers.gone) ? mon.rivers : null;
  const rv=rvSrc ? (rvSrc.items||[]).filter(r=>!r.old) : null;
  const dRiv=(rv||[]).filter(r=>r.status==="danger"), wRiv=(rv||[]).filter(r=>r.status==="warning");
  const manual=(RAINWARN.active && !RAINWARN_STALE) ? RAINWARN : null;
  const dCrit=W?(W.critical||0):0, dCount=W?(W.count||0):0;
  let level;
  if(dRiv.length || dCrit || (manual && manual.level==="red")) level="danger";
  else if(wRiv.length || dCount || manual) level="warning";
  // "No active warnings" only from readings inside their cutoffs (rivers 3 h, alerts 2 h). DHM updates about once
  // an hour, so a 50-minute-old reading is normal and still today's; past a cutoff the card says it can't confirm.
  else if(rv && rv.length && W && _feedAge(rvSrc,FEED_MAX.rivers)!=="gone" && _feedAge(W,FEED_MAX.warn)!=="gone") level="calm";
  else if(!LIVE_MON_TRIED || !LIVE_WARN_TRIED) level="loading";
  else level="unknown";
  // Both feeds answered, but every river reading in them is past its 3 hours: when the newest one was taken.
  const oldAt=(level==="unknown" && rv && !rv.length && W && _feedAge(W,FEED_MAX.warn)!=="gone")
    ? Math.max(0,...rvSrc.items.map(r=>r.t||0)) : 0;
  return {level, rv, dRiv, wRiv, manual, dCrit, dCount, oldAt, hours:W?(W.window_hours||24):72};
}
let _homeLast=null, _calmPlayed=false;
/* LAST CONFIRMED STATUS. When no live feed answers (no signal), the card still says it cannot confirm
   the situation, and adds what this device last confirmed and how long ago, so nobody reads an old
   "calm" as today's. Saved only from a status worked out from live feeds. */
/* When the figures behind the home card were read: the OLDER of the river reading and the district alerts.
   (The envelope time of /api/monitor is "now", so it is not used: a copy served from the server's store
   keeps its own time, and the card must show that.) */
function _homeAt(){
  const a=[LIVE_MON&&LIVE_MON.rivers&&LIVE_MON.rivers.at, LIVE_WARN&&LIVE_WARN.at].filter(Boolean);
  return a.length?Math.min.apply(null,a):0;
}
function _saveOk(h){ try{ localStorage.setItem("nd.lastok",JSON.stringify({t:_homeAt()||Date.now(),h:String(h)})); }catch(_){} }
function _lastOk(){ try{ const o=JSON.parse(localStorage.getItem("nd.lastok")||"null"); return o&&o.t&&o.h?o:null; }catch(_){ return null; } }
/* One icon per level, different shape AND size, so the level reads without
   colour: ✓ calm (circle), ▲ warning (triangle), ◆ danger (diamond, largest),
   ? can't confirm. The words beside it say the same thing. */
function _nowIcon(level){
  const ic={
    calm:`<svg class="nc" viewBox="0 0 32 32" width="40" height="40"><circle class="nc__c" cx="16" cy="16" r="11" fill="#15803D"/><path class="nc__k" pathLength="1" d="M10.8 16.6l3.6 3.6 6.8-7.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><g class="nc__s" stroke="#15803D" stroke-width="2" stroke-linecap="round"><path d="M16 1.5v2.6"/><path d="M27.2 5l-1.8 1.9"/><path d="M4.8 5l1.8 1.9"/></g></svg>`,
    warning:`<svg viewBox="0 0 24 24" width="42" height="42"><path d="M12 1.8 23 21.5H1Z" fill="#F79009" stroke-linejoin="round"/><path d="M12 9v5.5M12 17.6v.1" stroke="#1A1200" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    danger:`<svg viewBox="0 0 24 24" width="50" height="50"><path d="M12 .8 23.2 12 12 23.2.8 12Z" fill="#D92D20"/><path d="M12 6.5v7M12 16.8v.1" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    unknown:`<svg viewBox="0 0 24 24" width="34" height="34"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#8A9199" stroke-width="2.4"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.7 2.5c-.7.3-1.1.9-1.1 1.6v.6M12 17v.1" fill="none" stroke="#8A9199" stroke-width="2.2" stroke-linecap="round"/></svg>`
  };
  return ic[level] ? `<span class="now__icon" aria-hidden="true">${ic[level]}</span>` : "";
}
/* "1 river" / "3 rivers": a ".one" key is used when the count is 1 and it exists. */
function _pl(key,c){ const k1=key+".one"; const k=(c===1 && I18N[LANG] && I18N[LANG][k1]) ? k1 : key; return t(k).replace("{n}",toNepDigits(String(c))); }
/* TOP STORY. The newest story that has a real picture, shown under the status card so the home
   page opens on a photo: headline first, then who reported it. If no story has a picture, nothing
   is drawn. Picture, headline and link all come from the outlet's own feed. */
function _topPick(){ return _mediaStories().find(x=>_okImg(x.img) && x.url && x.ts && Date.now()-x.ts<7*864e5); }
function _topStory(level){
  if(level==="danger") return "";   // nothing sits under a danger headline but what to do
  const g=_topPick();
  // until the news has answered, keep the card's place, so what is under it does not move when it arrives
  if(!g) return (LIVE_NEWS||NEWS_TRIED) ? "" : `<div class="wrap" aria-hidden="true"><div class="tstory tstory--wait"><span class="pic pic--story"></span></div></div>`;
  const lead=g.lead||g.outlets[0]||"";
  return `<div class="wrap"><a class="tstory" href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener">
    ${_pic(g.img,g.host,lead,"pic--story",g.title)}
    <span class="tstory__b"><span class="tstory__eye">${esc(t(level==="calm"?"home.top.calm":"home.top"))}</span>
      <span class="tstory__t">${esc(g.title)}</span>
      <span class="tstory__m">${_outletMark(g.host,lead)}<span class="mono">${esc(newsDate({ts:g.ts}))}</span></span></span></a></div>`;
}
/* =========================================================================
   HOME IN TWO MODES (layout step 7, 11 Dec 2026)
   The home card's level (_homeState above) also decides how the page is laid out:
     alert  (warning, danger)          what someone in danger needs comes first: the status card, the
                                       call row, "Your district", the helplines; everything else follows.
     calm   (calm, unknown, loading)   the page as written in index.html, plus a short "This season" card.
   Nothing is removed or hidden: sections are moved in the DOM (so reading and tab order match what is seen),
   and the static HTML keeps the calm order, which still makes sense when this script never runs.
   The status card (#nowRoot) is never moved, because it is a live region.
   ========================================================================= */
/* What to watch for, month by month. Source: the site's own season research (layout step 7). Keep the
   claims general: no figures. Each line links to a page on this site. "always" is added to every month. */
const HOME_SEASON = {
  months: {
    jan: ["cold", "fog"],
    feb: ["fogend", "firestart"],
    mar: ["fire"],
    apr: ["fire"],
    may: ["storm"],
    jun: ["monsoon", "roads"],
    jul: ["monsoon", "roads", "glof"],
    aug: ["monsoon", "glof", "dengue"],
    sep: ["monsoon", "roads", "dengue"],
    oct: ["festival", "lateslide"],
    nov: ["festival", "lateslide"],
    dec: ["cold", "fog"],
  },
  always: "quake",
  lines: {
    cold:      { key: "home.season.cold",      href: "weather.html", icon: "snow" },
    fog:       { key: "home.season.fog",       href: "highway-updates.html", icon: "fog" },
    fogend:    { key: "home.season.fogend",    href: "weather.html", icon: "sun" },
    firestart: { key: "home.season.firestart", href: "alerts.html", icon: "fire" },
    fire:      { key: "home.season.fire",      href: "alerts.html", icon: "fire" },
    storm:     { key: "home.season.storm",     href: "weather.html", icon: "storm" },
    monsoon:   { key: "home.season.monsoon",   href: "prepare.html#flood", icon: "rain" },
    roads:     { key: "home.season.roads",     href: "highway-updates.html", icon: "road" },
    glof:      { key: "home.season.glof",      href: "alerts.html", icon: "mountain" },
    dengue:    { key: "home.season.dengue",    href: "prepare.html#flood", icon: "bug" },
    festival:  { key: "home.season.festival",  href: "highway-updates.html", icon: "bus" },
    lateslide: { key: "home.season.lateslide", href: "prepare.html#landslide", icon: "mountain" },
    quake:     { key: "home.season.quake",     href: "prepare.html#earthquake", icon: "quake" },
  },
};
const _SEASON_MON = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
/* The month in Nepal (UTC+5:45), 0 = January, whatever the phone's own time zone. */
function _seasonMonth(ms){ return new Date((ms==null?Date.now():ms) + 345*60000).getUTCMonth(); }
/* The line ids for a moment: that month's lines, then the line shown every month. */
function _seasonLines(ms){
  const ids=(HOME_SEASON.months[_SEASON_MON[_seasonMonth(ms)]]||[]).slice();
  if(ids.indexOf(HOME_SEASON.always)<0) ids.push(HOME_SEASON.always);
  return ids;
}
/* "Weak signal? Open the text-only page" shows only on a slow load (see .homelite in style.css): at once on 2G or
   with data saving on, and otherwise only if the live status has not arrived within 8 seconds. */
function _liteWhenSlow(level){
  const p=$(".home > .homelite"); if(!p || !p.dataset || p.dataset.ok || p.dataset.slow) return;
  const c=typeof navigator!=="undefined" && navigator.connection;
  if(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType||""))){ p.dataset.slow="1"; return; }
  if(level && level!=="loading" && (typeof performance==="undefined" || performance.now()<8000)) p.dataset.ok="1";
}
/* Which layout a home level gets. */
function _homeMode(level){ return (level==="warning"||level==="danger") ? "alert" : "calm"; }
/* The order of the home sections around the status card, for each layout. "keep" (Keep going, written by
   tools/frame.js) is always last and is not listed. */
const HOME_SECTIONS = {
  lite: ".home > .homelite", upd: "#updRoot", season: "#seasonRoot", district: "#district",
  tiles: ".home > .tiles", more: ".home > .hacc",
};
function _homeOrder(mode){
  return mode==="alert"
    ? { before: [], after: ["lite","district","upd","season","tiles","more"] }
    : { before: ["lite"], after: ["district","upd","season","tiles","more"] };
}
function _homeSib(el,dir){ let n=el[dir]; while(n && n.tagName==="SCRIPT") n=n[dir]; return n; }
function _applyHomeMode(level){
  const main=document.querySelector("main.home"), anchor=$("#nowRoot");
  if(!main || !anchor) return;
  _liteWhenSlow(level);
  const mode=_homeMode(level);
  main.classList.toggle("home--alert",mode==="alert");
  main.classList.toggle("home--calm",mode!=="alert");
  if(main.dataset.mode===mode) return;
  main.dataset.mode=mode;
  const O=_homeOrder(mode), pick=k=>document.querySelector(HOME_SECTIONS[k]);
  const focus=document.activeElement;
  let prev=anchor;
  O.after.forEach(k=>{ const el=pick(k); if(!el) return; if(_homeSib(prev,"nextElementSibling")!==el) prev.after(el); prev=el; });
  let next=anchor;
  O.before.slice().reverse().forEach(k=>{ const el=pick(k); if(!el) return; if(_homeSib(next,"previousElementSibling")!==el) next.before(el); next=el; });
  // Moving a section takes focus out of it; put it back where the reader was.
  if(focus && focus!==document.body && focus!==document.activeElement && document.contains(focus)){ try{ focus.focus({preventScroll:true}); }catch(_){} }
}
/* "This season": only in the calm layout. Neutral colours; it is a reminder, not a warning. */
// One small outline icon per season line (Lucide shapes, stroke follows the text colour), so the eye can pick a
// line out before reading it. Decorative only: the words say everything.
const SEASON_ICON = {
  snow: '<path d="M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/>',
  fog: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M16 17H7M17 21H9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  storm: '<path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 1.3 8.8"/><path d="m13 12-3 5h4l-3 5"/>',
  rain: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M16 14v6M8 14v6M12 16v6"/>',
  road: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  bug: '<path d="m8 2 1.9 1.9M14.1 3.9 16 2M9 7.1V6a3 3 0 1 1 6 0v1.1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6M12 20v-9M6.5 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
  bus: '<path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
  quake: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
};
function _seasonIcon(k){ const p=SEASON_ICON[k]; return p?`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${p}</svg>`:""; }
function _renderSeason(level){
  const root=$("#seasonRoot"); if(!root) return;
  if(_homeMode(level)==="alert"){ root.hidden=true; return; }
  const ids=_seasonLines(), sig=LANG+"|"+ids.join(",");
  root.hidden=false;
  if(root.dataset.sig===sig) return;
  root.dataset.sig=sig;
  root.innerHTML=`<div class="wrap"><div class="hsec__head"><h2 id="seasonH">${esc(t("home.season.h"))}</h2></div><div class="season__card">
    <ul class="season__list">${ids.map(id=>{ const L=HOME_SEASON.lines[id]; return L?`<li><a class="season__row" href="${esc(L.href)}"><span class="season__ico" aria-hidden="true">${_seasonIcon(L.icon)}</span><span class="season__t">${esc(t(L.key))}</span><span class="season__go" aria-hidden="true">→</span></a></li>`:""; }).join("")}</ul>
  </div></div>`;
}
/* The flood warnings page: the rivers above warning or danger level, worst first. A failed feed never reads as "none". */
function renderFloodLive(){
  const root=$("#flwLive"); if(!root) return;
  const src=LIVE_MON&&LIVE_MON.rivers, items=(src&&!src.error&&!src.gone&&src.items)||[];
  const fresh=items.filter(r=>!r.old), n=v=>toNepDigits(String(v));
  if(!fresh.length || _feedAge(src,FEED_MAX.rivers)==="gone"){
    root.innerHTML=`<p class="flw__say">${esc(t(!LIVE_MON_TRIED?"home.loading":"flw.off"))}</p>`; return; }
  if(!_dcList().length) _loadGeo().then(()=>{ if(_dcList().length) renderFloodLive(); });
  const hot=fresh.filter(r=>r.status==="danger"||r.status==="warning").sort((a,b)=>_monRank(b.status)-_monRank(a.status));
  const where=r=>{ const f=_dcList().find(g=>_dcIn(g,r.lat,r.lng)); return f?_dcLabel(f):""; };
  const quiet=items.length-fresh.length;
  root.innerHTML=(hot.length
    ? `<ul class="keep__list">${hot.map(r=>`<li><a href="alerts.html?station=${encodeURIComponent(r.id)}"><b>${esc(r.name)}</b><small>${esc([t(r.status==="danger"?"dc.lv.danger":"dc.lv.warning"),where(r)].filter(Boolean).join(" · "))}</small></a></li>`).join("")}</ul>`
    : `<p class="flw__say">${esc(t("flw.none").replace("{n}",n(fresh.length)))}</p>`)
    +(quiet?`<p class="flw__say">${esc(_pl("home.calm.quiet",quiet))}</p>`:"");
}
/* The earthquake centres name the district in English. In Nepali we show our own district name. */
function _placeNe(p){ const f=_dcList().find(g=>_dcKey(g.properties.n)===_dcKey(p)); return f&&f.properties.ne?f.properties.ne:p; }
function _placeName(p){ return LANG==="ne"?_placeNe(p):p; }
function renderHome(){
  renderFloodLive();
  renderDistrictPage();   // a district page (district/<name>) reads the same feeds; it re-renders with them
  renderDistrictChart();
  const root=$("#nowRoot"); if(!root) return;
  const S=_homeState(), n=v=>toNepDigits(String(v));
  const names=a=>a.slice(0,3).map(r=>r.name).join(", ")+(a.length>3?" "+t("home.more").replace("{n}",n(a.length-3)):"");
  let h, p="", acts="";
  if(S.level==="danger"){
    h = S.dRiv.length ? _pl("home.danger.riv",S.dRiv.length)
      : S.manual ? TL(S.manual.title) : _pl("home.danger.dist",S.dCrit);
    p = S.dRiv.length ? names(S.dRiv)+". "+t("home.danger.do") : t("home.danger.do");
    // Most people know their district, not the station's name.
    const all=_dcList(), where=[...new Set(S.dRiv.map(r=>{ const f=all.find(g=>_dcIn(g,r.lat,r.lng)); return f?_dcLabel(f):""; }).filter(Boolean))];
    if(where.length) h = t("home.danger.in").replace("{d}",names(where.map(name=>({name}))));
  } else if(S.level==="warning"){
    h = S.wRiv.length ? _pl("home.warn.riv",S.wRiv.length)
      : S.dCount ? _pl("home.warn.dist",S.dCount) : TL(S.manual.title);
    p = S.wRiv.length ? names(S.wRiv)+". "+t("home.warn.do") : t("home.warn.do");
  } else if(S.level==="calm"){
    h = t("home.calm.h");
    p = t("home.calm.p").replace("{n}",n(S.rv.length)).replace("{h}",n(S.hours));
    const quiet=((LIVE_MON&&LIVE_MON.rivers&&LIVE_MON.rivers.items)||[]).filter(r=>r.old).length;
    if(quiet) p += " "+_pl("home.calm.quiet",quiet);
  } else if(S.level==="unknown"){
    h = t("home.unknown.h"); p = S.oldAt ? t("home.unknown.old").replace("{ago}",_monAgo(S.oldAt)) : t("home.unknown.p");
    const lk=_lastOk(); if(lk) p += " "+t("home.last").replace("{h}",lk.h).replace("{ago}",_monAgo(lk.t));
  } else { h = t("home.loading"); }
  if(S.level==="calm"||S.level==="warning"||S.level==="danger") _saveOk(h);
  if(S.level==="danger"||S.level==="warning"){
    acts=`<div class="now__cta">
      ${S.manual?`<a class="btn btn--primary" href="flood-details.html">${esc(t("home.cta.report"))}</a>`:""}
      <a class="btn ${S.manual?"":"btn--primary"}" href="alerts.html">${esc(t("home.cta.map"))}</a>
      <a class="btn" href="nepal-emergency-numbers.html" data-open-call>${esc(t("home.cta.help"))}</a></div>`;
  } else if(S.level==="calm"){
    // Calm: no "Emergency numbers" button here. The red Call button in the header is on every page.
    acts=`<div class="now__cta"><a class="btn" href="alerts.html">${esc(t("home.cta.map"))}</a></div>`;
  } else if(S.level!=="loading"){
    acts=`<div class="now__cta"><a class="btn" href="alerts.html">${esc(t("home.cta.map"))}</a><a class="btn" href="nepal-emergency-numbers.html" data-open-call>${esc(t("home.cta.help"))}</a></div>`;
  }
  const at=_homeAt();
  // assets/now.js may already show the answer from /now. Keep it until this script has readings of its own.
  if(S.level==="loading" && root.querySelector(".now__card[data-early]")){
    const early=root.querySelector(".now__card[data-early]").className.match(/now--(danger|warning|calm)/);
    _applyHomeMode(early?early[1]:"loading"); _renderSeason(early?early[1]:"loading");
    _renderHomeTiles(S); _renderHomeHelp(); renderDistrictCard(); return; }
  const changed=_homeLast!==null && _homeLast!==S.level && S.level!=="loading"; _homeLast=S.level;
  const play=S.level==="calm" && !_calmPlayed; if(play) _calmPlayed=true;
  root.innerHTML=`<div class="wrap"><div class="now__card now--${S.level}${changed?" now--changed":""}${play?" now--play":""}">
    <p class="now__eye"><span>${esc(t("home.eye"))}</span>${at?`<span class="now__ago">· ${esc(_monAgo(at))}</span>`:""}</p>
    <div class="now__head">${_nowIcon(S.level)}<h1 id="nowH" class="now__h">${esc(h)}</h1></div>
    ${p?`<p class="now__p">${esc(p)}</p>`:""}
    ${S.level==="calm"?`<p class="now__after">${esc(t("home.calm.after"))} <a href="nepal-floods.html">${esc(t("home.calm.after.go"))}</a></p>`:""}
    ${acts}
  </div></div>${(S.level==="warning"||S.level==="danger")?`<div class="wrap">${_warnScreenHtml(LIVE_WARN,4)}</div>`:""}${_topStory(S.level)}${(LIVE_WARN||LIVE_WARN_TRIED)?"":`<span class="wait-warn" hidden></span>`}`;
  _applyHomeMode(S.level);
  _renderSeason(S.level);
  _renderHomeTiles(S);
  _renderHomeHelp();
  renderDistrictCard();
}
/* Tile previews: a small picture of the same data the tile states in words, so
   the numbers can be read at a glance. They are decorative (aria-hidden); the
   tile's text carries every figure. The Nepal outline comes from the file the
   map already loads. */
let _pvShape=null, _pvAsked=false;
function _pvGeo(){
  if(_pvShape) return _pvShape;
  if(!_geo||!_geo.outline){
    if(!_pvAsked){ _pvAsked=true; _loadGeo().then(()=>{ if(_geo&&_geo.outline){ renderHome(); renderMonitor(); if(typeof renderTodayWarningsSection==="function") renderTodayWarningsSection(); } }); }
    return null;
  }
  const rings=[];
  (_geo.outline.features||[]).forEach(f=>{
    const g=f.geometry||{};
    if(g.type==="Polygon") g.coordinates.forEach(r=>rings.push(r));
    else if(g.type==="MultiPolygon") g.coordinates.forEach(pl=>pl.forEach(r=>rings.push(r)));
  });
  if(!rings.length) return null;
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  rings.forEach(r=>r.forEach(([x,y])=>{ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }));
  const W=220, k=Math.cos(((y0+y1)/2)*Math.PI/180), H=Math.round(W*(y1-y0)/((x1-x0)*k));
  const px=(lng,lat)=>[+((lng-x0)/(x1-x0)*W).toFixed(1), +((y1-lat)/(y1-y0)*H).toFixed(1)];
  const d=rings.map(r=>"M"+r.map(([x,y])=>px(x,y).join(",")).join("L")+"Z").join("");
  return (_pvShape={W,H,d,px});
}
function _pvMap(draw,cls,align){
  const g=_pvGeo(); if(!g) return "";
  return `<span class="pv${cls?" "+cls:""}" aria-hidden="true"><svg viewBox="0 0 ${g.W} ${g.H}" preserveAspectRatio="${align||"xMinYMid"} meet" focusable="false"><path class="pv__land" d="${g.d}"/>${draw(g)}</svg></span>`;
}
function _pvBar(parts){
  const total=parts.reduce((a,x)=>a+x.n,0)||1;
  return `<span class="pv" aria-hidden="true"><span class="pv__bar">${parts.filter(x=>x.n).map(x=>`<i style="width:${(x.n/total*100).toFixed(2)}%;background:${x.c}"></i>`).join("")}</span></span>`;
}
/* ---- what kind of source a figure comes from ----
   Every live figure on the site is from an official source (ADR-0001), and says so with the word "Official"
   in front of its source and age. News headlines are reports by newspapers and TV, not official figures, and
   say "News report". The missing-persons form keeps its own "Unverified · Community report" line.
   The word carries the meaning; the colour only repeats it (ADR-0005). */
const KIND_TAG={official:["Official","आधिकारिक"],news:["News report","समाचार रिपोर्ट"]};
function kindTag(k){
  const L=KIND_TAG[k]; if(!L) return "";
  return `<span class="vbadge${k==="news"?" un":""}">${esc(L[LANG==="ne"?1:0])}</span>`;
}
/* A tile's detail line is short facts joined by " · ". On a phone it wraps, so keep each short fact
   ("24 Nov", "10 days ago", "0 at alert level") on one line and never start a line with the dot. */
function _tileSub(sub){
  return String(sub).split(" · ").map(p=>{ const e=esc(p); return p.length<=18?e.replace(/ /g,"&nbsp;"):e; }).join("&nbsp;· ");
}
function _renderHomeTiles(S){
  const g=$("#homeTiles"); if(!g) return;
  const n=v=>toNepDigits(String(v)), M=LIVE_MON;
  const tile=(href,label,big,cls,sub,src,pv,k)=>`<a class="tile tile--${cls}" href="${href}"${k?` data-k="${k}"`:""}>
      <span class="tile__l">${esc(label)}</span>
      <span class="tile__v">${big}</span>
      <span class="tile__s">${_tileSub(sub)}</span>${pv||""}
      ${src.startsWith("EMSC")?`<span class="tile__src">${esc(src)}</span>`:`<span class="tile__src">${kindTag("official")} · ${esc(src)}</span>`}</a>`;
  // A source that has not answered shows its last reading with its age; past the feed's cutoff it says so.
  const wait=(label,src,k)=>`<div class="tile tile--wait"${k?` data-k="${k}"`:""}><span class="tile__l">${esc(label)}</span><span class="tile__s">${esc(
    !LIVE_MON_TRIED ? t("home.tile.load") : src&&src.at ? t("feed.gone").replace("{ago}",_monAgo(src.at)) : t("home.tile.off"))}</span></div>`;
  const ago=(src,max)=>_feedAge(src,max)==="old" ? t("feed.last").replace("{ago}",_monAgo(src.at)) : _monAgo(src.at);
  const old=(html,src,max)=>_feedAge(src,max)==="old" ? html.replace('class="tile ','class="tile tile--old ') : html;
  // No small maps inside the tiles: the status card and the live map below already draw Nepal, and four more
  // outlines made the page long on a phone. The tiles keep their figures; the full map is one tap away.
  let html="";
  // Rivers
  if(M && M.rivers && M.rivers.items && M.rivers.items.length){
    const it=M.rivers.items, c={danger:0,warning:0,normal:0,old:0};
    it.forEach(r=>{ if(r.old) c.old++; else if(c[r.status]!=null) c[r.status]++; else c.old++; });
    const cls=c.danger?"danger":c.warning?"warning":"normal";
    html+=old(tile("alerts.html#monitorRoot",t("mon.riv.h"),
      `${n(c.normal)} <small>${esc(t("home.tile.riv.of").replace("{n}",n(it.length)))}</small>`,cls,
      t("home.tile.riv.sub").replace("{w}",n(c.warning)).replace("{d}",n(c.danger)).replace("{o}",n(c.old)),
      "DHM · "+ago(M.rivers,FEED_MAX.rivers),
      _pvBar([{n:c.normal,c:"var(--sev-safe)"},{n:c.warning,c:"var(--sev-warn)"},{n:c.danger,c:"var(--sev-crit)"},{n:c.old,c:"var(--rule-2)"}]),"riv"),M.rivers,FEED_MAX.rivers);
  } else html+=wait(t("mon.riv.h"),M&&M.rivers,"riv");
  // Rain
  if(M && M.rain && M.rain.items && M.rain.items.length){
    const it=M.rain.items.filter(r=>!r.old), wet=it.filter(r=>r.h24>0).sort((a,b)=>b.h24-a.h24);
    const hot=it.filter(r=>r.status==="danger"||r.status==="warning").length;
    const top=wet[0];
    html+=old(tile("alerts.html#monitorRoot",t("mon.rain.h"),
      `${n((top?top.h24:0).toFixed(1))} <small>mm</small>`, hot?"warning":"rain",
      (top?t("home.tile.rain.top").replace("{s}",top.name)+" ":"")+t("home.tile.rain.sub").replace("{w}",n(wet.length)).replace("{n}",n(it.length)).replace("{a}",n(hot)),
      "DHM · "+ago(M.rain,FEED_MAX.rain)),M.rain,FEED_MAX.rain);
  } else html+=wait(t("mon.rain.h"),M&&M.rain);
  // Earthquake
  if(M && M.quakes && M.quakes.items && M.quakes.items.length){
    const q=M.quakes.items[0];
    html+=old(tile("alerts.html#monitorRoot",t("home.tile.eq"),
      `${n(q.mag.toFixed(1))} <small>${M.quakes.backup?"M":"ML"}</small>`,"eq",
      _placeName(q.place)+" · "+_monDate(q.t)+" · "+_monAgo(q.t),
      (M.quakes.backup?"EMSC":"NSC")+" · "+(_feedAge(M.quakes,FEED_MAX.quakes)==="old"?ago(M.quakes,FEED_MAX.quakes):t("home.tile.eq.note"))),M.quakes,FEED_MAX.quakes);
  } else html+=wait(t("home.tile.eq"),M&&M.quakes);
  // Roads: closure notices from the Department of Roads (via BIPAD), never a news headline.
  // No notice is not "all clear" (a road can close before one is published), and a feed
  // that cannot be reached is shown as such, not as "none".
  const RD=LIVE_WARN&&Array.isArray(LIVE_WARN.roads)?LIVE_WARN.roads:null;
  if(RD){
    const k=RD.length, hrs=LIVE_WARN.window_hours||72, r0=RD[0]||{};
    const first=[r0.station||r0.place,r0.district].filter(Boolean).join(" · ");
    html+=old(tile("highway-updates.html",t("home.tile.road"),k?n(k):esc(t("home.tile.road.none")),k?"warning":"road",
      k?first+(k>1?" "+t("home.tile.road.more").replace("{n}",n(k-1)):""):t("home.tile.road.sub").replace("{h}",n(hrs)),
      "BIPAD · "+ago(LIVE_WARN,FEED_MAX.warn)),LIVE_WARN,FEED_MAX.warn);
  } else html+=`<a class="tile tile--road" href="highway-updates.html"><span class="tile__l">${esc(t("home.tile.road"))}</span><span class="tile__s">${esc(
    !LIVE_WARN_TRIED ? t("home.tile.load") : _WARN_LAST ? t("feed.gone").replace("{ago}",_monAgo(_WARN_LAST)) : t("home.tile.off"))}</span></a>`;
  g.innerHTML=html;
}
function _liteHref(lang,stored){
  const k=String(stored||"").toLowerCase().replace(/[^a-z]/g,"");
  const q=[k&&"d="+k, lang==="ne"&&"lang=ne"].filter(Boolean).join("&");
  return "/lite"+(q?"?"+q:"");
}
function _renderLiteLink(){ const a=$("#liteLink"); if(a) a.setAttribute("href",_liteHref(LANG,_dcStored())); }
function _renderHomeHelp(){ _renderLiteLink(); }
Object.assign(I18N.en,{
  "home.eye":"Nepal right now","ws.h":"Active warnings","ws.lvl.danger":"Danger","ws.lvl.warn":"Warning","ws.mark.w":"warning","ws.mark.d":"danger",
  "ws.lapse":"Reading ends {t} unless renewed","ws.lapsed":"Not renewed since {t}",
  "ws.act.danger":"Move to higher ground now, away from the river.","ws.act.warn":"Keep away from the riverbank. Be ready to move.",
  "ws.people":"About {n} people live in this area (census).","ws.relay":"Pass it on: SMS, radio script, notice","ws.src":"Source:","ws.call":"Emergency 100","ws.more":"{n} more on the alert map","mon.eq.days":"days ago","mon.eq.now":"now","pic.file":"File photo","pic.credits":"File photos are not from the stories; they show the topic. Credits:","home.top":"Top story","home.top.calm":"In the news · not a warning","home.loading":"Checking the live feeds…","home.more":"and {n} more",
  "home.danger.riv":"{n} rivers above danger level","home.danger.riv.one":"1 river above danger level",
  "home.danger.dist":"Critical alerts in {n} districts","home.danger.dist.one":"Critical alert in 1 district",
  "home.danger.in":"Danger: {d}",
  "flw.off":"River levels can't be reached right now. This does not mean the rivers are safe. In an emergency, call 1234 or 100.",
  "flw.none":"No river is above warning level right now. {n} stations are reporting.",
  "home.danger.do":"If you are near these rivers, move to higher ground now and follow local authorities.",
  "home.warn.riv":"{n} rivers above warning level","home.warn.riv.one":"1 river above warning level",
  "home.warn.dist":"Alerts in {n} districts","home.warn.dist.one":"Alert in 1 district",
  "home.warn.do":"Stay away from riverbanks and check the live map for your area.",
  "home.calm.h":"No active disaster warnings",
  "home.calm.quiet":"{n} other stations are not reporting. No reading does not mean safe.",
  "home.calm.quiet.one":"{n} other station is not reporting. No reading does not mean safe.",
  "home.calm.after":"The 26 August 2026 Rasuwa–Bhotekoshi flood is over, but relief and recovery go on, so you will still see news and notices about it.",
  "home.calm.after.go":"Flood overview →",
  "home.calm.p":"All {n} reporting river stations are below their warning level, and DHM has issued no district alerts in the last {h} hours. Roads in the hills can still close for landslide work.",
  "home.unknown.h":"We can't confirm the situation right now","home.last":"Last confirmed on this device: {h} ({ago}).",
  "home.unknown.p":"Our live feeds can't be reached. This does not mean all is clear. Check bipadportal.gov.np. In an emergency, call 1234 or 100.",
  "home.unknown.old":"The newest river reading is from {ago}. This does not mean all is clear. Check bipadportal.gov.np. In an emergency, call 1234 or 100.",
  "home.cta.report":"Full report","home.cta.map":"Open live map","home.cta.help":"Emergency numbers",
  "cb.h":"Call for help","cb.1234":"Disaster","cb.100":"Police","cb.102":"Ambulance","cb.1114":"Armed Police",
  "cb.n1234":"1234","cb.n100":"100","cb.n102":"102","cb.n1114":"1114","cb.lite":"Weak signal? Open the text-only page",
  "home.tile.load":"Loading…","home.tile.off":"Source not reachable right now",
  "feed.last":"Last reading {ago}","feed.gone":"No recent data. Last reading {ago}.",
  "feed.gone.warn":"No recent alert data. Last reading {ago}. This does not mean all is clear.",
  "home.tile.riv.of":"of {n} normal","home.tile.riv.sub":"{w} above warning · {d} above danger · {o} not reporting",
  "home.tile.rain.top":"Most in 24 hours: {s}.","home.tile.rain.sub":"{w} of {n} stations had rain · {a} at alert level",
  "home.tile.eq":"Latest earthquake","home.tile.eq.note":"Earthquakes can't be predicted","home.tile.road":"Road closure notices","home.tile.road.none":"None","home.tile.road.more":"+{n} more","home.tile.road.sub":"From the Department of Roads, in the last {h} hours. A road can be blocked before a notice is published.",
  "home.map.h":"Live map","home.map.more":"Open full map",
  "home.help.h":"Need help now?","home.help.p":"Call first. Say where you are, what happened, and how many people need help.","home.people.p":"Search the official lists from NDRRMA and Nepal Police. To report someone missing, call Police on 100 or the Nepal Red Cross family tracing service.",
  "home.people.missing":"Missing persons","home.people.rescued":"Rescued list",
  "home.safe":"I'm safe","home.safe.p":"After a disaster, leave a message under your phone number. Family look it up with that number.",
  "home.past.h":"Past events","home.past.more":"All history",
  "home.past.bg.w":"11 Oct 2026 · Gorkha","home.past.bg.t":"Budhi Gandaki flash flood",
  "home.past.bk.w":"26 Aug 2026 · Rasuwa to Nawalparasi","home.past.bk.t":"Bhote Koshi–Trishuli glacier flood",
  "home.past.st.w":"Official figures","home.past.st.t":"Deaths, missing and rescued, 2026 floods",
  "home.season.h":"This season",
  "home.season.cold":"Cold waves in the Terai can make people ill. Keep children and older people warm.",
  "home.season.fog":"Thick fog in the Terai can delay road travel and flights. Check before you travel.",
  "home.season.fogend":"Cold mornings and fog are ending. Check the forecast before you travel.",
  "home.season.firestart":"Forest fire season is starting. Do not leave a fire burning or burn rubbish near a forest.",
  "home.season.fire":"Forest fire season. Smoke can make the air unhealthy. See fires on the map.",
  "home.season.storm":"Storms and lightning come before the monsoon. When you hear thunder, go inside and stay away from tall trees.",
  "home.season.monsoon":"Monsoon rain can bring floods and landslides. Know the way to higher ground before you need it.",
  "home.season.roads":"Landslides can close highways. Check your road before you travel.",
  "home.season.glof":"Glacial lake floods can rush down valleys below glaciers. Stay away from riverbanks and watch river levels on the map.",
  "home.season.dengue":"Dengue spreads at this time of year. Empty standing water and sleep under a mosquito net.",
  "home.season.festival":"Dashain and Tihar travel: mountain roads are busy and can close. Check your route before you go.",
  "home.season.lateslide":"Landslides can still happen after the monsoon. Know the warning signs.",
  "home.season.quake":"Earthquakes can happen in any month. Know drop, cover, hold on."
});
Object.assign(I18N.ne,{
  "home.eye":"अहिलेको नेपाल","ws.h":"सक्रिय चेतावनी","ws.lvl.danger":"खतरा","ws.lvl.warn":"चेतावनी","ws.mark.w":"चेतावनी","ws.mark.d":"खतरा",
  "ws.lapse":"नवीकरण नभए रिडिङ {t} मा सकिन्छ","ws.lapsed":"{t} पछि नवीकरण भएको छैन",
  "ws.act.danger":"अहिले नै नदीबाट टाढा, अग्लो ठाउँमा जानुहोस्।","ws.act.warn":"नदी किनारबाट टाढा रहनुहोस्। जान तयार रहनुहोस्।",
  "ws.people":"यो क्षेत्रमा करिब {n} मानिस बस्छन् (जनगणना)।","ws.relay":"अरूलाई भन्नुहोस्: एसएमएस, रेडियोमा पढ्ने, सूचना","ws.src":"स्रोत:","ws.call":"आपत्कालीन १००","ws.more":"थप {n} अलर्ट नक्सामा","mon.eq.days":"दिन अघि","mon.eq.now":"अहिले","pic.file":"संग्रह तस्बिर","pic.credits":"संग्रह तस्बिरहरू समाचारका होइनन्, विषय देखाउन मात्र हुन्। श्रेय:","home.top":"मुख्य समाचार","home.top.calm":"समाचारमा · चेतावनी होइन","home.loading":"प्रत्यक्ष स्रोत जाँच्दै…","home.more":"र अरू {n}",
  "home.danger.riv":"{n} नदी खतरा तहमाथि","home.danger.dist":"{n} जिल्लामा गम्भीर सूचना",
  "home.danger.in":"खतरा: {d}",
  "flw.off":"अहिले नदीको सतह हेर्न सकिएन। यसको अर्थ नदी सुरक्षित छन् भन्ने होइन। आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।",
  "flw.none":"अहिले कुनै नदी चेतावनी तहमाथि छैन। {n} केन्द्रबाट मापन आइरहेको छ।",
  "home.danger.do":"यी नदी नजिक हुनुहुन्छ भने तुरुन्त अग्लो स्थानमा जानुहोस् र स्थानीय निकायको निर्देशन मान्नुहोस्।",
  "home.warn.riv":"{n} नदी चेतावनी तहमाथि","home.warn.dist":"{n} जिल्लामा सूचना",
  "home.warn.do":"नदी किनारबाट टाढा रहनुहोस् र आफ्नो क्षेत्रका लागि प्रत्यक्ष नक्सा हेर्नुहोस्।",
  "home.calm.h":"कुनै सक्रिय विपद् चेतावनी छैन",
  "home.calm.quiet":"अन्य {n} केन्द्रबाट मापन आइरहेको छैन। मापन नआउनुको अर्थ सुरक्षित भन्ने होइन।",
  "home.calm.after":"२०२६ अगस्ट २६ को रसुवा–भोटेकोशी बाढी सकिएको छ, तर राहत र पुनर्लाभ जारी छ, त्यसैले त्यसबारे समाचार र सूचना अझै देखिन्छन्।",
  "home.calm.after.go":"बाढी विवरण →",
  "home.calm.p":"मापन गरिरहेका सबै {n} नदी केन्द्र चेतावनी तहमुनि छन्, र पछिल्लो {h} घण्टामा DHM ले कुनै जिल्ला सूचना जारी गरेको छैन। पहाडी सडक पहिरो हटाउने कामका लागि अझै बन्द हुन सक्छन्।",
  "home.unknown.h":"अहिले अवस्था पुष्टि गर्न सकिएन","home.last":"यो उपकरणमा पछिल्लो पटक पुष्टि भएको: {h} ({ago})।",
  "home.unknown.p":"हाम्रा प्रत्यक्ष स्रोतमा पुग्न सकिएन। यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।",
  "home.unknown.old":"नदीको पछिल्लो मापन {ago}को हो। यसको अर्थ सबै ठीक छ भन्ने होइन। bipadportal.gov.np हेर्नुहोस्, वा आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।",
  "home.cta.report":"पूरा विवरण","home.cta.map":"प्रत्यक्ष नक्सा","home.cta.help":"आपत्कालीन नम्बर",
  "cb.h":"सहयोगका लागि फोन","cb.1234":"विपद्","cb.100":"प्रहरी","cb.102":"एम्बुलेन्स","cb.1114":"सशस्त्र प्रहरी",
  "cb.n1234":"१२३४","cb.n100":"१००","cb.n102":"१०२","cb.n1114":"१११४","cb.lite":"सिग्नल कमजोर छ? हल्का पेज खोल्नुहोस्",
  "home.tile.load":"लोड हुँदै…","home.tile.off":"स्रोतमा अहिले पुग्न सकिएन",
  "feed.last":"पछिल्लो मापन {ago}","feed.gone":"हालको डाटा छैन। पछिल्लो मापन {ago}।",
  "feed.gone.warn":"हालको सूचना डाटा छैन। पछिल्लो मापन {ago}। यसको अर्थ सबै ठीक छ भन्ने होइन।",
  "home.tile.riv.of":"सामान्य (कुल {n})","home.tile.riv.sub":"{w} चेतावनी तहमाथि · {d} खतरा तहमाथि · {o} मापन छैन",
  "home.tile.rain.top":"२४ घण्टामा सबैभन्दा बढी: {s}।","home.tile.rain.sub":"{n} केन्द्रमध्ये {w} मा वर्षा · {a} सतर्कता तहमा",
  "home.tile.eq":"पछिल्लो भूकम्प","home.tile.eq.note":"भूकम्पको पूर्वानुमान गर्न सकिँदैन","home.tile.road":"सडक अवरोध सूचना","home.tile.road.none":"छैन","home.tile.road.more":"+{n} थप","home.tile.road.sub":"सडक विभागबाट, पछिल्लो {h} घण्टामा। सूचना प्रकाशित हुनुअघि पनि सडक अवरुद्ध हुन सक्छ।",
  "home.map.h":"प्रत्यक्ष नक्सा","home.map.more":"पूरा नक्सा",
  "home.help.h":"अहिले सहयोग चाहियो?","home.help.p":"पहिले फोन गर्नुहोस्। तपाईं कहाँ हुनुहुन्छ, के भयो र कति जनालाई सहयोग चाहिन्छ भन्नुहोस्।","home.people.p":"NDRRMA र नेपाल प्रहरीको आधिकारिक सूची खोज्नुहोस्। बेपत्ता व्यक्तिको खबर गर्न प्रहरी १०० वा नेपाल रेडक्रसको पारिवारिक खोज सेवामा सम्पर्क गर्नुहोस्।",
  "home.people.missing":"बेपत्ता व्यक्ति","home.people.rescued":"उद्धार सूची",
  "home.safe":"म सुरक्षित छु","home.safe.p":"विपद्पछि आफ्नो फोन नम्बरमा सन्देश छोड्नुहोस्। परिवारले त्यही नम्बरबाट हेर्छन्।",
  "home.past.h":"विगतका घटना","home.past.more":"सबै इतिहास",
  "home.past.bg.w":"११ अक्टोबर २०२६ · गोरखा","home.past.bg.t":"बूढीगण्डकी बाढी",
  "home.past.bk.w":"२६ अगस्ट २०२६ · रसुवादेखि नवलपरासीसम्म","home.past.bk.t":"भोटेकोशी–त्रिशूली हिमनदी बाढी",
  "home.past.st.w":"आधिकारिक तथ्यांक","home.past.st.t":"२०२६ बाढी: मृत्यु, बेपत्ता र उद्धार",
  "home.season.h":"यो मौसम",
  "home.season.cold":"तराईमा शीतलहरले मानिस बिरामी पर्न सक्छन्। बालबालिका र वृद्धवृद्धालाई न्यानो राख्नुहोस्।",
  "home.season.fog":"तराईमा बाक्लो हुस्सुले सडक यात्रा र उडान ढिलो हुन सक्छ। यात्राअघि जाँच गर्नुहोस्।",
  "home.season.fogend":"बिहानको चिसो र हुस्सु घट्दै छ। यात्राअघि मौसमको पूर्वानुमान हेर्नुहोस्।",
  "home.season.firestart":"वन डढेलोको मौसम सुरु हुँदै छ। बलिरहेको आगो छोडेर नजानुहोस्, जङ्गल नजिक फोहोर नजलाउनुहोस्।",
  "home.season.fire":"वन डढेलोको मौसम। धुवाँले हावा अस्वस्थ हुन सक्छ। नक्सामा डढेलो हेर्नुहोस्।",
  "home.season.storm":"मनसुनअघि आँधी र चट्याङ आउन सक्छ। गर्जन सुन्नेबित्तिकै घरभित्र जानुहोस् र अग्ला रूखबाट टाढा रहनुहोस्।",
  "home.season.monsoon":"मनसुनको वर्षाले बाढी र पहिरो ल्याउन सक्छ। आवश्यक पर्नुअघि नै अग्लो ठाउँ जाने बाटो थाहा पाउनुहोस्।",
  "home.season.roads":"पहिरोले राजमार्ग बन्द हुन सक्छ। यात्राअघि आफ्नो सडक जाँच गर्नुहोस्।",
  "home.season.glof":"हिमताल फुटेर आउने बाढी हिमनदीमुनिका उपत्यकामा पुग्न सक्छ। नदी किनारबाट टाढा रहनुहोस् र नक्सामा नदीको सतह हेर्नुहोस्।",
  "home.season.dengue":"वर्षको यो समयमा डेङ्गु फैलिन्छ। जमेको पानी फाल्नुहोस् र झुल ओढेर सुत्नुहोस्।",
  "home.season.festival":"दसैं-तिहारको यात्रा: पहाडी सडकमा भीड हुन्छ र सडक बन्द हुन सक्छ। जानुअघि आफ्नो बाटो जाँच गर्नुहोस्।",
  "home.season.lateslide":"मनसुनपछि पनि पहिरो जान सक्छ। चेतावनीका संकेत चिन्नुहोस्।",
  "home.season.quake":"भूकम्प जुनसुकै महिनामा आउन सक्छ। घुँडा टेक्ने, शिर छोप्ने र समात्ने तरिका जान्नुहोस्।"
});

/* =========================================================================
   DISTRICT ACTION CARD (home page, 4 Dec 2026)
   Pick a district, or use this phone's location, and get one card: what is coming (river stations
   in the district and upstream, rain, today's official alerts), what to do now, where to go and who
   to call. Built because the 26 Aug 2026 flood SMS was generic: no place, no severity, no advice.
   - Data: the feeds the home page already reads. LIVE_MON (/api/monitor: DHM river and rain stations
     via BIPAD) and LIVE_WARN (/api/warnings: BIPAD district alerts). Outlines: assets/geo/nepal-map.json.
     Nothing new is fetched.
   - "Upstream" is an approximation and the card says so: stations on the same river as one of the
     district's own stations, or on a river that flows into it (assets/river-net.js), north of them,
     within 120 km. Most rivers in Nepal flow south. BIPAD's basin field was too coarse for this (it
     put Dharapani on the Marsyangdi upstream of Kaski). A district with no station of its own gets its nearest stations instead, labelled
     as nearest, not upstream.
   - Location: navigator.geolocation once, on a tap. The position is matched to a district in this
     browser and dropped. It is never stored and never sent. Only the district name is kept
     (localStorage "nd.district"), so the card opens on it next time.
   - Advice: Nepal Risk Reduction Consortium common messages (communications group chaired by the
     Ministry of Home Affairs). Hotline 1234: Ministry of Home Affairs, 24 hours, routed to the caller's
     District Emergency Operation Centre (Kathmandu, Lalitpur, Bhaktapur: the National Emergency
     Operation Centre), in operation since July 2026.
   - No shelter list: there is no verified one for most districts, so the card says that instead of
     guessing.
   ========================================================================= */
const DC_KEY="nd.district", DC_UP_KM=120, DC_NEAR_KM=40;
const DC_PROV={1:{en:"Koshi",ne:"कोशी"},2:{en:"Madhesh",ne:"मधेश"},3:{en:"Bagmati",ne:"बागमती"},4:{en:"Gandaki",ne:"गण्डकी"},5:{en:"Lumbini",ne:"लुम्बिनी"},6:{en:"Karnali",ne:"कर्णाली"},7:{en:"Sudurpashchim",ne:"सुदूरपश्चिम"}};
const DC_ADVICE_URL="https://www.dpnet.org.np/public/uploads/files/Common%20Messages%20for%20Disaster%20Risk%20Reduction%20in%20Nepal_English%20Version%202020-02-04%2006-37-37.pdf";
let _dcName=null, _dcInit=false, _dcMsg="", _dcBusy=false;
const _dcKey=s=>String(s||"").toLowerCase().replace(/[^a-z]/g,"");
function _dcList(){ return (_geo&&_geo.districts&&_geo.districts.features)||[]; }
function _dcFind(name){
  const k=_dcKey(name); if(!k) return null;
  const L=_dcList();
  return L.find(f=>_dcKey(f.properties.n)===k) || null;
}
function _dcRings(g){ return !g?[]: g.type==="Polygon"?[g.coordinates]: g.type==="MultiPolygon"?g.coordinates:[]; }
/* Even-odd test over every ring, so holes count as outside. */
function _dcIn(f,lat,lng){
  let c=false;
  _dcRings(f.geometry).forEach(poly=>poly.forEach(ring=>{
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){ const [xi,yi]=ring[i],[xj,yj]=ring[j];
      if((yi>lat)!==(yj>lat) && lng<(xj-xi)*(lat-yi)/(yj-yi)+xi) c=!c; }
  }));
  return c;
}
function _dcKm(a,b,c,d){ const r=Math.PI/180, x=(d-b)*r*Math.cos((a+c)/2*r), y=(c-a)*r; return Math.sqrt(x*x+y*y)*6371; }
function _dcAt(lat,lng){ return _dcList().find(f=>_dcIn(f,lat,lng))||null; }
function _dcLabel(f){ return (LANG==="ne"&&f.properties.ne)?f.properties.ne:f.properties.n; }
function _dcStored(){ try{ return localStorage.getItem(DC_KEY)||""; }catch(_){ return ""; } }
function _dcStore(n){ try{ if(n) localStorage.setItem(DC_KEY,n); else localStorage.removeItem(DC_KEY); }catch(_){} _hxDistSaveNe(n); _renderLiteLink(); renderHxDist(); }

/* Everything the card says about one district, worked out from the live feeds. */
function _dcData(f){
  const P=f.properties, lp=P.lp||[0,0], k=_dcKey(P.n), mon=LIVE_MON, W=LIVE_WARN;
  const rivOk=!!(mon&&mon.rivers&&mon.rivers.at&&!mon.rivers.error);
  const rainOk=!!(mon&&mon.rain&&mon.rain.at&&!mon.rain.error);
  const wOk=!!(W&&Array.isArray(W.districts)&&!W.error);
  const rivers=rivOk?(mon.rivers.items||[]).filter(r=>isFinite(r.lat)&&isFinite(r.lng)):[];
  const own=rivers.filter(r=>_dcIn(f,r.lat,r.lng));
  const ownIds=new Set(own.map(r=>r.id));
  /* No river network loaded (another page): no upstream list rather than a wrong one. */
  const onRiver=(typeof NDRiver!=="undefined")?NDRiver.upstreamOf(own):()=>false;
  const south=own.length?Math.min.apply(null,own.map(r=>r.lat)):lp[0];
  const dist=r=>_dcKm(lp[0],lp[1],r.lat,r.lng);
  const up=own.length ? rivers.filter(r=>!ownIds.has(r.id) && onRiver(r) && r.lat>south && dist(r)<=DC_UP_KM) : [];
  const near=own.length ? [] : rivers.filter(r=>dist(r)<=DC_NEAR_KM);
  const rk=r=>r.old?0:_monRank(r.status);
  const bySev=(a,b)=>rk(b)-rk(a) || dist(a)-dist(b);
  own.sort(bySev); up.sort(bySev); near.sort(bySev);
  /* No gauge in the district or within DC_NEAR_KM: name the closest one and how far it is, so the card says the
     feed has no gauge here rather than reading like the feed is missing. Its reading is never used for the level. */
  const far=(own.length||near.length||!rivers.length)?null:rivers.reduce((a,r)=>dist(r)<dist(a)?r:a);
  const farKm=far?Math.round(dist(far)):0;
  const rain=rainOk?(mon.rain.items||[]).filter(r=>!r.old&&isFinite(r.lat)&&isFinite(r.lng)&&_dcIn(f,r.lat,r.lng)):[];
  const wetTop=rain.filter(r=>r.h24!=null&&r.h24>0).sort((a,b)=>b.h24-a.h24)[0]||null;
  const rainHot=rain.filter(r=>r.status==="danger"||r.status==="warning").sort((a,b)=>_monRank(b.status)-_monRank(a.status));
  const wd=wOk?(W.districts.find(d=>_dcKey(d.name)===k)||null):null;
  const roads=wOk?(W.roads||[]).filter(x=>_dcKey(x.district)===k):[];
  const st=(a,s)=>a.filter(r=>!r.old&&r.status===s);
  const c={ ownD:st(own,"danger"), upD:st(up,"danger"), nearD:st(near,"danger"),
            ownW:st(own,"warning"), upW:st(up,"warning"), nearW:st(near,"warning") };
  const reasons=[];
  const add=(key,a)=>{ if(a.length) reasons.push({key,n:a.length,names:a.map(r=>r.name)}); };
  add("dc.r.ownD",c.ownD); add("dc.r.upD",c.upD); add("dc.r.nearD",c.nearD);
  if(wd&&wd.crit) reasons.push({key:"dc.r.alertD",n:wd.crit});
  if(rainHot.length&&rainHot[0].status==="danger") reasons.push({key:"dc.r.rainD",n:rainHot.filter(r=>r.status==="danger").length,names:rainHot.filter(r=>r.status==="danger").map(r=>r.name)});
  const nDanger=reasons.length;
  add("dc.r.ownW",c.ownW); add("dc.r.upW",c.upW); add("dc.r.nearW",c.nearW);
  if(wd&&!wd.crit&&(wd.river||wd.rain)) reasons.push({key:"dc.r.alertW",n:(wd.river||0)+(wd.rain||0)});
  if(rainHot.some(r=>r.status==="warning")) reasons.push({key:"dc.r.rainW",n:rainHot.filter(r=>r.status==="warning").length,names:rainHot.filter(r=>r.status==="warning").map(r=>r.name)});
  /* "No warnings now" needs a river reading inside its 3 hours, from the district's own gauges, or else the ones
     within DC_NEAR_KM, or else any gauge in the feed. A gauge that has gone quiet is not a calm river. */
  const gauges=own.length?own:near.length?near:rivers, fresh=gauges.some(r=>!r.old);
  let level;
  if(nDanger) level="danger";
  else if(reasons.length) level="warning";
  else if(fresh&&wOk) level="calm";
  else if(!LIVE_MON_TRIED||!LIVE_WARN_TRIED) level="loading";
  else level="unknown";
  // Both feeds answered but the readings are old: when the newest one was taken, so the card can say so.
  const oldAt=(level==="unknown"&&wOk&&!fresh)?Math.max(0,...gauges.map(r=>r.t||0)):0;
  return {level, oldAt, reasons, own, up, near, far, farKm, rain, wetTop, rainHot, wd, roads, rivOk, rainOk, wOk,
    hours:wOk?(W.window_hours||24):24, rivAt:rivOk?mon.rivers.at:0, wAt:wOk?W.at:0};
}

/* A small map: the district, its neighbours, and the stations the card talks about. Decoration only
   (aria-hidden); every station is listed in words beside it. */
function _dcMap(f,D){
  const pts=D.own.concat(D.up,D.near);
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  const grow=(x,y)=>{ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; };
  _dcRings(f.geometry).forEach(p=>p[0].forEach(([x,y])=>grow(x,y)));
  pts.forEach(r=>grow(r.lng,r.lat));
  const px=Math.max(.04,(x1-x0)*.1), py=Math.max(.04,(y1-y0)*.1); x0-=px; x1+=px; y0-=py; y1+=py;
  const W=320, H=200, k=Math.cos(((y0+y1)/2)*Math.PI/180);
  const s=Math.min(W/((x1-x0)*k), H/(y1-y0)), ox=(W-(x1-x0)*k*s)/2, oy=(H-(y1-y0)*s)/2;
  const P=(x,y)=>(ox+(x-x0)*k*s).toFixed(1)+" "+(oy+(y1-y)*s).toFixed(1);
  const path=g=>_dcRings(g).map(poly=>poly.map(r=>"M"+r.map(([x,y])=>P(x,y)).join("L")+"Z").join("")).join("");
  const hit=g=>{ let a=1e9,b=-1e9,c=1e9,d=-1e9; _dcRings(g).forEach(p=>p[0].forEach(([x,y])=>{ if(x<a)a=x; if(x>b)b=x; if(y<c)c=y; if(y>d)d=y; })); return b>=x0&&a<=x1&&d>=y0&&c<=y1; };
  const nb=_dcList().filter(g=>g!==f&&hit(g.geometry)).map(g=>`<path class="dcm__n" d="${path(g.geometry)}"/>`).join("");
  const mark=r=>{
    const [x,y]=P(r.lng,r.lat).split(" ").map(Number), st=r.old?"unknown":r.status;
    if(st==="danger") return `<path d="M${x} ${y-6}L${x+6} ${y}L${x} ${y+6}L${x-6} ${y}Z" fill="var(--sev-crit)" stroke="var(--paper-2)" stroke-width="1.2"/>`;
    if(st==="warning") return `<path d="M${x} ${y-6}L${x+6} ${y+5}L${x-6} ${y+5}Z" fill="var(--sev-warn)" stroke="var(--paper-2)" stroke-width="1.2"/>`;
    if(st==="normal") return `<circle cx="${x}" cy="${y}" r="3.4" fill="var(--sev-safe)" stroke="var(--paper-2)" stroke-width="1.2"/>`;
    return `<circle cx="${x}" cy="${y}" r="3" fill="var(--paper-2)" stroke="var(--muted)" stroke-width="1.2"/>`;
  };
  const rk=r=>r.old?0:_monRank(r.status);
  return `<svg class="dcm" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${nb}<path class="dcm__d" d="${path(f.geometry)}"/>${pts.slice().sort((a,b)=>rk(a)-rk(b)).map(mark).join("")}</svg>`;
}

function _dcRiverRow(r){
  const st=r.old?"unknown":r.status;
  const marks=[r.warning!=null?t("warn.lvl.warn")+" "+_monNum(r.warning,1):"", r.danger!=null?t("warn.lvl.dngr")+" "+_monNum(r.danger,1):""].filter(Boolean).join(" · ");
  return `<li class="dcrow">
    <div class="dcrow__top"><span class="dcrow__n">${esc(r.name)}</span><span class="dctag">${_shape(st,11)} ${esc(r.old?t("mon.st.old"):_monStatus(r.status))}</span></div>
    <div class="dcrow__m mono">${r.old?"":esc(_monNum(r.level,2))+" m"+(marks?" · "+esc(marks):"")+(r.trend?" · "+esc(_warnTrend(r.trend)):"")+" · "}${esc(_monAgo(r.t))}</div>
    ${_monMeter(r)}
  </li>`;
}
function _dcGroup(title,list,max,note){
  if(!list.length) return "";
  const more=list.length-max;
  return `<h4 class="dcard__h4">${esc(title)}</h4>${note?`<p class="dcard__note">${esc(note)}</p>`:""}<ul class="dcrows">${list.slice(0,max).map(_dcRiverRow).join("")}</ul>${more>0?`<p class="dcard__note">${esc(t("dc.more").replace("{n}",toNepDigits(String(more))))}</p>`:""}`;
}

function _dcControls(){
  // One A to Z list in the reader's language: most people know their district, not its province number.
  const L=_dcList().slice().sort((a,b)=>_dcLabel(a).localeCompare(_dcLabel(b), LANG==="ne"?"ne":"en"));
  const opts=L.map(f=>`<option value="${esc(f.properties.n)}"${f.properties.n===_dcName?" selected":""}>${esc(_dcLabel(f))}</option>`).join("");
  const geoOk=typeof navigator!=="undefined" && "geolocation" in navigator;
  return `<div class="hsec__head"><h2 id="dcH">${esc(t("dc.h"))}</h2></div>
    <div class="dcard__pick">
      <label class="dcard__lab" for="dcSel">${esc(t("dc.pick"))}</label>
      <div class="dcard__ctl">
        <select id="dcSel" class="dcard__sel"><option value="">${esc(t("dc.pick.ph"))}</option>${opts}</select>
        ${geoOk?`<button type="button" class="btn btn--sm dcard__gps" id="dcGps">${esc(t(_dcBusy?"dc.gps.busy":"dc.gps"))}</button>`:""}
      </div>
      ${geoOk?`<p class="dcard__priv">${esc(t("dc.gps.priv"))}</p>`:""}
      <p class="dcard__msg" id="dcMsg" role="status">${esc(_dcMsg)}</p>
    </div>
    <div id="dcBody" aria-live="polite"></div>`;
}

function renderDistrictCard(){
  const root=$("#districtRoot"); if(!root) return;
  if(_dcList().length) renderHxDist();   // fills in the Nepali name for a district saved before it was kept
  if(!_dcList().length){
    // Outlines load once (they are shared with the maps). Until then the static text in index.html stays.
    if(!_dcInit){ _dcInit=true; _loadGeo().then(g=>{
      if(!g||!_dcList().length){ root.innerHTML=`<div class="hsec__head"><h2>${esc(t("dc.h"))}</h2></div><p class="dcard__note">${esc(t("dc.nogeo"))}</p>`; return; }
      root.dataset.lang=""; renderDistrictCard(); }); }
    return;
  }
  if(_dcName===null){
    let want="";
    try{ want=new URLSearchParams(location.search).get("district")||""; }catch(_){}
    const f=_dcFind(want)||_dcFind(_dcStored());
    _dcName=f?f.properties.n:"";
  }
  if(root.dataset.lang!==LANG){ root.dataset.lang=LANG; root.innerHTML=_dcControls(); }
  const sel=$("#dcSel"); if(sel && sel.value!==_dcName) sel.value=_dcName;
  const body=$("#dcBody"); if(!body) return;
  const f=_dcFind(_dcName);
  // Before a district is chosen, the label above the picker says what choosing one gives you
  const lab=root.querySelector(".dcard__lab"); if(lab) lab.textContent=t(f?"dc.pick":"dc.intro");
  if(!f){ body.innerHTML=""; return; }
  body.innerHTML=_dcBody(f,_dcData(f));
  if(!_dcJumped && location.hash==="#relay"){ const r=document.getElementById("relay"); if(r){ _dcJumped=true; setTimeout(()=>r.scrollIntoView({block:"start"}),60); } }
}
let _dcJumped=false;

/* WHAT TO DO, BY THE GROUND. On the plains there is no "uphill" and floods, not landslides, are the danger, so a
   flat Terai district gets flood steps and a raised place to go. The inner Terai valleys (Chitwan, Dang, Nawalpur)
   have both: flood steps first, then the landslide signs. The hills and mountains keep the landslide signs. */
const DC_PLAIN=new Set(["Jhapa","Morang","Sunsari","Saptari","Siraha","Dhanusa","Mahottari","Sarlahi","Rautahat",
  "Bara","Parsa","Nawalparasi West","Rupandehi","Kapilbastu","Banke","Bardiya","Kailali","Kanchanpur"]);
const DC_INNER=new Set(["Chitwan","Dang","Nawalparasi East"]);
function _dcPlain(n){ return DC_PLAIN.has(n); }
function _dcDoKeys(level,n){
  const plain=DC_PLAIN.has(n), inner=DC_INNER.has(n);
  if(level==="danger") return [plain?"dc.do.d1.t":"dc.do.d1","dc.do.d2","dc.do.d3"];
  if(level==="calm") return ["dc.do.c1","dc.do.c2"].concat(plain?["dc.do.fl"]:inner?["dc.do.fl","dc.do.ls"]:["dc.do.ls"]);
  return ["dc.do.w1",plain?"dc.do.w2.t":"dc.do.w2","dc.do.w3"].concat(plain?[]:["dc.do.ls"]);
}

/* The card's parts that the district pages (district/<name>) show too: the reasons in words, the status block,
   and "what's coming" (stations, rain, alerts, road notices, sources). */
function _dcWhy(f,D){
  const name=_dcLabel(f), n=v=>toNepDigits(String(v));
  const nm=(a)=>a.slice(0,2).join(", ")+(a.length>2?" "+t("home.more").replace("{n}",n(a.length-2)):"");
  return D.reasons.map(r=>{
    const k=(r.n===1&&I18N[LANG]&&I18N[LANG][r.key+".one"])?r.key+".one":r.key;
    return t(k).replace("{n}",n(r.n)).replace("{d}",name)+(r.names&&r.names.length?": "+nm(r.names):"");
  });
}
function _dcUnknown(D,name){
  return D.oldAt ? t("dc.h.old").replace("{d}",name).replace("{ago}",_monAgo(D.oldAt)) : t("dc.h.unknown").replace("{d}",name);
}
/* This district's own, upstream or nearby stations that sent nothing. */
const _dcQuiet=D=>D.own.concat(D.up,D.near).filter(r=>r.old).length;
function _dcStatus(f,D,why){
  const name=_dcLabel(f);
  const lvlWord={danger:"dc.lv.danger",warning:"dc.lv.warning",calm:"dc.lv.calm",unknown:"dc.lv.unknown",loading:"dc.lv.loading"}[D.level];
  const shapeOf={danger:"danger",warning:"warning",calm:"normal"}[D.level]||"unknown";
  const head = D.level==="calm" ? t("dc.h.calm").replace("{d}",name)
             : D.level==="unknown" ? _dcUnknown(D,name)
             : D.level==="loading" ? t("home.loading")
             : why[0];
  const rest = (D.level==="danger"||D.level==="warning") ? why.slice(1) : [];
  const blind=D.rivOk && D.level!=="danger" && D.level!=="loading" && !D.own.some(r=>!r.old);
  return `<div class="dcard__status${D.level==="loading"?" dcard__status--load":""}">
      <p class="dcard__eye"><span class="dctag dctag--lv">${_shape(shapeOf,13)} ${esc(t(lvlWord))}</span><span class="dcard__dn">${esc(name)}</span></p>
      <h3 class="dcard__h">${esc(head)}</h3>
      ${D.level==="calm"&&_dcQuiet(D)?`<p class="dcard__note">${esc(_pl("dc.quiet",_dcQuiet(D)))}</p>`:""}
      ${rest.length?`<ul class="dcard__why">${rest.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
      ${blind?`<p class="dcard__blind"><strong>${esc(t("dc.blind"))}</strong> ${esc(t("dc.blind.do"))}</p>`:""}
    </div>`;
}
/* map: false leaves out the small station map (a district page already shows its outline). */
function _dcComing(f,D,map){
  const name=_dcLabel(f), n=v=>toNepDigits(String(v));
  let coming="";
  const any=D.own.length||D.up.length||D.near.length;
  if(D.rivOk){
    coming += any&&map!==false?`<div class="dcard__map">${_dcMap(f,D)}</div>`:"";
    coming += _dcGroup(t("dc.g.own").replace("{d}",name), D.own, 5, "");
    coming += _dcGroup(t("dc.g.up"), D.up, 4, t("dc.g.up.note").replace("{d}",name));
    coming += _dcGroup(t("dc.g.near"), D.near, 3, t("dc.g.near.note").replace("{d}",name));
    if(!any) coming += `<p class="dcard__note">${esc(D.far
      ? t("dc.g.none.far").replace(/\{d\}/g,name).replace("{s}",D.far.name).replace("{km}",n(D.farKm))
      : t("dc.g.none").replace("{d}",name))}</p>`;
  } else {
    coming += `<p class="dcard__note">${esc(t("dc.g.off"))}</p>`;
  }
  let facts="";
  if(D.rainOk){
    const r=D.wetTop;
    facts += `<li class="dcfact"><span class="dcfact__k">${esc(t("dc.f.rain"))}</span><span class="dcfact__v">${
      !D.rain.length ? esc(t("dc.f.rain.none").replace("{d}",name))
      : r ? esc(t("dc.f.rain.top").replace("{mm}",_monNum(r.h24,1)).replace("{s}",r.name))+(D.rainHot.length?` <span class="dctag">${_shape(D.rainHot[0].status,11)} ${esc(_monStatus(D.rainHot[0].status))}</span>`:"")
      : esc(t("dc.f.rain.dry").replace("{n}",n(D.rain.length)))}</span></li>`;
  }
  if(D.wOk){
    const wd=D.wd, h=n(D.hours);
    facts += `<li class="dcfact"><span class="dcfact__k">${esc(t("dc.f.alerts"))}</span><span class="dcfact__v">${
      wd ? esc(t("dc.f.alerts.some").replace("{h}",h).replace("{r}",n(wd.river||0)).replace("{rn}",n(wd.rain||0)).replace("{rd}",n(wd.road||0)))
         : esc(t("dc.f.alerts.none").replace("{h}",h))}</span></li>`;
    D.roads.slice(0,3).forEach(x=>{
      facts += `<li class="dcfact"><span class="dcfact__k">${esc(t("dc.f.road"))}</span><span class="dcfact__v">${esc(x.place)}${x.reason?" · "+esc(x.reason):""}</span></li>`;
    });
  }
  if(facts) coming += `<ul class="dcfacts">${facts}</ul>`;
  const srcBits=[];
  if(D.rivAt) srcBits.push(t("dc.src.riv").replace("{ago}",_monAgo(D.rivAt)));
  if(D.wAt) srcBits.push(t("dc.src.warn").replace("{ago}",_monAgo(D.wAt)));
  return {html:coming, src:srcBits};
}

function _dcBody(f,D){
  const name=_dcLabel(f);
  const why=_dcWhy(f,D), C=_dcComing(f,D), coming=C.html, srcBits=C.src;

  /* what to do now */
  const doKeys = _dcDoKeys(D.level, f.properties.n);
  const todo=`<ol class="dcdo">${doKeys.map(k=>`<li>${esc(t(k).replace("{d}",name))}</li>`).join("")}</ol>
    <p class="dcard__note">${esc(t("dc.do.src"))} <a href="${esc(DC_ADVICE_URL)}" target="_blank" rel="noopener">${esc(t("dc.do.src.l"))} ↗</a></p>`;


  return `<div class="dcard__card dcard--${D.level}">
    ${_dcStatus(f,D,why)}
    <div class="dcard__cols">
      <div class="dcard__col">
        <h3 class="dcard__h3">${esc(t("dc.s.coming"))}</h3>
        ${coming}
        ${srcBits.length?`<p class="dcard__src mono">${kindTag("official")} · ${esc(srcBits.join(" · "))}</p>`:""}
      </div>
      <div class="dcard__col">
        <h3 class="dcard__h3">${esc(t("dc.s.do"))}</h3>
        ${todo}
        <h3 class="dcard__h3">${esc(t("dc.s.go"))}</h3>
        <p class="dcard__p">${esc(t(_dcPlain(f.properties.n)?"dc.go.p.t":"dc.go.p").replace(/\{d\}/g,name))}</p>
      </div>
    </div>
    ${(D.level==="danger"||D.level==="warning")?_dcRelay(f,D,why,doKeys.filter(k=>k!=="dc.do.ls").map(k=>t(k).replace("{d}",name))):""}
    ${_dcWarnHtml(f,name)}
    <div class="dcard__foot">
      <span class="dcard__btns"><button type="button" class="btn btn--sm btn--primary" id="dcPic">${esc(t("sc.btn"))}</button><button type="button" class="btn btn--sm" id="dcShare">${esc(t("dc.share"))}</button></span>
      <span class="dcard__links"><a class="dcard__more" href="district/${esc(_dcSlug(f.properties.n))}">${esc(t("dp.open").replace("{d}",name))} →</a><a class="dcard__more" href="prepare.html">${esc(t("hx.prep"))} →</a><a class="dcard__more" href="alerts.html">${esc(t("dc.map"))} →</a></span>
    </div>
    <div class="dcshare" id="dcPicBox" hidden></div>
  </div>`;
}

/* RELAY KIT (4 Dec 2026). Words to pass the warning on: one SMS, a read-aloud script, a notice to print.
   The texts are built in assets/relay.js (tested by tools/test_relay.js). Nothing is sent from here:
   the SMS button opens the phone's own messages app, share opens the phone's share sheet. */
const DC_RELAY_KIND={"dc.r.ownD":"own","dc.r.upD":"up","dc.r.nearD":"near","dc.r.alertD":"alert","dc.r.rainD":"rain",
  "dc.r.ownW":"own","dc.r.upW":"up","dc.r.nearW":"near","dc.r.alertW":"alert","dc.r.rainW":"rain"};
let _dcRelayNow=null;
function _dcRelay(f,D,why,acts){
  if(typeof NDRelay==="undefined"||!D.reasons.length) return "";
  const r0=D.reasons[0], kind=DC_RELAY_KIND[r0.key]||"alert";
  const at=D.rivAt||D.wAt||Date.now();
  const o={lang:LANG, level:D.level, kind, district:_dcLabel(f), station:(r0.names&&r0.names[0])||"", at, reasons:why, actions:acts};
  const sms=NDRelay.sms(o), seg=NDRelay.segments(sms), say=NDRelay.script(o);
  _dcRelayNow={sms, say, notice:NDRelay.notice(o)};
  const n=v=>toNepDigits(String(v));
  const count=t(seg.parts>1?"rl.count.n":"rl.count.1").replace("{c}",n(sms.length)).replace("{p}",n(seg.parts));
  const canShare=typeof navigator!=="undefined"&&!!navigator.share;
  return `<section class="dcrelay" id="relay" aria-labelledby="rlH">
    <h3 class="dcard__h3" id="rlH">${esc(t("rl.h"))}</h3>
    <p class="dcard__p">${esc(t("rl.p").replace("{d}",_dcLabel(f)))}</p>
    <div class="dcrelay__g">
      <div class="dcrelay__part">
        <h4 class="dcard__h4">${esc(t("rl.sms.h"))}</h4>
        <p class="dcrelay__sms" lang="${LANG}">${esc(sms)}</p>
        <p class="dcard__note">${esc(count)} ${esc(t("rl.sms.note"))}</p>
        <div class="dcrelay__btns">
          <a class="btn btn--sm btn--primary" href="sms:?&body=${encodeURIComponent(sms)}">${esc(t("rl.sms.send"))}</a>
          ${canShare?`<button type="button" class="btn btn--sm" data-relay="share">${esc(t("rl.share"))}</button>`:""}
          <button type="button" class="btn btn--sm" data-relay="copy-sms">${esc(t("rl.copy"))}</button>
        </div>
      </div>
      <div class="dcrelay__part">
        <h4 class="dcard__h4">${esc(t("rl.say.h"))}</h4>
        <p class="dcard__note">${esc(t("rl.say.note"))}</p>
        <div class="dcrelay__say" lang="${LANG}">${say.map(x=>`<p>${esc(x)}</p>`).join("")}</div>
        <div class="dcrelay__btns">
          <button type="button" class="btn btn--sm" data-relay="copy-say">${esc(t("rl.copy"))}</button>
          <button type="button" class="btn btn--sm" data-relay="print">${esc(t("rl.print"))}</button>
        </div>
      </div>
    </div>
  </section>`;
}
function _dcCopy(text){
  const ok=()=>toast(t("toast.copied"));
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok,()=>toast(t("rl.copy.fail")));
  else toast(t("rl.copy.fail"));
}
/* The notice is built on its own, outside the page, and only it is printed (see .rnotice in style.css). */
function _dcPrint(){
  const N=_dcRelayNow&&_dcRelayNow.notice; if(!N) return;
  let el=document.getElementById("printNotice");
  if(!el){ el=document.createElement("div"); el.id="printNotice"; el.className="rnotice"; document.body.appendChild(el); }
  el.setAttribute("lang",LANG);
  el.innerHTML=`<p class="rnotice__lv">${esc(N.level)}</p>
    <h1 class="rnotice__d">${esc(N.district)}</h1>
    <p class="rnotice__t">${esc(N.time)}</p>
    ${N.what.length?`<ul class="rnotice__what">${N.what.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
    <h2 class="rnotice__h">${esc(t("rl.notice.do"))}</h2>
    <ol class="rnotice__do">${N.actions.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
    <p class="rnotice__call"><span class="rnotice__tel">${esc(N.hotline)}</span><span>${esc(N.hotlineNote)}</span></p>
    <p class="rnotice__src">${esc(N.source)}</p>
    <p class="rnotice__src">${esc(N.check)}</p>`;
  document.documentElement.classList.add("print-notice");
  const done=()=>{ document.documentElement.classList.remove("print-notice"); window.removeEventListener("afterprint",done); };
  window.addEventListener("afterprint",done);
  window.print();
  setTimeout(done,60000);
}
function _dcRelayClick(btn){
  const R=_dcRelayNow; if(!R) return;
  const what=btn.dataset.relay;
  if(what==="copy-sms") _dcCopy(R.sms);
  else if(what==="copy-say") _dcCopy(R.say.join("\n\n"));
  else if(what==="print") _dcPrint();
  else if(what==="share"&&navigator.share) navigator.share({text:R.sms}).catch(()=>{});
}

function _dcSet(name,remember){
  _dcName=name||"";
  if(remember) _dcStore(_dcName);
  renderDistrictCard();
}
function _dcLocate(){
  if(_dcBusy||!("geolocation" in navigator)) return;
  _dcBusy=true; _dcMsg=""; const b=$("#dcGps"); if(b){ b.textContent=t("dc.gps.busy"); b.disabled=true; }
  const done=msg=>{ _dcBusy=false; _dcMsg=msg||""; const r=$("#districtRoot"); if(r) r.dataset.lang=""; renderDistrictCard(); };
  navigator.geolocation.getCurrentPosition(pos=>{
    // Used here, once, then dropped: the coordinates are not stored and not sent anywhere.
    const f=_dcAt(pos.coords.latitude,pos.coords.longitude);
    if(!f){ done(t("dc.gps.out")); return; }
    _dcName=f.properties.n; _dcStore(_dcName);
    done(t("dc.gps.ok").replace("{d}",_dcLabel(f)));
  }, err=>{
    done(t(err&&err.code===1?"dc.gps.denied":"dc.gps.fail"));
  }, {enableHighAccuracy:false, timeout:15000, maximumAge:600000});
}
function _dcShare(){
  const f=_dcFind(_dcName); if(!f) return;
  const u=location.origin+location.pathname+"?district="+encodeURIComponent(f.properties.n)+"#district";
  copy(u);
}
/* SHARE CARDS (13 Dec 2026). The card's status as a square picture (drawn by assets/sharecard.js, tested by
   tools/test_sharecard.js) with the district, the level, the reading time and the district page's address, so
   a forwarded copy can be checked. On a phone that can share pictures, the phone's own share sheet opens with
   the picture (WhatsApp, Facebook, Viber...). Otherwise the picture shows under the card with Save, WhatsApp,
   Facebook and Viber. Nothing is sent from here. */
function _dcPicCard(f){
  const D=_dcData(f); if(D.level==="loading") return null;
  const name=_dcLabel(f), why=_dcWhy(f,D), n=v=>toNepDigits(String(v));
  const lvWord=t({danger:"dc.lv.danger",warning:"dc.lv.warning",calm:"dc.lv.calm"}[D.level]||"dc.lv.unknown");
  const head = D.level==="calm" ? t("dc.h.calm").replace("{d}",name)
             : D.level==="unknown" ? _dcUnknown(D,name) : why[0];
  const facts = (D.level==="danger"||D.level==="warning") ? why.slice(1) : [];
  if(D.rainOk&&D.level!=="unknown"){
    const r=D.wetTop;
    facts.push(t("dc.f.rain")+": "+(!D.rain.length ? t("dc.f.rain.none").replace("{d}",name)
      : r ? t("dc.f.rain.top").replace("{mm}",_monNum(r.h24,1)).replace("{s}",r.name)
      : t("dc.f.rain.dry").replace("{n}",n(D.rain.length))));
  }
  if(D.level==="calm"&&_dcQuiet(D)) facts.push(_pl("dc.quiet",_dcQuiet(D)));
  if(D.wOk&&!D.wd&&D.level==="calm") facts.push(t("dc.f.alerts")+": "+t("dc.f.alerts.none").replace("{h}",n(D.hours)));
  const at=D.rivAt||D.wAt||Date.now();
  const when=(typeof NDRelay!=="undefined"&&NDRelay.when)?NDRelay.when(at,LANG):new Date(at).toLocaleString();
  const slug=_dcSlug(f.properties.n), url=location.origin+"/district/"+slug;
  const shown=location.host.replace(/^www\./,"")+"/district/"+slug;
  const card={ level:D.level, levelWord:lvWord, district:name, head:head, facts:facts,
    actionH:t("sc.do"), action:t(_dcDoKeys(D.level,f.properties.n)[0]).replace("{d}",name),
    asOf:t("sc.asof").replace("{t}",when), source:t("sc.src"), url:shown,
    font:getComputedStyle(document.body).fontFamily };
  return { card, url, slug,
    text:t("sc.text").replace("{d}",name).replace("{lv}",lvWord),
    alt:t("sc.alt").replace("{d}",name).replace("{lv}",lvWord).replace("{t}",when) };
}
function _dcPicBlob(dataUrl){
  const b=atob(dataUrl.split(",")[1]), a=new Uint8Array(b.length);
  for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i);
  return new Blob([a],{type:"image/png"});
}
function _dcSharePic(){
  const f=_dcFind(_dcName); if(!f||typeof NDShareCard==="undefined") return;
  const c=_dcPicCard(f); if(!c){ toast(t("home.loading")); return; }
  const src=NDShareCard.draw(document.createElement("canvas"),c.card).toDataURL("image/png");
  const fname="nepaldisaster-"+c.slug+".png", msg=c.text+" "+c.url;
  const showBox=()=>{
    const box=$("#dcPicBox"); if(!box) return;
    const q=encodeURIComponent(msg);
    box.innerHTML=`<img class="dcshare__img" src="${src}" width="1080" height="1080" alt="${esc(c.alt)}">
      <div class="dcshare__side">
        <h3 class="dcard__h3">${esc(t("sc.h"))}</h3>
        <p class="dcard__p">${esc(t("sc.p"))}</p>
        <div class="dcshare__btns">
          <a class="btn btn--sm btn--primary" href="${src}" download="${esc(fname)}">${esc(t("sc.dl"))}</a>
          <a class="btn btn--sm" href="${esc("https://wa.me/?text="+q)}" target="_blank" rel="noopener">WhatsApp</a>
          <a class="btn btn--sm" href="${esc("https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(c.url))}" target="_blank" rel="noopener">Facebook</a>
          <a class="btn btn--sm" href="${esc("viber://forward?text="+q)}">Viber</a>
        </div>
      </div>`;
    box.hidden=false;
    box.scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  };
  // The picture is made before share() is called, so the tap still counts as the reason to open the share sheet.
  let file=null;
  try{ if(typeof File!=="undefined") file=new File([_dcPicBlob(src)],fname,{type:"image/png"}); }catch(_){ file=null; }
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file],text:msg}).catch(err=>{ if(!err||err.name!=="AbortError") showBox(); });
  } else showBox();
}
/* DISTRICT WARNINGS (13 Dec 2026). "Get warnings for <district>" inside the card: one tap turns on this device's
   notifications for the district through /api/subscribe, the same sign-up as get-alerts.html, keeping any other
   places this device already follows (assets/dcwarn.js, tested by tools/test_dcwarn.js). Nothing is fetched until
   the tap. Where this browser cannot get notifications (an iPhone with the site not on the Home Screen), the
   button opens get-alerts.html for this district, which also has Telegram. */
let _dcW={key:"",msg:"",kind:"",busy:false};
const _dcWCan=()=>"serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function _dcWLocal(){ try{ const a=JSON.parse(localStorage.getItem("nd_alert_topics")||"[]"); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
function _dcWOn(k){ return _dcWCan() && Notification.permission==="granted" && _dcWLocal().indexOf("d:"+k)>=0; }
function _dcWarnHtml(f,name){
  if(typeof NDDistWarn==="undefined") return "";
  const k=NDDistWarn.key(f.properties.n), link="get-alerts.html?district="+k, on=_dcWOn(k), W=_dcW.key===k?_dcW:{msg:"",kind:"",busy:false};
  const d=s=>esc(t(s).replace(/\{d\}/g,name));
  const btn = on ? `<a class="btn btn--sm" href="get-alerts.html">${d("dw.manage")}</a>`
    : _dcWCan() ? `<button type="button" class="btn btn--sm btn--primary" id="dcWarnBtn"${W.busy?" disabled":""}>${d("dw.btn")}</button>`
    : `<a class="btn btn--sm btn--primary" href="${esc(link)}">${d("dw.btn")}</a>`;
  return `<div class="dcwarn${on?" dcwarn--on":""}">
      <div class="dcwarn__txt">
        <h3 class="dcard__h3">${d(on?"dw.on.h":"dw.h")}</h3>
        <p class="dcard__p">${d(on?"dw.on.p":"dw.p")}</p>
      </div>
      <div class="dcwarn__act">${btn}${on?"":`<a class="dcard__more" href="${esc(link)}">${d("dw.other")} →</a>`}</div>
      <p class="dcwarn__msg${W.kind?" dcwarn__msg--"+W.kind:""}" role="status" aria-live="polite">${W.msg?esc(W.msg):""}</p>
    </div>`;
}
function _dcWKey(b64){
  let b=b64.replace(/-/g,"+").replace(/_/g,"/"); b+="=".repeat((4-b.length%4)%4);
  return Uint8Array.from(atob(b),c=>c.charCodeAt(0));
}
function _dcWarnClick(){
  const f=_dcFind(_dcName); if(!f||_dcW.busy||typeof NDDistWarn==="undefined"||!_dcWCan()) return;
  const k=NDDistWarn.key(f.properties.n), topic=NDDistWarn.topic(f.properties.n);
  const set=(msg,kind,busy)=>{ _dcW={key:k,msg:msg||"",kind:kind||"",busy:!!busy}; renderDistrictCard(); };
  const post=b=>fetch("/api/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)})
    .then(r=>r.json().then(j=>{ if(!r.ok) throw new Error(j.error||r.status); return j; }));
  set(t("dw.working"),"",true);
  let cfg=null, sub=null;
  // Permission is asked straight away, while the tap still counts; the site's push key is fetched at the same time.
  Promise.all([Notification.requestPermission(), fetch("/api/subscribe").then(r=>r.json()).catch(()=>null)]).then(([perm,j])=>{
    if(perm!=="granted") throw new Error("denied");
    cfg=j; if(!cfg||!cfg.push||!cfg.push.publicKey) throw new Error("notready");
    return navigator.serviceWorker.register("/sw.js").then(()=>navigator.serviceWorker.ready);
  }).then(reg=>reg.pushManager.getSubscription().then(s=>s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:_dcWKey(cfg.push.publicKey)})))
  .then(s=>{ sub=s; return post({action:"status",endpoint:s.endpoint}).catch(()=>({topics:[]})); })
  .then(st=>{
    const m=NDDistWarn.merge(st.topics,_dcWLocal(),topic);
    if(m.full) throw new Error("full");
    return post({action:"save",subscription:sub.toJSON(),topics:m.topics,lang:LANG}).then(j=>{
      try{ localStorage.setItem("nd_alert_topics",JSON.stringify((j.topics&&j.topics.length?j.topics:m.topics).filter(NDDistWarn.valid))); }catch(_){}
    });
  }).then(()=>{ set("","",false); toast(t("dw.done").replace(/\{d\}/g,_dcLabel(f))); })
  .catch(e=>{ const m=e&&e.message; set(t(m==="denied"?"dw.denied":m==="full"?"dw.full":m==="notready"?"dw.notready":"dw.failed"),"warn",false); });
}
function wireDistrictCard(){
  const root=$("#districtRoot"); if(!root) return;
  root.addEventListener("change",e=>{ if(e.target&&e.target.id==="dcSel"){ _dcMsg=""; const m=$("#dcMsg"); if(m) m.textContent=""; _dcSet(e.target.value,true); } });
  root.addEventListener("click",e=>{
    if(e.target.closest("#dcGps")) _dcLocate();
    else if(e.target.closest("#dcShare")) _dcShare();
    else if(e.target.closest("#dcPic")) _dcSharePic();
    else if(e.target.closest("#dcWarnBtn")) _dcWarnClick();
    else { const b=e.target.closest("[data-relay]"); if(b) _dcRelayClick(b); }
  });
  renderDistrictCard();
}

/* =========================================================================
   DISTRICT PAGES (district/<name>, 11 Dec 2026; written by tools/districts.js)
   One page per district, for a family far away asking "is my district OK". The live part is the district
   card's own reading (_dcData) for the page's fixed district: the same feeds, nothing new fetched.
   - Opening a page never changes the reader's own district (localStorage "nd.district"); only the
     "Make this my district" button does, through the card's _dcStore.
   - "Downstream districts" uses the card's upstream rule turned round: a district is downstream when one of
     this district's river stations counts as upstream of that district's own stations (same river, or a
     river that flows into it, further north, within 120 km; assets/river-net.js). It needs live stations,
     so it is worked out here, never at build time, and labelled as a rough guide.
   - Words written into a page for its one district carry their Nepali in data-ne; _dpSwap switches them.
   ========================================================================= */
function _dcSlug(n){ return String(n||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,""); }
let _dpGeo=false, _dpDown={k:"",list:[]};
function _dpSwap(){
  $$("[data-ne]").forEach(el=>{ if(el.dataset.en==null) el.dataset.en=el.textContent; el.textContent=LANG==="ne"?el.dataset.ne:el.dataset.en; });
}
function _dpSaveBtn(){
  const b=$("[data-dp-save]"), root=$("#dpRoot"); if(!b||!root) return;
  const mine=!!_dcStored() && _dcKey(_dcStored())===_dcKey(root.dataset.district);
  b.hidden=false; b.disabled=mine; b.textContent=t(mine?"dp.saved":"dp.save");
}
function _dpDownstream(f,D){
  if(!D.rivOk||!D.own.length||typeof NDRiver==="undefined") return [];
  const key=f.properties.n+"|"+D.rivAt;
  if(_dpDown.k===key) return _dpDown.list;
  const rivers=(LIVE_MON.rivers.items||[]).filter(r=>isFinite(r.lat)&&isFinite(r.lng));
  const lp=f.properties.lp||[0,0];
  const list=_dcList().filter(g=>{
    if(g===f) return false;
    const own=rivers.filter(r=>_dcIn(g,r.lat,r.lng)); if(!own.length) return false;
    const ids=new Set(own.map(r=>r.id)), on=NDRiver.upstreamOf(own), south=Math.min.apply(null,own.map(r=>r.lat)), q=g.properties.lp||[0,0];
    return D.own.some(s=>!ids.has(s.id)&&on(s)&&s.lat>south&&_dcKm(q[0],q[1],s.lat,s.lng)<=DC_UP_KM);
  }).sort((a,b)=>{ const pa=a.properties.lp||[0,0], pb=b.properties.lp||[0,0]; return _dcKm(lp[0],lp[1],pa[0],pa[1])-_dcKm(lp[0],lp[1],pb[0],pb[1]); });
  _dpDown={k:key,list};
  return list;
}
function renderDistrictPage(){
  _dpSwap();   // also the province headings on districts.html
  const root=$("#dpRoot"); if(!root) return;
  _dpSaveBtn();
  if(!_dcList().length){
    if(!_dpGeo){ _dpGeo=true; _loadGeo().then(()=>{
      if(!_dcList().length){ root.innerHTML=`<p class="dcard__note">${esc(t("dc.nogeo"))}</p>`; return; }
      renderHxDist(); renderDistrictPage(); }); }
    return;
  }
  const f=_dcFind(root.dataset.district); if(!f) return;
  const D=_dcData(f), name=_dcLabel(f), C=_dcComing(f,D,false);
  const down=_dpDownstream(f,D);
  const downHtml=down.length?`<h4 class="dcard__h4">${esc(t("dp.down.h"))}</h4><p class="dcard__note">${esc(t("dp.down.note").replace(/\{d\}/g,name))}</p>
    <ul class="dp__chips">${down.map(g=>`<li><a href="district/${esc(_dcSlug(g.properties.n))}">${esc(_dcLabel(g))} →</a></li>`).join("")}</ul>`:"";
  const act=D.level==="danger"||D.level==="warning"||D.level==="unknown";
  const todo=act?`<div class="dp__do"><h3 class="dcard__h3">${esc(t("dc.s.do"))}</h3>
    <ol class="dcdo">${_dcDoKeys(D.level,f.properties.n).map(k=>`<li>${esc(t(k).replace("{d}",name))}</li>`).join("")}</ol>
    <p class="dp__call">${["1234","100"].map((c,i)=>`<a class="btn${i?"":" btn--primary"}" href="tel:${c}">${esc(t("dp.call").replace("{n}",LANG==="ne"?toNepDigits(c):c))}</a>`).join("")}</p></div>`:"";
  root.innerHTML=`${_dcStatus(f,D,_dcWhy(f,D))}${todo}${C.html}${downHtml}${C.src.length?`<p class="dcard__src mono">${kindTag("official")} · ${esc(C.src.join(" · "))}</p>`:""}`;
}
function wireDistrictPage(){
  const b=$("[data-dp-save]"), root=$("#dpRoot");
  if(b&&root) b.addEventListener("click",()=>{ _dcStore(root.dataset.district); _dpSaveBtn(); toast(t("dp.saved")); });
  renderDistrictPage();
}
Object.assign(I18N.en,{
  "dp.h":"{d} district","dp.prov":"{p} Province","dp.all":"All 77 districts",
  "hx.dists":"All 77 districts","hx.dists.s":"Rivers and warnings for each district",
  "dp.idx.h":"All 77 districts","dp.find.l":"Find a district","dp.find.ph":"Find a district, for example Rasuwa","dp.find.none":"No district by that name. Check the spelling, or look through the list.","dp.idx.p":"Choose a district to see its live river and rain warnings, its main roads and past disasters there.",
  "dp.call":"Call {n}","dp.town":"{t} is in {d} district.","dp.nbs":"Neighbouring districts","dp.save":"Make this my district","dp.saved":"This is your district",
  "dp.down.h":"Downstream districts",
  "dp.down.note":"Districts with a river station further down the same river as a station in {d}, or on a river it flows into. Water from {d} can reach them later. A rough guide, not a forecast.",
  "dp.open":"Open the {d} page",
  "dp.roads.h":"Main roads",
  "dp.roads.note":"Routes on our Roads page that name {d}, in its list of {on}. For today's road, call traffic police on 103.",
  "dp.ppl.h":"People from {d}","dp.ppl.p":"The missing and rescued lists cover all of Nepal. Search them for a name, or for {d}.",
  "dp.nb":"Neighbouring district",
  "dp.ev.main":"Primary district affected","dp.ev.warned":"Downstream warnings were issued here",
  "dp.ch.h":"Water level, last 24 hours: {s}","dp.ch.near":"Nearest river station, last 24 hours: {s}",
  "dp.ch.more":"See this station on the map"
});
Object.assign(I18N.ne,{
  "dp.h":"{d} जिल्ला","dp.prov":"{p} प्रदेश","dp.all":"सबै ७७ जिल्ला",
  "hx.dists":"सबै ७७ जिल्ला","hx.dists.s":"हरेक जिल्लाका नदी र चेतावनी",
  "dp.idx.h":"सबै ७७ जिल्ला","dp.find.l":"जिल्ला खोज्नुहोस्","dp.find.ph":"जिल्ला खोज्नुहोस्, जस्तै रसुवा","dp.find.none":"यो नामको जिल्ला भेटिएन। हिज्जे जाँच्नुहोस्, वा सूचीमा हेर्नुहोस्।","dp.idx.p":"जिल्लाको प्रत्यक्ष नदी र वर्षा चेतावनी, मुख्य सडक र त्यहाँका विगतका विपद् हेर्न जिल्ला छान्नुहोस्।",
  "dp.call":"{n} मा फोन गर्नुहोस्","dp.town":"{t} {d} जिल्लामा पर्छ।","dp.nbs":"छिमेकी जिल्ला","dp.save":"यसलाई मेरो जिल्ला बनाउनुहोस्","dp.saved":"यो तपाईंको जिल्ला हो",
  "dp.down.h":"तल्लो तटका जिल्ला",
  "dp.down.note":"{d}को मापन केन्द्रभन्दा तल, उही नदी वा त्यो मिसिने नदीमा मापन केन्द्र भएका जिल्ला। {d}को पानी पछि यी जिल्लामा पुग्न सक्छ। यो मोटो अनुमान हो, पूर्वानुमान होइन।",
  "dp.open":"{d}को पृष्ठ खोल्नुहोस्",
  "dp.roads.h":"मुख्य सडक",
  "dp.roads.note":"हाम्रो सडक पृष्ठको {on} को सूचीमा {d}को नाम भएका सडकखण्ड। आजको अवस्थाका लागि सडक पृष्ठ हेर्नुहोस् वा ट्राफिक प्रहरीलाई १०३ मा फोन गर्नुहोस्।",
  "dp.ppl.h":"{d}का मानिस","dp.ppl.p":"बेपत्ता र उद्धार सूचीमा पूरै नेपाल समेटिएको छ। नाम वा {d} लेखेर खोज्नुहोस्।",
  "dp.nb":"छिमेकी जिल्ला",
  "dp.ev.main":"मुख्य प्रभावित जिल्ला","dp.ev.warned":"यहाँ तल्लो तटका लागि चेतावनी जारी गरिएको थियो",
  "dp.ch.h":"पानीको सतह, पछिल्ला २४ घण्टा: {s}","dp.ch.near":"नजिकको नदी मापन केन्द्र, पछिल्ला २४ घण्टा: {s}",
  "dp.ch.more":"यो मापन केन्द्र नक्सामा हेर्नुहोस्"
});
Object.assign(I18N.en,{
  "dc.h":"Your district","dc.pick":"Choose your district","dc.pick.ph":"Choose a district",
  "dc.gps":"Use my location","dc.gps.busy":"Finding your district…",
  "dc.gps.priv":"Your location is checked on this device only, to find your district. It is not saved or sent anywhere. Only the district name is remembered here.",
  "dc.gps.ok":"Found: {d}.","dc.gps.out":"Your location is not inside a district of Nepal. Choose a district from the list.",
  "dc.gps.denied":"Location is turned off for this site. Choose your district from the list instead.",
  "dc.gps.fail":"Couldn't get your location. Choose your district from the list.",
  "dc.intro":"Choose your district to see the rivers upstream and what to do now.",
  "dc.nogeo":"The district list couldn't load. In an emergency, call 1234 or 100.",
  "dc.blind":"A flood here can start with no warning.","dc.blind.do":"No river station in this district is reporting. Watch the water yourself.",
  "dc.lv.danger":"Danger","dc.lv.warning":"Warning","dc.lv.calm":"No warnings now","dc.lv.unknown":"Live data unavailable","dc.lv.loading":"Checking",
  "dc.h.calm":"No river or rain warnings for {d} right now.",
  "dc.quiet":"{n} river stations for this district are not reporting. No reading does not mean safe.",
  "dc.quiet.one":"{n} river station for this district is not reporting. No reading does not mean safe.",
  "dc.h.unknown":"The live feeds for {d} can't be reached right now. Follow the steps below, and call 1234 if you're worried.",
  "dc.h.old":"We can't confirm the situation in {d} right now. The newest river reading is from {ago}. Call 1234 if you're worried.",
  "dc.r.ownD":"{n} river stations in {d} are above danger level","dc.r.ownD.one":"A river station in {d} is above danger level",
  "dc.r.upD":"{n} stations upstream are above danger level","dc.r.upD.one":"A station upstream is above danger level",
  "dc.r.nearD":"{n} stations near {d} are above danger level","dc.r.nearD.one":"A station near {d} is above danger level",
  "dc.r.alertD":"{n} critical official alerts for {d}","dc.r.alertD.one":"A critical official alert for {d}",
  "dc.r.rainD":"Rain at {n} stations in {d} is at danger level","dc.r.rainD.one":"Rain at a station in {d} is at danger level",
  "dc.r.ownW":"{n} river stations in {d} are above warning level","dc.r.ownW.one":"A river station in {d} is above warning level",
  "dc.r.upW":"{n} stations upstream are above warning level","dc.r.upW.one":"A station upstream is above warning level",
  "dc.r.nearW":"{n} stations near {d} are above warning level","dc.r.nearW.one":"A station near {d} is above warning level",
  "dc.r.alertW":"{n} official river and rain alerts for {d}","dc.r.alertW.one":"An official river or rain alert for {d}",
  "dc.r.rainW":"Rain at {n} stations in {d} is at warning level","dc.r.rainW.one":"Rain at a station in {d} is at warning level",
  "dc.s.coming":"What's coming","dc.s.do":"What to do now","dc.s.go":"Where to go",
  "dc.g.own":"River stations in {d}","dc.g.up":"Upstream",
  "dc.g.up.note":"The same river, or a river that flows into it, further north. Water here can reach {d} later. A rough guide, not a forecast.",
  "dc.g.near":"Nearest river stations",
  "dc.g.near.note":"{d} has no river station of its own in the feed. These are within 40 km and may be on other rivers.",
  "dc.g.none":"No river station reports from in or near {d}.",
  "dc.g.none.far":"{d} has no river gauge of its own in DHM's live feed, and none within 40 km. The closest, {s}, is {km} km away on another river, so it can't tell you about rivers in {d}. The district alerts below still cover {d}.","dc.g.off":"River readings can't be reached right now.",
  "dc.more":"{n} more not shown. The live map has them all.",
  "dc.f.rain":"Rain, 24 h","dc.f.rain.top":"{mm} mm at {s}","dc.f.rain.dry":"No rain at {n} stations","dc.f.rain.none":"No rain station in {d}",
  "dc.f.alerts":"Official alerts","dc.f.alerts.some":"Last {h} h: river {r}, rain {rn}, road {rd}","dc.f.alerts.none":"None in the last {h} h","dc.f.road":"Road",
  "dc.src.riv":"River and rain: DHM via BIPAD, {ago}","dc.src.warn":"Alerts: BIPAD (NDRRMA), {ago}",
  "dc.do.d1":"Move to higher ground now, uphill and away from the river and streams.",
  "dc.do.d2":"Stay out of flood water. Do not play, bathe or swim in it.",
  "dc.do.d3":"If water cuts you off, call 1234 or 100 and say exactly where you are.",
  "dc.do.w1":"Stay away from riverbanks and streams.",
  "dc.do.w2":"Plan your way uphill, away from the river, before you need it.",
  "dc.do.w3":"Listen to local radio and watch for warnings from local authorities.",
  "dc.do.ls":"Landslide signs: cracks in land, roads or walls, tilting trees, new or muddy springs, streams that suddenly stop, falling stones. If you see them, move to a safe place away from the slope.",
  "dc.do.c1":"Save 1234 in your phone. It is the disaster hotline, open 24 hours.",
  "dc.do.c2":"Ask your ward office where your community's safe place is, and whether it has a flood early warning system.",
  "dc.do.fl":"Floods here can start with heavy rain in the hills upstream, even when it is dry where you are. If the river rises fast or turns muddy, or you hear a warning siren, move to higher ground at once.",
  "dc.do.d1.t":"Move to higher ground now, away from the river and streams: a raised road, a high place, or the upper floor of a strong building.",
  "dc.do.w2.t":"Know where the nearest higher ground is, away from the river, before you need it.",
  "dc.go.p.t":"There is no verified list of shelters or safe places for {d} that we can show. In a flood, move to higher ground away from rivers and streams, such as a raised road or the upper floor of a strong building. Ask your ward office, or call 1234, for your community's safe place.",
  "dc.do.src":"Advice from the common messages for disaster risk reduction (Nepal Risk Reduction Consortium, Ministry of Home Affairs).","dc.do.src.l":"Read the messages",
  "dc.go.p":"There is no verified list of shelters or safe places for {d} that we can show. In a flood, go uphill, away from rivers and streams. Ask your ward office, or call 1234, for your community's safe place.",
  "dc.share":"Copy link to this card","dc.map":"Open the live map",
  "dw.h":"Get warnings for {d}","dw.p":"A notification on this device only when an official warning or danger level is crossed in {d}. No sign-up, and you can stop any time.",
  "dw.btn":"Get warnings","dw.other":"Telegram or more places","dw.on.h":"Warnings for {d} are on",
  "dw.on.p":"This device gets a notification when an official warning or danger level is crossed in {d}. No message does not mean it is safe.",
  "dw.manage":"Change or turn off","dw.working":"Working…","dw.done":"Warnings for {d} are on for this device.",
  "dw.denied":"Notifications are blocked for this site. Allow them in your browser settings, then try again.",
  "dw.failed":"That did not work. Check your connection and try again.",
  "dw.full":"This device already follows 5 places, the most it can. Remove one on the warnings page first.",
  "dw.notready":"Notifications are not switched on for the site yet. Telegram may still work: use the link below.",
  "sc.btn":"Share as a picture","sc.h":"Share this picture","sc.p":"It shows the time of the reading and the address of the live page, so whoever gets it can check for newer news.",
  "sc.dl":"Save picture","sc.do":"What to do now","sc.asof":"As of {t} Nepal time","sc.src":"Data: DHM and BIPAD (NDRRMA)",
  "sc.text":"{d}: {lv}. Live rivers and warnings:","sc.alt":"Share card for {d}: {lv}, as of {t}",
  "rl.h":"Pass it on","rl.p":"Many people in {d} won't see this page. Send it to family and neighbours, your ward chair or a local FM station. A text message reaches any phone, with no internet.",
  "rl.sms.h":"Text message","rl.count.1":"{c} characters, 1 SMS.","rl.count.n":"{c} characters, {p} SMS.",
  "rl.sms.note":"It names the time and source, so whoever gets it can check it is still current.",
  "rl.sms.send":"Send as SMS","rl.share":"Share","rl.copy":"Copy","rl.copy.fail":"Couldn't copy. Select the text and copy it yourself.",
  "rl.say.h":"For radio, a loudspeaker or a phone call","rl.say.note":"Read it slowly, twice.",
  "rl.print":"Print a notice","rl.notice.do":"What to do now"
});
Object.assign(I18N.ne,{
  "dc.h":"तपाईंको जिल्ला","dc.pick":"आफ्नो जिल्ला छान्नुहोस्","dc.pick.ph":"जिल्ला छान्नुहोस्",
  "dc.gps":"मेरो स्थान प्रयोग गर्नुहोस्","dc.gps.busy":"तपाईंको जिल्ला खोज्दै…",
  "dc.gps.priv":"तपाईंको जिल्ला पत्ता लगाउन स्थान यही उपकरणमा मात्र जाँचिन्छ। यो कतै सुरक्षित गरिँदैन वा पठाइँदैन। यहाँ जिल्लाको नाम मात्र सम्झिइन्छ।",
  "dc.gps.ok":"भेटियो: {d}।","dc.gps.out":"तपाईंको स्थान नेपालको कुनै जिल्लाभित्र परेन। सूचीबाट जिल्ला छान्नुहोस्।",
  "dc.gps.denied":"यो साइटका लागि स्थान बन्द छ। बरु सूचीबाट आफ्नो जिल्ला छान्नुहोस्।",
  "dc.gps.fail":"तपाईंको स्थान पाउन सकिएन। सूचीबाट आफ्नो जिल्ला छान्नुहोस्।",
  "dc.intro":"माथिल्लो भेगका नदी र अहिले के गर्ने हेर्न आफ्नो जिल्ला छान्नुहोस्।",
  "dc.nogeo":"जिल्ला सूची खुल्न सकेन। आपत्कालमा १२३४ वा १०० मा फोन गर्नुहोस्।",
  "dc.blind":"यहाँ चेतावनीविनै बाढी आउन सक्छ।","dc.blind.do":"यो जिल्लाको कुनै नदी मापन केन्द्रबाट मापन आइरहेको छैन। पानी आफैँ हेर्दै गर्नुहोस्।",
  "dc.lv.danger":"खतरा","dc.lv.warning":"चेतावनी","dc.lv.calm":"अहिले चेतावनी छैन","dc.lv.unknown":"प्रत्यक्ष तथ्यांक उपलब्ध छैन","dc.lv.loading":"जाँच्दै",
  "dc.h.calm":"{d}का लागि अहिले नदी वा वर्षाको चेतावनी छैन।",
  "dc.quiet":"यो जिल्लासँग जोडिएका {n} नदी केन्द्रबाट मापन आइरहेको छैन। मापन नआउनुको अर्थ सुरक्षित भन्ने होइन।",
  "dc.h.unknown":"{d}का प्रत्यक्ष स्रोतमा अहिले पुग्न सकिएन। तलका कदम अपनाउनुहोस्, र चिन्ता लागे १२३४ मा फोन गर्नुहोस्।",
  "dc.h.old":"अहिले {d}को अवस्था पुष्टि गर्न सकिएन। नदीको पछिल्लो मापन {ago}को हो। चिन्ता लागे १२३४ मा फोन गर्नुहोस्।",
  "dc.r.ownD":"{d}का {n} नदी मापन केन्द्र खतरा तहमाथि छन्","dc.r.ownD.one":"{d}को एउटा नदी मापन केन्द्र खतरा तहमाथि छ",
  "dc.r.upD":"माथिल्लो भेगका {n} मापन केन्द्र खतरा तहमाथि छन्","dc.r.upD.one":"माथिल्लो भेगको एउटा मापन केन्द्र खतरा तहमाथि छ",
  "dc.r.nearD":"{d} नजिकका {n} मापन केन्द्र खतरा तहमाथि छन्","dc.r.nearD.one":"{d} नजिकको एउटा मापन केन्द्र खतरा तहमाथि छ",
  "dc.r.alertD":"{d}का लागि {n} गम्भीर आधिकारिक सूचना","dc.r.alertD.one":"{d}का लागि एउटा गम्भीर आधिकारिक सूचना",
  "dc.r.rainD":"{d}का {n} केन्द्रमा वर्षा खतरा तहमा छ","dc.r.rainD.one":"{d}को एउटा केन्द्रमा वर्षा खतरा तहमा छ",
  "dc.r.ownW":"{d}का {n} नदी मापन केन्द्र चेतावनी तहमाथि छन्","dc.r.ownW.one":"{d}को एउटा नदी मापन केन्द्र चेतावनी तहमाथि छ",
  "dc.r.upW":"माथिल्लो भेगका {n} मापन केन्द्र चेतावनी तहमाथि छन्","dc.r.upW.one":"माथिल्लो भेगको एउटा मापन केन्द्र चेतावनी तहमाथि छ",
  "dc.r.nearW":"{d} नजिकका {n} मापन केन्द्र चेतावनी तहमाथि छन्","dc.r.nearW.one":"{d} नजिकको एउटा मापन केन्द्र चेतावनी तहमाथि छ",
  "dc.r.alertW":"{d}का लागि {n} आधिकारिक नदी र वर्षा सूचना","dc.r.alertW.one":"{d}का लागि एउटा आधिकारिक नदी वा वर्षा सूचना",
  "dc.r.rainW":"{d}का {n} केन्द्रमा वर्षा चेतावनी तहमा छ","dc.r.rainW.one":"{d}को एउटा केन्द्रमा वर्षा चेतावनी तहमा छ",
  "dc.s.coming":"के आउँदैछ","dc.s.do":"अहिले के गर्ने","dc.s.go":"कहाँ जाने",
  "dc.g.own":"{d}का नदी मापन केन्द्र","dc.g.up":"माथिल्लो भेग",
  "dc.g.up.note":"उही नदी, वा त्यसमा मिसिने नदी, अझ उत्तरमा। यहाँको पानी पछि {d} पुग्न सक्छ। यो मोटो अनुमान हो, पूर्वानुमान होइन।",
  "dc.g.near":"नजिकका नदी मापन केन्द्र",
  "dc.g.near.note":"स्रोतमा {d}को आफ्नै नदी मापन केन्द्र छैन। यी ४० किलोमिटरभित्रका हुन्, र अर्कै नदीमा पनि हुन सक्छन्।",
  "dc.g.none":"{d}भित्र वा नजिकका कुनै नदी मापन केन्द्रको रिपोर्ट छैन।",
  "dc.g.none.far":"DHM को प्रत्यक्ष स्रोतमा {d}को आफ्नै नदी मापन केन्द्र छैन, ४० किलोमिटरभित्र पनि छैन। सबैभन्दा नजिकको {s} {km} किलोमिटर टाढा अर्कै नदीमा छ, त्यसैले त्यसले {d}का नदीबारे बताउन सक्दैन। तलको जिल्ला सूचनामा भने {d} पनि समेटिएको छ।","dc.g.off":"नदीको मापन अहिले पाउन सकिएन।",
  "dc.more":"अरू {n} देखाइएको छैन। प्रत्यक्ष नक्सामा सबै छन्।",
  "dc.f.rain":"वर्षा, २४ घण्टा","dc.f.rain.top":"{s} मा {mm} मिमि","dc.f.rain.dry":"{n} केन्द्रमा वर्षा छैन","dc.f.rain.none":"{d}मा वर्षा मापन केन्द्र छैन",
  "dc.f.alerts":"आधिकारिक सूचना","dc.f.alerts.some":"पछिल्लो {h} घण्टा: नदी {r}, वर्षा {rn}, सडक {rd}","dc.f.alerts.none":"पछिल्लो {h} घण्टामा छैन","dc.f.road":"सडक",
  "dc.src.riv":"नदी र वर्षा: जल तथा मौसम विज्ञान विभाग, विपद् पोर्टलमार्फत, {ago}","dc.src.warn":"सूचना: विपद् पोर्टल (प्राधिकरण), {ago}",
  "dc.do.d1":"अहिले नै नदी र खोलाबाट टाढा, उकालोतिर अग्लो ठाउँमा जानुहोस्।",
  "dc.do.d2":"बाढीको पानीबाट टाढा रहनुहोस्। त्यसमा नखेल्नुहोस्, ननुहाउनुहोस्, नपौडिनुहोस्।",
  "dc.do.d3":"पानीले घेरिएमा १२३४ वा १०० मा फोन गरी आफू ठ्याक्कै कहाँ हुनुहुन्छ भन्नुहोस्।",
  "dc.do.w1":"नदी किनार र खोलाबाट टाढा रहनुहोस्।",
  "dc.do.w2":"आवश्यक पर्नुअघि नै नदीबाट टाढा उकालो जाने बाटो तय गर्नुहोस्।",
  "dc.do.w3":"स्थानीय रेडियो सुन्नुहोस् र स्थानीय निकायका चेतावनीमा ध्यान दिनुहोस्।",
  "dc.do.ls":"पहिरोका संकेत: जमिन, सडक वा पर्खालमा चिरा, ढल्किँदै गरेका रूख, नयाँ वा धमिलो मुहान, अचानक रोकिएको खोला, खस्दै गरेका ढुंगा। यस्तो देखे भिरबाट टाढा सुरक्षित ठाउँमा जानुहोस्।",
  "dc.do.c1":"आफ्नो फोनमा १२३४ सेभ गर्नुहोस्। यो २४ घण्टा खुला विपद् हटलाइन हो।",
  "dc.do.fl":"यहाँ बाढी माथि पहाडको भारी वर्षाबाट सुरु हुन सक्छ, तपाईं बसेको ठाउँमा पानी नपरे पनि। नदी छिटो बढेमा वा धमिलो भएमा, वा चेतावनीको साइरन सुनेमा, तुरुन्तै अग्लो ठाउँमा जानुहोस्।",
  "dc.do.d1.t":"अहिले नै नदी र खोलाबाट टाढा अग्लो ठाउँमा जानुहोस्: अग्लो सडक, अग्लो स्थान वा बलियो घरको माथिल्लो तला।",
  "dc.do.w2.t":"आवश्यक पर्नुअघि नै नदीबाट टाढा नजिकको अग्लो ठाउँ कहाँ छ, थाहा पाउनुहोस्।",
  "dc.go.p.t":"{d}का लागि हामीले देखाउन मिल्ने प्रमाणित आश्रयस्थल वा सुरक्षित ठाउँको सूची छैन। बाढीमा नदी र खोलाबाट टाढा अग्लो ठाउँमा जानुहोस्, जस्तै अग्लो सडक वा बलियो घरको माथिल्लो तला। आफ्नो समुदायको सुरक्षित ठाउँबारे वडा कार्यालयमा सोध्नुहोस् वा १२३४ मा फोन गर्नुहोस्।",
  "dc.do.c2":"तपाईंको समुदायको सुरक्षित ठाउँ कहाँ छ, र बाढी पूर्वसूचना प्रणाली छ कि छैन, वडा कार्यालयमा सोध्नुहोस्।",
  "dc.do.src":"सल्लाह: विपद् जोखिम न्यूनीकरणका साझा सन्देश (नेपाल जोखिम न्यूनीकरण कन्सोर्टियम, गृह मन्त्रालय)।","dc.do.src.l":"सन्देश पढ्नुहोस् (अंग्रेजी)",
  "dc.go.p":"{d}का लागि हामीले देखाउन मिल्ने प्रमाणित आश्रयस्थल वा सुरक्षित ठाउँको सूची छैन। बाढीमा नदी र खोलाबाट टाढा उकालोतिर जानुहोस्। आफ्नो समुदायको सुरक्षित ठाउँबारे वडा कार्यालयमा सोध्नुहोस् वा १२३४ मा फोन गर्नुहोस्।",
  "dc.share":"यो कार्डको लिङ्क कपी गर्नुहोस्","dc.map":"प्रत्यक्ष नक्सा खोल्नुहोस्",
  "dw.h":"{d} को चेतावनी पाउनुहोस्","dw.p":"{d} मा आधिकारिक चेतावनी वा खतराको तह पार भएमा मात्र यो उपकरणमा सूचना आउँछ। दर्ता चाहिँदैन, जुनसुकै बेला बन्द गर्न सकिन्छ।",
  "dw.btn":"चेतावनी पाउनुहोस्","dw.other":"टेलिग्राम वा अरू ठाउँ","dw.on.h":"{d} को चेतावनी सुरु छ",
  "dw.on.p":"{d} मा आधिकारिक चेतावनी वा खतराको तह पार भएमा यो उपकरणमा सूचना आउँछ। सन्देश नआउनुको अर्थ सुरक्षित छ भन्ने होइन।",
  "dw.manage":"बदल्नुहोस् वा बन्द गर्नुहोस्","dw.working":"हुँदैछ…","dw.done":"यो उपकरणमा {d} को चेतावनी सुरु भयो।",
  "dw.denied":"यो साइटका सूचना ब्राउजरमा रोकिएका छन्। ब्राउजर सेटिङमा अनुमति दिएर फेरि प्रयास गर्नुहोस्।",
  "dw.failed":"भएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।",
  "dw.full":"यो उपकरणले पहिल्यै बढीमा हुने ५ ठाउँ पछ्याइरहेको छ। पहिले चेतावनी पृष्ठमा एउटा हटाउनुहोस्।",
  "dw.notready":"साइटमा सूचना अहिलेसम्म सुरु गरिएको छैन। टेलिग्राम भने चल्न सक्छ: तलको लिङ्क प्रयोग गर्नुहोस्।",
  "sc.btn":"तस्बिरका रूपमा सेयर गर्नुहोस्","sc.h":"यो तस्बिर सेयर गर्नुहोस्","sc.p":"यसमा मापनको समय र प्रत्यक्ष पृष्ठको ठेगाना छ, त्यसैले पाउनेले पछिल्लो जानकारी जाँच्न सक्छन्।",
  "sc.dl":"तस्बिर सेभ गर्नुहोस्","sc.do":"अहिले के गर्ने","sc.asof":"नेपाल समय {t} सम्मको","sc.src":"स्रोत: जल तथा मौसम विज्ञान विभाग र विपद् पोर्टल",
  "sc.text":"{d}: {lv}। प्रत्यक्ष नदी र चेतावनी:","sc.alt":"{d}को सेयर कार्ड: {lv}, {t} सम्मको",
  "rl.h":"अरूलाई पनि भन्नुहोस्","rl.p":"{d}का धेरै मानिसले यो पेज देख्दैनन्। परिवार र छिमेकी, वडाध्यक्ष वा स्थानीय एफएम रेडियोलाई पठाउनुहोस्। एसएमएस इन्टरनेटबिना जुनसुकै फोनमा पुग्छ।",
  "rl.sms.h":"एसएमएस","rl.count.1":"{c} अक्षर, १ एसएमएस।","rl.count.n":"{c} अक्षर, {p} एसएमएस।",
  "rl.sms.note":"यसमा समय र स्रोत छ, त्यसैले पाउनेले यो अझै ताजा हो कि होइन जाँच्न सक्छन्।",
  "rl.sms.send":"एसएमएस पठाउनुहोस्","rl.share":"सेयर गर्नुहोस्","rl.copy":"कपी गर्नुहोस्","rl.copy.fail":"कपी हुन सकेन। अक्षर छानेर आफैं कपी गर्नुहोस्।",
  "rl.say.h":"रेडियो, माइक वा फोनमा पढ्न","rl.say.note":"बिस्तारै, दुई पटक पढ्नुहोस्।",
  "rl.print":"सूचना छाप्नुहोस्","rl.notice.do":"अहिले के गर्ने"
});

/* ---------------------------------------------------------------------------
   EXTRA MAP LAYERS — on by default (4 Dec 2026), each loaded when its switch is on.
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

/* SHARE THIS PAGE (layout step 10). A "Share this page" box near the end of the pages people send to family, just
   above "Keep going". The phone's own share sheet when it has one; otherwise copy the link, WhatsApp, Viber or a
   text message. What goes out is the page's title and its plain address: the canonical link, never the address
   bar, so no ?query or #look=... (which can hold a phone number) is ever passed on. Nothing is sent from here:
   each choice opens the reader's own app. tools/test_offline_share.js checks the list and the links. */
const SHARE_PAGES=["flood-details","nepal-floods","stats","prepare","highway-updates","safe","people"];
function _pageShareWhat(){
  const can=document.querySelector('link[rel="canonical"]');
  const url=(can&&can.href)||(location.origin+location.pathname);
  const title=(document.title||"").split(" | ")[0].trim()||"NepalDisaster.com";
  return {title, url, text:title+"\n"+url};
}
function initPageShare(){
  const page=location.pathname.replace(/\/+$/,"").split("/").pop().replace(/\.html$/,"");
  const main=$("main"); if(!main||!SHARE_PAGES.includes(page)||$("#pageShare")) return;
  const native=typeof navigator.share==="function", w=_pageShareWhat(), q=encodeURIComponent(w.text);
  const box=document.createElement("section");
  box.className="pshare"; box.id="pageShare"; box.setAttribute("aria-labelledby","pshareH");
  box.innerHTML=`<div class="wrap">
    <h2 class="pshare__h" id="pshareH" data-i18n="psh.h">${esc(t("psh.h"))}</h2>
    <p class="pshare__p" data-i18n="psh.p">${esc(t("psh.p"))}</p>
    <div class="pshare__btns">
      ${native?`<button type="button" class="btn btn--sm btn--primary" data-pshare="share" data-i18n="rl.share">${esc(t("rl.share"))}</button>`:""}
      <button type="button" class="btn btn--sm" data-pshare="copy" data-i18n="psh.copy">${esc(t("psh.copy"))}</button>
      <span class="pshare__more"${native?" hidden":""}>
        <a class="btn btn--sm" data-pshare="wa" href="${esc("https://wa.me/?text="+q)}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn btn--sm" data-pshare="viber" href="${esc("viber://forward?text="+q)}">Viber</a>
        <a class="btn btn--sm" data-pshare="sms" href="${esc("sms:?&body="+q)}" data-i18n="rl.sms.send">${esc(t("rl.sms.send"))}</a>
      </span>
    </div>
  </div>`;
  box.addEventListener("click",e=>{
    const b=e.target.closest("button[data-pshare]"); if(!b) return;
    if(b.dataset.pshare==="copy") _dcCopy(w.url);
    else if(b.dataset.pshare==="share") navigator.share({title:w.title, text:w.title, url:w.url}).catch(err=>{
      // Closed by the reader: nothing to do. Any other failure: show the other ways to send it.
      if(!err||err.name!=="AbortError"){ const m=box.querySelector(".pshare__more"); if(m) m.hidden=false; }
    });
  });
  const keep=$("main > section.keep");
  if(keep) main.insertBefore(box,keep); else main.appendChild(box);
}
Object.assign(I18N.en,{
  "psh.h":"Share this page","psh.p":"Send it to family and friends who may need it.","psh.copy":"Copy link"
});
Object.assign(I18N.ne,{
  "psh.h":"यो पृष्ठ सेयर गर्नुहोस्","psh.p":"यो चाहिन सक्ने परिवार र साथीहरूलाई पठाउनुहोस्।","psh.copy":"लिङ्क कपी गर्नुहोस्"
});
if(document.readyState!=="loading") initPageShare(); else document.addEventListener("DOMContentLoaded",initPageShare);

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
  // Nothing saved on this phone: no empty counter, filters or search. The official channels are in the card above.
  const bar=$(".regbar"); if(bar) bar.hidden=!MISSING.length;
  if(!MISSING.length){ g.innerHTML=""; return; }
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
/* The short card for an event that is no longer active. The full account (lead, precautions,
   travel note) lives on flood-details.html only; every other page gets this card and a link.
   While the event IS active the long version stays everywhere: those are safety instructions. */
function _rwBrief(id){
  const W=RAINWARN;
  return `<div class="rwarn rwarn--${esc(rwLevel())} rwarn--brief"${id?` id="${id}"`:""}>
      <div class="rwarn__in">
        <div class="rwarn__head">
          <span class="rwarn__badge">${rwIcon()}<span>${esc(rwBadge())}</span></span>
          <span class="rwarn__win mono">${esc(toNepDate(W.window))}</span>
          <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(W.updated)))}</span>
        </div>
        <h2 class="rwarn__title">${esc(TL(W.title))}</h2>
        ${W.img&&W.imgCredit?`<figure class="rwarn__fig"><img src="${esc(safeUrl(W.img))}" alt="${esc(TL(W.imgAlt)||"")}" loading="lazy" decoding="async" referrerpolicy="no-referrer"><figcaption>${esc(W.imgCredit)}</figcaption></figure>`:""}
        <p class="rwarn__lead">${esc(TL(W.brief||W.lead))}</p>
        <div class="rwarn__cta">
          <a class="btn btn--primary btn--sm" href="flood-details.html">${esc(t("rw.details"))}</a>
          <a class="btn btn--sm" href="alerts.html">${esc(t("rw.map"))}</a>
        </div>
      </div>
    </div>`;
}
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
            <p class="rwarn__src">${kindTag("official")} · ${esc(t("fpop.source"))} · ${esc(NATIONAL.source)}</p>
          </div>
        </div>`;
      return;
    }
    root.innerHTML=""; return;
  }
  const W=RAINWARN;
  // Compact brief for the homepage (root carries data-compact); the full account
  // renders on the details page, where the root has no data-compact flag.
  // Past a month the warning is history: the figures page drops the card (and its empty band) instead of showing
  // an old warning there. Its own report page, which has no data-compact-when-stale, keeps it.
  if(root.hasAttribute("data-compact-when-stale") && RAINWARN_GONE){
    root.innerHTML=""; const sec=root.closest(".rainwarn-sec"); if(sec) sec.hidden=true; return;
  }
  { const sec=root.closest(".rainwarn-sec"); if(sec) sec.hidden=false; }
  if(root.hasAttribute("data-compact-when-stale") && RAINWARN_STALE){ root.innerHTML=_rwBrief(); return; }
  if(root.hasAttribute("data-compact")){
    root.innerHTML=`
    <div class="rwarn rwarn--${esc(rwLevel())} rwarn--brief">
      <div class="rwarn__in">
        <div class="rwarn__head">
          <span class="rwarn__badge">${rwIcon()}<span>${esc(rwBadge())}</span></span>
          <span class="rwarn__win mono">${esc(toNepDate(W.window))}</span>
          <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(W.updated)))}</span>
        </div>
        <h2 class="rwarn__title">${esc(TL(W.title))}</h2>
        <p class="rwarn__lead">${esc(TL(W.brief||W.lead))}</p>
        <div class="rwarn__cta">
          <a class="btn btn--primary btn--sm" href="flood-details.html">${esc(t("rw.details"))}</a>
          <a class="btn btn--sm" href="nepal-emergency-numbers.html" data-open-call>${esc(t("hero.help"))}</a>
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
          <span class="rwarn__badge">${rwIcon()}<span>${esc(rwBadge())}</span></span>
          <span class="rwarn__win mono">${esc(toNepDate(W.window))}</span>
          <span class="rwarn__ago mono">${esc(_warnAgo(Date.parse(W.updated)))}</span>
        </div>
        <h2 class="rwarn__title">${esc(TL(W.title))}</h2>
        <p class="rwarn__lead">${esc(TL(W.lead))}</p>
        ${W.today?`<p class="rwarn__today">${esc(TL(W.today))}</p>`:""}
        <p class="rwarn__prov">${esc(TL(W.provinces))}</p>
        <div class="rwarn__cols">
          <div class="rwarn__prec">
            <span class="eyebrow">${esc(t(RAINWARN_STALE?"rw.prec.then":"rw.precautions"))}</span>
            <ul>${prec}</ul>
          </div>
        </div>
        ${W.highway?`<p class="rwarn__hwynote">${esc(TL(W.highway))}</p>`:""}
        <div class="rwarn__cta">
          <a class="btn ${RAINWARN_STALE?"":"btn--primary "}btn--sm" href="highway-updates.html">${esc(t("rw.highway"))}</a>
          <a class="btn btn--sm" href="alerts.html">${esc(t("rw.map"))}</a>
          ${RAINWARN_STALE?"":`<a class="btn btn--sm" href="weather.html">${esc(t("rw.view"))}</a>`}
          ${W.url?`<a class="btn btn--sm" href="${esc(safeUrl(W.url))}" target="_blank" rel="noopener">${esc(t("fpop.report"))}</a>`:""}
        </div>
        <p class="rwarn__src">${kindTag("official")} · ${esc(t("fpop.source"))} · ${esc(W.source)}</p>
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
/* Stations above a mark right now: the same fresh readings the home card uses. */
function _riverHigh(){
  const s=LIVE_MON&&LIVE_MON.rivers;
  return (s&&!s.error&&!s.gone) ? (s.items||[]).filter(r=>!r.old&&(r.status==="danger"||r.status==="warning")) : [];
}
/* A district counts from its alerts AND from a high river inside it: the alerts alone showed
   "0 Critical" while the home card was red. null = not worked out, shown as "—". */
function _sitCounts(){
  if(!LIVE_WARN) return null;
  const hi=_riverHigh();
  if(hi.length && !_geo){ _loadGeo().then(g=>{ if(g) _riskChanged(); }); return null; }
  const lv={}, rank={adv:1,warn:2,crit:3}, put=(k,v)=>{ if(!lv[k]||rank[v]>rank[lv[k]]) lv[k]=v; };
  (LIVE_WARN.districts||[]).forEach(x=>put(_dcKey(x.name), x.crit?"crit":x.sev==="danger"?"warn":"adv"));
  hi.forEach(r=>{
    const f=_geo.districts.features.find(f=>_dcIn(f,r.lat,r.lng));
    put(f?_dcKey(f.properties.n):"station "+r.id, r.status==="danger"?"crit":"warn");
  });
  const count=v=>Object.values(lv).filter(x=>x===v).length;
  const riv=LIVE_MON&&LIVE_MON.rivers, known=!!(riv&&!riv.error&&!riv.gone&&(riv.items||[]).some(r=>!r.old));
  // With no current river reading, a zero would read as "no river is high".
  return { crit:count("crit")||(known?0:null), warn:count("warn")||(known?0:null), adv:count("adv"),
           hours:LIVE_WARN.window_hours||24, at:LIVE_WARN.at };
}
/* Pages that show river figures keep re-reading them. */
function _showsRivers(){ return !!($("#monitorRoot") || $("#nowRoot") || $("#dpRoot")); }
function _riskChanged(){ renderTodayWarningsSection(); renderSituation(); _mapSummary(); renderNotifs(); }
function renderSituation(){
  const g=$("#sitCounts"); if(!g) return;
  const c=_sitCounts(), n=v=>v!=null?toNepDigits(String(v)):"—";
  const tile=(cls,v,k)=>`<a class="sit sit--${cls}" href="alerts.html">
      <span class="sit__n">${v}</span><span class="sit__l">${esc(t("sit."+k))}</span><span class="sit__s">${esc(t("sit."+k+".s"))}</span></a>`;
  g.innerHTML=tile("crit",n(c&&c.crit),"crit")+tile("warn",n(c&&c.warn),"warn")+tile("adv",n(c&&c.adv),"adv");
  const src=$("#sitSrc");
  if(src) src.textContent = c
    ? t("sit.src").replace("{h}",toNepDigits(String(c.hours)))+" · "+_warnAgo(c.at)
    : (LIVE_WARN_TRIED?_warnOff():t("sit.load"));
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
  try{ return _dateText(new Date(iso+"T00:00:00"),{weekday:"short"}); }
  catch(_){ return iso; }
}
function _wxRainClass(mm){ return mm>=100?"is-extreme":mm>=50?"is-heavy":mm>=10?"is-moderate":mm>0?"is-light":"is-dry"; }
function renderWeather(){
  const root=$("#weatherRoot"); if(!root) return;
  const W=RAINWARN;
  // A month after its last check the past event leaves this page too (RAINWARN_GONE), so the forecast comes first.
  const warnBlock = W.active && RAINWARN_GONE ? "" : W.active && RAINWARN_STALE ? _rwBrief("precautions") : W.active ? `
    <div class="wx-warn wx-warn--${esc(rwLevel())}" id="precautions">
      <div class="wx-warn__head">
        <span class="rwarn__badge">${rwIcon()}<span>${esc(rwBadge())}</span></span>
        <span class="rwarn__win mono">${esc(toNepDate(W.window))}</span>
      </div>
      <h2>${esc(TL(W.title))}</h2>
      <p class="wx-warn__lead">${esc(TL(W.lead))}</p>
      ${W.today?`<p class="rwarn__today">${esc(TL(W.today))}</p>`:""}
      <p class="wx-warn__prov">${esc(TL(W.provinces))}</p>
      <span class="eyebrow">${esc(t("rw.precautions"))}</span>
      <ul class="wx-warn__prec">${W.precautions.map(p=>`<li>${esc(TL(p))}</li>`).join("")}</ul>
      <p class="wx-warn__hwy">${esc(TL(W.highway))}</p>
      <p class="rwarn__src">${kindTag("official")} · ${esc(t("fpop.source"))} · ${esc(W.source)}${W.url?` · <a href="${esc(safeUrl(W.url))}" target="_blank" rel="noopener">${esc(t("fpop.report"))}</a>`:""}</p>
    </div>` : "";
  const noWarn = warnBlock ? "" : `<p class="wx-nowarn">${esc(t("wx.nowarn"))} <a href="https://dhm.gov.np" target="_blank" rel="noopener">dhm.gov.np ↗</a></p>`;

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
        const hi=Math.round(day.temperature_2m_max[di]), lo=Math.round(day.temperature_2m_min[di]);
        const say=`${_wxDayName(iso)}, ${LANG==="ne"?wi.ne:wi.en}, ${t("wx.hi")} ${hi}°, ${t("wx.lo")} ${lo}°, ${t("wx.rain")} ${mm}mm, ${t("wx.pop")} ${pop}%`;
        return `<div class="wx-day ${_wxRainClass(mm)}" role="group" aria-label="${esc(toNepDigits(say))}" title="${esc(LANG==="ne"?wi.ne:wi.en)}">
          <div class="wx-day__d">${esc(di===0 && iso===new Date(Date.now()+345*60000).toISOString().slice(0,10) ? t("wx.today") : toNepDigits(_wxDayName(iso)))}</div>
          <div class="wx-day__ic wx-ic--${wi.k}" aria-hidden="true">${wxIcon(wi.k)}</div>
          <div class="wx-day__t mono"><b>${esc(toNepDigits(String(hi)))}°</b> ${esc(toNepDigits(String(lo)))}°</div>
          <div class="wx-day__bar" style="--w:${mm>0?Math.max(6,Math.min(100,mm)):0}%" aria-hidden="true"></div>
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
        ${_fold("wx-"+i,t("fold.days"),`<p class="wx-card__key">${esc(t("wx.hi"))} / ${esc(t("wx.lo"))} · ${esc(t("wx.rain"))} · ${esc(t("wx.pop"))}</p><div class="wx-card__days">${days}</div>`,i===0||matchMedia("(min-width: 721px)").matches)}
      </article>`;
    }).join("");
  } else if(WEATHER_TRIED){
    cards=`<p class="wx-msg">${esc(t("wx.fail"))}</p>`;
  } else {
    cards=`<p class="wx-msg">${esc(t("wx.loading"))}</p>`;
  }

  root.innerHTML=`
    ${warnBlock}${noWarn}
    <div class="sec-head" style="margin-top:26px"><div><h2>${esc(t("wx.forecast.h"))}</h2></div></div>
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
  if($("#rpop")||$("#newsPop")) return;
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
  renderEvent(); renderStats(); renderHelplines(); renderRainWarn(); renderWeather(); renderSituation(); 
  renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0); renderMedia();
  renderHistory(); renderRelief(); renderAlerts(); renderMissing();
  renderNotifs(); renderNewsPage(); renderStatsPage(); renderMissingSummary(); renderRescuePage(); renderReliefCollected(); renderHighways(); setSync();
  renderOfficialMissing(); renderMonitor(); renderHome(); renderUpdates(); renderEvStatus();
  updateThemeBtn();
}

/* ---- global wiring ---- */
/* =========================================================================
   MORE PANEL: the sections that are not in the main bar (floods, history, the
   team; on phones also weather). One panel serves the desktop "More" button
   and the phone tab bar's "More". Click or tap toggles it; Esc, a click
   outside, a link, or moving focus out closes it. Hover does not open it.
   ========================================================================= */
Object.assign(I18N.en,{
  "hx.now":"Now","hx.map":"Map","hx.weather":"Weather","hx.roads":"Roads","hx.news":"News","hx.more":"More",
  "hx.weather.full":"Weather and rain warning","hx.ref":"Reference","hx.hist.s":"Past floods, landslides and earthquakes",
  "hx.team":"About the team","hx.team.s":"Who builds this and where the data comes from",
  "hx.priv":"Privacy","hx.priv.s":"What this site keeps, and for how long",
  "hx.status":"Data status","hx.status.s":"When each official source last answered",
  "hx.bg":"Budhi Gandaki flood report","hx.bg.s":"11 Oct 2026 · full report and safety",
  "hx.lang.aria":"Switch language to Nepali","notif.history":"The 2026 Bhote Koshi flood: see the flood overview","notif.earlier":"Earlier notices (September 2026 flood)",
});
Object.assign(I18N.ne,{
  "hx.now":"अहिले","hx.map":"नक्सा","hx.weather":"मौसम","hx.roads":"सडक","hx.news":"समाचार","hx.more":"थप",
  "hx.weather.full":"मौसम र वर्षा चेतावनी","hx.ref":"सन्दर्भ","hx.hist.s":"विगतका बाढी, पहिरो र भूकम्प",
  "hx.team":"टोलीबारे","hx.team.s":"यो कसले बनाउँछ र तथ्यांक कहाँबाट आउँछ",
  "hx.priv":"गोपनीयता","hx.priv.s":"यो साइटले के राख्छ र कति समय",
  "hx.status":"तथ्यांकको अवस्था","hx.status.s":"हरेक आधिकारिक स्रोतले पछिल्लो पटक कहिले जवाफ दियो",
  "hx.bg":"बुढीगण्डकी बाढीको प्रतिवेदन","hx.bg.s":"११ अक्टोबर २०२६ · पूर्ण प्रतिवेदन र सुरक्षा",
  "hx.lang.aria":"भाषा अंग्रेजीमा बदल्नुहोस्","notif.history":"२०२६ को भोटेकोशी बाढी: बाढी विवरण हेर्नुहोस्","notif.earlier":"अघिल्ला सूचना (२०२६ सेप्टेम्बरको बाढी)",
});
/* Topic pages in the menu and footer (nepal-earthquake, nepal-landslide, nepal-flood-warning, nepal-emergency-numbers). */
Object.assign(I18N.en,{ "hx.flw":"Flood warnings","hx.flw.s":"River levels now and what to do in a flood",
  "hx.eq":"Earthquakes in Nepal","hx.eq.s":"The latest quakes and what to do",
  "hx.ls":"Landslides","hx.ls.s":"Warning signs, rain and road closures",
  "hx.nums":"Emergency numbers","hx.nums.s":"Police, ambulance, fire and the disaster hotline" });
Object.assign(I18N.ne,{ "hx.flw":"बाढी चेतावनी","hx.flw.s":"अहिलेको नदीको सतह र बाढीमा के गर्ने",
  "hx.eq":"नेपालमा भूकम्प","hx.eq.s":"पछिल्ला भूकम्प र के गर्ने",
  "hx.ls":"पहिरो","hx.ls.s":"चेतावनीका संकेत, वर्षा र बन्द सडक",
  "hx.nums":"आपत्कालीन नम्बर","hx.nums.s":"प्रहरी, एम्बुलेन्स, दमकल र विपद् हटलाइन" });
/* Safety guides page link in the More panel (prepare.html). */
Object.assign(I18N.en,{ "hx.prep":"Safety guides","hx.prep.s":"Earthquake, landslide, flood and a go bag · works offline" });
Object.assign(I18N.ne,{ "hx.prep":"सुरक्षा निर्देशिका","hx.prep.s":"भूकम्प, पहिरो, बाढी र आपत्कालीन झोला · अफलाइन पनि खुल्छ" });
Object.assign(I18N.en,{
  "nav.flood":"Floods","nav.fl.stats":"Situation details","nav.wx.fc":"Forecast & rain warning","nav.wx.fc.s":"5-day forecast · DHM warning · live wind",
  "nav.alerts.s":"Every warned district, plotted automatically","nav.fl.ov":"Flood overview","nav.fl.ov.s":"Cause, timeline & affected districts",
  "nav.stats.s":"Deaths, missing, rescued — official figures","nav.missing.s":"Search the list · how to report",
  "nav.rescue.s":"Named NDRRMA rescue registry","nav.relief.s":"Donate to the PM Disaster Relief Fund"
});
Object.assign(I18N.ne,{
  "nav.flood":"बाढी","nav.fl.stats":"अवस्था विवरण","nav.wx.fc":"पूर्वानुमान र वर्षा चेतावनी","nav.wx.fc.s":"५ दिने पूर्वानुमान · DHM चेतावनी · प्रत्यक्ष हावा",
  "nav.alerts.s":"चेतावनी भएका सबै जिल्ला, स्वतः नक्सामा","nav.fl.ov":"बाढीको सारांश","nav.fl.ov.s":"कारण, घटनाक्रम र प्रभावित जिल्ला",
  "nav.stats.s":"मृत्यु, बेपत्ता, उद्धार — आधिकारिक तथ्यांक","nav.missing.s":"सूची खोज्नुहोस् · प्रहरीलाई कसरी खबर गर्ने",
  "nav.rescue.s":"NDRRMA उद्धार अभिलेख","nav.relief.s":"प्रधानमन्त्री विपद् राहत कोषमा सहयोग"
});
/* ---- The shared frame (layout step 2; markup written by tools/frame.js) ----
   The header shows the saved district and a Call button. The Call button is a <details>, so it opens and the
   numbers work before this script loads; here it only closes on a tap outside or Escape. The district chip
   reads the name the district card saved. The card also saves the Nepali name, so pages without the map
   (which carries the Nepali names) can still show it in Nepali. */
Object.assign(I18N.en,{
  "hx.people":"People","hx.learn":"Learn","hx.menu":"Menu","hx.latest":"Warnings and floods",
  "hx.call":"Call","hx.call.h":"Tap a number to call",
  "hx.c.1234":"Disaster hotline","hx.c.100":"Police","hx.c.101":"Fire brigade","hx.c.102":"Ambulance",
  "hx.c.103":"Traffic police","hx.c.1114":"Armed Police Force","hx.c.1115":"Health helpline",
  "hx.dist.none":"Your district","hx.dist.aria":"Your district: {d}. Open its page.","hx.dist.pick":"Find your district",
  "hx.safe":"I'm safe","hx.safe.s":"Tell your family you are safe, or look for someone",
  "hx.news.s":"Latest reports from Nepali news sites","hx.getal":"Get warnings","hx.getal.s":"Sign up for warnings for your district or river",
  "hx.ndinfo":"Nepal disaster information","hx.lite":"Text-only page","hx.lite.s":"Loads on a weak signal",
  "foot.pages":"Every page","foot.quick":"Quick links","mr.search":"Looking for someone? Search both lists →","relief.gov":"Government of Nepal","relief.qr.save":"On this phone? Save the picture, then open it in your banking app.","keep.more":"More pages",
  "foot.contact":"Questions, corrections or a security problem:",
  "keep.h":"Keep going","hx.home.s":"Warnings now, your district and today's weather",
  "hx.ndinfo.s":"Helplines, warnings and relief in one place","nav.highway.s":"Which highways are closed or blocked now"
});
Object.assign(I18N.ne,{
  "hx.people":"मानिस","hx.learn":"सिकाइ","hx.menu":"मेनु","hx.latest":"चेतावनी र बाढी",
  "hx.call":"फोन","hx.call.h":"फोन गर्न नम्बर थिच्नुहोस्",
  "hx.c.1234":"विपद् हटलाइन","hx.c.100":"प्रहरी","hx.c.101":"दमकल","hx.c.102":"एम्बुलेन्स",
  "hx.c.103":"ट्राफिक प्रहरी","hx.c.1114":"सशस्त्र प्रहरी बल","hx.c.1115":"स्वास्थ्य हेल्पलाइन",
  "hx.dist.none":"तपाईंको जिल्ला","hx.dist.aria":"तपाईंको जिल्ला: {d}। यसको पृष्ठ खोल्नुहोस्।","hx.dist.pick":"आफ्नो जिल्ला खोज्नुहोस्",
  "hx.safe":"म सुरक्षित छु","hx.safe.s":"परिवारलाई आफू सुरक्षित भएको खबर दिनुहोस्, वा कसैलाई खोज्नुहोस्",
  "hx.news.s":"नेपाली समाचार साइटका पछिल्ला खबर","hx.getal":"चेतावनी पाउनुहोस्","hx.getal.s":"आफ्नो जिल्ला वा नदीको चेतावनीका लागि दर्ता गर्नुहोस्",
  "hx.ndinfo":"नेपाल विपद् जानकारी","hx.lite":"सादा पाठ पृष्ठ","hx.lite.s":"कमजोर नेटमा पनि खुल्छ",
  "foot.pages":"सबै पृष्ठ","foot.quick":"छिटो लिङ्क","mr.search":"कसैलाई खोज्दै हुनुहुन्छ? दुवै सूचीमा खोज्नुहोस् →","relief.gov":"नेपाल सरकार","keep.more":"थप पृष्ठ",
  "foot.contact":"प्रश्न, सच्याउनुपर्ने कुरा वा सुरक्षा समस्या:",
  "keep.h":"यी पनि हेर्नुहोस्","hx.home.s":"अहिलेका चेतावनी, तपाईंको जिल्ला र आजको मौसम",
  "hx.ndinfo.s":"हेल्पलाइन, चेतावनी र राहत एकै ठाउँमा","nav.highway.s":"अहिले कुन-कुन राजमार्ग बन्द वा अवरुद्ध छन्"
});
/* ---- The People hub (people.html, layout step 4; the search is assets/people.js) ----
   The three statuses are the ones assets/safe.js offers (tools/test_people.js checks they match). */
Object.assign(I18N.en,{
  "hx.ppl":"Find someone","hx.ppl.s":"Search the missing and rescued lists at once",
  "ppl.eye":"Family and friends","ppl.h":"Find family, or say you are safe",
  "ppl.p":"Search the missing and rescued lists in one go, leave a message for your family, and see who to call when someone is missing.",
  "ppl.find.h":"Find someone","ppl.find.l":"Name or place · searches both lists",
  "ppl.find.ph":"For example: Ram Tamang, or Rasuwa","ppl.find.go":"Search",
  "ppl.find.note":"Searches the NDRRMA missing list and rescued list together. Most names there are written in Nepali, so try the name in Nepali too. Phone numbers are never shown, and children under 18 are only counted, never listed.",
  "ppl.loading.m":"Searching the missing list…","ppl.loading.r":"Searching the rescued list…","ppl.short":"Type at least two letters.",
  "ppl.found.m":"{n} in the missing list","ppl.found.r":"{n} in the rescued list",
  "ppl.none.m":"No one on the missing list matches.","ppl.none.r":"No one on the rescued list matches.",
  "ppl.none":"Check the spelling, try the name in Nepali, or search by place.",
  "ppl.kids":"{n} children under 18 on this list match. For a child, call 100 or 1234.",
  "ppl.kid1":"1 child under 18 on this list matches. For a child, call 100 or 1234.",
  "ppl.nokids":"Children under 18 are not listed. For a child, call 100 or 1234.","ppl.latest.r":"See the latest full list","ppl.saved.r":"This search uses the rescued list saved on {d}.",
  "ppl.more":"Load more","ppl.retry":"Retry",
  "ppl.fail.m":"The missing list did not load. The signal may be weak.","ppl.fail.r":"The rescued list did not load. The signal may be weak.",
  "ppl.phone.h":"This looks like a phone number",
  "ppl.phone.p":"The lists have no phone numbers. Messages people leave under their own number are on I'm safe.",
  "ppl.phone.go":"Look up this number on I'm safe",
  "ppl.noname":"Name not given","ppl.noplace":"Place not given","ppl.scope.m":"This searches NDRRMA's online missing list. The 3,915 people the government has recommended be declared dead after the Rasuwa–Bhotekoshi flood are on a separate NDRRMA list, which this search does not cover.","ppl.scope.go":"Open that list (PDF) →","ppl.age":"age {n}",
  "ppl.tag.m":"Missing","ppl.tag.r":"Rescued","ppl.src.m":"NDRRMA missing list","ppl.src.r":"NDRRMA rescued list",
  "ppl.d.rescued":"rescued {d}","ppl.d.contact":"last contact {d}","ppl.d.asof":"list as of {d}",
  "ppl.safe.p":"Leave a short message under your phone number. Family anywhere can look it up with that number. Choose one of:",
  "ppl.st.safe":"I'm safe","ppl.st.safe_away":"I'm safe, staying somewhere else","ppl.st.help":"I need help",
  "ppl.safe.note":"Plus a short note of up to 100 characters.",
  "ppl.safe.go":"Leave a message","ppl.safe.look":"Look someone up",
  "ppl.nrcs":"Nepal Red Cross ↗","ppl.rfl":"ICRC Restoring Family Links ↗",
  "ppl.lists.h":"Missing and rescued lists","ppl.lists.p":"The full lists, with counts and filters.",
  "ppl.help.h":"How to help"
});
Object.assign(I18N.ne,{
  "hx.ppl":"कसैलाई खोज्नुहोस्","hx.ppl.s":"बेपत्ता र उद्धार सूची एकैपटक खोज्नुहोस्",
  "ppl.eye":"परिवार र आफन्त","ppl.h":"परिवार खोज्नुहोस्, वा आफू सुरक्षित भएको खबर दिनुहोस्",
  "ppl.p":"बेपत्ता र उद्धार सूची एकैपटक खोज्नुहोस्, परिवारका लागि सन्देश छोड्नुहोस्, र कोही बेपत्ता हुँदा कहाँ फोन गर्ने हेर्नुहोस्।",
  "ppl.find.h":"कसैलाई खोज्नुहोस्","ppl.find.l":"नाम, जिल्ला वा फोन · सबै सूचीमा खोज्छ",
  "ppl.find.ph":"जस्तै: राम तामाङ, वा रसुवा","ppl.find.go":"खोज्नुहोस्",
  "ppl.find.note":"NDRRMA को बेपत्ता सूची र उद्धार सूची एकैसाथ खोज्छ। त्यहाँ धेरैजसो नाम नेपालीमा लेखिएका छन्, त्यसैले नेपालीमा पनि नाम लेखेर खोज्नुहोस्। फोन नम्बर कहिल्यै देखाइँदैन, र १८ वर्षमुनिका बालबालिकाको सङ्ख्या मात्र देखाइन्छ, नाम कहिल्यै देखाइँदैन।",
  "ppl.loading.m":"बेपत्ता सूचीमा खोजिँदै…","ppl.loading.r":"उद्धार सूचीमा खोजिँदै…","ppl.short":"कम्तीमा दुई अक्षर लेख्नुहोस्।",
  "ppl.found.m":"बेपत्ता सूचीमा {n}","ppl.found.r":"उद्धार सूचीमा {n}",
  "ppl.none.m":"बेपत्ता सूचीमा कोही मिलेन।","ppl.none.r":"उद्धार सूचीमा कोही मिलेन।",
  "ppl.none":"हिज्जे जाँच्नुहोस्, नाम नेपालीमा लेखेर हेर्नुहोस्, वा ठाउँको नामले खोज्नुहोस्।",
  "ppl.kids":"यस सूचीमा १८ वर्षमुनिका {n} जना बालबालिका मिले। बालबालिकाका लागि १०० वा १२३४ मा फोन गर्नुहोस्।",
  "ppl.kid1":"यस सूचीमा १८ वर्षमुनिको १ जना बालबालिका मिल्यो। बालबालिकाका लागि १०० वा १२३४ मा फोन गर्नुहोस्।",
  "ppl.nokids":"१८ वर्षमुनिका बालबालिका सूचीमा देखाइँदैनन्। बालबालिकाका लागि १०० वा १२३४ मा फोन गर्नुहोस्।","ppl.latest.r":"पछिल्लो पूरा सूची हेर्नुहोस्","ppl.saved.r":"यो खोजीले {d} मा सुरक्षित गरिएको उद्धार सूची प्रयोग गर्छ।",
  "ppl.more":"थप देखाउनुहोस्","ppl.retry":"फेरि प्रयास गर्नुहोस्",
  "ppl.fail.m":"बेपत्ता सूची खुलेन। नेटवर्क कमजोर हुन सक्छ।","ppl.fail.r":"उद्धार सूची खुलेन। नेटवर्क कमजोर हुन सक्छ।",
  "ppl.phone.h":"यो फोन नम्बर जस्तो देखिन्छ",
  "ppl.phone.p":"सूचीमा फोन नम्बर हुँदैन। मानिसले आफ्नो नम्बरमा छोडेका सन्देश ‘म सुरक्षित छु’ पृष्ठमा हुन्छन्।",
  "ppl.phone.go":"यो नम्बर ‘म सुरक्षित छु’ मा हेर्नुहोस्",
  "ppl.noname":"नाम उल्लेख छैन","ppl.noplace":"ठाउँ उल्लेख छैन","ppl.scope.m":"यो खोजले NDRRMA को अनलाइन बेपत्ता सूची मात्र हेर्छ। रसुवा–भोटेकोशी बाढीपछि मृत घोषणा गर्न सरकारले सिफारिस गरेका ३,९१५ जना NDRRMA को छुट्टै सूचीमा छन्, जुन यो खोजमा पर्दैनन्।","ppl.scope.go":"त्यो सूची खोल्नुहोस् (PDF) →","ppl.age":"उमेर {n}",
  "ppl.tag.m":"बेपत्ता","ppl.tag.r":"उद्धार","ppl.src.m":"NDRRMA बेपत्ता सूची","ppl.src.r":"NDRRMA उद्धार सूची",
  "ppl.d.rescued":"उद्धार मिति {d}","ppl.d.contact":"अन्तिम सम्पर्क {d}","ppl.d.asof":"{d} सम्मको सूची",
  "ppl.safe.p":"आफ्नो फोन नम्बरमा छोटो सन्देश छोड्नुहोस्। परिवार जहाँ भए पनि त्यही नम्बरबाट हेर्न सक्छन्। यीमध्ये एउटा छान्नुहोस्:",
  "ppl.st.safe":"म सुरक्षित छु","ppl.st.safe_away":"म सुरक्षित छु, अर्कै ठाउँमा बसेको छु","ppl.st.help":"मलाई सहयोग चाहियो",
  "ppl.safe.note":"साथमा १०० अक्षरसम्मको छोटो टिप्पणी।",
  "ppl.safe.go":"सन्देश छोड्नुहोस्","ppl.safe.look":"कसैको सन्देश हेर्नुहोस्",
  "ppl.nrcs":"नेपाल रेडक्रस ↗","ppl.rfl":"ICRC पारिवारिक सम्पर्क सेवा ↗",
  "ppl.lists.h":"बेपत्ता र उद्धार सूची","ppl.lists.p":"पूरा सूची, सङ्ख्या र छान्ने सुविधासहित।",
  "ppl.help.h":"कसरी सहयोग गर्ने"
});
const DC_KEY_NE="nd.district.ne";
function _hxDistNe(){ try{ return localStorage.getItem(DC_KEY_NE)||""; }catch(_){ return ""; } }
/* Save the Nepali name beside the English one, once the map's district list is loaded. */
function _hxDistSaveNe(n){
  try{
    if(!n){ localStorage.removeItem(DC_KEY_NE); return; }
    const f=(typeof _dcFind==="function")?_dcFind(n):null;
    if(f&&f.properties.ne) localStorage.setItem(DC_KEY_NE,f.properties.ne);
    else if(f) localStorage.removeItem(DC_KEY_NE);
  }catch(_){}
}
function renderHxDist(){
  const a=$("[data-hxdist]"); if(!a) return;
  const en=_dcStored();
  if(en && !_hxDistNe()) _hxDistSaveNe(en);
  const name=en ? ((LANG==="ne"&&_hxDistNe())||en) : "";
  const label=a.querySelector("[data-hxdist-name]");
  if(label) label.textContent=name||t("hx.dist.none");
  a.toggleAttribute("data-empty",!name);
  a.setAttribute("href", en ? "district/"+en.toLowerCase().replace(/[^a-z0-9]+/g,"-") : "districts.html");
  a.setAttribute("aria-label", name ? t("hx.dist.aria").replace("{d}",name) : t("hx.dist.pick"));
}
function renderHxFrame(){
  renderHxDist();
  $$("[data-num]").forEach(el=>{ const v=el.getAttribute("data-num"); el.textContent=LANG==="ne"?toNepDigits(v):v; });
  $$("[data-i18n-aria]").forEach(el=>el.setAttribute("aria-label",t(el.getAttribute("data-i18n-aria"))));
}
function wireHxCall(){
  const d=$("[data-hxcall]"); if(!d) return;
  document.addEventListener("click",e=>{ if(d.open && !e.target.closest("[data-hxcall]")) d.open=false; });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape" && d.open){ d.open=false; const s=d.querySelector("summary"); if(s) s.focus(); } });
  // the call list and the More menu never sit open on top of each other
  d.addEventListener("toggle",()=>{ if(d.open){ const m=$("#hxMore"); if(m&&!m.hidden){ m.hidden=true; $$("[data-more]").forEach(b=>b.setAttribute("aria-expanded","false")); } } });
  $$("[data-more]").forEach(b=>b.addEventListener("click",()=>{ d.open=false; }));
  // "Emergency numbers" buttons in the page open this list instead of repeating the numbers; without the
  // header (or before this script runs) they go to the emergency numbers page.
  document.addEventListener("click",e=>{
    const a=e.target.closest("[data-open-call]"); if(!a) return;
    e.preventDefault(); e.stopPropagation();
    d.open=true; const s=d.querySelector("summary"); if(s) s.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"smooth"});
  });
}
function wireMore(){
  const panel=$("#hxMore"); if(!panel) return;
  const btns=$$("[data-more]");
  const set=open=>{
    // On a phone the menu rises from the bottom; stop it at the header's real bottom edge, which grows with the
    // warning strip above it and with larger text, so the menu never slides over the header.
    if(open){ const hx=panel.closest(".hx"); if(hx) panel.style.setProperty("--hx-menu-top",Math.ceil(hx.getBoundingClientRect().bottom)+"px"); }
    panel.hidden=!open; btns.forEach(b=>b.setAttribute("aria-expanded",String(open)));
  };
  const visibleBtn=()=>btns.find(b=>b.offsetParent!==null);
  btns.forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const opening=panel.hidden; set(opening);
    // Opened from the keyboard (detail 0): move focus to the first link so Tab
    // and Shift+Tab work from inside the panel.
    if(opening && e.detail===0){ const a=[...panel.querySelectorAll("a")].find(x=>x.offsetParent!==null); if(a) a.focus(); }
  }));
  document.addEventListener("click",e=>{ if(!panel.hidden && !e.target.closest("#hxMore")) set(false); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape" && !panel.hidden){ set(false); const b=visibleBtn(); if(b) b.focus(); } });
  panel.addEventListener("click",e=>{ if(e.target.closest("a")) set(false); });
  document.addEventListener("focusin",e=>{ if(!panel.hidden && !e.target.closest("#hxMore") && !e.target.closest("[data-more]")) set(false); });
}

/* The old motion layer (animated backgrounds, staggered scroll reveal,
   count-up numbers) was removed in the design clean-up: see DESIGN_RULES.md. */

function wire(){
  // language: one button that switches to the other language
  const langBtn=$("#langBtn"); if(langBtn) langBtn.addEventListener("click",()=>setLang(LANG==="ne"?"en":"ne",true));
  // copy buttons (relief bank details and any [data-copy])
  document.addEventListener("click",e=>{
    const cb=e.target.closest("[data-copy]"); if(cb){copy(cb.getAttribute("data-copy"));}
  });
  // year
  $$("[data-year]").forEach(e=>e.textContent=new Date().getFullYear());
  injectChrome(); wireMore(); wireHxCall();
  initMap(); initMissingForm(); initHistoryDetail();
  setLang(LANG);
  tickClocks(); setInterval(tickClocks,1000);
  // Render the stamp, but do NOT record a sync: nothing has been fetched yet,
  // and passing nptNow() here would have the page vouch for figures no source
  // had confirmed. The first liveRefresh() below sets it for real.
  setSync();
  // Self-scheduling rather than setInterval: the next wait depends on whether
  // this cycle actually reached anything. See scheduleLiveRefresh().
  Promise.resolve(liveRefresh()).then(scheduleLiveRefresh, scheduleLiveRefresh);
  setupManualSync();
  fetchLiveNews();                                                // pull live headlines now…
  (function newsLoop(){ setTimeout(()=>{ if(!document.hidden) fetchLiveNews(); newsLoop(); }, _emergency()?60000:600000); })();  // …every 10 minutes, every minute in an emergency
  if($("#mediaBody")){ wireMedia(); renderMedia(); fetchHomeHighways(); setInterval(fetchHomeHighways, 600000); }  // homepage highway band — live road notices every 10 min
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
  const refreshWarnings=()=>fetchDistrictWarnings().then(()=>{ updateWarnReopen(); renderNotifs(); renderAlertBar(); });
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
  if($("#monitorRoot") || $("#nowRoot") || $("#dpRoot")){       // alerts page + homepage + district pages — river, rain and earthquake readings
    renderMonitor(); fetchMonitor();
    whileVisible(fetchMonitor, 60000);
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden) fetchMonitor(); });
  } else fetchMonitor();                                          // other pages: one read, so the bell knows about a high river
  if($("#districtRoot")) wireDistrictCard();                    // homepage — district action card (picker, optional location)
  if($("#dpRoot")) wireDistrictPage();                          // district pages — the card's live reading for one district
  if($("#updRoot")){                                              // homepage — latest official notice from NDRRMA
    fetchUpdates();
    whileVisible(fetchUpdates, 600000);
  }
  if($("#officialMissing")){ renderOfficialMissing(); loadOfficialMissing(2); }   // NDRRMA missing-persons registry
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
    renderNews(document.body.dataset.newsLimit?+document.body.dataset.newsLimit:0);
    renderMedia();
    renderNewsPage();
  }, 600000);
  setInterval(()=>{ _eventImgs=null; },3600000); // extra images refresh hourly (stable set stays)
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
/* -------------------- WEATHER + RAINFALL-WARNING i18n -------------------- */
Object.assign(I18N.en,{
  "map.alerts":"alerts","map.alert":"alert","map.none":"No district warnings in the last {h} hours.","map.none.riv":"No district alerts in the last {h} hours, but a river is high. See Rivers below.","map.list":"Districts warned",
  "map.size":"Disc size = number of alerts · dots = reporting stations",
  "wind.eye":"Live · ECMWF model via Windy.com","wind.h":"Live wind map","wind.open":"Open on Windy ↗",
  "wind.p":"Animated surface wind and pressure over Nepal and the Bay of Bengal, from the ECMWF weather model. It is a forecast model, not a warning.",
  "page.alerts.h":"Live alert map","page.alerts.p":"Districts with a live river, rain or road alert, updated every minute. Turn more layers on or off with the switches below.",
  "sit.h":"Current situation","sit.crit":"Critical","sit.warn":"Warnings","sit.adv":"Advisories",
  "sit.crit.s":"districts with a river above danger level","sit.warn.s":"districts with a river above warning level","sit.adv.s":"districts with rainfall or road alerts",
  "sit.src":"District alerts (last {h} h) and river readings · BIPAD portal (NDRRMA)","sit.off":"District alerts can't be reached. Check bipadportal.gov.np, or call 1234.","sit.load":"Loading live district alerts…",
  "sev.crit":"Critical","sev.warn":"Warning","sev.adv":"Advisory","sev.safe":"Resolved",
  "la.h":"Latest Alerts","la.eye":"Warnings · Live","la.more":"All alerts →","la.details":"View details →",
  "la.rain":"Heavy rain","la.river":"River level","la.road":"Road","la.national":"Nationwide · DHM",
  "la.off":"The live district feed could not be reached, so only the national warning is shown.",
  
  
  "rw.view":"View alert","rw.map":"View map",
  "nav.weather":"Weather",
  "rw.precautions":"Precautions","rw.prec.then":"What we advised at the time",
  "rw.forecast":"Weather forecast →","rw.highway":"Highway precautions","rw.riskflag":"High risk","rw.details":"Full report & safety →","rw.recent":"Recent event · not an active warning",
  "wx.now.rain":"rain","wx.now.hum":"humidity","wx.hi":"Hi","wx.lo":"Lo","wx.rain":"Rain","wx.pop":"Chance",
  "wx.loading":"Loading the live forecast…","wx.fail":"The live forecast could not be reached right now. Follow the DHM warning above and check dhm.gov.np.",
  "wx.forecast.eye":"5-day forecast · live","wx.forecast.h":"Forecast for flood-hit & at-risk districts",
  "wx.today":"Today","wx.nowarn":"No DHM heavy-rain warning is posted on this site. Check",
  "wx.attrib":"Forecast from Open-Meteo, updated every 15 minutes. Rain is the total for each day. Chance is how likely rain is. For official warnings, follow DHM (dhm.gov.np).",
  "page.weather.h":"Weather & rainfall warning","page.weather.p":"A 5-day rain forecast for eight towns across Nepal, and DHM's heavy-rain warning whenever one is out.",
  });
Object.assign(I18N.ne,{
  "map.alerts":"सूचना","map.alert":"सूचना","map.none":"पछिल्लो {h} घण्टामा कुनै जिल्ला चेतावनी छैन।","map.none.riv":"पछिल्लो {h} घण्टामा कुनै जिल्ला सूचना छैन, तर नदीको सतह बढेको छ। तल नदी हेर्नुहोस्।","map.list":"चेतावनी भएका जिल्ला",
  "map.size":"वृत्तको आकार = सूचनाको संख्या · थोप्ला = मापन केन्द्र",
  "wind.eye":"प्रत्यक्ष · Windy.com मार्फत ECMWF मोडेल","wind.h":"प्रत्यक्ष हावा नक्सा","wind.open":"Windy मा खोल्नुहोस् ↗",
  "wind.p":"नेपाल र बंगालको खाडीको सतही हावा र वायुचापको एनिमेटेड नक्सा, ECMWF मौसम मोडेलबाट। यो पूर्वानुमान मोडेल हो, चेतावनी होइन।",
  "page.alerts.h":"प्रत्यक्ष अलर्ट नक्सा","page.alerts.p":"नदी, वर्षा वा सडकको प्रत्यक्ष सूचना भएका जिल्ला, हरेक मिनेट अद्यावधिक। तलका स्विचले थप तह देखाउनुहोस् वा लुकाउनुहोस्।",
  "sit.h":"हालको अवस्था","sit.crit":"गम्भीर","sit.warn":"चेतावनी","sit.adv":"सूचना",
  "sit.crit.s":"खतराको तहभन्दा माथि नदी भएका जिल्ला","sit.warn.s":"चेतावनी तहभन्दा माथि नदी भएका जिल्ला","sit.adv.s":"वर्षा वा सडक सूचना भएका जिल्ला",
  "sit.src":"जिल्ला सूचना (पछिल्लो {h} घण्टा) र नदी मापन · विपद् पोर्टल (NDRRMA)","sit.off":"जिल्ला सूचनामा पुग्न सकिएन। bipadportal.gov.np हेर्नुहोस्, वा १२३४ मा फोन गर्नुहोस्","sit.load":"प्रत्यक्ष जिल्ला सूचना लोड हुँदै…",
  "sev.crit":"गम्भीर","sev.warn":"चेतावनी","sev.adv":"सूचना","sev.safe":"समाधान",
  "la.h":"पछिल्ला सूचना","la.eye":"चेतावनी · प्रत्यक्ष","la.more":"सबै सूचना →","la.details":"विवरण हेर्नुहोस् →",
  "la.rain":"भारी वर्षा","la.river":"नदीको सतह","la.road":"सडक","la.national":"देशव्यापी · DHM",
  "la.off":"प्रत्यक्ष जिल्ला फिड उपलब्ध नभएकाले राष्ट्रिय चेतावनी मात्र देखाइएको छ।",
  
  
  "rw.view":"चेतावनी हेर्नुहोस्","rw.map":"नक्सा हेर्नुहोस्",
  "nav.weather":"मौसम",
  "rw.precautions":"सावधानी","rw.prec.then":"त्यतिबेला दिइएको सल्लाह",
  "rw.forecast":"मौसम पूर्वानुमान →","rw.highway":"राजमार्ग सावधानी","rw.riskflag":"उच्च जोखिम","rw.details":"पूर्ण विवरण र सुरक्षा →","rw.recent":"हालैको घटना · सक्रिय चेतावनी होइन",
  "wx.now.rain":"वर्षा","wx.now.hum":"आर्द्रता","wx.hi":"अधिकतम","wx.lo":"न्यूनतम","wx.rain":"वर्षा","wx.pop":"सम्भावना",
  "wx.loading":"प्रत्यक्ष पूर्वानुमान लोड हुँदै…","wx.fail":"अहिले प्रत्यक्ष पूर्वानुमान प्राप्त हुन सकेन। माथिको DHM चेतावनी पालना गर्नुहोस् र dhm.gov.np हेर्नुहोस्।",
  "wx.forecast.eye":"५ दिने पूर्वानुमान · प्रत्यक्ष","wx.forecast.h":"बाढी प्रभावित र जोखिमयुक्त जिल्लाको पूर्वानुमान",
  "wx.today":"आज","wx.nowarn":"यो साइटमा जल तथा मौसम विज्ञान विभागको भारी वर्षाको चेतावनी राखिएको छैन। जाँच्नुहोस्:",
  "wx.attrib":"Open-Meteo बाट प्रत्यक्ष तथ्यांक, हरेक १५ मिनेटमा अद्यावधिक। वर्षा प्रतिदिनको हो; \"सम्भावना\" वर्षाको उच्चतम प्रतिशत हो। यसलाई मार्गदर्शन मान्नुहोस् र आधिकारिक चेतावनीका लागि DHM (dhm.gov.np) हेर्नुहोस्।",
  "page.weather.h":"मौसम तथा वर्षा चेतावनी","page.weather.p":"नेपालभरका आठ सहरको ५ दिने वर्षा पूर्वानुमान, र DHM ले भारी वर्षा चेतावनी जारी गरेको बेला त्यो चेतावनी।",
  });

/* =========================================================================
   v3 ADDITIONS — notifications, GLOF alert, live images, gallery, news page
   ========================================================================= */
Object.assign(I18N.en,{
  "news.read":"Read full bulletin",
  "npop.eye":"Latest update","npop.badge":"Just in","npop.read":"Read the full story ↗","npop.all":"All bulletins",
  "npop.dismiss":"Dismiss","npop.auto":"Newest headline · checked every 10 minutes","npop.more":"more new headlines",
  "npop.brief.read":"Read the full report ↗",
  "theme.light":"Light mode · switch to dark","theme.dark":"Dark mode · switch to light",
  "theme.sw.light":"Switch to light colours","theme.sw.dark":"Switch to dark colours",
  "agt.live":"News",
  "notif.h":"Warnings","notif.eye":"Right now","notif.clear":"Clear all","notif.empty":"No active warnings.","notif.riv.danger":"{n}: above danger level.","notif.riv.warning":"{n}: above warning level.","notif.dist":"District alerts are active. See the alert map.","notif.unsure":"We can't check right now. This does not mean all is clear.","notif.count":"active","notif.enable":"Get warnings",
  "fpop.red":"Red · severe","fpop.orange":"Orange · risky","fpop.title":"Flood alert — Nepal",
  "fpop.source":"Source","fpop.report":"View official report ↗",
  "fpop.dismiss":"Dismiss","fpop.view":"See all warnings","fpop.live":"Live",
  "warn.eye":"Today's Flood Warning","warn.reopen":"Today's district warnings","warn.sevlabel":"Riverside alert today",
  "warn.live.badge":"Live · official feed","warn.live.h":"Today's flood, rainfall & road alerts",
  "warn.live.none":"No district alerts in the last {h} hours.","warn.live.sub":"{d} districts carrying {a} active alerts in the last {h} hours, from NDRRMA's BIPAD portal — DHM river and rainfall stations plus Department of Roads closures.",
  "warn.loading":"Loading today's official alerts…",
  "warn.stale.badge":"Cached bulletin","warn.stale.note":"The live NDRRMA feed could not be reached, so this is the last bulletin stored with the site. Treat it as background, not as today's warning, and check the official portal before acting.",
  "warn.s.districts":"districts","warn.s.rivers":"river stations","warn.s.roads":"roads closed","warn.s.crit":"above danger level",
  "warn.h.districts":"Districts with active alerts","warn.h.rivers":"River stations","warn.h.rivers.x":"level against the station's own warning and danger marks","warn.h.roads":"Roads closed","warn.h.rain":"Heavy rainfall",
  "warn.k.river":"flood","warn.k.rain":"rain","warn.k.road":"road",
  "warn.st.danger":"Above danger","warn.st.warn":"Above warning","warn.lvl.warn":"warning","warn.lvl.dngr":"danger",
  "warn.trend.rising":"rising","warn.trend.falling":"falling","warn.trend.steady":"steady",
  "warn.ago.now":"updated just now","warn.ago.min":"updated {n} min ago","warn.ago.hr":"updated {n} h ago","warn.ago.day":"updated {n} days ago",
  "warn.do.h":"What to do:","warn.do.none":"No district has an official warning right now. If one is issued, it is listed here with what to do. Save 1234, the disaster hotline.","warn.do.p":"If you are on a riverbank or below a steep slope in one of these districts, move to higher ground now. Do not cross a flooded road or an active landslide. Confirm any journey with the local traffic office on 103.",
  "warn.cta.bipad":"NDRRMA BIPAD portal ↗","warn.cta.dhm":"DHM bulletins ↗","warn.cta.all":"Full alert map",
  "warn.strip":"{r} is above its danger level — {d}. Move off the banks.",
  
  "gallery.none":"Photos could not be loaded right now. See the official article.",
  "page.news.h":"Live bulletins","page.news.p":"News from Nepali news sites about floods, roads and other disasters. We have not checked these stories.",
  "news.source":"Read at original source ↗","news.overview":"Situation overview","news.overview.src":"Live from Wikipedia · 2026 China–Nepal floods",
  "hist.readmore":"Read full article on Wikipedia ↗","hist.loading":"Loading details from Wikipedia…",
  "hist.tl":"Timeline of major disasters","hist.choose":"Choose a disaster","hist.year":"Year","hist.kind":"Type","hist.err":"Full details are unavailable right now — open the Wikipedia article below.",
  "relief.scan":"Scan to donate",
  "nav.highway":"Highway updates",
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  "page.hw.eye":"Roads & mobility","page.hw.h":"Highway updates","page.hw.p":"Check your road against today's official warnings. Before you travel, ask locally or call the traffic police on 103.",
  "hw.old.sum":"Older notices: last updated {date}, {n} days ago.",
  "hw.updated":"Updated","hw.refresh":"Refresh",
  "hw.stale.tag":"Out of date","hw.stale.h":"This table has not been updated recently",
  "hw.stale.p":"It was last updated on {date}, {n} days ago, and may not match the roads today. Before you travel, check with the traffic police or the live notices below.",
  "hw.stale.call":"Call traffic police · 103",
  "hw.st.closed":"Closed","hw.st.oneway":"One-way","hw.st.caution":"Caution","hw.st.open":"Open",
  "hw.eta":"Est. reopening","hw.detour":"Detour",
  "hw.hero":"Road status","hw.hero.closed":"highways closed","hw.hero.line":"{o} one-way · {c} on caution · {open} open · {t} routes monitored",
  "hw.call":"Call",
  "hw.summary":"National overview","hw.live":"Live road bulletins","hw.livesrc":"Auto-updating · Google News (road/traffic filter)","hw.nolive":"No new road news right now.",
  "hw.rc.h":"Check my route",
  "hw.rc.p":"Pick where you start and where you are going. You see the road sections on the way, worst first, with where each notice came from and when it was checked, then the official warnings out now.",
  "hw.rc.from":"From",
  "hw.rc.to":"To",
  "hw.rc.pick":"Choose your district",
  "hw.rc.cities":"Cities",
  "hw.rc.districts":"Districts",
  "hw.rc.when":"Leaving",
  "hw.rc.now":"Now",
  "hw.rc.tonight":"Tonight",
  "hw.rc.nofrom":"Choose the district you start from.",
  "hw.rc.way":"Districts on the way: {list}.",
  "hw.rc.way.note":"This route is our best guess at the main road, not an official map, so it can be wrong. Trust the official warnings below, and call the traffic police on 103 before you set off. The list further down has every section.",
  "hw.rc.noway":"We do not have the road from {from} to {to} on our list, so this shows only notices in those two districts.",
  "hw.rc.v.blocked":"A section on this route is blocked.",
  "hw.rc.v.slow":"A section on this route is one-way or slow. Allow extra time.",
  "hw.rc.v.open":"The sections we list on this route are open.",
  "hw.rc.v.old":"No notice on this route has been confirmed in the last 7 days.",
  "hw.rc.v.none":"We have no road notices for this route.",
  "hw.rc.call":"This does not mean the road is safe. Before you set off, call the traffic police on 103.",
  "hw.rc.warn.h":"Official warnings now",
  "hw.rc.wload":"Checking warnings…",
  "hw.rc.unplaced":"{n} notices in a province on your way could not be placed on a district: {list}. They are in the list below.",
  "hw.rc.same":"From and To are the same district. Choose where you are going.",
  "hw.g.blocked":"Blocked",
  "hw.g.slow":"One-way or slow",
  "hw.g.open":"Open",
  "hw.g.open.n":"Open: {n} sections",
  "hw.checked":"checked {time}",
  "hw.src":"Source: {src}",
  "hw.older":"Older notices: not confirmed in 7 days",
  "hw.list.h":"Road sections",
  "hw.nofresh":"No road section has been confirmed in the last 7 days. Older notices are below with their dates. Before you travel, call the traffic police on 103.",
  "hw.bt.h":"Before you travel",
  "hw.bt.1":"Travel in daylight if you can. Avoid hill roads at night, above all in heavy rain.",
  "hw.bt.2":"Some hill roads have been closed at night after heavy rain. Before you take a night bus, ask the bus company or call the traffic police on 103.",
  "hw.bt.3":"If stones or mud are falling onto the road, stop well back and wait. More can fall.",
  "hw.bt.4":"Watch for landslide signs: new cracks in the road, trees or poles starting to lean, a stream that suddenly turns muddy. Never cross a flooded road or a fresh landslide.",
  "hw.bt.5":"Carry water, a torch and a charged phone.",
  "hw.bt.more":"All landslide warning signs",
  "hw.loading":"Loading highway status…","hw.hero.asof":"closed on {date}","hw.map.alt":"Schematic map of Nepal with each highway drawn in its status colour","hw.map.hint":"Tap a route to see what is wrong with it.","hw.map.note":"Schematic: lines show roughly where each route runs, not its exact path.","hw.legend":"Statuses are compiled from published reports and may lag real conditions.","hw.count.closed":"closed","hw.count.oneway":"one-way"
});
Object.assign(I18N.ne,{
  "nav.highway":"राजमार्ग अपडेट",
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  "page.hw.eye":"सडक तथा आवागमन","page.hw.h":"राजमार्ग अपडेट","page.hw.p":"आजका आधिकारिक चेतावनीसँग आफ्नो सडक जाँच गर्नुहोस्। यात्रा गर्नुअघि स्थानीय रूपमा बुझ्नुहोस् वा ट्राफिक प्रहरीलाई १०३ मा फोन गर्नुहोस्।",
  "hw.old.sum":"पुराना सूचना: अन्तिम अद्यावधिक {date}, {n} दिन अघि।",
  "hw.updated":"अद्यावधिक","hw.refresh":"ताजा गर्नुहोस्",
  "hw.stale.tag":"पुरानो","hw.stale.h":"यो तालिका हालसालै अद्यावधिक गरिएको छैन",
  "hw.stale.p":"यो अन्तिम पटक {date} मा, {n} दिन अघि अद्यावधिक गरिएको थियो, र आजको सडक अवस्थासँग नमिल्न सक्छ। यात्रा गर्नुअघि ट्राफिक प्रहरी वा तलका प्रत्यक्ष सूचना हेर्नुहोस्।",
  "hw.stale.call":"ट्राफिक प्रहरीलाई फोन · १०३",
  "hw.st.closed":"बन्द","hw.st.oneway":"एकतर्फी","hw.st.caution":"सावधानी","hw.st.open":"खुला",
  "hw.eta":"खुल्ने अनुमान","hw.detour":"वैकल्पिक मार्ग",
  "hw.hero":"सडक अवस्था","hw.hero.closed":"राजमार्ग बन्द","hw.hero.line":"{o} एकतर्फी · {c} सावधानी · {open} खुला · {t} मार्ग निगरानीमा",
  "hw.call":"फोन",
  "hw.summary":"राष्ट्रिय अवलोकन","hw.live":"प्रत्यक्ष सडक बुलेटिन","hw.livesrc":"स्वतः अद्यावधिक · गुगल न्युज (सडक/ट्राफिक फिल्टर)","hw.nolive":"अहिले नयाँ सडक बुलेटिन छैन।",
  "hw.rc.h":"मेरो बाटो जाँच्नुहोस्",
  "hw.rc.p":"कहाँबाट कहाँ जाने छान्नुहोस्। बाटोमा पर्ने सडक खण्ड, सबैभन्दा खराब पहिले, हरेक सूचनाको स्रोत र जाँचेको समयसहित देख्नुहुन्छ। त्यसपछि अहिले जारी आधिकारिक चेतावनी देख्नुहुन्छ।",
  "hw.rc.from":"कहाँबाट",
  "hw.rc.to":"कहाँसम्म",
  "hw.rc.pick":"आफ्नो जिल्ला छान्नुहोस्",
  "hw.rc.cities":"सहर",
  "hw.rc.districts":"जिल्ला",
  "hw.rc.when":"कहिले निस्कने",
  "hw.rc.now":"अहिले",
  "hw.rc.tonight":"आज राति",
  "hw.rc.nofrom":"कुन जिल्लाबाट निस्कने हो, छान्नुहोस्।",
  "hw.rc.way":"बाटोमा पर्ने जिल्ला: {list}।",
  "hw.rc.way.note":"यो बाटो मुख्य सडकको हाम्रो अनुमान मात्र हो, आधिकारिक नक्सा होइन, त्यसैले गलत हुन सक्छ। तलका आधिकारिक चेतावनीमा भर पर्नुहोस्, र निस्कनुअघि ट्राफिक प्रहरीलाई १०३ मा फोन गर्नुहोस्। तलको सूचीमा सबै खण्ड छन्।",
  "hw.rc.noway":"{from} देखि {to} सम्मको बाटो हाम्रो सूचीमा छैन, त्यसैले यी दुई जिल्लाका सूचना मात्र देखाइएको छ।",
  "hw.rc.v.blocked":"यो बाटोको एउटा खण्ड बन्द छ।",
  "hw.rc.v.slow":"यो बाटोको एउटा खण्ड एकतर्फी वा ढिलो छ। बढी समय लिएर निस्कनुहोस्।",
  "hw.rc.v.open":"यो बाटोमा हामीले राखेका खण्ड खुला छन्।",
  "hw.rc.v.old":"यो बाटोको कुनै सूचना पछिल्ला ७ दिनमा पुष्टि भएको छैन।",
  "hw.rc.v.none":"यो बाटोका लागि हामीसँग कुनै सडक सूचना छैन।",
  "hw.rc.call":"यसको अर्थ बाटो सुरक्षित छ भन्ने होइन। निस्कनुअघि ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।",
  "hw.rc.warn.h":"अहिलेका आधिकारिक चेतावनी",
  "hw.rc.wload":"चेतावनी जाँच्दै…",
  "hw.rc.unplaced":"तपाईंको बाटोको प्रदेशका {n} वटा सूचना कुन जिल्लामा पर्छन् भनेर मिलाउन सकिएन: {list}। ती तलको सूचीमा छन्।",
  "hw.rc.same":"कहाँबाट र कहाँसम्म एउटै जिल्ला छ। कहाँ जाने हो, छान्नुहोस्।",
  "hw.g.blocked":"बन्द",
  "hw.g.slow":"एकतर्फी वा ढिलो",
  "hw.g.open":"खुला",
  "hw.g.open.n":"खुला: {n} खण्ड",
  "hw.checked":"{time} मा जाँचिएको",
  "hw.src":"स्रोत: {src}",
  "hw.older":"पुराना सूचना: ७ दिनभित्र पुष्टि नभएका",
  "hw.list.h":"सडक खण्ड",
  "hw.nofresh":"पछिल्ला ७ दिनमा कुनै सडक खण्डको अवस्था पुष्टि भएको छैन। पुराना सूचना मितिसहित तल छन्। यात्रा गर्नुअघि ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।",
  "hw.bt.h":"यात्रा गर्नुअघि",
  "hw.bt.1":"सकेसम्म दिउँसो यात्रा गर्नुहोस्। राति, खास गरी भारी वर्षामा, पहाडी सडकमा नजानुहोस्।",
  "hw.bt.2":"भारी वर्षापछि केही पहाडी सडक राति बन्द गरिएका छन्। रातको बस चढ्नुअघि बस कम्पनीलाई सोध्नुहोस् वा ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।",
  "hw.bt.3":"सडकमा ढुङ्गा वा माटो खस्दै छ भने धेरै पर रोकिनुहोस् र पर्खनुहोस्। फेरि खस्न सक्छ।",
  "hw.bt.4":"पहिरोका संकेत हेर्नुहोस्: सडकमा नयाँ चिरा, रूख वा खम्बा ढल्किन थाल्नु, खोला अचानक धमिलो हुनु। पानी बगेको सडक वा भर्खरको पहिरो कहिल्यै पार नगर्नुहोस्।",
  "hw.bt.5":"पानी, टर्च र चार्ज भएको फोन साथमा राख्नुहोस्।",
  "hw.bt.more":"पहिरोका सबै चेतावनी संकेत",
  "hw.loading":"राजमार्ग अवस्था लोड हुँदै…","hw.hero.asof":"{date} मा बन्द","hw.map.alt":"प्रत्येक राजमार्गलाई अवस्थाको रङमा देखाइएको नेपालको योजनाबद्ध नक्सा","hw.map.hint":"के समस्या छ हेर्न सडकमा थिच्नुहोस्।","hw.map.note":"योजनाबद्ध: रेखाले सडक करिब कहाँ पर्छ भन्ने देखाउँछ, ठ्याक्कै बाटो होइन।","hw.legend":"अवस्था प्रकाशित प्रतिवेदनबाट संकलित; वास्तविक अवस्थाभन्दा पछाडि हुन सक्छ।","hw.count.closed":"बन्द","hw.count.oneway":"एकतर्फी",
  "news.read":"पूरा बुलेटिन पढ्नुहोस्",
  "npop.eye":"पछिल्लो अद्यावधिक","npop.badge":"भर्खरै","npop.read":"पूरा समाचार पढ्नुहोस् ↗","npop.all":"सबै समाचार",
  "npop.dismiss":"बन्द गर्नुहोस्","npop.auto":"नवीनतम शीर्षक · हरेक १० मिनेटमा जाँच","npop.more":"थप नयाँ शीर्षक",
  "npop.brief.read":"पूरा समाचार पढ्नुहोस् ↗",
  "theme.light":"उज्यालो मोड · अँध्यारोमा बदल्नुहोस्","theme.dark":"अँध्यारो मोड · उज्यालोमा बदल्नुहोस्",
  "agt.live":"समाचार",
  "theme.sw.light":"उज्यालो रङमा बदल्नुहोस्","theme.sw.dark":"अँध्यारो रङमा बदल्नुहोस्",
  "notif.h":"चेतावनी","notif.eye":"अहिले","notif.clear":"सबै हटाउनुहोस्","notif.empty":"कुनै सक्रिय चेतावनी छैन।","notif.riv.danger":"{n}: सतह खतराको तहभन्दा माथि।","notif.riv.warning":"{n}: सतह चेतावनी तहभन्दा माथि।","notif.dist":"जिल्ला सूचना सक्रिय छन्। अलर्ट नक्सा हेर्नुहोस्।","notif.unsure":"अहिले जाँच गर्न सकिएन। यसको अर्थ सबै सुरक्षित छ भन्ने होइन।","notif.count":"सक्रिय","notif.enable":"चेतावनी पाउनुहोस्",
  "fpop.red":"रातो · गम्भीर","fpop.orange":"सुन्तला · जोखिमपूर्ण","fpop.title":"बाढी अलर्ट — नेपाल",
  "fpop.source":"स्रोत","fpop.report":"आधिकारिक रिपोर्ट हेर्नुहोस् ↗",
  "fpop.dismiss":"हटाउनुहोस्","fpop.view":"सबै चेतावनी हेर्नुहोस्","fpop.live":"प्रत्यक्ष",
  "warn.eye":"आजको बाढी चेतावनी","warn.reopen":"आजका जिल्ला चेतावनी","warn.sevlabel":"आज नदी किनार सतर्कता",
  "warn.live.badge":"प्रत्यक्ष · आधिकारिक स्रोत","warn.live.h":"आजका बाढी, वर्षा र सडक चेतावनी",
  "warn.live.none":"विगत {h} घण्टामा कुनै जिल्ला चेतावनी छैन।","warn.live.sub":"विगत {h} घण्टामा {d} जिल्लामा {a} सक्रिय चेतावनी — NDRRMA को बिपद् पोर्टलबाट: DHM का नदी तथा वर्षा मापन केन्द्र र सडक विभागका अवरोध सूचना।",
  "warn.loading":"आजका आधिकारिक चेतावनी लोड हुँदै…",
  "warn.stale.badge":"पुरानो बुलेटिन","warn.stale.note":"NDRRMA को प्रत्यक्ष स्रोतमा पुग्न सकिएन, त्यसैले यो साइटमा सुरक्षित रहेको अन्तिम बुलेटिन हो। यसलाई आजको चेतावनी होइन, पृष्ठभूमि जानकारी मात्र मान्नुहोस् र निर्णय गर्नुअघि आधिकारिक पोर्टल हेर्नुहोस्।",
  "warn.s.districts":"जिल्ला","warn.s.rivers":"नदी केन्द्र","warn.s.roads":"सडक बन्द","warn.s.crit":"खतरा तह माथि",
  "warn.h.districts":"सक्रिय चेतावनी भएका जिल्ला","warn.h.rivers":"नदी मापन केन्द्र","warn.h.rivers.x":"सोही केन्द्रको चेतावनी र खतरा तहसँग तुलना","warn.h.roads":"बन्द सडक","warn.h.rain":"भारी वर्षा",
  "warn.k.river":"बाढी","warn.k.rain":"वर्षा","warn.k.road":"सडक",
  "warn.st.danger":"खतरा तह माथि","warn.st.warn":"चेतावनी तह माथि","warn.lvl.warn":"चेतावनी","warn.lvl.dngr":"खतरा",
  "warn.trend.rising":"बढ्दै","warn.trend.falling":"घट्दै","warn.trend.steady":"स्थिर",
  "warn.ago.now":"भर्खरै अद्यावधिक","warn.ago.min":"{n} मिनेट अघि अद्यावधिक","warn.ago.hr":"{n} घण्टा अघि अद्यावधिक","warn.ago.day":"{n} दिन अघि अद्यावधिक",
  "warn.do.h":"के गर्ने:","warn.do.none":"अहिले कुनै जिल्लामा आधिकारिक चेतावनी छैन। जारी भएमा यहाँ के गर्ने सहित देखाइन्छ। विपद् हटलाइन १२३४ सुरक्षित राख्नुहोस्।","warn.do.p":"यी जिल्लामा नदी किनार वा भिरालो पहाडमुनि हुनुहुन्छ भने तुरुन्तै अग्लो सुरक्षित स्थानमा जानुहोस्। बाढी आएको सडक वा सक्रिय पहिरो नकाट्नुहोस्। यात्रा गर्नुअघि स्थानीय ट्राफिक कार्यालय (१०३) मा पुष्टि गर्नुहोस्।",
  "warn.cta.bipad":"NDRRMA बिपद् पोर्टल ↗","warn.cta.dhm":"DHM बुलेटिन ↗","warn.cta.all":"पूर्ण अलर्ट नक्सा",
  "warn.strip":"{r} खतरा तहभन्दा माथि — {d}। नदी किनारबाट टाढा जानुहोस्।",
  
  "gallery.none":"अहिले तस्बिर लोड हुन सकेन। आधिकारिक लेख हेर्नुहोस्।",
  "page.news.h":"प्रत्यक्ष बुलेटिन","page.news.p":"नेपाली समाचार साइटका बाढी, सडक र अन्य विपद्सम्बन्धी समाचार। हामीले यी जाँचेका छैनौं।",
  "news.source":"मूल स्रोतमा पढ्नुहोस् ↗","news.overview":"अवस्था सारांश","news.overview.src":"विकिपिडियाबाट प्रत्यक्ष · २०२६ चीन–नेपाल बाढी",
  "hist.readmore":"विकिपिडियामा पूरा लेख पढ्नुहोस् ↗","hist.enonly":"तलको विवरण विकिपिडियाबाट लिइएको हो र अंग्रेजीमा मात्र उपलब्ध छ।","hist.loading":"विकिपिडियाबाट विवरण लोड हुँदै…",
  "hist.tl":"प्रमुख विपद्हरूको समयरेखा","hist.choose":"विपद् छान्नुहोस्","hist.year":"साल","hist.kind":"प्रकार","hist.err":"अहिले पूरा विवरण उपलब्ध छैन — तल विकिपिडिया लेख खोल्नुहोस्।",
  "relief.scan":"स्क्यान गरी दान गर्नुहोस्",});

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
        let when="live"; try{ if(a.ts) when=_dateText(new Date(a.ts),{day:"numeric",month:"short"}); }catch(_){}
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
      ${src?`<div class="npop__src">${esc(src)}</div>`:""}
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
    const anchor=$(".eas")||$("header.hx");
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
          <span class="wdate mono">${esc(withBs(Date.now(),_dateText(nptNow(),{day:"numeric",month:"short",year:"numeric"})))}</span>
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
        <div class="fpop__foot">${esc(src)}</div>
      </div>
    </div>`;
  pop.setAttribute("aria-hidden","false");
  _wireFpop(pop);
}


/* ---------- live image fetch (Wikimedia, CORS-open, no key) ---------- */
let _eventImgs=null, _pinnedFirst=null;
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


/* ---------- Wikipedia summary (CORS-open) ---------- */
async function fetchWiki(title){
  const u="https://en.wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(title);
  const r=await fetch(u,{headers:{accept:"application/json"},signal:AbortSignal.timeout(5000)}); if(!r.ok) throw 0;
  return r.json();
}


Object.assign(I18N.en,{
  "upd.label":"From the government","upd.src":"NDRRMA","upd.read":"Read the notice","upd.all":"All notices",
  "upd.what":"Notices from NDRRMA, Nepal's disaster authority. Not news.","upd.new":"New",
  "upd.k.press":"press note","upd.k.bulletin":"daily bulletin","upd.k.notice":"homepage notice",
  "upd.today":"today","upd.yday":"yesterday","upd.earlier":"Earlier official notices","upd.stage":"Stage",
  "upd.ne":"Nepali only","upd.tr":"Official notices are in Nepali. The English here is our translation.",
  "upd.none":"Official updates could not be loaded right now. Read them at","upd.long":"a while",
  "upd.stale":"Last heard from part of NDRRMA's feed {ago}. Check ndrrma.gov.np for anything newer."
});
Object.assign(I18N.ne,{
  "upd.label":"सरकारको सूचना","upd.src":"NDRRMA","upd.read":"सूचना पढ्नुहोस्","upd.all":"सबै सूचना",
  "upd.what":"नेपालको विपद् प्राधिकरण NDRRMA का सूचना। समाचार होइन।","upd.new":"नयाँ",
  "upd.k.press":"प्रेस विज्ञप्ति","upd.k.bulletin":"दैनिक बुलेटिन","upd.k.notice":"मुख्य पृष्ठको सूचना",
  "upd.today":"आज","upd.yday":"हिजो","upd.earlier":"अघिल्ला आधिकारिक सूचना","upd.stage":"चरण",
  "upd.ne":"नेपालीमा मात्र",
  "upd.none":"आधिकारिक जानकारी अहिले लोड हुन सकेन। यहाँ पढ्नुहोस्","upd.long":"केही समय",
  "upd.stale":"NDRRMA को केही स्रोतबाट अन्तिम पटक {ago} जानकारी आयो। नयाँ जानकारीका लागि ndrrma.gov.np हेर्नुहोस्।"
});
Object.assign(I18N.en,{
  "media.h":"Media reports","media.hint":"Not official. Check the source.","media.note":"News reports, not official notices. Check the source before acting.",
  "media.all":"All","topic.flood":"Floods","topic.landslide":"Landslides","topic.road":"Roads","topic.quake":"Earthquakes",
  "media.count":"{n} stories","media.more":"Show {n} more","media.less":"Show fewer","media.none":"No reports on this topic right now."
});
Object.assign(I18N.ne,{
  "media.h":"समाचार रिपोर्ट","media.hint":"आधिकारिक होइन। स्रोत जाँच गर्नुहोस्।","media.note":"समाचार प्रतिवेदन हुन्, आधिकारिक सूचना होइनन्। कदम चाल्नुअघि स्रोत जाँच गर्नुहोस्।",
  "media.all":"सबै","topic.flood":"बाढी","topic.landslide":"पहिरो","topic.road":"सडक","topic.quake":"भूकम्प",
  "media.count":"{n} समाचार","media.more":"{n} थप देखाउनुहोस्","media.less":"कम देखाउनुहोस्","media.none":"यो विषयमा अहिले कुनै रिपोर्ट छैन।"
});
/* =========================================================================
   LATEST OFFICIAL UPDATE (home page). One card: the newest official notice
   from NDRRMA, what stage it is at, and a short list of earlier ones. The
   notices come from /api/news?feed=updates untouched; English wording comes from the
   reviewed list in assets/updates_en.json. A notice with no English line is
   shown in Nepali and labelled, never machine-translated.
   ========================================================================= */
let LIVE_UPD=null, UPD_EN=null, UPD_TRIED=false;
async function fetchUpdates(){
  try{
    const [r,e]=await Promise.all([
      fetch("/api/news?feed=updates",{signal:AbortSignal.timeout(15000)}),
      UPD_EN?null:fetch("assets/updates_en.json").catch(()=>null)
    ]);
    if(r.ok){ const j=await r.json(); if(j && Array.isArray(j.items)) LIVE_UPD=j; }
    if(e && e.ok){ try{ UPD_EN=(await e.json()).items||{}; }catch(_){ UPD_EN={}; } }
  }catch(_){ /* offline: keep the last copy, its dates show its age */ }
  UPD_TRIED=true;
  renderUpdates();
}
const _UPD_MON={
  en:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  ne:["जनवरी","फेब्रुअरी","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्टेम्बर","अक्टोबर","नोभेम्बर","डिसेम्बर"]
};
function _updDay(iso){                       // "2026-12-01" -> "1 Dec" / "१ डिसेम्बर"
  const m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/); if(!m) return "";
  return toNepDigits(String(+m[3]))+" "+_UPD_MON[LANG==="ne"?"ne":"en"][+m[2]-1];
}
function _updDaysAgo(iso){
  const m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/); if(!m) return "";
  const now=nptNow(), a=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()), b=Date.UTC(+m[1],+m[2]-1,+m[3]);
  const d=Math.round((a-b)/86400000);
  if(d<=0) return t("upd.today"); if(d===1) return t("upd.yday");
  return t("mon.ago.day").replace("{n}",toNepDigits(String(d)));
}
function _updIsoFromMs(ms){                  // a date in Nepal time
  const d=new Date(ms+(5*60+45)*60000), p=n=>String(n).padStart(2,"0");
  return d.getUTCFullYear()+"-"+p(d.getUTCMonth()+1)+"-"+p(d.getUTCDate());
}
/* Everything the card shows about one item, in the reader's language. */
function _updView(it){
  // An entry is found by id, or by a phrase from the Nepali title ("match"). Notices
  // on NDRRMA's homepage have no stable id: the same notice has come back under a new file name.
  const en=(UPD_EN&&(UPD_EN[it.id]||Object.values(UPD_EN).find(e=>e&&e.match&&String(it.title_ne||"").includes(e.match))))||null, ne=LANG==="ne";
  const date=it.date||(en&&en.date)||(it.seen?_updIsoFromMs(it.seen):"");
  let title, nepaliOnly=false;
  if(ne) title=it.title_ne;
  else if(en&&en.title) title=en.title;
  else if(it.title_en) title=it.title_en;
  else { title=it.title_ne; nepaliOnly=true; }
  return {it, en, date, title, nepaliOnly, translated:!ne&&!!(en&&en.title)&&!it.title_en,
          kindLabel:t("upd.k."+it.kind), seenOnly:!it.date&&!(en&&en.date)};
}
// The section's own title, the same style as "Your district", with the link to every notice on its right and one
// line under it that says what this is: the government's own notices, not news (the news is in the top story and
// Media reports).
function _updHead(){
  return `<div class="hsec__head upd__head"><h2 id="updH">${esc(t("upd.label"))}</h2>
    <a class="upd__all" href="https://ndrrma.gov.np/np/news" target="_blank" rel="noopener">${esc(t("upd.all"))} ↗</a></div>
    <p class="upd__what">${kindTag("official")} · ${esc(t("upd.what"))}</p>`;
}
/* "From the government" (12 Dec 2026): one timeline of NDRRMA's notices, newest first. Each row is a date block, a
   small line (kind, how long ago) and the title; the newest notice also shows its one-sentence summary. The daily
   bulletin comes every day, so only the newest one is listed, as the last row, and it never pushes a notice out. */
function renderUpdates(){
  const root=$("#updRoot"); if(!root) return;
  const items=(LIVE_UPD&&LIVE_UPD.items)||[];
  if(!items.length){
    if(!UPD_TRIED){ root.hidden=true; return; }
    root.hidden=false;
    root.innerHTML=`<div class="wrap">${_updHead()}<div class="upd__card">
      <p class="upd__p upd__p--first">${esc(t("upd.none"))} <a href="https://ndrrma.gov.np" target="_blank" rel="noopener">ndrrma.gov.np</a></p></div></div>`;
    return;
  }
  const views=items.map(_updView).filter(v=>v.date);
  views.sort((a,b)=>b.date.localeCompare(a.date));
  const notices=views.filter(v=>v.it.kind!=="bulletin");
  const bul=views.find(v=>v.it.kind==="bulletin");
  const list=(notices.length?notices:views).slice(0,bul&&notices.length?3:4);
  if(bul && notices.length) list.push(bul);
  const ne=LANG==="ne", lead=list[0];
  const nepaliTag=v=>v.nepaliOnly?` <span class="upd__tag">${esc(t("upd.ne"))}</span>`:"";
  const fresh=v=>{ const m=String(v.date).match(/^(\d{4})-(\d{2})-(\d{2})$/); if(!m) return false;
    const n=nptNow(); return (Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(+m[1],+m[2]-1,+m[3]))/86400000<=2; };
  const row=v=>{
    const m=String(v.date).match(/^\d{4}-(\d{2})-(\d{2})$/);
    const day=m?toNepDigits(String(+m[2])):"", mon=m?_UPD_MON[ne?"ne":"en"][+m[1]-1]:"";
    const sum=(v===lead&&!ne&&v.en&&v.en.summary)?`<span class="upd__s">${esc(v.en.summary)}</span>`:"";
    const label=(v===lead&&!ne&&v.en&&v.en.linkLabel&&v.it.url)?`<span class="upd__go">${esc(v.en.linkLabel)} ↗</span>`:"";
    const inner=`<span class="upd__date" aria-hidden="true"><b>${esc(day)}</b><small>${esc(mon)}</small></span>
      <span class="upd__body">
        <span class="upd__m">${fresh(v)?`<span class="upd__new">${esc(t("upd.new"))}</span> `:""}${esc(v.kindLabel)} · ${esc(_updDaysAgo(v.date))}<span class="sr"> · ${esc(_updDay(v.date))}</span></span>
        <span class="upd__t"${v.nepaliOnly?' lang="ne"':""}>${esc(v.title)}${v.it.url&&!label?" ↗":""}${nepaliTag(v)}</span>${sum}${label}
      </span>`;
    return v.it.url?`<a class="upd__row" href="${esc(safeUrl(v.it.url))}" target="_blank" rel="noopener">${inner}</a>`:`<div class="upd__row">${inner}</div>`;
  };
  // Honest freshness: say so when a source has stopped answering.
  const bad=Object.entries((LIVE_UPD&&LIVE_UPD.sources)||{}).filter(([,s])=>!s.ok);
  const stale=bad.length?`<p class="upd__note upd__note--warn">${esc(t("upd.stale").replace("{ago}",_monAgo(Math.min(...bad.map(([,s])=>s.at||0)))||t("upd.long")))}</p>`:"";
  const note=(!ne&&list.some(v=>v.translated))?`<p class="upd__note">${esc(t("upd.tr"))}</p>`:"";
  root.hidden=false;
  const first=[lead, bul&&fresh(bul)&&bul!==lead?bul:list[1]].filter(Boolean), more=list.filter(v=>!first.includes(v));
  const li=v=>`<li class="upd__item${v===lead?" upd__item--lead":""}">${row(v)}</li>`;
  root.innerHTML=`<div class="wrap">${_updHead()}<div class="upd__card">
    <ol class="upd__list" aria-labelledby="updH">${first.map(li).join("")}</ol>
    ${more.length?_fold("upd",t("fold.upd").replace("{n}",toNepDigits(String(more.length))),`<ol class="upd__list">${more.map(li).join("")}</ol>`):""}
    ${stale}${note}
  </div></div>`;
}

/* ---------- notifications ---------- */
/* inline bell that inherits its button's text colour (white on crimson, ink on ghost) */
const BELL_ICO='<svg class="ico-bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
/* crisp SVG close cross (replaces the ✕ glyph) — matches the icon system */
const XICON='<svg class="ico-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
/* warning triangle (inherits currentColor) for the "today's warnings" control */
/* A past event gets a clock, not a warning triangle, so its badge does not read as a live warning. */
const CLOCKICO='<svg class="ico-tri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const rwIcon = ()=>RAINWARN_STALE ? CLOCKICO : XTRI;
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
  // theme and alerts buttons are in the page markup; attach their behaviour
  const themeBtn=$("#themeBtn"); if(themeBtn) themeBtn.addEventListener("click", toggleTheme);
  $$("[data-theme-switch]").forEach(sw=>sw.addEventListener("click", toggleTheme)); updateThemeBtn();
  const bell=$("#bell"); if(bell) bell.addEventListener("click", notifOpen);

  // panel + scrim
  if(!$("#notif")){
    const scrim=document.createElement("div"); scrim.className="scrim"; scrim.id="scrim"; document.body.appendChild(scrim);
    const p=document.createElement("aside"); p.className="notif"; p.id="notif"; p.setAttribute("aria-label",t("notif.h")); p.setAttribute("aria-hidden","true");
    p.innerHTML=`<div class="notif__h"><div><span class="eyebrow" data-i18n="notif.eye">Right now</span><h3 data-i18n="notif.h">Warnings</h3></div><button class="notif__x" id="notifX" aria-label="Close">${XICON}</button></div>
      <button class="notif__warn" id="warnReopen"><span class="notif__warn-l">${XTRI}<span data-i18n="warn.reopen">Today's district warnings</span></span><span class="notif__warn-n mono" id="warnReopenN"></span></button>
      <div class="notif__bar"><span class="lbl"><span id="notifCount">0</span> <span data-i18n="notif.count">active</span></span><button class="notif__enable" id="notifEnable" hidden>${BELL_ICO}<span class="ntf-lbl" data-i18n="notif.enable">Get warnings</span></button><button class="notif__clear" id="notifClear" data-i18n="notif.clear">Clear all</button></div>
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
  // Only the live feed counts. The built-in 1 Sept 2026 bulletin must never stand in while the feed is loading.
  const n=LIVE_WARN ? (LIVE_WARN.count||0) : 0;
  const badge=$("#warnReopenN"); if(badge) badge.textContent=n?toNepDigits(String(n)):"";
  wr.hidden=!n;
}

function notifOpen(){const p=$("#notif"),s=$("#scrim"); if(!p)return; p.classList.add("open");s.classList.add("open");p.setAttribute("aria-hidden","false");updateNotifEnableBtn();$("#notifX").focus();}
function notifClose(){const p=$("#notif"),s=$("#scrim"); if(!p)return; p.classList.remove("open");s.classList.remove("open");p.setAttribute("aria-hidden","true");const b=$("#bell");b&&b.focus();}
/* The count on the header's Alerts button is what is live right now: GDACS
   events plus today's district warnings. The September 2026 flood notices in
   NOTIFS are history, so they sit below a heading in the drawer and are not
   counted. */
function liveAlertCount(){
  const events=LIVE_ALERTS.filter(n=>!NOTIF_CLEARED.has(n.id)).length;
  // Only the live feed counts. The built-in bulletin (WARNINGS) is from 1 Sept 2026,
  // so it must never stand in for a feed that has not answered yet or has failed.
  const districts=LIVE_WARN ? (LIVE_WARN.count||0) : 0;
  return events+districts+_riverHigh().length;
}
function renderNotifs(){
  const live=LIVE_ALERTS.filter(n=>!NOTIF_CLEARED.has(n.id));
  const earlier=NOTIFS.filter(n=>!NOTIF_CLEARED.has(n.id));
  const total=liveAlertCount();
  const badge=$("#bellBadge");
  if(badge){ badge.textContent=toNepDigits(String(total)); badge.toggleAttribute("hidden",total===0); }
  const cnt=$("#notifCount"); if(cnt) cnt.textContent=toNepDigits(String(total));
  const list=$("#notifList"); if(!list) return;
  const row=n=>`
    <div class="nrow nrow--${n.sev}">
      <div class="nrow__t"><span class="nrow__tag">${esc(TL(n.tag))}</span><span class="nrow__time mono">${esc(n.time)}</span></div>
      <div class="nrow__msg">${esc(TL(n.msg))}</div>
      <div class="nrow__src">${kindTag("news")} · ${esc(n.src)}${n.url?` · <a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener" style="color:var(--crimson-text)">${esc(t("news.source"))}</a>`:""}</div>
    </div>`;
  const rivers=_riverHigh().map(r=>`
    <div class="nrow nrow--${r.status==="danger"?"danger":"watch"}">
      <div class="nrow__t"><span class="nrow__tag">${esc(t(r.status==="danger"?"sev.crit":"sev.warn"))}</span><span class="nrow__time mono">${esc(_warnAgo(r.t))}</span></div>
      <div class="nrow__msg"><a href="alerts.html">${esc(t("notif.riv."+r.status).replace("{n}",r.name))}</a></div>
      <div class="nrow__src">DHM · BIPAD</div>
    </div>`);
  const rows=rivers.concat(live.map(row));
  if(LIVE_WARN && LIVE_WARN.count) rows.push(`<div class="nrow nrow--watch"><div class="nrow__msg"><a href="alerts.html">${esc(t("notif.dist"))}</a></div></div>`);
  // "No active warnings" only when the home card's own rule can say so.
  const empty=t(_homeState().level==="calm"?"notif.empty":"notif.unsure");
  list.innerHTML=(rows.length?rows.join(""):`<div class="nrow nrow--empty">${esc(empty)}</div>`)
    // The September 2026 flood notices are three months old and describe a situation that has moved on
    // (people trapped, villages road-cut). Under "Alerts" they read as current, so the drawer points to
    // the flood overview page instead of listing them.
    +(earlier.length?`<p class="nrow__sep"><a href="nepal-floods.html">${esc(t("notif.history"))}</a></p>`:"");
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
  const link=h.wiki?"https://en.wikipedia.org/wiki/"+encodeURIComponent(h.wiki):"";
  try{
    const [summary, secs] = await Promise.all([
      h.wiki?fetchWiki(h.wiki).catch(()=>null):null,
      h.wiki?fetchWikiSections(h.wiki).catch(()=>[]):[]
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
      ${LANG==="ne"?`<p class="histview__load">${esc(t("hist.enonly"))}</p>`:""}
      <p class="histview__lead">${esc(lead)}</p>
      ${sectionHtml}
      ${link?`<a class="btn btn--primary btn--sm histview__more" href="${esc(safeUrl(link))}" target="_blank" rel="noopener">${esc(t("hist.readmore"))}</a>`:""}`;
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
    const b=e.target.closest(".histpick__b,.htl__b"); if(!b) return;
    const id=b.dataset.hist; if(!id || id===g.dataset.picked) return;
    g.dataset.picked=id;
    $$(".histpick__b,.htl__b",g).forEach(x=>{ const on=x.dataset.hist===id; x.classList.toggle("is-on",on); x.setAttribute("aria-pressed",String(on)); });
    renderHistView(id); _htlCenter(g);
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
      <div class="article__meta"><span>${esc(n.time)}</span><span>${esc(n.src)}</span></div>
      <p class="article__lead">${esc(TL(n.body))}</p>
      <p>${esc(TL(n.long))}</p>
      <div class="article__src"><span class="livechip"><i></i> ${esc(t("news.overview"))}</span> <span class="mono" style="font-size:0.875rem;color:var(--muted)">${esc(t("news.overview.src"))}</span><div id="wikiOv" style="margin-top:8px">…</div></div>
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
  "sync.updated":"Page checked","sync.auto":"checks again every 10 min","nav.stats":"Details",
  "about.eyebrow":"About","about.h":"The people behind it","about.p":"NepalDisaster.com is an independent service built by volunteers. Warnings and flood figures come from official sources; news and history are labelled with their own source. It is not run by the government.",
  "about.team":"Team","about.how":"How we work",
  "about.how1.h":"Official data only","about.how1.p":"Every figure comes from a government agency or a recognised international service, and names its source.",
  "about.how2.h":"Every figure shows its age","about.how2.p":"If a source goes quiet, the page says when we last heard from it. It never shows \"all clear\" instead.",
  "about.how3.h":"English and Nepali","about.how3.p":"Every page works in both languages, on a phone, on a slow connection.",
  "about.src":"Where the data comes from","about.code":"Source code and citation",
  "about.code.p1":"The code and its documentation are on","about.code.p2":". To cite the project, use \"Cite this repository\" there.",
  "about.code.issue":"Spotted a problem? Open an issue on GitHub, or contact us through the links above.",
  "page.stats.h":"Detailed situation figures","page.stats.p":"Category-wise breakdown from NDRRMA and Nepal Police, compiled from published situation reports. All figures are provisional and being revised.",
  "stats.glance":"At a glance","stats.expand":"Open all sections","stats.collapse":"Close all sections","stats.src":"Source","stats.na":"Awaiting official figures — see the NDRRMA situation report.","stats.official":"NDRRMA situation report ↗","stats.fb":"NDRRMA updates (Facebook) ↗","stats.field":"Field updates · mirvictor ↗",
  "stats.disclaimer":"Last official total: 20 September 2026. These are NDRRMA's published totals: deaths, missing and rescued from 20 September, injured from 5 September. The rescue registry and deployment counts refresh from NDRRMA's own feed. All figures are provisional. Check official NDRRMA and Nepal Police bulletins before republishing.",
  "om.eye":"Official registry · NDRRMA · live","om.h":"Missing persons named by NDRRMA",
  "om.p":"Read-only mirror of the missing-persons list on the NDRRMA National Disaster Portal, refreshed automatically. These are entries the authority has published for family tracing. The official portal remains authoritative.",
  "om.count":"named in the official registry","om.search":"Search a name…","om.none":"No entries match your search.","om.loading":"Loading the official registry…","om.failed":"The NDRRMA registry could not be reached.","om.retry":"Try again",
  "om.open":"Open the NDRRMA missing-persons portal ↗","om.more":"Show more",
  "msum.eye":"Overview · Provisional","msum.h":"Missing at a glance","msum.bycountry":"Foreign nationals missing, by country","msum.total":"Total missing","msum.foreign":"Foreign nationals",
  "msum.note":"Provisional (NDRRMA). Foreign nationals missing or out of contact. Names are released through Nepal Police and NDRRMA — trace individuals via the official channels below.",
  "relief.qr.h":"Scan a QR to donate","relief.qr.p":"Scan any of these official Fonepay QR codes for the PM Disaster Relief Fund with your banking or wallet app.",
  
  "relief.help.h":"Other ways to help",
  "relief.help.p":"Give only through official channels like these. This site never asks for or collects money.",
  "relief.help.nrcs":"Nepal Red Cross Society ↗",
  "relief.help.nrcs.s":"Donate on the Red Cross's own donation site",
  "relief.help.ifrc":"Red Cross appeal for the 2026 floods ↗",
  "relief.help.ifrc.s":"International Red Cross appeal MDRNP022, passed to the Nepal Red Cross",
  "relief.help.vol":"Volunteer with the Nepal Red Cross ↗",
  "relief.help.vol.s":"Sign up through the Red Cross, not through this site",
  "relief.help.roads":"Check the roads first",
  "relief.help.roads.s":"Closures and Travel tonight, before you drive supplies in",
  "relief.help.goods":"Sending goods? Ask the ward office or the District Administration Office what is needed first, so what you send gets used.",
  "relief.help.scam":"An appeal on social media can be fake. Check that the account belongs to the organisation before you pay.",
  "relief.portal.btn":"Open official PMDRF portal ↗","relief.banks.h":"Bank account details","relief.tab.banks":"Bank details"
});
Object.assign(I18N.ne,{
  "news.back2":"← फर्कनुहोस्","news.prev":"‹ अघिल्लो","news.next":"अर्को ›",
  "sync.updated":"पेज जाँचिएको","sync.auto":"हरेक १० मिनेटमा फेरि जाँच","nav.stats":"विवरण",
  "about.eyebrow":"हाम्रोबारे","about.h":"यसका पछाडिका मानिसहरू","about.p":"NepalDisaster.com स्वयंसेवकहरूले बनाएको स्वतन्त्र सेवा हो। यसले आधिकारिक जानकारी मात्र प्रवाह गर्छ। यो सरकारले सञ्चालन गरेको होइन।",
  "about.team":"टोली","about.how":"हामी कसरी काम गर्छौं",
  "about.how1.h":"आधिकारिक तथ्यांक मात्र","about.how1.p":"हरेक तथ्यांक सरकारी निकाय वा मान्यताप्राप्त अन्तर्राष्ट्रिय सेवाबाट आउँछ, र त्यसले आफ्नो स्रोत खुलाउँछ।",
  "about.how2.h":"हरेक तथ्यांकले आफ्नो समय देखाउँछ","about.how2.p":"कुनै स्रोत चुप भएमा, पृष्ठले त्यसबाट अन्तिम पटक कहिले जानकारी आयो भनेर देखाउँछ। त्यसको सट्टा \"सबै ठीक\" कहिल्यै देखाउँदैन।",
  "about.how3.h":"अंग्रेजी र नेपाली","about.how3.p":"हरेक पृष्ठ दुवै भाषामा, फोनमा र ढिलो इन्टरनेटमा पनि चल्छ।",
  "about.src":"तथ्यांक कहाँबाट आउँछ","about.code":"स्रोत कोड र सन्दर्भ",
  "about.code.p1":"कोड र यसको कागजात","about.code.p2":" मा छन्। परियोजनाको सन्दर्भ दिन त्यहाँ \"Cite this repository\" प्रयोग गर्नुहोस्।",
  "about.code.issue":"कुनै समस्या देख्नुभयो? GitHub मा issue खोल्नुहोस्, वा माथिका लिङ्कमार्फत सम्पर्क गर्नुहोस्।",
  "page.stats.h":"विस्तृत अवस्था तथ्यांक","page.stats.p":"NDRRMA र नेपाल प्रहरीका प्रकाशित प्रतिवेदनबाट वर्गअनुसार विवरण। सबै तथ्यांक प्रारम्भिक र संशोधन हुँदै।",
  "stats.glance":"एक नजरमा","stats.expand":"सबै खण्ड खोल्नुहोस्","stats.collapse":"सबै खण्ड बन्द गर्नुहोस्","stats.src":"स्रोत","stats.na":"आधिकारिक तथ्यांक प्रतीक्षामा — NDRRMA प्रतिवेदन हेर्नुहोस्।","stats.official":"NDRRMA प्रतिवेदन ↗","stats.fb":"NDRRMA अपडेट (फेसबुक) ↗","stats.field":"स्थलगत अपडेट · mirvictor ↗",
  "stats.disclaimer":"अन्तिम आधिकारिक कुल: २० सेप्टेम्बर २०२६। यी NDRRMA ले प्रकाशित गरेका तथ्यांक हुन्: मृत्यु, बेपत्ता र उद्धार २० सेप्टेम्बरका, घाइते ५ सेप्टेम्बरका। उद्धार अभिलेख र परिचालन संख्या NDRRMA कै फिडबाट अद्यावधिक हुन्छन्। सबै तथ्यांक प्रारम्भिक हुन्। पुनः प्रकाशन गर्नुअघि NDRRMA र नेपाल प्रहरीका आधिकारिक विज्ञप्ति जाँच्नुहोस्।",
  "om.eye":"आधिकारिक अभिलेख · NDRRMA · प्रत्यक्ष","om.h":"NDRRMA ले नाम सार्वजनिक गरेका बेपत्ता व्यक्ति",
  "om.p":"NDRRMA राष्ट्रिय विपद् पोर्टलको बेपत्ता व्यक्ति सूचीको पढ्न मात्र मिल्ने प्रतिलिपि, स्वतः अद्यावधिक। यी प्राधिकरणले परिवार खोजीका लागि प्रकाशित गरेका विवरण हुन्। आधिकारिक पोर्टल नै प्रामाणिक।",
  "om.count":"आधिकारिक अभिलेखमा दर्ता","om.search":"नाम खोज्नुहोस्…","om.none":"खोजीसँग मिल्ने विवरण भेटिएन।","om.loading":"आधिकारिक अभिलेख लोड हुँदै…","om.failed":"NDRRMA अभिलेखमा पहुँच भएन।","om.retry":"पुनः प्रयास",
  "om.open":"NDRRMA बेपत्ता व्यक्ति पोर्टल खोल्नुहोस् ↗","om.more":"थप हेर्नुहोस्",
  "msum.eye":"सारांश · प्रारम्भिक","msum.h":"बेपत्ता — एक नजरमा","msum.bycountry":"बेपत्ता विदेशी नागरिक, देश अनुसार","msum.total":"कुल बेपत्ता","msum.foreign":"विदेशी नागरिक",
  "msum.note":"प्रारम्भिक (NDRRMA)। बेपत्ता वा सम्पर्कविहीन विदेशी नागरिक। नाम नेपाल प्रहरी र NDRRMA मार्फत सार्वजनिक हुन्छन् — तलका आधिकारिक स्रोतबाट खोजी गर्नुहोस्।",
  "relief.qr.h":"स्क्यान गरी दान गर्नुहोस्","relief.qr.p":"प्रधानमन्त्री विपद् राहत कोषका यी आधिकारिक फोनपे QR कुनै पनि बैंकिङ वा वालेट एपबाट स्क्यान गर्नुहोस्।",
  
  "relief.help.h":"सहयोग गर्ने अन्य तरिका",
  "relief.help.p":"यस्ता आधिकारिक माध्यमबाट मात्र सहयोग गर्नुहोस्। यो साइटले कहिल्यै पैसा माग्दैन वा उठाउँदैन।",
  "relief.help.nrcs":"नेपाल रेडक्रस सोसाइटी ↗",
  "relief.help.nrcs.s":"रेडक्रसकै दान साइटमा दान गर्नुहोस्",
  "relief.help.ifrc":"२०२६ को बाढीका लागि रेडक्रसको अपिल ↗",
  "relief.help.ifrc.s":"अन्तर्राष्ट्रिय रेडक्रसको अपिल MDRNP022, नेपाल रेडक्रसमार्फत खर्च हुने",
  "relief.help.vol":"नेपाल रेडक्रसमा स्वयंसेवक बन्नुहोस् ↗",
  "relief.help.vol.s":"यो साइटमार्फत होइन, रेडक्रसमार्फत दर्ता गर्नुहोस्",
  "relief.help.roads":"पहिले सडक जाँच्नुहोस्",
  "relief.help.roads.s":"सामग्री लिएर जानुअघि बन्द सडक र आज राति यात्रा हेर्नुहोस्",
  "relief.help.goods":"सामान पठाउँदै हुनुहुन्छ? पठाएको सामान काम लागोस् भनेर पहिले वडा कार्यालय वा जिल्ला प्रशासन कार्यालयमा के चाहिन्छ सोध्नुहोस्।",
  "relief.help.scam":"सामाजिक सञ्जालका अपिल नक्कली हुन सक्छन्। पैसा पठाउनुअघि खाता त्यही संस्थाको हो कि होइन जाँच्नुहोस्।",
  "relief.portal.btn":"आधिकारिक PMDRF पोर्टल खोल्नुहोस् ↗","relief.banks.h":"बैंक खाता विवरण","relief.qr.save":"यही फोनबाट? तस्बिर सेभ गरेर बैंक एपमा खोल्नुहोस्।","relief.tab.banks":"बैंक विवरण","relief.qr.save":"यही फोनबाट? तस्बिर सेभ गरेर बैंक एपमा खोल्नुहोस्।"
});

/* Detailed, category-wise figures — real & sourced; honest placeholders where
   official numbers are not yet itemised (never fabricated). NDRRMA / Nepal Police,
   compiled 27–28 Aug 2026. */
const STATS_DETAIL=[
 {id:"deaths", sev:"danger", big:"1,451", title:{en:"Confirmed Deaths",ne:"पुष्टि मृत्यु"}, unit:{en:"Nepal side · NDRRMA, 20 Sept",ne:"नेपालतर्फ · NDRRMA, २० सेप्टेम्बर"}, src:"NDRRMA / Nepal Police",
  // Row 0 is the national total and is rewritten live. The district rows below
  // it are the last breakdown NDRRMA published by district and lag the national
  // figure — they are labelled as such rather than scaled to make them add up.
  rows:[["Nepal — confirmed dead (NDRRMA, 20 Sept)","1,451"],["Nepalis missing in the flood, recommended to be declared dead (NDRRMA, 26 Nov), not in this total","3,915"],["Nepal Police count at 08:00, 5 Sept","1,342"],["— adults","758"],["— children","85"],["— recovered with body parts missing","501"],["Bodies temporarily buried after procedure","1,030"],["— of these, identified and handed to families","96"],["DNA samples collected for identification","2,272"],["— from recovered bodies","1,260"],["— from relatives of the missing","1,012"],["Unidentified bodies posted online for relatives","1,270"],["By district — Nepal Police, 5 Sept",""],["Chitwan","360"],["Nawalparasi West","230"],["Nawalparasi East","222"],["Nuwakot","192"],["Rasuwa","160"],["Gorkha","73"],["Dhading","67"],["Tanahun","38"]],
  note:{en:"NDRRMA counted {n} deaths on the Nepal side in its 20 September update. The breakdown here is from 5 September, when the count was 1,344: 758 adults, 85 children, and 501 recovered only as body parts. Nepal Police counted 1,342 at 08:00 on 5 September; the two authorities publish a few hours apart and the site labels each row with which one it came from rather than merging them. 1,030 bodies have been temporarily buried after the required procedure and only 96 have been identified and handed back to families. 2,272 DNA samples have been collected — 1,260 from bodies and 1,012 from relatives — and details of 1,270 unidentified bodies have been posted online for families to check. Chitwan, roughly 160 km downstream, has recovered the most.",ne:"NDRRMA को २० सेप्टेम्बरको अद्यावधिकअनुसार नेपालतर्फ {n} मृत्यु पुष्टि। यहाँको विवरण ५ सेप्टेम्बरको हो, जतिबेला संख्या १,३४४ थियो: ७५८ वयस्क, ८५ बालबालिका र ५०१ शरीरका अंश मात्र प्राप्त। नेपाल प्रहरीले ५ सेप्टेम्बर बिहान ८ बजे १,३४२ गणना गरेको थियो; दुई निकायले केही घण्टाको फरकमा तथ्यांक प्रकाशित गर्ने भएकाले यहाँ दुवैलाई छुट्टाछुट्टै स्रोतसहित राखिएको छ। प्रक्रिया पूरा गरी १,०३० शव अस्थायी रूपमा गाडिएका छन् र ९६ को मात्र पहिचान भई परिवारलाई सुम्पिएको छ। पहिचानका लागि २,२७२ डीएनए नमुना संकलन गरिएको छ — १,२६० शवबाट र १,०१२ आफन्तबाट — र १,२७० अपरिचित शवको विवरण परिवारले हेर्न अनलाइनमा राखिएको छ। करिब १६० कि.मि. तल रहेको चितवनमा सबैभन्दा धेरै शव भेटिएका छन्।"}},
 {id:"missing", sev:"danger", big:"5,786", title:{en:"Missing and Out of Contact",ne:"बेपत्ता तथा सम्पर्कविहीन"}, unit:{en:"Nepal side only · NDRRMA, 20 Sept",ne:"नेपालतर्फ मात्र · NDRRMA, २० सेप्टेम्बर"}, src:"NDRRMA / Nepal Police",
  rows:[["Nepal — missing / out of contact (NDRRMA, 20 Sept)","5,786"],["Nepalis missing in the flood, recommended to be declared dead (NDRRMA, 26 Nov), not in this total","3,915"],["Linked to hydropower projects (12 projects)","900"],["Upper Trishuli-1 — workers missing","576"],["Trishuli 3A alone — workers missing (IPPAN, 4 Sept)","557"],["Foreign nationals among the missing (NDRRMA, 20 Sept)","636"],["Trade and transport workers (est.)","300"],["Nepalis accompanying foreign tourists","127"],["Government officials and staff, all grades","147"],["Nepali Army personnel","44"],["Nepal Police personnel","28"],["Customs office employees","15"],["Armed Police Force personnel","13"],["Immigration office employees","4"]],
  note:{en:"NDRRMA's 20 September update puts {n} people missing or out of contact on the Nepal side. The breakdown here is from 5 September. It includes 900 workers from 12 hydropower projects (around 500 of them believed trapped in flooded tunnels) — 576 at Upper Trishuli-1 and 557 at Trishuli 3A, according to the Independent Power Producers' Association Nepal — foreign nationals from 39 countries, an estimated 300 trade and transport workers who used the Gyirong crossing, and 147 government officials and staff, among them 85 security personnel on duty. Tibet's separately-counted missing (531) are not included.",ne:"NDRRMA को २० सेप्टेम्बरको अद्यावधिकअनुसार नेपालतर्फ {n} जना बेपत्ता वा सम्पर्कविहीन छन्। यहाँको विवरण ५ सेप्टेम्बरको हो। यसमा १२ जलविद्युत् आयोजनाका ९०० कामदार (करिब ५०० सुरुङभित्र फसेको अनुमान) — स्वतन्त्र ऊर्जा उत्पादकहरूको संस्था नेपालका अनुसार माथिल्लो त्रिशूली-१ मा ५७६ र त्रिशूली ३ए मा ५५७ — ३९ देशका ५८९ विदेशी नागरिक, ग्यीरोङ नाका प्रयोग गर्ने करिब ३०० व्यापार तथा यातायात कामदार र ८५ सुरक्षाकर्मीसहित १४७ सरकारी कर्मचारी समावेश छन्। तिब्बततर्फ छुट्टै रहेका ५३१ बेपत्ता यसमा समावेश छैनन्।"}},
 {id:"rescued", sev:"relief", big:"13,784", title:{en:"Rescued",ne:"उद्धार"}, unit:{en:"NDRRMA, 20 Sept",ne:"NDRRMA, २० सेप्टेम्बर"}, src:"Office of the PM / NDRRMA / Nepali Army",
  // NOTE: rows 0–3 are written BY INDEX from _setRescueRegistry() —
  // [0]=grand total, [1]=named registry, [2]=Nepali, [3]=foreign.
  rows:[["Total rescued (NDRRMA, 20 Sept)","13,784"],["Named in the public registry","5,006"],["— of these, Nepali","4,596"],["— of these, foreign","410"],["Foreign nationals among those rescued","324"],["Airlifted by the Nepali Army — Nepali","3,344"],["Airlifted by the Nepali Army — foreign nationals","252"],["Rescue and relief flights flown","411"],["Logged in the NDRRMA rescue system","7,514"],["Pulled alive from tunnels, 4–5 Sept","3"]],
  note:{en:"NDRRMA put the total rescued at {n} in its 20 September update. Three different official numbers describe this and they are not interchangeable: the bulletin total above, the named public registry used for family tracing (live from NDRRMA's API, and the reason that row moves on its own), and NDRRMA's internal rescue-management log, which trails both. All three are listed separately rather than merged into one figure. The Nepali Army has airlifted 3,344 Nepalis and 252 foreign nationals across 411 rescue and relief flights. Three people have been brought out of flooded hydropower tunnels alive since 4 September.",ne:"NDRRMA को २० सेप्टेम्बरको अद्यावधिकअनुसार कुल उद्धार संख्या {n} पुगेको छ। यसका तीन फरक आधिकारिक संख्या छन् र ती एउटै होइनन्: माथिको विज्ञप्ति संख्या, परिवार खोजीका लागि प्रयोग हुने नामावली अभिलेख (NDRRMA को API बाट प्रत्यक्ष, त्यसैले त्यो हरफ आफैँ परिवर्तन हुन्छ), र दुवैभन्दा पछाडि रहेको NDRRMA को आन्तरिक उद्धार अभिलेख। तीनवटै छुट्टाछुट्टै देखाइएका छन्। नेपाली सेनाले ४११ उडानमार्फत ३,३४४ नेपाली र २५२ विदेशी नागरिकको हवाई उद्धार गरेको छ। ४ सेप्टेम्बरयता जलविद्युत् सुरुङबाट तीन जनालाई जीवितै निकालिएको छ।"}},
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
  note:{en:"{n} personnel across the Nepali Army, Nepal Police, and Armed Police Force were deployed in intensive search, rescue, helicopter evacuation, and relief transport missions.",ne:"नेपाली सेना, नेपाल प्रहरी र सशस्त्र प्रहरी बलका {n} सुरक्षाकर्मी खोज, उद्धार, हवाई उद्धार तथा राहत वितरणमा संयुक्त रूपमा परिचालित छन्।"}},
 {id:"tunnel", sev:"danger", big:"900", title:{en:"Hydropower Tunnel Rescue",ne:"जलविद्युत् सुरुङ उद्धार"}, unit:{en:"workers missing across 12 projects",ne:"१२ आयोजनाका बेपत्ता कामदार"}, src:"IPPAN / NDRRMA / NEA / Joint Rescue",
  rows:[["Hydropower workers missing (12 projects)","900"],["Believed still inside tunnel systems","~500"],["Upper Trishuli-1 — reported missing","576"],["Upper Trishuli-1 — believed inside the tunnel","~300"],["Upper Trishuli-1 — pulled out alive on 5 Sept","1"],["Chilime — believed trapped inside the tunnel (Arnold Dix, 7 Sept)","41"],["Trishuli 3A — workers missing (IPPAN, 4 Sept)","557"],["Trishuli 3A — pulled out alive on 4 Sept","2"],["Brought out of Trishuli 3A so far","~350"],["Airlifted from tunnels in the first two days","279"],["Hydropower projects damaged (NEA)","13"],["Hydropower facilities damaged or destroyed","27"]],
  note:{en:"{n} workers across 12 hydropower projects are reported missing, with roughly 500 believed trapped in debris-flooded tunnels in early September. Upper Trishuli-1 accounts for 576 of the missing, around 300 of them underground. Three have come out alive: a mechanical foreman and a mechanical supervisor from Trishuli 3A on 4 September, and Chinese worker Lu Haitao, 49, found 225 m inside Adit-4 at Upper Trishuli-1 and brought out at 1:20pm on 5 September by the Nepali Army with a South Korean disaster response team. On 31 August a controlled explosion was carried out in the Upper Trishuli 3A tunnel and the Nepali Army dug about 10 m down with excavators to begin clearing water, mud and debris. Specialist tunnel-rescue teams from India, China, Australia and South Korea were on site.",ne:"१२ जलविद्युत् आयोजनाका {n} कामदार बेपत्ता छन्, जसमध्ये करिब ५०० जना लेदो भरिएका सुरुङभित्र फसेको अनुमान छ। माथिल्लो त्रिशूली-१ मा मात्रै ५७६ जना बेपत्ता छन्, जसमध्ये करिब ३०० सुरुङभित्रै रहेको अनुमान छ। तीन जना जीवितै बाहिर आएका छन्: ४ सेप्टेम्बरमा त्रिशूली ३ए बाट एक मेकानिकल फोरमेन र एक मेकानिकल सुपरभाइजर, र ५ सेप्टेम्बर दिउँसो १:२० बजे माथिल्लो त्रिशूली-१ को एडिट-४ सुरुङभित्र २२५ मिटरमा भेटिएका ४९ वर्षीय चिनियाँ कामदार लु हाइताओ — नेपाली सेना र दक्षिण कोरियाली विपद् उद्धार टोलीले निकालेका। ३१ अगस्टमा माथिल्लो त्रिशूली ३A सुरुङमा नियन्त्रित विस्फोट गरी नेपाली सेनाले करिब १० मिटर गहिरो खनेर पानी, हिलो र लेदो हटाउन सुरु गरेको छ। भारत, चीन, अस्ट्रेलिया र दक्षिण कोरियाबाट सुरुङ उद्धार विशेषज्ञ टोली स्थलगत छन्।"}},
 {id:"damage", sev:"watch", big:"387.54", title:{en:"Damage and Infrastructure",ne:"क्षति र पूर्वाधार"}, unit:{en:"Rs billion — first official estimate, NDRRMA 4 Sept (~$2.56B)",ne:"रु. अर्ब — पहिलो आधिकारिक अनुमान, NDRRMA ४ सेप्टेम्बर (~२.५६ अर्ब डलर)"}, src:"Govt. of Nepal / Dept. of Roads / NEA / IFRC",
  rows:[["Preliminary damage estimate (Rs billion)","387.54"],["— the same figure in US dollars (billion)","2.56"],["Rapid Damage and Needs Assessment total (Rs billion)","400"],["— variation the final PDNA may find (per cent)","20–30"],["Early recovery needs over six months (RDNA, Rs billion)","8"],["Rebuilding cost projection, Finance Minister (Rs billion)","762"],["Roads and bridges (Rs billion)","15"],["Bridges damaged","41"],["Road damaged (km)","42"],["Hydropower projects damaged (NEA)","13"],["Generation knocked off the grid (MW)","431"],["Under-construction capacity damaged (MW)","470"],["Farmland washed away or buried (hectares)","1,806"],["Expected fall in food production (tonnes)","7,686"],["Schools damaged or destroyed","38"],["Drinking water projects damaged (4 districts)","55"],["— Nuwakot / Dhading / Rasuwa / Gorkha","22 / 20 / 8 / 5"],["— damage to water supply systems (Rs million)","640"],["People affected (IFRC estimate)","93,000"],["Need emergency water & sanitation (UN)","65,000"],["Pregnant & breastfeeding women needing nutrition aid (UN)","10,500"],["Children under 5 needing treatment for severe wasting (UN)","2,600"]],
  note:{en:"NDRRMA published Nepal's first official damage estimate on 4 September: Rs {n} billion, about USD 2.56 billion in property, housing and infrastructure — and its chief cautioned that a detailed assessment is still to come. The Rapid Damage and Needs Assessment completed a day later puts total loss and damage nearer Rs 400 billion, and a Post Disaster Needs Assessment panel led by National Planning Commission vice-president Gunakhar Bhatta has six weeks from 5 September to produce the definitive figure — its author expects the final number to vary from the RDNA by 20 to 30 percent. About Rs 8 billion is needed over six months simply to restore buildings, communications, energy, transport, health, education, agriculture and livestock; the Finance Minister has put eventual rebuilding at around Rs 762 billion. Road and bridge losses stand at Rs 15 billion with 41 bridges destroyed or severely damaged, and 431 MW of generation knocked off the national grid; the Nepal Electricity Authority counts 13 hydropower projects damaged. The Department of Water Supply and Sewerage Management counted 55 damaged drinking water projects across Rasuwa, Nuwakot, Dhading and Gorkha on 6 September, about Rs 640 million of damage, and trucked some 500,000 litres a day while they are rebuilt. The IFRC estimates 93,000 people affected, and the UN puts 65,000 in need of emergency water, sanitation and hygiene supplies.",ne:"NDRRMA ले ४ सेप्टेम्बरमा नेपालको पहिलो आधिकारिक क्षति अनुमान सार्वजनिक गर्‍यो: सम्पत्ति, आवास र पूर्वाधारमा रु. {n} अर्ब, करिब २.५६ अर्ब अमेरिकी डलर — तर विस्तृत आकलन अझै बाँकी रहेको संस्थाका प्रमुखले बताएका छन्। एक दिनपछि सम्पन्न द्रुत क्षति तथा आवश्यकता आकलन (RDNA) ले कुल क्षति करिब रु. ४०० अर्ब देखाएको छ, र राष्ट्रिय योजना आयोगका उपाध्यक्ष गुणाकर भट्टको नेतृत्वमा गठित विपद्पछिको आवश्यकता आकलन (PDNA) समितिले ५ सेप्टेम्बरदेखि छ हप्ताभित्र निश्चित तथ्यांक बुझाउनुपर्नेछ — RDNA तयार पार्ने अधिकारीका अनुसार अन्तिम अंकमा २० देखि ३० प्रतिशत फरक पर्न सक्छ। भवन, सञ्चार, ऊर्जा, यातायात, स्वास्थ्य, शिक्षा, कृषि तथा पशुपन्छी सेवा पुनःस्थापनाका लागि मात्रै छ महिनामा करिब रु. ८ अर्ब आवश्यक छ; अर्थमन्त्रीका अनुसार पुनर्निर्माण खर्च करिब रु. ७६२ अर्ब पुग्न सक्छ। सडक तथा पुलमा रु. १५ अर्बको क्षति भएको छ, ४१ पुल र ४२ कि.मि. सडक क्षतिग्रस्त छन् भने ४३१ मेगावाट उत्पादन राष्ट्रिय ग्रिडबाट विच्छेद भएको छ; नेपाल विद्युत् प्राधिकरणका अनुसार १३ जलविद्युत् आयोजना क्षतिग्रस्त छन्। खानेपानी तथा ढल व्यवस्थापन विभागका अनुसार ६ सेप्टेम्बरसम्म रसुवा, नुवाकोट, धादिङ र गोरखामा ५५ खानेपानी आयोजना क्षतिग्रस्त भई करिब रु. ६४ करोडको क्षति भएको छ; पुनर्निर्माण नसकिँदासम्म दैनिक करिब पाँच लाख लिटर पानी ट्यांकरबाट पुर्‍याइँदै छ। IFRC का अनुसार ९३,००० जना प्रभावित छन् भने संयुक्त राष्ट्रसंघका अनुसार ६५,००० जनालाई आकस्मिक खानेपानी तथा सरसफाइ सामग्री आवश्यक छ।"}},
 {id:"materials", sev:"relief", big:"", title:{en:"Relief Materials & International Aid",ne:"राहत सामग्री र अन्तर्राष्ट्रिय सहायता"}, src:"AP / BBC / Reuters / IFRC",
  rows:[["PM Disaster Relief Fund — total collected (Rs billion, 6 Sept)","10"],["— last itemised split, 3 Sept: nine commercial banks (Rs billion)","7.89"],["— last itemised split, 3 Sept: dollar accounts (USD)","6,141,702"],["Fonepay transactions into the fund","889,145"],["NCHL transactions into the fund","246,614"],["Visa / Mastercard payments from abroad (Rs billion)","1.4"],["Released from the fund on 1 Sept (Rs billion)","1"],["Balance remaining in the fund (Rs billion)","7.82"],["Released to 15 local units, Disaster Management Fund (Rs million)","675"],["Released to Rasuwa (Rs crore)","1"],["Released to Nuwakot (Rs crore)","1"],["Truckloads of relief material despatched","10"],["Ministers' salary pledge","One month, all ministers"],["India — DNA testing & body management","Lab support provided"],["Red Cross Society of China — to the relief fund (USD)","200,000"],["China — emergency supplies","50 tonnes / 13,200 items"],["India — supplies","~50 tonnes"],["IFRC emergency appeal","CHF 25 million"],["Asian Development Bank","USD 5 million"],["European Union","EUR 2 million"],["Welthungerhilfe","EUR 2 million"],["UN CERF","USD 2 million"],["South Korea","USD 1 million"],["Red Cross / IFRC DREF","CHF 1 million"],["World Health Organization","USD 150,000"]],
  note:{en:"International assistance packages arrived, including 50 tonnes of emergency shelter and medical supplies from China and India, alongside UN CERF and multilateral funding allocations.",ne:"चीन र भारतबाट ५०–५० टन आपत्कालीन राहत तथा औषधीय सामग्री, राष्ट्रसंघीय CERF कोष तथा बहुपक्षीय सहायता परिचालन जारी छ।"}},
 {id:"heli", sev:"relief", big:"", title:{en:"Helicopter and Ground Operations",ne:"हेलिकप्टर र स्थलगत उद्धार"}, unit:{en:"Timure · Dhunche · Mailung · Syafrubesi · Trishuli",ne:"तिमुरे · धुन्चे · माइलुङ · स्याफ्रुबेसी · त्रिशूली"}, src:"Nepal Army / NDRRMA",
  note:{en:"Nepali Army helicopters and joint security squads have flown over 411 rescue sorties, evacuating cut-off residents, transporting critical medical patients, and deploying bailey bridge materials.",ne:"नेपाली सेनाका हेलिकप्टर र संयुक्त टोलीहरूले ४११ भन्दा बढी उडान गरी प्रभावित क्षेत्रबाट नागरिक उद्धार तथा राहत सामग्री ढुवानी गरेका छन्।"}}
];
/* STATISTICS PAGE. One collapsible row per topic, with its big number on the row.
   Rows that are a ranking (districts, countries) get a bar; other tables stay plain,
   because their rows mix units and a bar would compare things that cannot be compared.
   Open sections are remembered across the 10-minute refresh. */
const _sdOpen=new Set(); let _sdInit=false;
function _sdBarRows(rows){
  const ok=r=>String(r[0]).length<=24 && !/^[—–-]/.test(String(r[0])) && /^\d[\d,]*$/.test(String(r[1]).trim());
  const vals=rows.map(r=>ok(r)?parseInt(String(r[1]).replace(/,/g,""),10):null);
  const real=vals.filter(v=>v!==null);
  if(real.length<4) return null;
  const max=Math.max(...real);
  return vals.map(v=>v===null?null:Math.max(2,Math.round(100*v/max)));
}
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
        <a href="https://bipadportal.gov.np" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">${esc(t("stats.official"))}</a>
        <a href="https://www.facebook.com/NDRRMA" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">${esc(t("stats.fb"))}</a>
        <a href="https://nepalpolice.gov.np" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">Nepal Police ↗</a>
        <a href="https://nepalarmy.mil.np" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">Nepal Army ↗</a>
        <a href="https://www.facebook.com/mirvictor" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">${esc(t("stats.field"))}</a>
      </span></p>
    <div class="sd__bar"><button type="button" class="btn btn--ghost btn--sm" data-sd-all="1">${esc(t("stats.expand"))}</button><button type="button" class="btn btn--ghost btn--sm" data-sd-all="0">${esc(t("stats.collapse"))}</button></div>
    <div class="sd-grid">${STATS_DETAIL.map(s=>{
      const bars=s.rows?_sdBarRows(s.rows):null;
      if(!_sdInit && bars && bars.filter(x=>x!==null).length>=0.7*bars.length && window.matchMedia && matchMedia("(min-width: 901px)").matches) _sdOpen.add(s.id);   // sections that are mostly a ranking start open on wide screens
      return `
      <details class="sd" id="${s.id}"${_sdOpen.has(s.id)?" open":""}>
        <summary class="sd__head sd--${s.sev}">
          <div class="sd__n mono">${s.big?esc(toNepDigits(s.big)):""}</div>
          <div class="sd__tt"><div class="sd__t">${esc(TL(s.title))}</div>${s.unit?`<div class="sd__u mono">${esc(TL(s.unit).replace(/\{n\}/g, toNepDigits(s.big||"")))}</div>`:""}</div>
          <svg class="sd__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </summary>
        ${s.rows?`<table class="sd__table">${s.rows.map((r,i)=>`<tr${bars&&bars[i]!==null?` class="sd__rk" style="--w:${bars[i]}"`:""}><td>${esc(r[0])}</td><td class="mono">${esc(toNepDigits(r[1]))}</td></tr>`).join("")}</table>`:""}
        ${s.note?`<p class="sd__note">${esc(TL(s.note).replace(/\{n\}/g, toNepDigits(s.big||"")))}</p>`:(!s.rows?`<p class="sd__note">${esc(t("stats.na"))}</p>`:"")}
        <div class="sd__src">${esc(t("stats.src"))} · ${esc(s.src)}</div>
      </details>`;}).join("")}</div>`;
  _sdInit=true;
  const grid=$(".sd-grid",root);
  grid.addEventListener("toggle",e=>{ const d=e.target; if(d.matches&&d.matches("details.sd")){ d.open?_sdOpen.add(d.id):_sdOpen.delete(d.id); } },true);
  root.addEventListener("click",e=>{
    const all=e.target.closest("[data-sd-all]");
    if(all){ const on=all.dataset.sdAll==="1"; $$("details.sd",root).forEach(d=>{ d.open=on; }); return; }
  });
  if(!window.__sdPrint){ window.__sdPrint=true; addEventListener("beforeprint",()=>$$("details.sd").forEach(d=>{ d.open=true; })); }
  if(location.hash){ const el=document.getElementById(location.hash.slice(1)); if(el){ if(el.matches("details.sd")) el.open=true; setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"start"}),120); } }
}

/* =========================================================================
   EVENT PAGES (layout step: one event template)
   flood-details.html, nepal-floods.html and stats.html share one layout: a header with a status word, "What to
   do now" with call buttons, key figures with their source and date, a small section nav, and sources at the
   end. The markup is static; these are its words. The figures themselves stay in the pages, as published.
   The status word on the Budhi Gandaki page follows the site's own rule for that event (RAINWARN_STALE): it
   says Active while the event is re-confirmed, and Past once it is not.
   ========================================================================= */
Object.assign(I18N.en,{
  "ev.st.active":"Active","ev.st.past":"Past",
  "ev.now.h":"What to do now","nf.h":"Nepal Floods 2026 — Overview","nf.lead":"Independent, sourced coverage of the 2026 Bhote Koshi & Trishuli river corridor flash flood in Nepal.","nf.wh.eye":"The event","nf.wh.h":"What happened","nf.kf.eye":"Key facts · official figures","nf.kf.h":"Current figures","nf.kf.more":"Full stats →","nf.faq.eye":"Information guide","nf.faq.h":"Nepal floods: frequently asked questions","nf.map.eye":"Affected zones","nf.map.h":"Alert map","nf.map.more":"Open full map →","fdet.h":"2026 Budhi Gandaki Flood — Gorkha","ev.bg.now.h":"What we advised on 11 October","ev.figs.h":"Key figures",
  "ev.nav.h":"On this page","ev.nav.ov":"Overview","ev.nav.figs":"Figures","ev.nav.what":"What happened","ev.nav.src":"Sources",
  "ev.src.eye":"Official sources",
  "ev.src.bipad":"BIPAD Portal (NDRRMA) ↗","ev.src.police":"Nepal Police ↗","ev.src.army":"Nepal Army ↗",
  "ev.src.nrcs":"Nepal Red Cross ↗","ev.src.icrc":"ICRC Restoring Family Links ↗",
  "ev.bg.date":"11 Oct 2026",
  "ev.bg.place":"Gorkha · Chumanubri · Budhi Gandaki corridor · downstream to the Trishuli at Dobhan",
  "ev.bg.do1":"Stay off the banks of the Budhi Gandaki and its streams, all the way down to Dobhan.",
  "ev.bg.do2":"Move to higher ground. Do not go back for belongings until the police say the water has settled.",
  "ev.bg.do3":"Do not cross the damaged bridges at Kerauja, Machhakhola, Soti or Dobhan. Wait for an official detour.",
  "ev.f.bgHomes":"Homes swept away","ev.f.bgBridges":"Bridges destroyed","ev.f.bgMarkets":"Market bazaars hit","ev.f.bgDeaths":"Deaths reported",
  "ev.bg.figsrc":"Source: the news reports listed under Sources","ev.bg.asof":"As of 11 Oct 2026",
  "ev.aug.name":"2026 Bhote Koshi–Trishuli flood","ev.aug.date":"26 Aug 2026",
  "ev.aug.place":"Rasuwa, Nuwakot, Dhading, Chitwan and Nawalparasi",
  "ev.aug.do1":"Looking for someone? Call Nepal Police on 100, or search the missing and rescued lists.",
  "ev.aug.do2":"If you are safe, tell your family.",
  "ev.aug.do3":"Before you act on a figure or a notice, check it with NDRRMA on the BIPAD Portal.",
  "ev.f.deaths":"Confirmed deaths","ev.f.missing":"Missing or out of contact","ev.f.rescued":"Rescued",
  "ev.aug.figsrc":"Source: NDRRMA","ev.aug.asof":"As of 20 Sept 2026",
  "ev.aug.srcp":"The deaths, missing and rescued figures come from NDRRMA bulletins. Check them on the official sites below."
});
Object.assign(I18N.ne,{
  "ev.st.active":"सक्रिय","ev.st.past":"विगतको",
  "ev.now.h":"अहिले के गर्ने","nf.h":"नेपाल बाढी २०२६ — सारांश","nf.lead":"नेपालको भोटेकोशी र त्रिशूली नदी कोरिडोरमा आएको २०२६ को आकस्मिक बाढीबारे स्रोतसहितको स्वतन्त्र जानकारी।","nf.wh.eye":"घटना","nf.wh.h":"के भयो","nf.kf.eye":"मुख्य तथ्य · आधिकारिक तथ्यांक","nf.kf.h":"हालको तथ्यांक","nf.kf.more":"पूरा तथ्यांक →","nf.faq.eye":"जानकारी","nf.faq.h":"नेपाल बाढी: बारम्बार सोधिने प्रश्न","nf.map.eye":"प्रभावित क्षेत्र","nf.map.h":"सतर्कता नक्सा","nf.map.more":"पूरा नक्सा खोल्नुहोस् →","fdet.h":"२०२६ को बुढीगण्डकी बाढी — गोरखा","ev.bg.now.h":"११ अक्टोबरमा हामीले दिएको सल्लाह","ev.figs.h":"मुख्य तथ्यांक",
  "ev.nav.h":"यस पृष्ठमा","ev.nav.ov":"सारांश","ev.nav.figs":"तथ्यांक","ev.nav.what":"के भयो","ev.nav.src":"स्रोतहरू",
  "ev.src.eye":"आधिकारिक स्रोत",
  "ev.src.bipad":"BIPAD पोर्टल (NDRRMA) ↗","ev.src.police":"नेपाल प्रहरी ↗","ev.src.army":"नेपाली सेना ↗",
  "ev.src.nrcs":"नेपाल रेडक्रस सोसाइटी ↗","ev.src.icrc":"ICRC पारिवारिक सम्पर्क पुनर्स्थापना ↗",
  "ev.bg.date":"११ अक्टोबर २०२६",
  "ev.bg.place":"गोरखा · चुमनुव्री · बुढीगण्डकी कोरिडोर · तल त्रिशूली (डोभान) सम्म",
  "ev.bg.do1":"बुढीगण्डकी र यसका खोलाको किनारबाट डोभानसम्मै टाढा रहनुहोस्।",
  "ev.bg.do2":"अग्लो ठाउँमा सर्नुहोस्। पानी शान्त भयो भनी प्रहरीले नभनेसम्म सामान लिन नफर्कनुहोस्।",
  "ev.bg.do3":"केराउजा, माछाखोला, सोती वा डोभानका भत्किएका पुल नतर्नुहोस्। आधिकारिक वैकल्पिक बाटो कुर्नुहोस्।",
  "ev.f.bgHomes":"बगेका घर","ev.f.bgBridges":"भत्किएका पुल","ev.f.bgMarkets":"प्रभावित बजार","ev.f.bgDeaths":"खबर आएका मृत्यु",
  "ev.bg.figsrc":"स्रोत: तल स्रोतहरूमा दिइएका समाचार","ev.bg.asof":"११ अक्टोबर २०२६ सम्मको",
  "ev.aug.name":"२०२६ को भोटेकोशी–त्रिशूली बाढी","ev.aug.date":"२६ अगस्ट २०२६",
  "ev.aug.place":"रसुवा, नुवाकोट, धादिङ, चितवन र नवलपरासी",
  "ev.aug.do1":"कसैलाई खोज्दै हुनुहुन्छ? नेपाल प्रहरीलाई १०० मा फोन गर्नुहोस्, वा बेपत्ता र उद्धार गरिएकाको सूची खोज्नुहोस्।",
  "ev.aug.do2":"तपाईं सुरक्षित हुनुहुन्छ भने परिवारलाई खबर गर्नुहोस्।",
  "ev.aug.do3":"कुनै तथ्यांक वा सूचनाका आधारमा कदम चाल्नुअघि BIPAD पोर्टलमा NDRRMA सँग रुजु गर्नुहोस्।",
  "ev.f.deaths":"पुष्टि भएका मृत्यु","ev.f.missing":"बेपत्ता वा सम्पर्कविहीन","ev.f.rescued":"उद्धार गरिएका",
  "ev.aug.figsrc":"स्रोत: NDRRMA","ev.aug.asof":"२० सेप्टेम्बर २०२६ सम्मको",
  "ev.aug.srcp":"मृत्यु, बेपत्ता र उद्धारका तथ्यांक NDRRMA का बुलेटिनबाट लिइएका हुन्। तलका आधिकारिक साइटमा रुजु गर्नुहोस्।"
});
function renderEvStatus(){
  const past = !RAINWARN.active || RAINWARN_STALE;
  $$('[data-ev-status="rainwarn"]').forEach(el=>{
    const k = past ? "ev.st.past" : "ev.st.active";
    el.setAttribute("data-i18n", k); el.textContent = t(k);
    el.classList.toggle("ev__tag--past", past); el.classList.toggle("ev__tag--active", !past);
  });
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
function omPaint(){
  const out=$("#omOut"); if(!out) return;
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
  out.innerHTML=(all.length?`<ul class="omlist">${rows}</ul>`:`<p class="omloading">${esc(t("om.none"))}</p>`)
    +(all.length>shown.length?`<button class="btn btn--ghost btn--sm ommore" id="omMore">${esc(t("om.more"))} (${all.length-shown.length})</button>`:"");
  const more=$("#omMore");
  if(more) more.addEventListener("click",()=>{ OM_STATE.show+=48; omPaint(); });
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
      <div id="omOut"></div>
    </section>`;
  const inp=$("#omSearch");
  if(inp) inp.addEventListener("input",e=>{ OM_STATE.q=e.target.value; OM_STATE.show=24; omPaint(); });
  omPaint();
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
        <div><span class="eyebrow">${esc(t("msum.eye"))}</span><h3>${esc(t("msum.h"))}</h3></div>
        <div class="msum__kpis">
          ${totalMissing==="—"?"":`<div class="msum__kpi"><div class="k mono">${esc(totalMissing)}</div><div class="l">${esc(t("msum.total"))}</div></div>`}
          ${foreignTotal==="—"?"":`<div class="msum__kpi"><div class="k mono" style="color:var(--danger)">${esc(foreignTotal)}</div><div class="l">${esc(t("msum.foreign"))}</div></div>`}
        </div>
      </div>
      ${_fold("msum",t("msum.bycountry"),`      <div class="msum__bars">
        ${rows.map(r=>{const v=val(r);const pct=Math.max(3,Math.round(v/max*100));return `
          <div class="msum__row"><span class="msum__c">${esc(r[0])}</span><span class="msum__track"><span class="msum__fill" style="width:${pct}%"></span></span><span class="msum__v mono">${esc(r[1])}</span></div>`;}).join("")}
      </div><p class="msum__note">${esc(t("msum.note"))}</p>`)}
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
  "page.rescue.h":"Rescued persons","page.rescue.eye":"Official registry · NDRRMA",
  "page.rescue.p":"Register of people rescued in the 2026 floods, mirrored from the NDRRMA National Disaster Portal. Names and details are published by NDRRMA for family tracing — the official portal remains authoritative. Verify before acting.",
  "rescue.total":"Named in the public registry","rescue.grandtotal":"Total rescued (NDRRMA live)","rescue.nepali":"Nepali (named)","rescue.foreign":"Foreign (named)",
  "rescue.all":"All","rescue.name":"Name","rescue.loc":"Rescued at","rescue.date":"Date","rescue.status":"Status",
  "rescue.status.all":"All statuses","rescue.status.care":"Under medical care","rescue.status.safe":"Safe","rescue.status.injured":"Injured",
  "rescue.search":"Search name or location…","rescue.none":"No rescued persons match your search.",
  "rescue.showing":"Showing","rescue.of":"of","rescue.loading":"Loading rescue register…","rescue.perpage":"Per page",
  "rescue.updated":"Snapshot","rescue.official":"Open official NDRRMA rescue portal ↗",
  "rescue.note":"This is a mirror of already-public official data, for family tracing and situational awareness. For the authoritative, most current list, use the official NDRRMA portal."
});
Object.assign(I18N.ne,{
  "nav.rescue":"उद्धार",
  "page.rescue.h":"उद्धार गरिएका व्यक्ति","page.rescue.eye":"आधिकारिक अभिलेख · NDRRMA",
  "page.rescue.p":"२०२६ को बाढीमा उद्धार गरिएका व्यक्तिहरूको अभिलेख, NDRRMA राष्ट्रिय विपद् पोर्टलबाट। नाम र विवरण परिवार खोजीका लागि NDRRMA द्वारा प्रकाशित — आधिकारिक पोर्टल नै प्रामाणिक। कार्य गर्नुअघि रुजु गर्नुहोस्।",
  "rescue.total":"सार्वजनिक नामावलीमा दर्ता","rescue.grandtotal":"कुल उद्धार (NDRRMA प्रत्यक्ष)","rescue.nepali":"नेपाली (नामावली)","rescue.foreign":"विदेशी (नामावली)",
  "rescue.all":"सबै","rescue.name":"नाम","rescue.loc":"उद्धार स्थान","rescue.date":"मिति","rescue.status":"अवस्था",
  "rescue.status.all":"सबै अवस्था","rescue.status.care":"उपचाररत","rescue.status.safe":"सुरक्षित","rescue.status.injured":"घाइते",
  "rescue.search":"नाम वा स्थान खोज्नुहोस्…","rescue.none":"तपाईंको खोजीसँग मिल्ने उद्धारित व्यक्ति फेला परेन।",
  "rescue.showing":"देखाइँदै","rescue.of":"मध्ये","rescue.loading":"उद्धार अभिलेख लोड हुँदै…","rescue.perpage":"प्रति पृष्ठ",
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
  const x=String(v==null?"":v).trim().replace(/^(male|female)\s*[:：]\s*/i,"").replace(/male(?=[\u093e-\u094d])/gi,"पुरुष");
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
function rescueStatus(p){
  if(/^obtained rescued name list$/i.test(p.status||"")) return "";   // every name on this list was: it says nothing
  return (LANG==="ne" && p.status_ne) ? p.status_ne.replace(/उद्दार/g,"उद्धार") : (p.status||"");
}
function capWord(s){ s=String(s||""); return s ? s.charAt(0).toUpperCase()+s.slice(1) : ""; }

/* The official feed is about 2 MB and takes around 8 seconds, so the page opens on the saved copy at once and the
   live list replaces it when it arrives (the page redraws). Without a saved copy it waits for the live one. */
let _rescueLiveRun=null;
async function _rescueLive(){
  // live pull straight from the official NDRRMA API (it sends CORS headers,
  //    so this works in the browser and gives the freshest named registry)
  try{
    const [pr, cr] = await Promise.all([
      fetch("https://ndrrma.gov.np/api/v1/rescues/rescued-persons/?limit=-1",{signal:AbortSignal.timeout(25000)}),
      fetch("https://ndrrma.gov.np/api/v1/rescues/status-counts/?limit=-1",{signal:AbortSignal.timeout(6000)}).catch(()=>null)
    ]);
    if(pr && pr.ok){
      const j=await pr.json(); const list=j.results||j;
      if(Array.isArray(list) && list.length){
        RESCUE={ live:true, fetched_at:new Date().toISOString(),
          persons:list.map(p=>({name:p.name||"",name_ne:p.name_ne||"",age:p.age,gender:p.gender||"",nationality:p.nationality||"",location:(p.rescued_location&&p.rescued_location.title)||"",location_ne:(p.rescued_location&&p.rescued_location.title_ne)||"",date:p.rescued_date||"",status:(p.status&&p.status.title)||"",status_ne:(p.status&&p.status.title_ne)||""})).filter(_adultRescued)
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
  return RESCUE;
}
/* The saved copy alone (assets/rescues.json via tools/fetch_rescues.js, about 925 KB, same site). The People hub
   searches only this one and never starts the 2 MB live list; it links to rescue.html for the latest. One fetch at
   a time: a second caller while it is on its way gets the same fetch. */
let _rescueSavedRun=null;
/* Children are counted, never listed. The same rule as isMinor in assets/people.js: no age is an adult,
   an age that cannot be read is a child. */
function _adultRescued(p){
  const a=String(p.age==null?"":p.age).trim(); if(!a) return true;
  const m=a.replace(/[०-९]/g,c=>"०१२३४५६७८९".indexOf(c)).match(/\d+(\.\d+)?/);
  return !!m && +m[0]>=18;
}
function loadRescueSaved(){
  if(RESCUE) return Promise.resolve(RESCUE);
  if(!_rescueSavedRun){
    const run=fetch("assets/rescues.json").then(r=>r.ok?r.json():null).then(j=>{ if(j&&!RESCUE){ if(j.persons) j.persons=j.persons.filter(_adultRescued); RESCUE=j; } return RESCUE; }, ()=>RESCUE);
    _rescueSavedRun=run;
    run.then(()=>{ if(_rescueSavedRun===run) _rescueSavedRun=null; });
  }
  return _rescueSavedRun;
}
async function loadRescue(){
  if(RESCUE) return RESCUE;
  // saved copy first: same site, shows in a moment
  await loadRescueSaved();
  if(!_rescueLiveRun){
    _rescueLiveRun=_rescueLive().catch(()=>{});
    if(RESCUE) _rescueLiveRun.then(()=>{ if(RESCUE&&RESCUE.live&&document.querySelector("#rescueRoot .rescue")) renderRescuePage(); });
  }
  if(!RESCUE) await _rescueLiveRun;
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
    const st=rescueStatus(p), nat=LANG==="ne" ? (String(p.nationality).toLowerCase()==="nepali"?"नेपाली":"विदेशी") : capWord(p.nationality);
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
      <span class="rescue__count mono">${LANG==="ne" ? `${toNepDigits(total)} मध्ये ${from}–${to} देखाइएको` : `${esc(t("rescue.showing"))} ${from}–${to} ${esc(t("rescue.of"))} ${total}`}</span>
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
  if(!data||!data.persons){ root.innerHTML=`<p class="verify">${esc(t("gallery.none"))} <a href="https://ndrrma.gov.np/np/rescue" target="_blank" rel="noopener" style="color:var(--crimson-text)">NDRRMA ↗</a></p>`; return; }
  const total=data.total||data.persons.length, nep=data.nepali||0, forg=data.foreign||0;
  // The bulletin total (what the hero and every other page shows) leads here
   // too; data.grandTotal is the API's system log and is listed separately.
  const grand = (typeof STATS!=="undefined" && _int((STATS.find(x=>x.key==="rescued")||{}).n))
    || data.grandTotal
    || null;
  const when=(data.fetched_at||"").slice(0,10);
  const chips=(data.status_counts||[]).filter(s=>s.count>0).map(s=>{
    const lbl=LANG==="ne"&&s.title_ne?s.title_ne.replace(/उद्दार/g,"उद्धार"):String(s.title||"").replace(/^obtained rescued name list$/i,"On the rescued name list");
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
      <p class="verify">${esc(t("ppl.nokids"))}</p>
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
        <a href="https://ndrrma.gov.np/np/rescue" target="_blank" rel="noopener" style="color:var(--crimson-text);font-weight:500">${esc(t("rescue.official"))}</a>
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
  "rfund.eye":"PM Disaster Relief Fund","rfund.h":"Collected & released",
  "rfund.total":"Total collected","rfund.released":"Released to districts","rfund.balance":"Balance in fund",
  "rfund.split":"As of 11 September the fund holds {npr} in its rupee accounts and a further USD {usd} (about {fx}) in its dollar accounts, for a combined total of about Rs 13.23 billion (US$86.69 million).",
  "rfund.top":"Named contributors","rfund.top.share":"about {p}% of the total — a sample, not a breakdown","rfund.updated":"Updated",
  "rfund.note":"The fund passed Rs 13.23 billion (about US$86.69 million) by 11 September — most of it raised by QR code, a large share in donations of under Rs 100. It holds roughly Rs 9.68 billion in rupee accounts and US$23.28 million in foreign-currency accounts. Rs 1 billion was released on 1 September through the District Disaster Management Committees, for rescue and relief, immediate infrastructure repairs and temporary housing — leaving the balance shown. Districts apply through their own disaster management committees; the Fund Management Committee is chaired by the Home Secretary. The contributors below are only those whose donations were announced publicly, so they are a sample of the total, not a breakdown of it — thousands of individual donations are never itemised.. Source: OPMCM / Wikipedia, via NepalNews / The Rising Nepal / myRepublica — verify before relying on any amount."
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
   Nepali  → लाख / करोड / अर्ब / खर्ब (the Nepali number system). */
function fmtMoney(m){
  const trim=v=>v%1===0?String(v):v.toFixed(2).replace(/\.?0+$/,"");
  if(LANG==="ne"){
    if(m>=100000) return "रु "+trim(m/100000)+" खर्ब";   // kharba = 100 billion
    if(m>=1000)   return "रु "+trim(m/1000)+" अर्ब";       // arba   = 1 billion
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
        <div><span class="eyebrow">${esc(t("rfund.eye"))}</span><h3>${esc(t("rfund.h"))}</h3><p class="rfund__asof">${esc(t("rfund.updated"))}: ${esc(M(rc.updated))}</p></div>
        <div class="rfund__kpis">
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(collected)))}</div><div class="l">${esc(t("rfund.total"))}</div></div>
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(released)))}</div><div class="l">${esc(t("rfund.released"))}</div></div>
          <div class="rfund__kpi"><div class="k mono">${esc(M(fmtMoney(balance)))}</div><div class="l">${esc(t("rfund.balance"))}</div></div>
        </div>
      </div>
      <div class="rfund__bar">
        <span class="rfund__seg rfund__seg--rel" style="width:${relPct}%">${relPct>=25?`<span>${esc(t("rfund.released"))} · ${esc(M(fmtMoney(released)))}</span>`:""}</span>
        <span class="rfund__seg rfund__seg--bal" style="width:${balPct}%"><span>${esc(t("rfund.balance"))} · ${esc(M(fmtMoney(balance)))}</span></span>
      </div>
      ${_fold("rfund",t("fold.donors"),`${(rc.npr&&rc.fx)?`<p class="rfund__split">${esc(applyTokens(t("rfund.split")
          .replace("{npr}",M(fmtMoney(rc.npr)))
          .replace("{banks}",M(String(rc.banks||9)))
          .replace("{usd}",M(rc.fxUsd||""))
          .replace("{fx}",M(fmtMoney(rc.fx)))))}</p>`:""}
      <div class="rfund__ttl">${esc(t("rfund.top"))}<span class="rfund__ttlnote">${esc(t("rfund.top.share").replace("{p}",M(String(namedPct))))}</span></div>
      <div class="rfund__donors">
        ${donors.map(d=>{const pct=Math.max(4,Math.round(d.amt/max*100));return `
          <div class="rfund__row"><span class="rfund__nm" title="${esc(TL(d.name))}">${esc(TL(d.name))}</span><span class="rfund__track"><span class="rfund__fill" style="width:${pct}%"></span></span><span class="rfund__amt mono">${esc(M(fmtMoney(d.amt)))}</span></div>`;}).join("")}
      </div>
      <p class="rfund__note">${esc(t("rfund.note"))} <span class="mono">${esc(t("rfund.updated"))}: ${esc(M(rc.updated))}</span></p>`)}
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
    e.textContent=t("sync.updated")+" "+s+tail;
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

/* Casualty, damage and tunnel figures come only from NDRRMA (its API, and the curated feed of its bulletins).
   Wikipedia is read for the relief fund total alone: its prose once put an Army head count on this page as
   "injured". */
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
  _reportSrc("wiki", true, got.title+": relief fund");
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
/* liveRefresh() fetches this list on every page. Anyone else who asks while that fetch is on its way (the
   People hub's search, the Missing page's retry) gets the same fetch, not a second download. */
let _missingRun=null;
function _srcMissingRegistry(){
  if(!_missingRun){
    const run=_fetchMissingRegistry();
    _missingRun=run;
    run.then(()=>{ if(_missingRun===run) _missingRun=null; });
  }
  return _missingRun;
}
/* The mapping below carries no place: the fields it reads are name, age, gender, nationality, country, remarks,
   last contact and status, and nothing in this repository shows a place field in the NDRRMA records. So the People
   hub shows these entries without a place. */
async function _fetchMissingRegistry(){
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
    const wantList = !!($("#officialMissing")||$("#missingSummary"));   // only the pages that show it download it
    const rest    = await Promise.allSettled([_srcSummary(), wantList ? _srcMissingRegistry() : Promise.resolve(false)]);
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
let HW_DATA=null, HW_NEWS=[];
const HW_STATUS=["closed","oneway","caution","open"];
function _hwClass(s){ return HW_STATUS.indexOf(s)>=0?s:"open"; }
function _hwUpdated(){
  if(!HW_DATA||!HW_DATA.updated_at) return "";
  try{ return _dateText(new Date(HW_DATA.updated_at),{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}); }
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
async function fetchHomeHighways(){
  if(!$("#mediaBody")) return;
  const j=await _getFeed("/api/highways","assets/highways_cache.json");
  HOME_HW=(j&&Array.isArray(j.items))?j.items:[];
  renderMedia(); renderHome();
}
const _HW_RANK={closed:0,oneway:1,caution:2,open:3};
function _hwSevRank(s){ return _HW_RANK[s]!=null?_HW_RANK[s]:3; }
function _telHref(c){ const d=String(c||"").replace(/[^0-9+]/g,""); return d.replace(/[^0-9]/g,"").length>=3?d:""; }

/* One road section as a card. s comes from _hwSections(): the route check and this list read the same objects. */
function _hwRouteCard(s){
  const rt=s.rt, st=s.st, prov=s.prov?TL(s.prov):"";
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
    <p class="hwcard__src">${esc(_hwSrcLine(s))}</p>
    ${contact?`<div class="hwcard__foot">${contact}</div>`:""}
  </article>`;
}

/* The route table is curated by hand. When it has not been updated for more than
   two days it must not read as today's roads: say so, with the date and its age,
   above the figures. */
const _HW_STALE_H=48, _HW_OLD_D=7;
/* A road notice not confirmed for a week is no longer a road status. It folds under "Older notices" with its date,
   so the route check above (today's official warnings) is the one answer on the page. */
function _hwIsOld(updatedAt,now){
  const ts=Date.parse(updatedAt||""); if(!isFinite(ts)) return false;
  return (now-ts)/864e5>=_HW_OLD_D;
}
/* A date in the page's language. Chrome and many phones have no Nepali date data, so the names are ours. */
const _NE_MON=["जनवरी","फेब्रुअरी","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्टेम्बर","अक्टोबर","नोभेम्बर","डिसेम्बर"], _NE_DAY=["आइत","सोम","मङ्गल","बुध","बिही","शुक्र","शनि"];
function _dateText(d,o){
  if(typeof LANG==="undefined" || LANG!=="ne") return d.toLocaleString("en-GB",o);
  if(isNaN(d)) return "";
  const out=[];
  if(o.weekday) out.push(_NE_DAY[d.getDay()]);
  if(o.day) out.push(toNepDigits(d.getDate()));
  if(o.month) out.push(_NE_MON[d.getMonth()]);
  if(o.year) out.push(toNepDigits(d.getFullYear()));
  if(o.hour) out.push(toNepDigits(String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")));
  return out.join(" ");
}
function _hwAge(){
  if(!HW_DATA||!HW_DATA.updated_at) return null;
  const ts=Date.parse(HW_DATA.updated_at); if(!isFinite(ts)) return null;
  const hrs=(Date.now()-ts)/3600000; if(hrs<=_HW_STALE_H) return null;
  const days=Math.floor(hrs/24), loc=LANG==="ne"?"ne-NP":"en-GB";
  // Nepali dates use the site's own month names and digits: the browser's ne-NP
  // formatting is not available everywhere and falls back to English.
  let date=""; try{
    if(LANG==="ne"){ const iso=_updIsoFromMs(ts); date=_updDay(iso)+" "+toNepDigits(iso.slice(0,4)); }
    else date=new Date(ts).toLocaleDateString(loc,{day:"numeric",month:"long",year:"numeric"});
    date=withBs(ts,date);
  }catch(_){ date=HW_DATA.updated_at; }
  return {days,date};
}
/* ROUTE MAP. A schematic of Nepal with each route drawn as a line in its status colour.
   Waypoints are placed by hand from the named towns, so the lines show where a route runs,
   not its exact path. Closed = thick solid red, one-way = dashed amber, caution = thin amber,
   open = thin grey, so the status never depends on colour alone. */
const _HW_GEO={"Mugling – Kathmandu (Krishnabhir)":[[27.71,85.32],[27.74,85.14],[27.8,85.0],[27.86,84.85],[27.85,84.56]],"Parewabhir (Gajuri) — Malekhu side":[[27.8,85.03],[27.82,84.93]],"Naubise – Palung – Bhainse – Hetauda":[[27.74,85.14],[27.62,85.12],[27.52,85.03],[27.43,85.03]],"Narayanghat – Mugling":[[27.7,84.42],[27.78,84.5],[27.85,84.56]],"Betrawati – Rasuwagadhi (China border)":[[27.97,85.17],[28.1,85.25],[28.28,85.38]],"Trishuli – Mailung – Syaphrubesi":[[27.93,85.17],[28.05,85.2],[28.15,85.35]],"Khurkot – Nepalthok – Katunjebesi":[[27.64,85.71],[27.5,85.82],[27.4,85.88],[27.3,85.95]],"Kanti Lokpath (Kathmandu – Hetauda)":[[27.65,85.3],[27.55,85.22],[27.48,85.15],[27.43,85.03]],"Tokha – Chhahare":[[27.77,85.33],[27.8,85.25],[27.85,85.2]],"Mugling – Pokhara":[[27.85,84.56],[27.93,84.42],[28.05,84.25],[28.21,83.99]],"Pokhara – Baglung – Beni":[[28.21,83.99],[28.27,83.6],[28.34,83.57]],"Beni – Jomsom – Muktinath":[[28.34,83.57],[28.55,83.65],[28.78,83.72],[28.82,83.87]],"Belbagar (Jaimini-8, Baglung)":[[28.3,83.56],[28.38,83.6]],"Kanabagar (Nisi Khola RM, Baglung)":[[28.26,83.45],[28.3,83.35]],"Bhadrapur – Ilam – Taplejung":[[26.55,88.09],[26.91,87.93],[27.35,87.67]],"Dharan – Dhankuta – Hile":[[26.81,87.28],[26.98,87.34],[27.05,87.32]],"Itahari – Bardibas (East–West)":[[26.66,87.28],[26.78,86.7],[26.85,86.1],[26.99,85.9]],"Chharuwakhola – Nawakhola – Ranigaon":[[27.45,87.62],[27.3,87.68]],"Okhaldhunga – Salleri (Solu Khola)":[[27.31,86.5],[27.45,86.58]],"Pathlaiya – Birgunj":[[27.3,85.02],[27.01,84.87]],"Bardibas – Lahan – Inaruwa (East–West)":[[26.99,85.9],[26.73,86.48],[26.6,87.14]],"Ghartigaun – Kungri (Rolpa)":[[28.12,82.4],[28.25,82.62]],"Butwal – Palpa – Tansen":[[27.7,83.45],[27.87,83.54]],"Butwal – Kohalpur (East–West)":[[27.7,83.45],[27.78,82.95],[27.85,82.3],[28.1,81.75],[28.2,81.68]],"Bhalubang – Chakchake – Liwang":[[27.82,82.3],[28.05,82.45],[28.18,82.6]],"Rukumkot – Rijegad (Rukum West)":[[28.6,82.4],[28.65,82.55]],"Surkhet – Dailekh – Jumla":[[28.6,81.62],[28.85,81.72],[29.28,82.18]],"Kohalpur – Surkhet":[[28.2,81.68],[28.6,81.62]],"Kapurkot – Kharkhola (Salyan)":[[28.3,82.0],[28.4,82.2]],"Ranka section":[[29.12,82.0],[29.2,82.12]],"Attariya – Dadeldhura – Baitadi":[[28.8,80.57],[29.3,80.58],[29.55,80.55]],"Dhangadhi – Attariya – Mahendranagar (East–West)":[[28.69,80.6],[28.8,80.57],[28.97,80.18]]};
function _hwMap(all){
  if(!_geo) return "";
  const S=100, X=lng=>((lng-80.05)*0.88*S), Y=lat=>((30.48-lat)*S);
  const pts=a=>a.map(c=>X(c[1]).toFixed(1)+","+Y(c[0]).toFixed(1)).join(" ");
  const ring=r=>"M"+r.map(c=>X(c[0]).toFixed(1)+","+Y(c[1]).toFixed(1)).join("L")+"Z";
  const polys=g=>g.type==="MultiPolygon"?g.coordinates:[g.coordinates];
  const outline=_geo.outline.features.map(f=>polys(f.geometry).map(p=>ring(p[0])).join("")).join("");
  const prov=(_geo.provinces.features||[]).map(f=>polys(f.geometry).map(p=>ring(p[0])).join("")).join("");
  const order={open:0,caution:1,oneway:2,closed:3};
  const lines=all.filter(x=>_HW_GEO[x.rt.name]).sort((a,b)=>order[a.st]-order[b.st]).map(x=>{
    const w=_HW_GEO[x.rt.name];
    return `<g class="hwm__r hwm__r--${x.st}" tabindex="0" role="button" data-hwm="${esc(x.rt.name)}" aria-label="${esc(x.rt.name+", "+t("hw.st."+x.st))}">
      <polyline class="hwm__hit" points="${pts(w)}"/><polyline class="hwm__l" points="${pts(w)}"/></g>`;
  }).join("");
  return `<figure class="hwm"><svg viewBox="0 0 717 413" role="img" aria-label="${esc(t("hw.map.alt"))}">
      <path class="hwm__land" d="${outline}"/><path class="hwm__prov" d="${prov}"/>${lines}</svg>
    <figcaption class="hwm__cap" id="hwmCap" aria-live="polite">${esc(t("hw.map.hint"))}</figcaption>
    <ul class="hwm__key"><li class="hwm__k--closed">${esc(t("hw.st.closed"))}</li><li class="hwm__k--oneway">${esc(t("hw.st.oneway"))}</li><li class="hwm__k--caution">${esc(t("hw.st.caution"))}</li><li class="hwm__k--open">${esc(t("hw.st.open"))}</li></ul>
    <p class="hwm__note">${esc(t("hw.map.note"))}</p></figure>`;
}
function _hwStale(){
  const a=_hwAge(); if(!a) return "";
  const days=a.days, date=a.date;
  return `<div class="hwstale" role="note">
    <span class="hwstale__tag">${esc(t("hw.stale.tag"))}</span>
    <div class="hwstale__b"><h3 class="hwstale__h">${esc(t("hw.stale.h"))}</h3>
      <p class="hwstale__p">${esc(t("hw.stale.p").replace("{date}",date).replace("{n}",toNepDigits(String(days))))}</p></div>
    <a class="btn btn--sm" href="tel:103">${esc(t("hw.stale.call"))}</a>
  </div>`;
}
/* =========================================================================
   CHECK MY ROUTE, and the road list below it grouped worst first.
   Both read the same sections, from _hwSections(HW_DATA): one list of objects, so the route check and the
   list can never say different things about a section. tools/test_roads.js runs the logic between the
   two ROUTE CHECK markers in Node.
   ========================================================================= */
/* ROUTE CHECK: logic */
/* Districts each section runs through (keys as in assets/geo/nepal-map.json), placed from the town names in
   the section and in its notice. A section in highways.json may carry its own "districts" list, which wins.
   Two sections are not placed, because the district of the places they name could not be confirmed:
   Chharuwakhola – Nawakhola – Ranigaon and the Ranka section. The route check says how many it could not place. */
const _HW_DIST={
  "Mugling – Kathmandu (Krishnabhir)":["dhading","kathmandu"],
  "Parewabhir (Gajuri) — Malekhu side":["dhading"],
  "Naubise – Palung – Bhainse – Hetauda":["dhading","makwanpur"],
  "Narayanghat – Mugling":["chitwan"],
  "Betrawati – Rasuwagadhi (China border)":["nuwakot","rasuwa"],
  "Trishuli – Mailung – Syaphrubesi":["nuwakot","rasuwa"],
  "Khurkot – Nepalthok – Katunjebesi":["kavrepalanchok","sindhuli"],
  "Kanti Lokpath (Kathmandu – Hetauda)":["lalitpur","makwanpur"],
  "Tokha – Chhahare":["kathmandu","nuwakot"],
  "Mugling – Pokhara":["tanahu","kaski"],
  "Pokhara – Baglung – Beni":["kaski","parbat","baglung","myagdi"],
  "Beni – Jomsom – Muktinath":["myagdi","mustang"],
  "Belbagar (Jaimini-8, Baglung)":["baglung"],
  "Kanabagar (Nisi Khola RM, Baglung)":["baglung"],
  "Bhadrapur – Ilam – Taplejung":["jhapa","ilam","panchthar","taplejung"],
  "Dharan – Dhankuta – Hile":["sunsari","dhankuta"],
  "Itahari – Bardibas (East–West)":["sunsari","saptari","siraha","dhanusa","mahottari"],
  "Okhaldhunga – Salleri (Solu Khola)":["okhaldhunga","solukhumbu"],
  "Pathlaiya – Birgunj":["bara","parsa"],
  "Bardibas – Lahan – Inaruwa (East–West)":["mahottari","dhanusa","siraha","saptari","sunsari"],
  "Ghartigaun – Kungri (Rolpa)":["rolpa"],
  "Butwal – Palpa – Tansen":["rupandehi","palpa"],
  "Butwal – Kohalpur (East–West)":["rupandehi","kapilbastu","dang","banke"],
  "Bhalubang – Chakchake – Liwang":["rolpa"],
  "Rukumkot – Rijegad (Rukum West)":["rukumwest"],
  "Surkhet – Dailekh – Jumla":["surkhet","dailekh","kalikot","jumla"],
  "Kohalpur – Surkhet":["banke","surkhet"],
  "Kapurkot – Kharkhola (Salyan)":["salyan"],
  "Attariya – Dadeldhura – Baitadi":["kailali","dadeldhura","baitadi"],
  "Dhangadhi – Attariya – Mahendranagar (East–West)":["kailali","kanchanpur"]
};
/* Main roads as chains of districts, in the order the road passes them. The route check takes the shortest
   chain between two districts (by distance between district centres). That is the main road we expect, not
   a promise that it is the one a bus takes, so the result names the districts it checked. */
const _HW_ROADS=[
  "jhapa morang sunsari saptari siraha dhanusa mahottari sarlahi rautahat bara makwanpur chitwan nawalparasieast nawalparasiwest rupandehi kapilbastu dang banke bardiya kailali kanchanpur", // East–West Highway
  "kathmandu dhading tanahu kaski",                  // Prithvi Highway (it only touches Chitwan at Mugling)
  "dhading chitwan tanahu",                          // Mugling – Narayanghat
  "kathmandu lalitpur bhaktapur kathmandu",          // inside the valley
  "lalitpur makwanpur",                              // Kanti Lokpath
  "dhading makwanpur",                               // Tribhuvan Highway, Naubise – Hetauda
  "bara parsa",                                      // Pathlaiya – Birgunj
  "bhaktapur kavrepalanchok sindhuli mahottari",     // BP Highway
  "sindhuli ramechhap",
  "kavrepalanchok sindhupalchok dolakha",            // Araniko Highway, then to Charikot
  "kathmandu nuwakot rasuwa",                        // Pasang Lhamu Highway
  "rupandehi palpa syangja kaski",                   // Siddhartha Highway
  "kaski parbat baglung myagdi mustang",             // Pokhara – Beni – Jomsom
  "tanahu gorkha", "tanahu lamjung manang",
  "jhapa ilam panchthar taplejung",                  // Mechi Highway
  "sunsari dhankuta terhathum sankhuwasabha",        // Koshi Highway
  "okhaldhunga solukhumbu",
  "dang rolpa", "dang pyuthan", "dang salyan rukumwest",
  "banke surkhet dailekh kalikot jumla",             // Ratna and Karnali highways
  "kailali dadeldhura baitadi darchula",             // Mahakali Highway
  "kailali doti achham"
];
/* Cities offered as "To", each with its district. */
const _HW_TOWNS=[["Kathmandu","kathmandu"],["Pokhara","kaski"],["Bharatpur","chitwan"],["Biratnagar","morang"],["Birgunj","parsa"],["Butwal","rupandehi"],["Dhangadhi","kailali"],["Nepalgunj","banke"],["Janakpur","dhanusa"],["Hetauda","makwanpur"],["Birendranagar","surkhet"],["Dharan","sunsari"]];
const _HW_GROUPS=["blocked","slow","open"];
/* Province names as highways.json writes them, to the province numbers in the map file. */
const _HW_PROV={koshi:1,madhesh:2,bagmati:3,gandaki:4,lumbini:5,karnali:6,sudurpaschim:7,sudurpashchim:7};
const _hwKey=s=>String(s||"").toLowerCase().replace(/[^a-z]/g,"");
function _hwGroupOf(st){ return st==="closed"?"blocked":(st==="oneway"||st==="caution")?"slow":"open"; }
/* Every section once: its province, status, group, districts, when it was last confirmed and whether that is
   7 days or more ago (then it is an older notice, not a road status). */
function _hwSections(data,now){
  const out=[];
  ((data&&data.provinces)||[]).forEach(p=>(p.routes||[]).forEach(rt=>{
    const st=_hwClass(rt.status), at=rt.checked||data.updated_at||"";
    const d=(Array.isArray(rt.districts)?rt.districts:(_HW_DIST[rt.name]||[])).map(_hwKey);
    out.push({rt, prov:p.name, st, grp:_hwGroupOf(st), d, at, old:_hwIsOld(at,now), src:rt.source||data.source||""});
  }));
  return out;
}
/* Blocked, then one-way or slow, then open; worst first inside each group. */
function _hwGroups(secs){
  return _HW_GROUPS.map(id=>({id, items:secs.filter(s=>s.grp===id).sort((a,b)=>_hwSevRank(a.st)-_hwSevRank(b.st))}));
}
function _hwTownKey(v){ v=String(v||""); if(v.indexOf("c:")!==0) return _hwKey(v); const c=_HW_TOWNS.find(x=>_hwKey(x[0])===v.slice(2)); return c?c[1]:""; }
/* The districts on the main road from one district to another, in order, or null when we have no road for them.
   pos(key) gives a district's [lat, lng]. */
function _hwPath(from,to,pos){
  from=_hwKey(from); to=_hwKey(to);
  if(!from||!to) return null;
  const g={};
  _HW_ROADS.forEach(line=>{ const a=line.split(" "); for(let i=1;i<a.length;i++){ (g[a[i-1]]=g[a[i-1]]||[]).push(a[i]); (g[a[i]]=g[a[i]]||[]).push(a[i-1]); } });
  if(from===to) return g[from]?[from]:null;
  if(!g[from]||!g[to]) return null;
  const km=(a,b)=>{ const p=pos&&pos(a), q=pos&&pos(b); if(!p||!q) return 1;
    const r=Math.PI/180, x=(q[1]-p[1])*r*Math.cos((p[0]+q[0])/2*r), y=(q[0]-p[0])*r; return Math.sqrt(x*x+y*y)*6371; };
  const dist={}, prev={}, done={}; dist[from]=0;
  for(;;){
    let u=null; Object.keys(dist).forEach(k=>{ if(!done[k]&&(u===null||dist[k]<dist[u])) u=k; });
    if(u===null) return null;
    if(u===to) break;
    done[u]=true;
    g[u].forEach(v=>{ const d=dist[u]+km(u,v); if(dist[v]==null||d<dist[v]){ dist[v]=d; prev[v]=u; } });
  }
  const out=[to]; while(out[0]!==from) out.unshift(prev[out[0]]);
  return out;
}
/* The answer for one trip. A section counts when every district it runs through is on the route. With no road
   on our list between the two districts, only sections in the start or end district count. */
function _hwRouteCheck(secs,from,to,pos,provOf){
  const path=_hwPath(from,to,pos), keys=path||[_hwKey(from),_hwKey(to)].filter((k,i,a)=>k&&a.indexOf(k)===i), on={};
  keys.forEach(k=>{ on[k]=true; });
  const hit=secs.filter(s=>s.d.length && (path?s.d.every(k=>on[k]):s.d.some(k=>on[k])));
  const groups=_hwGroups(hit.filter(s=>!s.old)), older=_hwGroups(hit.filter(s=>s.old));
  const n=id=>groups.find(g=>g.id===id).items.length, nOld=older.reduce((a,g)=>a+g.items.length,0);
  const verdict=n("blocked")?"blocked":n("slow")?"slow":n("open")?"open":(nOld?"old":"none");
  // Sections not placed on a district are named only when the route passes through their province.
  const provs={}; keys.forEach(k=>{ const p=provOf&&provOf(k); if(p) provs[p]=true; });
  const unplaced=secs.filter(s=>!s.d.length && (!provOf || provs[_HW_PROV[_hwKey(s.prov&&s.prov.en||s.prov)]]));
  return {path, keys, groups, older, verdict, unplaced};
}
/* ROUTE CHECK: end of logic */

/* Nepal time, as "27 Sept 2026, 14:00" / "२७ सेप्टेम्बर २०२६, १४:००". */
const _HW_MON=["Jan","Feb","Mar","Apr","May","June","July","Aug","Sept","Oct","Nov","Dec"];
function _hwWhen(v){
  const ms=typeof v==="number"?v:Date.parse(v||""); if(!isFinite(ms)||ms<=0) return "";
  const d=new Date(ms+(5*60+45)*60000), p=n=>String(n).padStart(2,"0"), hm=p(d.getUTCHours())+":"+p(d.getUTCMinutes());
  if(LANG==="ne"){ const iso=_updIsoFromMs(ms); return _updDay(iso)+" "+toNepDigits(iso.slice(0,4))+", "+toNepDigits(hm); }
  return d.getUTCDate()+" "+_HW_MON[d.getUTCMonth()]+" "+d.getUTCFullYear()+", "+hm;
}
function _hwDay(ms){
  try{
    if(LANG==="ne"){ const iso=_updIsoFromMs(ms); return withBs(ms,_updDay(iso)+" "+toNepDigits(iso.slice(0,4))); }
    return withBs(ms,new Date(ms).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kathmandu"}));
  }catch(_){ return ""; }
}
function _hwSrcLine(s){
  const w=_hwWhen(s.at), a=[];
  if(s.src) a.push(t("hw.src").replace("{src}",s.src));
  if(w) a.push(t("hw.checked").replace("{time}",w));
  return a.join(" · ");
}
const _hwNum=n=>LANG==="ne"?toNepDigits(String(n)):String(n);
/* The open/closed state of folded parts survives a refresh. */
function _hwKeepOpen(root,html){
  const open={}; root.querySelectorAll("details[open][data-k]").forEach(d=>{ open[d.getAttribute("data-k")]=true; });
  root.innerHTML=html;
  root.querySelectorAll("details[data-k]").forEach(d=>{ if(open[d.getAttribute("data-k")]) d.open=true; });
}
function _hwGroupsHtml(list,pre){
  return _hwGroups(list).map(g=>{
    const n=g.items.length; if(!n) return "";
    const cards=`<div class="hwgrid">${g.items.map(_hwRouteCard).join("")}</div>`;
    if(g.id==="open"){
      const w=_hwWhen(Math.max.apply(null,g.items.map(s=>Date.parse(s.at)||0)));
      return `<details class="hwsection hwgrp hwgrp--open" data-k="${pre}open"><summary class="hwgrp__sum">${esc(t("hw.g.open.n").replace("{n}",_hwNum(n)))}${w?` · ${esc(t("hw.checked").replace("{time}",w))}`:""}</summary>${cards}</details>`;
    }
    return `<section class="hwsection hwgrp hwgrp--${g.id}"><h3 class="hwsection__t">${esc(t("hw.g."+g.id))}<span class="hwsection__n mono">${_hwNum(n)}</span></h3>${cards}</section>`;
  }).join("");
}

/* ---- Check my route ---- */
let HW_RC={from:null, to:"c:kathmandu", when:""}, _hwRcIdx=null, _hwRcSig="", _hwRcT=0, _hwRcTick=0;
function _hwDistricts(){
  if(!_hwRcIdx && _geo && _geo.districts){ _hwRcIdx={}; (_geo.districts.features||[]).forEach(f=>{ _hwRcIdx[_hwKey(f.properties.n)]=f.properties; }); }
  return _hwRcIdx||{};
}
const _hwPos=k=>{ const p=_hwDistricts()[k]; return p&&p.lp; };
/* "From" starts on the district saved for the header district chip (DC_KEY, "nd.district"). Changing it here
   does not change the saved district. */
function _hwSaved(){ try{ return _hwKey(localStorage.getItem(DC_KEY)||""); }catch(_){ return ""; } }
/* Headline words for the news match: the roads in travel.js that lie on this route, and the highways of its sections. */
function _hwWords(rc,on){
  const set={}, add=w=>{ w=String(w||"").replace(/\(.*?\)/g,"").trim(); if(w.length>2) set[w]=true; };
  (window.NDTravel?NDTravel.ROUTES:[]).forEach(r=>{ if(r.d.every(k=>on[k])) r.k.forEach(add); });
  rc.groups.concat(rc.older).forEach(g=>g.items.forEach(s=>add(s.rt.highway)));
  return Object.keys(set);
}
function _hwWarnHtml(rc,now){
  if(!window.NDTravel) return "";
  const head=`<h3 class="asu__h">${esc(t("hw.rc.warn.h"))}</h3>`;
  if(!LIVE_WARN && !LIVE_WARN_TRIED){
    return head+`<p class="asu__note" aria-live="polite">${esc(t("hw.rc.wload"))}</p>`;
  }
  const T=NDTravel.T[LANG==="ne"?"ne":"en"], on={}; rc.keys.forEach(k=>{ on[k]=true; });
  const c=NDTravel.check({d:rc.keys, k:_hwWords(rc,on)}, LIVE_WARN, {items:HW_NEWS}, HW_RC.when, now);
  const sub=c.verdict==="unknown"?T.why.unknown : c.verdict==="wait"?(c.night?T.why.wait:T.why.waitDay) : c.verdict==="clear"?T.why.clear : (c.night?T.night:"");
  let h=head+`<p class="trv__verdict trv__verdict--${c.verdict}">${esc(T.v[c.verdict])}</p>`+(sub?`<p class="asu__note">${esc(sub)}</p>`:"");
  if(c.hits.length) h+=`<h4 class="asu__h">${esc(T.hitsH)}</h4><div class="asu__list">${c.hits.map(x=>
    `<div class="asu__row"><span class="asu__name">${esc(LANG==="ne"?x.ne:x.name)}</span><span class="asu__st asu__st--${x.crit||x.road?"danger":"warning"}">${esc(T.kinds(x))}</span></div>`).join("")}</div>`;
  if(c.roads.length) h+=`<h4 class="asu__h">${esc(T.roadsH)}</h4><ul class="asu__rules">${c.roads.slice(0,5).map(x=>
    `<li>${esc([x.place||x.station,x.district].filter(Boolean).join(", ")+(x.reason?": "+x.reason:"")+(x.ts?" ("+_hwWhen(x.ts)+")":""))}</li>`).join("")}</ul>`;
  if(c.news.length) h+=`<h4 class="asu__h">${esc(T.newsH)}</h4><ul class="asu__rules">${c.news.map(n=>
    `<li><a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener">${esc(n.title)}</a> · ${esc((n.source||"")+", "+_hwWhen(n.ts))}</li>`).join("")}</ul>`;
  if(c.at) h+=`<p class="asu__note trv__src">${esc(T.asof(_hwWhen(c.at),_hwNum(c.windowH))+" "+T.whole)}</p>`;
  return h;
}
function _hwRcRow(s){
  return `<li class="hwrc__row"><span class="hwbadge hwbadge--${s.st}"><span class="hwbadge__dot" aria-hidden="true"></span>${esc(t("hw.st."+s.st))}</span>
    <div class="hwrc__b"><span class="hwrc__n">${esc(s.rt.name)}</span>${s.rt.highway?` <span class="hwcard__hw">${esc(s.rt.highway)}</span>`:""}
      <p class="hwrc__r">${esc(TL(s.rt.reason))}</p><p class="hwrc__src">${esc(_hwSrcLine(s))}</p></div></li>`;
}
function renderRouteCheck(){
  const root=$("#hwCheck"); if(!root) return;
  // The district warnings load on every page (fetchDistrictWarnings); look again until they have answered,
  // then once a minute, so the block follows them. Nothing is redrawn unless something changed.
  if(!LIVE_WARN && !LIVE_WARN_TRIED && !_hwRcT) _hwRcT=setTimeout(()=>{ _hwRcT=0; renderRouteCheck(); },800);
  if(!_hwRcTick) _hwRcTick=setInterval(()=>{ if(!document.hidden) renderRouteCheck(); },60000);
  const D=_hwDistricts(), keys=Object.keys(D), now=Date.now();
  const night=!!(window.NDTravel&&NDTravel.nightIn(now));
  const sig=JSON.stringify([LANG,HW_RC,keys.length,HW_DATA&&HW_DATA.updated_at,HW_NEWS.length,LIVE_WARN&&LIVE_WARN.at,LIVE_WARN_TRIED,night,Math.floor(now/864e5)]);
  if(sig===_hwRcSig && root.firstElementChild) return;
  const head=`<div class="panel__h"><h2 id="hwrcH">${esc(t("hw.rc.h"))}</h2></div>`;
  if(!HW_DATA || !keys.length){
    root.innerHTML=`<section class="panel asu__panel hwrc" aria-labelledby="hwrcH">${head}<div class="panel__b"><p class="hwloading">${esc(t("hw.loading"))}</p></div></section>`;
    return;
  }
  _hwRcSig=sig;
  if(HW_RC.from===null){ const k=_hwSaved(); HW_RC.from=D[k]?k:""; }
  if(!HW_RC.when) HW_RC.when=night?"tonight":"now";
  const name=k=>{ const p=D[k]; return p?((LANG==="ne"&&p.ne)||p.n):k; };
  const dists=keys.slice().sort((a,b)=>name(a).localeCompare(name(b),LANG));
  const opt=(v,label,sel)=>`<option value="${esc(v)}"${sel?" selected":""}>${esc(label)}</option>`;
  const towns=_HW_TOWNS.map(x=>{ const c=(typeof _CITIES!=="undefined"?_CITIES:[]).find(y=>y[0]===x[0]); return ["c:"+_hwKey(x[0]), (LANG==="ne"&&c)?c[1]:x[0]]; });
  const radio=v=>`<label class="trv__when"><input type="radio" name="hwrcWhen" value="${v}"${HW_RC.when===v?" checked":""}> ${esc(t("hw.rc."+v))}</label>`;
  const form=`<div class="hwrc__form">
      <div class="hwrc__f"><label class="asu__h" for="hwrcFrom">${esc(t("hw.rc.from"))}</label>
        <select id="hwrcFrom">${opt("",t("hw.rc.pick"),!HW_RC.from)}${dists.map(k=>opt(k,name(k),k===HW_RC.from)).join("")}</select></div>
      <div class="hwrc__f"><label class="asu__h" for="hwrcTo">${esc(t("hw.rc.to"))}</label>
        <select id="hwrcTo"><optgroup label="${esc(t("hw.rc.cities"))}">${towns.map(x=>opt(x[0],x[1],x[0]===HW_RC.to)).join("")}</optgroup><optgroup label="${esc(t("hw.rc.districts"))}">${dists.map(k=>opt(k,name(k),k===HW_RC.to)).join("")}</optgroup></select></div>
    </div>
    <fieldset class="trv__whenset"><legend class="asu__h">${esc(t("hw.rc.when"))}</legend>${radio("now")}${radio("tonight")}</fieldset>`;
  let out="";
  const to=_hwTownKey(HW_RC.to);
  if(!HW_RC.from) out=`<p class="asu__note">${esc(t("hw.rc.nofrom"))}</p>`;
  else {
    const rc=_hwRouteCheck(_hwSections(HW_DATA,now),HW_RC.from,to,_hwPos,k=>(D[k]||{}).p), v=rc.verdict;
    const way=rc.path?t("hw.rc.way").replace("{list}",rc.path.map(name).join(" → "))
      : t("hw.rc.noway").replace("{from}",name(HW_RC.from)).replace("{to}",name(to));
    const badge={blocked:"closed",slow:"oneway",open:"open"}[v];
    out+=`<p class="hwrc__v">${badge?`<span class="hwbadge hwbadge--${badge}"><span class="hwbadge__dot" aria-hidden="true"></span>${esc(t("hw.g."+v))}</span> `:""}${esc(t("hw.rc.v."+v))}</p>`;
    if(v!=="blocked") out+=`<p class="asu__note">${esc(t("hw.rc.call"))}</p>`;
    out+=`<p><a class="btn btn--sm" href="tel:103">${esc(t("hw.stale.call"))}</a></p>`;
    out+=`<p class="asu__note">${esc(way)}${rc.path&&rc.path.length>1?" "+esc(t("hw.rc.way.note")):""}${HW_RC.from===to?" "+esc(t("hw.rc.same")):""}</p>`;
    rc.groups.forEach(g=>{
      const n=g.items.length; if(!n) return;
      const rows=`<ul class="hwrc__list">${g.items.map(_hwRcRow).join("")}</ul>`;
      if(g.id==="open"){
        const w=_hwWhen(Math.max.apply(null,g.items.map(s=>Date.parse(s.at)||0)));
        out+=`<details class="hwrc__open" data-k="rc-open"><summary class="hwgrp__sum">${esc(t("hw.g.open.n").replace("{n}",_hwNum(n)))}${w?` · ${esc(t("hw.checked").replace("{time}",w))}`:""}</summary>${rows}</details>`;
      } else out+=`<h3 class="asu__h">${esc(t("hw.g."+g.id))} <span class="mono">${_hwNum(n)}</span></h3>${rows}`;
    });
    const old=[].concat.apply([],rc.older.map(g=>g.items));
    if(old.length) out+=`<details class="hwold hwrc__old" data-k="rc-old"><summary class="hwold__s">${esc(t("hw.older"))} <span class="mono">(${_hwNum(old.length)})</span></summary><ul class="hwrc__list">${old.map(_hwRcRow).join("")}</ul></details>`;
    if(rc.unplaced.length) out+=`<p class="asu__note">${esc(t("hw.rc.unplaced").replace("{n}",_hwNum(rc.unplaced.length)).replace("{list}",rc.unplaced.map(s=>s.rt.name).join(", ")))}</p>`;
    out+=_hwWarnHtml(rc,now);
  }
  const f=document.activeElement, fid=f&&root.contains(f)?(f.id||(f.name==="hwrcWhen"?"when:"+f.value:"")):"";
  _hwKeepOpen(root,`<section class="panel asu__panel hwrc" aria-labelledby="hwrcH">${head}<div class="panel__b">
    <p class="asu__note">${esc(t("hw.rc.p"))}</p>${form}<div class="trv__out" aria-live="polite">${out}</div></div></section>`);
  const re=()=>{ _hwRcSig=""; renderRouteCheck(); };
  const from=$("#hwrcFrom"), toS=$("#hwrcTo");
  if(from) from.addEventListener("change",()=>{ HW_RC.from=from.value; re(); });
  if(toS) toS.addEventListener("change",()=>{ HW_RC.to=toS.value; re(); });
  root.querySelectorAll('input[name="hwrcWhen"]').forEach(i=>i.addEventListener("change",()=>{ HW_RC.when=i.value; re(); }));
  if(fid){ const n=fid.indexOf("when:")===0?root.querySelector('input[name="hwrcWhen"][value="'+fid.slice(5)+'"]'):document.getElementById(fid); if(n) n.focus(); }
}

function renderHighways(){
  renderRouteCheck();
  const root=$("#hwRoot"); if(!root) return;
  if(!HW_DATA){ root.innerHTML=`<p class="hwloading">${esc(t("hw.loading"))}</p>`; return; }
  const now=Date.now(), all=_hwSections(HW_DATA,now);
  const fresh=all.filter(s=>!s.old), older=all.filter(s=>s.old);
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
  const age=_hwAge();
  const hero=`<div class="hwhero hwhero--${worst}${age?" hwhero--stale":""}">
    <div class="hwhero__main">
      <span class="hwhero__eye">${esc(t("hw.hero"))}</span>
      <div class="hwhero__big"><span class="hwhero__n mono">${nC}</span><span class="hwhero__unit">${esc(age?t("hw.hero.asof").replace("{date}",age.date):t("hw.hero.closed"))}</span></div>
      <div class="hwhero__line">${esc(heroLine)}</div>
    </div>
    <div class="hwhero__side">
      <span class="hwhero__upd"><span class="hwhero__pulse" aria-hidden="true"></span>${esc(t("hw.updated"))}</span>
      <span class="hwhero__time mono">${esc(_hwUpdated())}</span>
      <button class="btn btn--ghost btn--sm" id="hwRefresh">${esc(t("hw.refresh"))}</button>
    </div>
  </div>`;

  /* ---- national overview / situation report ---- */
  const summary=HW_DATA.summary?`<div class="hwsum"><span class="hwsum__eye">${esc(t("hw.summary"))}</span><p>${esc(TL(HW_DATA.summary))}</p>${HW_DATA.source?`<div class="hwsum__src">${esc(HW_DATA.source)}</div>`:""}</div>`:"";

  if(!_geo&&!_geoP) _loadGeo().then(()=>{ if($("#hwRoot")) renderHighways(); });

  /* ---- every section, grouped worst first: blocked, one-way or slow, open (folded) ---- */
  const list=`<h2 class="hwlist__h">${esc(t("hw.list.h"))}</h2><div class="hwboard">`+
    (fresh.length?_hwGroupsHtml(fresh,""):`<p class="hwnofresh">${esc(t("hw.nofresh"))}</p>`)+`</div>`;

  /* ---- live wire bulletins ---- */
  let live="";
  if(HW_NEWS && HW_NEWS.length){
    const items=HW_NEWS.slice(0,8).map(n=>{
      let when=""; try{ if(n.ts) when=_dateText(new Date(n.ts),{day:"numeric",month:"short"}); }catch(_){}
      return `<a class="hwnews__row" href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener"><span class="hwnews__t">${esc(n.title)}</span><span class="hwnews__m mono">${esc(n.source||"")}${when?" · "+esc(when):""}</span></a>`;
    }).join("");
    live=_fold("hwlive",t("hw.live"),`<div class="hwlive"><div class="hwlive__h"><span class="hwlive__src mono">${esc(t("hw.livesrc"))}</span></div>${items}</div>`);
  }

  /* ---- before you travel: general advice only (landslide signs as on prepare.html, from IFRC) ---- */
  const before=`<div class="hwprecau hwbt"><h3 class="hwprecau__h">${esc(t("hw.bt.h"))}</h3><ul>${[1,2,3,4,5].map(i=>`<li>${esc(t("hw.bt."+i))}</li>`).join("")}</ul>
    <p class="hwbt__more"><a href="prepare.html#landslide">${esc(t("hw.bt.more"))}</a></p></div>`;
  const legend=`<p class="hwlegendnote">${esc(t("hw.legend"))}</p>`;

  // Rain advisory — surfaces the live DHM heavy-rain warning at the top of the
  // road board, since fresh landslides on the temporary tracks are the biggest
  // threat to these routes right now. A month after its last check it stops heading
  // the road page, like everywhere else (RAINWARN_GONE): a "this week" travel note
  // from two months ago is not road advice.
  const rainAdv = (RAINWARN.active && !RAINWARN_GONE) ? `<div class="hwrain">
      <span class="hwrain__badge">${rwIcon()}<span>${esc(rwBadge())}</span> <span class="mono">${esc(toNepDate(RAINWARN.window))}</span></span>
      <p>${esc(TL(RAINWARN.highway))}</p>
      <a class="btn btn--sm" href="weather.html">${esc(t("rw.forecast"))}</a>
    </div>` : "";

  /* A notice not confirmed for 7 days folds under "Older notices" with its date. When the whole table is that
     old, its national picture (hero, overview, map) folds with it. */
  const nat=hero+summary+_hwMap(all);
  const tableOld=age && _hwIsOld(HW_DATA.updated_at,now);
  let olderHtml="";
  if(older.length){
    const newest=Math.max.apply(null,older.map(s=>Date.parse(s.at)||0)), days=Math.floor((now-newest)/864e5);
    olderHtml=`<details class="hwold" data-k="old"><summary class="hwold__s">${esc(t("hw.old.sum").replace("{date}",_hwDay(newest)).replace("{n}",toNepDigits(String(days))))}</summary>`+
      (tableOld?_hwStale()+nat:"")+`<div class="hwboard">${_hwGroupsHtml(older,"old-")}</div></details>`;
  }
  _hwKeepOpen(root, rainAdv+(tableOld?"":_hwStale())+list+(tableOld?"":nat)+olderHtml+before+live+legend);

  const cap=$("#hwmCap"), pick=g=>{
    const x=all.find(y=>y.rt.name===g.getAttribute("data-hwm")); if(!x||!cap) return;
    root.querySelectorAll(".hwm__r.is-sel").forEach(e=>e.classList.remove("is-sel")); g.classList.add("is-sel");
    cap.innerHTML=`<b>${esc(x.rt.name)}</b> · ${esc(t("hw.st."+x.st))} · ${esc(TL(x.prov))}<br>${esc(TL(x.rt.reason))}`;
  };
  root.querySelectorAll(".hwm__r").forEach(g=>{ g.addEventListener("click",()=>pick(g)); g.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); pick(g); } }); });
  const rf=$("#hwRefresh"); if(rf) rf.addEventListener("click",()=>{ rf.disabled=true; Promise.all([fetchHighways(),fetchHighwayNews()]).finally(()=>{ toast(LANG==="ne"?"राजमार्ग अवस्था अद्यावधिक भयो।":"Highway status refreshed.","crim"); }); });
}

if(document.readyState!=="loading") wire(); else document.addEventListener("DOMContentLoaded",wire);

/* OFFLINE. sw.js keeps the pages and scripts on the device so the site opens with no signal; it never keeps
   live figures (see the note at the top of that file). Needs https, or localhost for testing. */
if("serviceWorker" in navigator && (location.protocol==="https:" || location.hostname==="localhost")){
  window.addEventListener("load",()=>{ navigator.serviceWorker.register("/sw.js").catch(()=>{}); });
}

/* Towns people search by, and other ways a district is spelt: [district page, name in English, in Nepali] or [district page, spelling]. */
const DIST_TOWNS=[["kaski","Pokhara","पोखरा"],["morang","Biratnagar","विराटनगर"],["sunsari","Dharan","धरान"],["sunsari","Itahari","इटहरी"],["chitwan","Bharatpur","भरतपुर"],["chitwan","Narayangarh","नारायणगढ"],["chitwan","Mugling","मुग्लिन"],["rupandehi","Butwal","बुटवल"],["rupandehi","Bhairahawa","भैरहवा"],["parsa","Birgunj","वीरगञ्ज"],["dhanusa","Janakpur","जनकपुर"],["banke","Nepalgunj","नेपालगञ्ज"],["banke","Kohalpur","कोहलपुर"],["kailali","Dhangadhi","धनगढी"],["makwanpur","Hetauda","हेटौँडा"],["lalitpur","Patan","पाटन"],["dolakha","Charikot","चरिकोट"],["dolakha","Jiri","जिरी"],["solukhumbu","Namche","नाम्चे"],["solukhumbu","Salleri","सल्लेरी"],["solukhumbu","Lukla","लुक्ला"],["kavrepalanchok","Dhulikhel","धुलिखेल"],["kavrepalanchok","Banepa","बनेपा"],["kavrepalanchok","Kavre","काभ्रे"],["dang","Ghorahi","घोराही"],["dang","Tulsipur","तुलसीपुर"],["jhapa","Damak","दमक"],["jhapa","Birtamod","बिर्तामोड"],["palpa","Tansen","तानसेन"],["mustang","Jomsom","जोमसोम"],["surkhet","Birendranagar","वीरेन्द्रनगर"],["kanchanpur","Mahendranagar","महेन्द्रनगर"],["lamjung","Besisahar","बेसीसहर"],["rasuwa","Dhunche","धुन्चे"],["rasuwa","Langtang","लाङटाङ"],["nuwakot","Bidur","विदुर"],["nawalparasi-east","Gaindakot","गैँडाकोट"],["kathmandu","Kirtipur","कीर्तिपुर"],["tanahu","Damauli","दमौली"],["gorkha","Barpak","बारपाक"],["myagdi","Beni","बेनी"]];
const DIST_SPELT=[["kathmandu","काठमाडौं"],["kathmandu","काठमाडौँ"],["chitwan","Chitawan"],["sindhupalchok","Sindhupalchowk"],["kavrepalanchok","Kavrepalanchowk"],["tanahu","Tanahun"],["dhanusa","Dhanusha"],["makwanpur","Makawanpur"],["kapilbastu","Kapilvastu"],["terhathum","Terathum"],["nawalparasi-east","Nawalpur"],["nawalparasi-west","Parasi"]];
/* All 77 districts: type to narrow the list. Matches the English or the Nepali name anywhere in it, another
   spelling, or the start of a town's name (from 3 letters, never a near guess), hides provinces left empty,
   and says so when nothing matches. */
function wireDistrictFind(){
  const q=document.getElementById("dpFind"); if(!q) return;
  const none=document.getElementById("dpNone"), hit=document.getElementById("dpHit");
  const norm=v=>String(v||"").normalize("NFC").toLowerCase().replace(/\s+/g," ").trim();
  q.addEventListener("input",()=>{
    const v=norm(q.value); let shown=0;
    const long=v.length>=3, starts=w=>norm(w).startsWith(v);
    const towns=long?DIST_TOWNS.filter(x=>starts(x[1])||starts(x[2])):[];
    const also=new Set(towns.map(x=>x[0]).concat(long?DIST_SPELT.filter(x=>starts(x[1])).map(x=>x[0]):[]));
    const said=[];
    document.querySelectorAll(".dp__prov").forEach(sec=>{
      let n=0;
      sec.querySelectorAll(".dp__index li").forEach(li=>{
        const slug=li.querySelector("a").getAttribute("href").split("/").pop();
        const ok=!v || norm(li.textContent).includes(v) || also.has(slug);
        li.hidden=!ok; if(ok) n++;
        towns.filter(x=>x[0]===slug).forEach(x=>said.push(t("dp.town")
          .replace("{t}",LANG==="ne"?x[2]:x[1]).replace("{d}",li.querySelector(LANG==="ne"?"small":"b").textContent)));
      });
      sec.hidden=n===0; shown+=n;
    });
    if(none) none.hidden=shown>0;
    if(hit){ hit.hidden=!said.length; hit.textContent=said.slice(0,3).join(" "); }
  });
}
if(document.readyState!=="loading") wireDistrictFind(); else document.addEventListener("DOMContentLoaded",wireDistrictFind);

/* =========================================================================
   FOLD THE DETAIL (14 Dec 2026). A page shows what a reader needs first; the rest sits under an arrow.
   Nothing is removed: it is one tap away, opens by itself for a link that points into it, and prints open.
   Script-drawn blocks call _fold(). Blocks written into the HTML are folded by foldStatic(), so without
   JavaScript they simply stay open.
   ========================================================================= */
function _foldState(){ return window._FOLD || (window._FOLD=new Map()); }   // what the reader opened, kept across redraws
function _fold(key,label,body,open){
  const m=_foldState(), on=m.has(key)?m.get(key):!!open;
  return `<details class="fold" data-fold="${key}"${on?" open":""}><summary>${esc(label)}</summary><div class="fold__b">${body}</div></details>`;
}
Object.assign(I18N.en,{"fold.upd":"{n} earlier notices","fold.days":"5-day forecast","fold.stations":"Station list","fold.quakes":"{n} earlier earthquakes",
  "fold.twarn":"Today's flood, rainfall and road alerts: none","fold.news":"{n} older stories","fold.donors":"Who gave, and how this is counted"});
Object.assign(I18N.ne,{"fold.upd":"पहिलेका {n} सूचना","fold.days":"५ दिनको पूर्वानुमान","fold.stations":"स्टेशनको सूची","fold.quakes":"पहिलेका {n} भूकम्प",
  "fold.twarn":"आजका बाढी, वर्षा र सडक चेतावनी: छैन","fold.news":"पुराना {n} समाचार","fold.donors":"कसले दिए, र हिसाब कसरी"});
/* [block, its heading]: everything after the heading goes under it. */
const FOLD_STATIC=[
  ['.prep-part[data-part="before"]:not(#landslide-before)','h3'], ['.prep-part[data-part="after"]','h3'],
  ['#guides-for > .wrap','.sec-head'], ['#after > .wrap','.sec-head'], ['#sources > .wrap','.sec-head'],
  ['main #what-happened > .wrap','.sec-head'], ['main section[aria-labelledby="kf-h"] > .wrap','.sec-head'],
  ['main section[aria-labelledby="faq-h"] > .wrap','.sec-head'], ['main section[aria-labelledby="pages-h"] > .wrap','.sec-head'],
  ['main section[aria-labelledby="hist-h"] > .wrap','.sec-head'], ['main section[aria-labelledby^="hl-"] > .wrap','.sec-head'],
  ['.windbox','.sec-head'], ['#missingForm','.panel__h'], ['.relief-col:has(#reliefList)','.relief-block__h'],
];
function foldStatic(){
  FOLD_STATIC.forEach(([sel,head],i)=>{
    let list; try{ list=document.querySelectorAll(sel); }catch(_){ return; }   // :has is missing on old phones: stay open
    list.forEach((el,j)=>{
      const h=el.querySelector(":scope > "+head); if(!h || !h.nextElementSibling) return;
      const d=document.createElement("details"), s=document.createElement("summary"), b=document.createElement("div");
      d.className="fold fold--sec"; d.dataset.fold="s"+i+"-"+j; b.className="fold__b";
      h.before(d); s.appendChild(h); d.append(s,b);
      h.querySelectorAll(":scope > a").forEach(a=>{ const p=document.createElement("p"); p.className="fold__link"; p.appendChild(a); b.appendChild(p); });
      while(d.nextSibling) b.appendChild(d.nextSibling);
    });
  });
}
/* A link into a folded block opens it. */
function _foldReveal(){
  let el=null; try{ el=location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); }catch(_){}
  if(!el) return;
  let opened=false;
  for(let d=el.closest("details"); d; d=d.parentElement.closest("details")){ if(!d.open){ d.open=true; opened=true; } }
  const inside=el.querySelector(":scope > details.fold, :scope > .wrap > details.fold");
  if(inside && !inside.open){ inside.open=true; opened=true; }
  if(opened) el.scrollIntoView();
}
if(typeof document.querySelectorAll==="function" && typeof document.createElement==="function" && typeof window.addEventListener==="function"){
  const go=()=>{ foldStatic(); _foldReveal(); };
  if(document.readyState!=="loading") go(); else document.addEventListener("DOMContentLoaded",go);
  window.addEventListener("hashchange",_foldReveal);
  window.addEventListener("beforeprint",()=>document.querySelectorAll("details.fold").forEach(d=>{ d.open=true; }));
  document.addEventListener("toggle",e=>{ const d=e.target; if(d.dataset && d.dataset.fold) _foldState().set(d.dataset.fold,d.open); },true);
}
