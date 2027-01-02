#!/usr/bin/env node
/* Copies the website into app/www (what the Android and iPhone app bundles) and adds
   assets/native.js as the first script on every page. The website itself is not changed. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const out = path.resolve(__dirname, "..", "www");
const skipPages = new Set(["adminprashant.html"]);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function inject(file) {
  let html = fs.readFileSync(file, "utf8");
  const tag = '<script src="/assets/native.js"></script>';
  html = html.replace(/<head[^>]*>/i, (m) => m + tag);
  // The bundled pages must be allowed to reach the live site for warnings and alerts.
  html = html.replace("connect-src 'self'", "connect-src 'self' https://www.nepaldisaster.com");
  fs.writeFileSync(file, html);
}

for (const f of fs.readdirSync(root)) {
  if (f.endsWith(".html") && !skipPages.has(f)) {
    const name = f === "index.html" ? "home.html" : f; // the app has its own front screen
    fs.copyFileSync(path.join(root, f), path.join(out, name));
    inject(path.join(out, name));
  }
}
fs.cpSync(path.join(root, "assets"), path.join(out, "assets"), { recursive: true });
fs.cpSync(path.join(root, "favicon"), path.join(out, "favicon"), { recursive: true });
fs.copyFileSync(path.join(root, "favicon.ico"), path.join(out, "favicon.ico"));
fs.copyFileSync(path.join(__dirname, "..", "native.js"), path.join(out, "assets", "native.js"));

const dDir = path.join(root, "district");
fs.mkdirSync(path.join(out, "district"));
for (const f of fs.readdirSync(dDir)) {
  if (!f.endsWith(".html")) continue;
  fs.copyFileSync(path.join(dDir, f), path.join(out, "district", f));
  inject(path.join(out, "district", f));
}

// The app's own screens
const src = path.join(__dirname, "..", "src");
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(out, f));
fs.copyFileSync(path.join(__dirname, "..", "native.js"), path.join(out, "native.js"));

// District picker list: English and Nepali names, read from the district pages
const districts = fs.readdirSync(dDir).filter((f) => f.endsWith(".html")).map((f) => {
  const h = fs.readFileSync(path.join(dDir, f), "utf8").match(/<h1[^>]*data-ne="([^"]*)"[^>]*>([^<]*)</);
  return { slug: f.replace(/\.html$/, ""), en: h[2].replace(/\s*district\s*$/i, "").trim(), ne: h[1].replace(/\s*जिल्ला\s*$/, "").trim() };
}).sort((a, b) => a.en.localeCompare(b.en));
fs.writeFileSync(path.join(out, "districts.json"), JSON.stringify(districts));
console.log("app/www built");
