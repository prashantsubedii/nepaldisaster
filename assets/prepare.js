/* Safety guides page (prepare.html): go-bag ticks and the print button.
   Ticks are kept in this browser only (localStorage). Nothing is sent anywhere. */
(function(){
  "use strict";
  var KEY = "nd_gobag";
  var boxes = [].slice.call(document.querySelectorAll("[data-pack]"));
  var out = document.querySelector("[data-pack-count]");
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }

  var NE = "०१२३४५६७८९";
  function nep(n){ return String(n).replace(/[0-9]/g, function(d){ return NE[+d]; }); }

  function count(){
    if (!out) return;
    var done = boxes.filter(function(b){ return b.checked; }).length;
    out.textContent = document.documentElement.lang === "ne"
      ? nep(boxes.length) + " मध्ये " + nep(done) + " तयार"
      : done + " of " + boxes.length + " packed";
  }

  boxes.forEach(function(b){
    b.checked = !!saved[b.getAttribute("data-pack")];
    b.addEventListener("change", function(){
      saved[b.getAttribute("data-pack")] = b.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode: ticks last for this visit */ }
      count();
    });
  });
  count();

  // app.js switches the language by setting <html lang>; redraw the count when it does.
  if (window.MutationObserver) new MutationObserver(count).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  var p = document.querySelector("[data-print]");
  if (p && window.print) { p.hidden = false; p.addEventListener("click", function(){ window.print(); }); }
})();

/* Learn: "5 things to do this week" (top of prepare.html). Same idea as the go bag: ticks stay on this phone
   only, under keys that start with "nd.learn.", and Clear ticks removes them. Without JavaScript the five items
   are a plain list whose links still jump to the guides below. */
(function(){
  "use strict";
  var PREFIX = "nd.learn.";
  var KEY = PREFIX + "week";
  var boxes = [].slice.call(document.querySelectorAll("[data-week]"));
  if (!boxes.length) return;
  var out = document.querySelector("[data-week-count]");
  var reset = document.querySelector("[data-week-reset]");
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }

  var NE = "०१२३४५६७८९";
  function nep(n){ return String(n).replace(/[0-9]/g, function(d){ return NE[+d]; }); }

  function store(){
    try {
      if (Object.keys(saved).some(function(k){ return saved[k]; })) localStorage.setItem(KEY, JSON.stringify(saved));
      else localStorage.removeItem(KEY);
    } catch (e) { /* private mode: ticks last for this visit */ }
  }
  function count(){
    var done = boxes.filter(function(b){ return b.checked; }).length;
    if (out) out.textContent = document.documentElement.lang === "ne"
      ? nep(boxes.length) + " मध्ये " + nep(done) + " गरियो"
      : done + " of " + boxes.length + " done";
    if (reset) reset.hidden = done === 0;
  }

  boxes.forEach(function(b){
    b.checked = !!saved[b.getAttribute("data-week")];
    b.addEventListener("change", function(){
      saved[b.getAttribute("data-week")] = b.checked;
      store();
      count();
    });
  });
  if (reset) reset.addEventListener("click", function(){
    boxes.forEach(function(b){ b.checked = false; });
    saved = {};
    store();
    count();
    boxes[0].focus();
  });
  count();
  if (window.MutationObserver) new MutationObserver(count).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
