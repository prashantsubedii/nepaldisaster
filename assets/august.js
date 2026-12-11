/* AUGUST STYLE: the LIVE strip of headlines (a still row since 11 Dec 2026; it never scrolls by itself), the river map in the status card and the "Just in" card, fed by the
   same stories and readings as the rest of the page. It moves nothing on the page, and shows neither the strip
   nor the card while a warning is up. */
(function(){
  const ne=()=>typeof LANG!=="undefined"&&LANG==="ne";
  const stories=()=>{ try{ return _mediaStories().filter(g=>g.title&&g.url); }catch(e){ return []; } };
  const outlet=g=>g.lead||(g.outlets&&g.outlets[0])||"";
  let sig="";
  // While the status card shows a warning or a danger notice, the screen holds still: no moving headline strip and
  // no "Just in" card over the page. Both come back once the warning is gone.
  const warnUp=()=>!!document.querySelector("#nowRoot .now--danger, #nowRoot .now--warning");
  function calm(){
    if(!warnUp()) return false;
    const bar=document.querySelector(".agt"); if(bar){ bar.remove(); sig=""; }
    const card=document.querySelector(".agj"); if(card) card.remove();
    return true;
  }

  function strip(){
    if(calm()) return;
    const list=stories().slice(0,10); if(!list.length) return;
    const s=list.map(g=>g.url).join("|")+ne(); if(s===sig) return; sig=s;
    let bar=document.querySelector(".agt");
    if(!bar){ bar=document.createElement("div"); bar.className="agt"; document.body.insertBefore(bar,document.querySelector("header.hx")); }
    // One still row of headlines (no scrolling animation, so no second copy for a loop): the reader swipes or
    // scrolls it sideways on a narrow screen, and every headline is a link.
    const links=list.map(g=>`<a href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener"><b>${esc(outlet(g))}</b>${esc(g.title)}</a>`).join("");
    bar.innerHTML=`<span class="agt__tag">${esc(typeof t==="function"?t("agt.live"):"Live")}</span><div class="agt__v"><div class="agt__run">${links}</div></div>`;
  }

  /* the picture in the status card: every river station on the outline of Nepal, from the same live feed */
  function riverMap(){
    const card=document.querySelector("#nowRoot .now__card");
    if(!card||card.querySelector(".agm")||typeof LIVE_MON==="undefined"||!LIVE_MON||!LIVE_MON.rivers) return;
    const it=(LIVE_MON.rivers.items||[]).filter(r=>isFinite(r.lat)&&isFinite(r.lng)); if(!it.length) return;
    const st=r=>r.old?"old":r.status==="danger"?"danger":r.status==="warning"?"warning":"normal";
    // colours come from the card (assets/august.css), so the dots stay clear on its light and its dark face
    const look={old:["var(--agm-old)",1.7],normal:["var(--agm-ok)",2],warning:["var(--agm-warn)",4.6],danger:["var(--agm-danger)",5.4]};
    const order={old:0,normal:1,warning:2,danger:3};
    const map=_pvMap(g=>it.slice().sort((a,b)=>order[st(a)]-order[st(b)]).map(r=>{ const [x,y]=g.px(r.lng,r.lat), [c,rad]=look[st(r)];
      return `<circle cx="${x}" cy="${y}" r="${rad}" fill="${c}"${rad>3?' stroke="var(--agm-ring)" stroke-width="1"':""}/>`; }).join(""),"","xMidYMid");
    if(!map) return;
    const all=LIVE_MON.rivers.items, n={old:0,normal:0,warning:0,danger:0}; all.forEach(r=>n[st(r)]++);
    const word=ne()?{normal:"सामान्य",warning:"चेतावनीमाथि",danger:"खतरामाथि",old:"रिपोर्ट छैन"}:{normal:"normal",warning:"above warning",danger:"above danger",old:"not reporting"};
    const a=document.createElement("a"); a.className="agm"; a.href="alerts.html";
    a.innerHTML=`${map}<span class="agm__k">${["normal","warning","danger","old"].map(k=>`<span><i style="background:${look[k][0]}"></i><b>${esc(toNepDigits(String(n[k])))}</b>${word[k]}</span>`).join("")}</span><span class="agm__s" style="display:block">${ne()?"नदी स्टेशन · DHM":"River stations · DHM"} · ${esc(_monAgo(LIVE_MON.rivers.at))}</span>`;
    card.appendChild(a);
  }

  function watchCard(){
    const hero=document.getElementById("nowRoot"); if(!hero) return;
    new MutationObserver(()=>{ riverMap(); calm(); }).observe(hero,{childList:true});
    [300,1500,4000,9000].forEach(ms=>setTimeout(riverMap,ms));
  }

  function justIn(){
    if(!document.getElementById("nowRoot") || sessionStorage.getItem("ag_justin")) return;
    if(calm()) return;                                          // never cover a warning or danger notice
    const g=stories()[0]; if(!g) return;
    // the top story card already shows this headline: don't repeat it in a card over the page
    const top=document.querySelector(".tstory__t");
    if(top && top.textContent.trim()===g.title.trim()) return;
    const box=document.createElement("aside"); box.className="agj"; box.setAttribute("aria-label",ne()?"भर्खरै":"Just in");
    box.innerHTML=`<div class="agj__top"><span class="agj__tag">${ne()?"भर्खरै":"Just in"}</span><span>${esc(g.ts?newsDate({ts:g.ts}):"")}</span><button type="button" class="agj__x" aria-label="${ne()?"बन्द":"Close"}">×</button></div>
      <p class="agj__t">${esc(g.title)}</p><p class="agj__s">${esc(outlet(g))}</p>
      <div class="agj__a"><a href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener">${ne()?"पूरा समाचार":"Read the full story"}</a><a href="news.html">${ne()?"सबै समाचार":"All news"}</a></div>`;
    box.querySelector(".agj__x").addEventListener("click",()=>{ sessionStorage.setItem("ag_justin","1"); box.remove(); });
    document.body.appendChild(box);
  }

  function start(){
    [600,2500,7000].forEach(ms=>setTimeout(()=>{ strip(); },ms));
    watchCard();
    setTimeout(justIn,3500);
    setInterval(strip,60000);
  }
  if(document.readyState==="complete") start(); else window.addEventListener("load",start);
})();
