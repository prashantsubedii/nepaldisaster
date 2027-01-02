/* Runs first inside the Android and iPhone app only. The pages are bundled in the app,
   so live data still has to come from the real site. */
(function () {
  "use strict";
  var API = "https://www.nepaldisaster.com";
  var needsSite = /^\/(api\/|(lite|now)(?=[/?#]|$))/;
  var here = location.origin;
  function remote(u) {
    if (typeof u !== "string") return u;
    if (u.indexOf(here) === 0) u = u.slice(here.length);
    return needsSite.test(u) ? API + u : u;
  }

  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    if (typeof input === "string") input = remote(input);
    else if (input instanceof URL) input = remote(input.href);
    else if (input && typeof input.url === "string") {
      var r = remote(input.url);
      if (r !== input.url) input = new Request(r, input);
    }
    return realFetch.call(this, input, init);
  };

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href");
    if (needsSite.test(h)) { e.preventDefault(); location.href = API + h; return; }
    // The site uses extensionless addresses; the bundled files all end in .html.
    if (a.origin === location.origin && a.pathname !== "/" && !/\.[a-z0-9]+$/i.test(a.pathname) && !a.target) {
      e.preventDefault();
      location.href = a.pathname.replace(/\/$/, "") + ".html" + a.search + a.hash;
    }
  }, true);

  document.documentElement.classList.add("in-app");
})();
