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
