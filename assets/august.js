/* PREVIEW: the moving parts of the August look (LIVE strip, hero photo, "Just in" card), fed by today's stories. */
(function(){
  const ne=()=>typeof LANG!=="undefined"&&LANG==="ne";
  const stories=()=>{ try{ return _mediaStories().filter(g=>g.title&&g.url); }catch(e){ return []; } };
  const outlet=g=>g.lead||(g.outlets&&g.outlets[0])||"";
  let sig="";

  function strip(){
    const list=stories().slice(0,10); if(!list.length) return;
    const s=list.map(g=>g.url).join("|")+ne(); if(s===sig) return; sig=s;
    let bar=document.querySelector(".agt");
    if(!bar){ bar=document.createElement("div"); bar.className="agt"; document.body.insertBefore(bar,document.querySelector("header.hx")); }
    const one=hidden=>list.map(g=>`<a href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener"${hidden?' tabindex="-1" aria-hidden="true"':""}><b>${esc(outlet(g))}</b>${esc(g.title)}</a>`).join("");
    bar.innerHTML=`<span class="agt__tag">LIVE</span><div class="agt__v"><div class="agt__run" style="--agt-s:${list.length*12}s">${one(false)}${one(true)}</div></div>`;
  }

  function photo(){
    const g=stories().find(x=>_okImg(x.img));
    const src=g?safeUrl(g.img):"assets/topic/flood.jpg";
    const credit=g?(ne()?"तस्बिर: ":"Photo with the latest story: ")+outlet(g):(ne()?"संग्रह तस्बिर":"File photo");
    const im=new Image();
    im.onload=()=>{ document.documentElement.style.setProperty("--ag-photo",`url("${src.replace(/"/g,"%22")}")`);
      document.querySelectorAll(".agh, .pagehead").forEach(h=>h.dataset.credit=credit); };
    im.src=src;
  }

  /* keep the headline and number boxes together; the district cards and top story follow them */
  function arrange(){
    const hero=document.getElementById("nowRoot"), tiles=document.querySelector(".home > .tiles");
    if(!hero||!tiles) return;
    /* one photo block holds the headline and the four numbers */
    const block=document.createElement("div"); block.className="agh"; hero.before(block); block.append(hero,tiles);
    let after=document.querySelector(".ag-after");
    if(!after){ after=document.createElement("div"); after.className="ag-after"; block.after(after); }
    const move=()=>{ const extra=[...hero.children].slice(1); if(extra.length){ after.replaceChildren(...extra); } else if(hero.querySelector(".now__card:not(.now--loading)")) after.replaceChildren(); };
    new MutationObserver(()=>{ if(hero.children.length) move(); }).observe(hero,{childList:true});
    move();
  }

  /* the red bar: the headline of the latest official update shown further down the page */
  function bar(){
    const upd=document.getElementById("updRoot"), main=document.getElementById("main"); if(!upd||!main) return;
    const h=upd.querySelector("h2,h3"); if(!h) return;
    let b=document.querySelector(".agb"); if(!b){ b=document.createElement("div"); b.className="agb"; main.prepend(b); }
    b.innerHTML=`<div class="wrap"><b>${ne()?"आधिकारिक जानकारी":"Official update"}</b><a href="#updRoot">${esc(h.textContent.trim())}</a></div>`;
  }

  function justIn(){
    if(!document.getElementById("nowRoot") || sessionStorage.getItem("ag_justin")) return;
    if(document.querySelector(".now--danger")) return;          // never cover a danger notice
    const g=stories()[0]; if(!g) return;
    const box=document.createElement("aside"); box.className="agj"; box.setAttribute("aria-label",ne()?"भर्खरै":"Just in");
    box.innerHTML=`<div class="agj__top"><span class="agj__tag">${ne()?"भर्खरै":"Just in"}</span><span>${esc(g.ts?newsDate({ts:g.ts}):"")}</span><button type="button" class="agj__x" aria-label="${ne()?"बन्द":"Close"}">×</button></div>
      <p class="agj__t">${esc(g.title)}</p><p class="agj__s">${esc(outlet(g))}</p>
      <div class="agj__a"><a href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener">${ne()?"पूरा समाचार":"Read the full story"}</a><a href="news.html">${ne()?"सबै समाचार":"All news"}</a></div>`;
    box.querySelector(".agj__x").addEventListener("click",()=>{ sessionStorage.setItem("ag_justin","1"); box.remove(); });
    document.body.appendChild(box);
  }

  function start(){
    arrange();
    [600,2500,7000].forEach(ms=>setTimeout(()=>{ strip(); photo(); bar(); },ms));
    setTimeout(justIn,3500);
    setInterval(strip,60000);
  }
  if(document.readyState==="complete") start(); else window.addEventListener("load",start);
})();
