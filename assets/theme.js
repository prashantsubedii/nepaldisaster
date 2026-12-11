/* Light or dark, set on <html> before the page is drawn, so it never flashes the wrong colours.
   Same rule as storedTheme() in assets/app.js: a choice saved with the switch wins; with nothing saved,
   follow the phone or computer's own setting. Loaded in <head> of every page, before the stylesheets are used.
   (The pages' security policy allows no inline script, so this is its own small file.) */
(function () {
  var mode = null;
  try {
    var v = localStorage.getItem("nd_theme");
    if (v === "light" || v === "dark") mode = v;
  } catch (e) {}
  if (!mode) mode = (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", mode);
})();
