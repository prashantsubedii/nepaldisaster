/* AUGUST STYLE: the LIVE strip of headlines (a still row on 11 Dec 2026; it glides slowly again since 12 Dec), the river map in the status card and the "Just in" card, fed by the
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
    if(calm() || document.getElementById("newsRoot") || document.getElementById("newsGrid")) return;
    const list=stories().slice(0,10); if(!list.length) return;
    const s=list.map(g=>g.url).join("|")+ne(); if(s===sig) return; sig=s;
    let bar=document.querySelector(".agt");
    if(!bar){ bar=document.createElement("div"); bar.className="agt"; const hx=document.querySelector("header.hx"); if(!hx) return; hx.after(bar); }
    // One still row of headlines (no scrolling animation, so no second copy for a loop): the reader swipes or
    // scrolls it sideways on a narrow screen, and every headline is a link.
    const links=list.map(g=>`<a href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener"><b>${esc(outlet(g))}</b>${esc(g.title)}</a>`).join("");
    bar.innerHTML=`<span class="agt__tag">${esc(typeof t==="function"?t("agt.live"):"Live")}</span><div class="agt__v"><div class="agt__run">${links}</div></div>`;
    glide(bar);
  }

  /* The row glides slowly to the left by itself (the reader asked for it to move again, 12 Dec 2026). It moves the
     row's own scroll position, one copy of the headlines and no CSS animation, so it can still be swiped. It holds
     still while the pointer is on it, while a headline has focus, for a few seconds after a touch, at each end for
     a moment, while the tab is hidden, and always for a reader who has asked for less motion. */
  let tick=0, pos=0, hold=0, last=0, wait=0;
  const still=()=>window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function glide(bar){
    if(!bar.dataset.held){
      bar.dataset.held="1";
      const on=()=>{ hold++; }, off=()=>{ hold=Math.max(0,hold-1); const v=bar.querySelector(".agt__v"); if(v) pos=v.scrollLeft; };
      bar.addEventListener("mouseenter",on); bar.addEventListener("mouseleave",off);
      bar.addEventListener("focusin",on); bar.addEventListener("focusout",off);
      bar.addEventListener("touchstart",()=>{ on(); setTimeout(off,4000); },{passive:true});
    }
    const v=bar.querySelector(".agt__v"); if(v){ v.scrollLeft=0; pos=0; wait=1500; }
    if(tick||still()) return;
    const step=ts=>{
      const v=document.querySelector(".agt__v");
      if(!v){ tick=0; last=0; return; }                    // the strip was taken away (a warning is up)
      const dt=last?Math.min(ts-last,100):0; last=ts;
      if(!hold && !document.hidden && dt){
        const max=v.scrollWidth-v.clientWidth;
        if(wait>0) wait-=dt;
        else if(max>0){
          pos+=dt*0.04;                                    // 40 px a second: easy to read as it passes
          if(pos>=max){ pos=max; wait=2500; setTimeout(()=>{ pos=0; v.scrollLeft=0; wait=1500; },2500); }
          v.scrollLeft=pos;
        }
      }
      tick=requestAnimationFrame(step);
    };
    tick=requestAnimationFrame(step);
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
    if(calm() || matchMedia("(max-width: 900px)").matches) return;   // never cover a warning, nor the answer on a phone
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
