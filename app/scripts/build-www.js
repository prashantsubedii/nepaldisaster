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
    fs.copyFileSync(path.join(root, f), path.join(out, f));
    inject(path.join(out, f));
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
console.log("app/www built");
