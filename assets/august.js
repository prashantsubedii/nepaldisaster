/* PREVIEW: the moving parts of the August look (LIVE strip, photo, "Just in" card). It moves nothing on the page, fed by today's stories. */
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
    const credit=g?(ne()?"तस्बिर: ":"Photo: ")+outlet(g):(ne()?"संग्रह तस्बिर":"File photo");
    const im=new Image();
    im.onload=()=>{ const s=document.documentElement.style;
      s.setProperty("--ag-photo",`url("${src.replace(/"/g,"%22")}")`);
      s.setProperty("--ag-credit",JSON.stringify(credit)); };
    im.src=src;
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
    [600,2500,7000].forEach(ms=>setTimeout(()=>{ strip(); photo(); },ms));
    setTimeout(justIn,3500);
    setInterval(strip,60000);
  }
  if(document.readyState==="complete") start(); else window.addEventListener("load",start);
})();
