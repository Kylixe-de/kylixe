// Builds the deployable site into _site/: copies the repository and adds one real page per
// category and product (kylixe.com/vasen/, kylixe.com/vasen/spiralvase/) with its own title,
// description and canonical link, plus sitemap.xml and robots.txt.
// Runs in GitHub Actions on every push (see .github/workflows/pages.yml). No dependencies.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd(), OUT = path.join(ROOT, "_site");
// only what the site needs is published: these folders and these kinds of root files
const DIRS = new Set(["admin", "data", "fonts", "images", "js", "models", "videos", "ueber-uns"]);
const FILES = /^(CNAME|index\.html|google[0-9a-f]+\.html|.+\.(png|ico|svg|jpe?g|webp|webmanifest|css|js))$/i;
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { return d; } };
const domain = (() => { try { return fs.readFileSync(path.join(ROOT, "CNAME"), "utf8").trim() || "kylixe.com"; } catch (e) { return "kylixe.com"; } })();
const BASE = "https://" + domain;
const site = read("data/site.json", {}), cats = read("data/categories.json", []), prods = read("data/products.json", []);

// same rules as the shop page (slug(), CATLIST, PRODUCTS)
const slug = (v, i) => String(v || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item-" + i;
const RES = new Set(["admin", "data", "images", "fonts", "videos", "tools", "models", "js", "katalog", "impressum", "datenschutz", "agb", "widerruf", "widerrufen", "versand", "404", "just-for-you", "ueber-uns"]);
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };

fs.rmSync(OUT, { recursive: true, force: true });
const copy = (src, dst) => {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith(".") || (src === ROOT && !(e.isDirectory() ? DIRS.has(e.name) : FILES.test(e.name)))) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); } else fs.copyFileSync(s, d);
  }
};
fs.mkdirSync(OUT, { recursive: true });

// "Website im Aufbau" (admin: Startseite → Bereiche, site.construction): every address shows one plain page without logo,
// colours, texts or legal pages. The shop itself is not published at all. Only the admin and the files it needs stay online.
if (site.construction === true) {
  for (const d of ["admin", "images", "js"]) if (fs.existsSync(path.join(ROOT, d))) { fs.mkdirSync(path.join(OUT, d), { recursive: true }); copy(path.join(ROOT, d), path.join(OUT, d)); }
  for (const f of ["CNAME", "email-logo.png"]) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
  const plain = '<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Website im Aufbau</title><link rel="icon" href="data:,"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff;color:#222;font:18px/1.6 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;text-align:center}main{padding:24px}p{margin:0}p+p{margin-top:4px;color:#666;font-size:16px}</style></head><body><main><p>Diese Website ist im Aufbau.</p><p lang="en">This website is under construction.</p></main></body></html>\n';
  fs.writeFileSync(path.join(OUT, "index.html"), plain);
  fs.writeFileSync(path.join(OUT, "404.html"), plain);
  // pages may be read, so that search engines see "noindex" and drop the old entries
  fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /admin/\nAllow: /\n");
  // checksums only: the admin sees that its last save is live, without publishing the data itself (same function as in admin/index.html)
  const sum = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };
  fs.writeFileSync(path.join(OUT, "admin", "live.json"), JSON.stringify({ site: sum(JSON.stringify(site)), cats: sum(JSON.stringify(cats)), prods: sum(JSON.stringify(prods)) }));
  console.log("built: website under construction");
  process.exit(0);
}
copy(ROOT, OUT);

const tpl = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replace(/<\/head>/i, '<meta name="kylixe-pretty" content="1"></head>');
const t0 = (site.seo_title && site.seo_title.de) || "Kylixe";
const d0 = (site.seo_desc && site.seo_desc.de) || "";
function page(rel, title, desc, image, extra) {
  const url = BASE + rel;
  let h = /<base href=/i.test(tpl) ? tpl : tpl.replace(/<head>/i, '<head><base href="/">');
  h = h.replace(/<title>[^<]*<\/title>/i, "<title>" + esc(title) + "</title>");
  h = h.replace(/<meta name="description" content="[^"]*">/i, '<meta name="description" content="' + esc(desc) + '">');
  h = h.replace(/<meta property="og:title" content="[^"]*">/i, '<meta property="og:title" content="' + esc(title) + '">');
  h = h.replace(/<meta property="og:description" content="[^"]*">/i, '<meta property="og:description" content="' + esc(desc) + '">');
  h = h.replace(/<meta property="og:url" content="[^"]*">/i, '<meta property="og:url" content="' + url + '">');
  h = h.replace(/<\/head>/i, '<link rel="canonical" href="' + url + '">' + (image ? '<meta property="og:image" content="' + esc(BASE + "/" + String(image).replace(/^\.?\/+/, "")) + '">' : "") + "<meta name=\"kylixe-page-title\" content=\"" + esc(title) + "\">" + (extra || "") + "</head>");
  const dir = path.join(OUT, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), h);
  return url;
}

// German wall-clock time "YYYY-MM-DDTHH:MM" as milliseconds, 0 when there is no valid date
const berlin = (s) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(s || "")); if (!m) return 0;
  const u = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]), p = {};
  for (const x of new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(u))) p[x.type] = +x.value;
  return u - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - u);
};
// countdown for the whole shop: closed until the start time has passed and the shop may open by itself (same rule as soonOn in index.html)
const SO = site.soon || {}, T0 = berlin(SO.launch_at), COUNT = SO.mode === "countdown" && !(T0 && SO.auto_open !== false && Date.now() >= T0);
// shop not open yet (catalogue hidden, countdown or "Coming soon"): shop pages stay out of search engines and the sitemap, no prices or pictures in them
const CLOSED = !!((site.sections && site.sections.catalog === false) || SO.mode === "soon" || COUNT);
const NOX = '<meta name="robots" content="noindex,nofollow">';
const urls = [BASE + "/"];
// root page gets a canonical too
fs.writeFileSync(path.join(OUT, "index.html"), tpl.replace(/<\/head>/i, '<link rel="canonical" href="' + BASE + '/"></head>'));

const statics = [["katalog", "Katalog", "Alle Designobjekte von Kylixe im Überblick."], ["impressum", "Impressum", "Anbieterkennzeichnung und Kontakt von Kylixe, Keramik aus Dortmund."], ["datenschutz", "Datenschutz", "Welche Daten Kylixe verarbeitet und welche Rechte du hast."], ["agb", "AGB", "Allgemeine Geschäftsbedingungen für Bestellungen bei Kylixe."], ["widerruf", "Widerrufsbelehrung", "Dein Widerrufsrecht bei Kylixe: Frist, Ablauf und Muster-Formular."], ["widerrufen", "Vertrag widerrufen", "Vertrag online widerrufen: Hier kannst du deine Bestellung bei Kylixe widerrufen."], ["versand", "Versand & Rückgabe", "Versandkosten, Lieferzeiten und Rückgabe bei Kylixe."]];
for (const [s, name, d] of statics) if (CLOSED && s === "katalog") page("/" + s + "/", name + " – Kylixe", "", null, NOX); else urls.push(page("/" + s + "/", name + " – Kylixe", d || d0, null));
// custom pieces page – only when switched on in the admin (Startseite → Bereiche)
if (site.sections && site.sections.jfy === true) urls.push(page("/just-for-you/", "Just for you – Wunschstücke aus Keramik – Kylixe", "Erzähl uns deine Geschichte – wir entwerfen ein Keramikstück, das nur dir gehört: personalisiert, als Variation oder als Unikat 1/1.", null));

// own page "Über uns" (folder ueber-uns): published only while sections.aboutpage is true (admin: Startseite → Bereiche)
if (site.sections && site.sections.aboutpage === true) {
  const f = path.join(OUT, "ueber-uns", "index.html"), u = BASE + "/ueber-uns/";
  let h = fs.readFileSync(f, "utf8").replace('<meta name="robots" content="noindex,nofollow">', '<link rel="canonical" href="' + u + '">');
  // shop still closed: the button at the end leads to the home page, not to an empty catalogue
  if (CLOSED) h = h.replace(/<a class="knopf" href="\/katalog\/">.*?<\/a>/s, '<a class="knopf" href="/"><span data-lang="de">Zur Startseite</span><span data-lang="en" lang="en">Back to home</span></a>');
  fs.writeFileSync(f, h);
  urls.push(u);
} else fs.rmSync(path.join(OUT, "ueber-uns"), { recursive: true, force: true });

const catList = cats.filter((c) => c && c.id && c.active !== false).map((c, i) => ({ id: slug(c.id, i), c }));
const used = new Set(), cpath = {};
for (const x of catList) {
  const s = slug(x.c.url_slug || x.c.name_de || x.c.name_en || x.id, 0);
  let k = s, j = 2; while (used.has(k) || RES.has(k)) k = s + "-" + j++;
  used.add(k); cpath[x.id] = k;
  const name = x.c.name_de || x.c.name_en || x.id;
  const desc = clip(x.c.text_de || (name + " aus hochwertiger Design-Keramik von Kylixe – einzigartige Stücke für dein Zuhause."), 160);
  if (CLOSED) page("/" + k + "/", "Kylixe", "", null, NOX); else urls.push(page("/" + k + "/", name + " – Kylixe", desc, x.c.image && !/\.svg$/i.test(x.c.image) ? x.c.image : null));
}
// description for search engines when none is entered in the admin: only facts that are known
const cm = (v) => String(v).replace(".", ",") + " cm";
const auto = (e, name) => name + " von Kylixe: 3D-gedruckte Keramik aus Dortmund" + (e.height_cm > 0 ? ", " + cm(e.height_cm) + " hoch" : "") + (e.diameter_cm > 0 ? ", Ø " + cm(e.diameter_cm) : "") + ".";
if (!site.products_hidden) {
  const plist = prods.filter((e) => e && e.active !== false && (e.name_en || e.name_de)).map((e, i) => ({ id: slug(e.id || e.name_en || e.name_de, i), e }));
  const pu = new Set();
  for (const x of plist) {
    const c = cpath[slug(x.e.category, 0)]; if (!c) continue;
    const s = slug(x.e.url_slug || x.e.name_de || x.e.name_en || x.id, 0);
    let k = s, j = 2; while (pu.has(c + "/" + k)) k = s + "-" + j++;
    pu.add(c + "/" + k);
    const name = x.e.name_de || x.e.name_en;
    const img = (x.e.images || []).find((m) => m && m.src);
    const rel = "/" + c + "/" + k + "/", abs = (u) => BASE + "/" + String(u).replace(/^\.?\/+/, "");
    // structured product data for search engines (not visible on the page)
    const kw = String(x.e.keywords || "").split(/[,;\n#]+/).map((w) => w.trim()).filter(Boolean);
    const ld = { "@context": "https://schema.org", "@type": "Product", name, description: clip(x.e.desc_de || x.e.desc_en || "", 5000) || undefined,
      image: (x.e.images || []).filter((m) => m && m.src).map((m) => abs(m.src)), brand: { "@type": "Brand", name: "Kylixe" }, material: "Keramik",
      category: (cats.find((q) => slug(q.id, 0) === slug(x.e.category, 0)) || {}).name_de || undefined, url: BASE + rel, sku: String(x.e.id || k),
      keywords: kw.length ? kw.join(", ") : undefined };
    if (x.e.height_cm > 0) ld.height = { "@type": "QuantitativeValue", value: x.e.height_cm, unitCode: "CMT" };
    if (x.e.diameter_cm > 0) ld.width = { "@type": "QuantitativeValue", value: x.e.diameter_cm, unitCode: "CMT" };
    const mode = (x.e.teaser && x.e.teaser.mode) || "normal";
    // Only products that can be bought (linked to the production system, not "coming soon") get an offer.
    // Availability is not known at build time: the shop page adds InStock/OutOfStock live from the stock.
    const linked = !!(x.e.pid || x.e.kxId), soonP = x.e.coming_soon === true || mode !== "normal";
    if (linked && !soonP && Number(x.e.price) > 0) ld.offers = { "@type": "Offer", price: Number(x.e.price).toFixed(2), priceCurrency: site.currency || "EUR", url: BASE + rel };
    // test product: page works by direct link, but no search engine and not in the sitemap
    if (CLOSED || x.e.test === true) { page(rel, CLOSED ? "Kylixe" : name + " – Kylixe", "", null, NOX); continue; }
    const ldTag = '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>" + (kw.length ? '<meta name="keywords" content="' + esc(kw.join(", ")) + '">' : "");
    urls.push(page(rel, name + " – Kylixe", clip(x.e.desc_de || x.e.desc_en || auto(x.e, name), 160), img && img.src, ldTag));
  }
}
// unknown paths show the shop instead of GitHub's 404 page
fs.writeFileSync(path.join(OUT, "404.html"), (/<base href=/i.test(tpl) ? tpl : tpl.replace(/<head>/i, '<head><base href="/">')).replace(/<\/head>/i, '<meta name="robots" content="noindex"></head>'));
fs.writeFileSync(path.join(OUT, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => "  <url><loc>" + u + "</loc></url>").join("\n") + "\n</urlset>\n");
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nDisallow: /admin/\nAllow: /\nSitemap: " + BASE + "/sitemap.xml\n");
console.log("built", urls.length, "pages");
