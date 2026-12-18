// Motofit (motofit.com.tr) ürün verisini çeker: kod, ad, marka, kategori, açıklama, görseller.
// Fiyat bilinçli olarak alınmaz. Sitenin robots.txt dosyasındaki 30 sn bekleme süresine uyar.
// Kullanım: node scripts/scrape-motofit.mjs   (yarıda kesilirse kaldığı yerden devam eder)
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";

const BASE = "https://www.motofit.com.tr";
const UA = "Mozilla/5.0 (compatible; catalog-sync/1.0)";
const PAGE_DELAY_MS = 30_000;
const IMAGE_DELAY_MS = 1_500;
const OUT_JSON = path.resolve("data/motofit/products.json");
const IMG_DIR = path.resolve("public/media/products");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (p) => access(p).then(() => true, () => false);

async function fetchBuffer(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (i >= tries) throw err;
      await sleep(5_000 * i);
    }
  }
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

// Açıklama HTML'ini satırlara çevirir; satır başındaki "• " madde işaretidir.
function htmlToLines(html) {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  const lines = decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/[\s ]+/g, " ").trim())
    .filter((l) => l && l !== "•");
  const out = [];
  for (const l of lines) {
    // "•" tek başına kalıp metni sonraki satıra düşmüşse birleştir
    if (out.length && out[out.length - 1] === "•") out[out.length - 1] = `• ${l.replace(/^•\s*/, "")}`;
    else out.push(l);
  }
  // Açıklamanın ardından gelen "Yorumlar" sekmesi ve yarım kalmış etiketler ürün bilgisi değildir.
  const end = out.indexOf("Yorumlar");
  return (end === -1 ? out : out.slice(0, end))
    .filter((l) => !l.startsWith("<"))
    .map((l) => l.replace(/^[*\-–]\s+/, "• "))
    .filter((l, i, arr) => arr.indexOf(l) === i);
}

function parseProduct(html, url) {
  const pick = (re) => (html.match(re)?.[1] ?? "").trim();
  const params = pick(/pageParams = \{product: \{([\s\S]*?)\}\};/);
  const field = (name) => decodeEntities((params.match(new RegExp(`${name}: "([^"]*)"`))?.[1] ?? "").trim());

  const catRow = pick(/product-list-row product-categories">([\s\S]*?)<\/div>\s*<\/div>/);
  const categories = [...catRow.matchAll(/href='\/kategori\/([^']+)'[^>]*>([^<]+)</g)].map((m) => ({
    slug: m[1],
    name: decodeEntities(m[2].trim()),
  }));
  const brandSlug = pick(/product-list-row product-brands">[\s\S]*?href="\/marka\/([^"]+)"/);

  const start = html.indexOf('<div class="product-detail">');
  const end = html.indexOf('data-tab-content="2"', start);
  const descHtml = start > -1 && end > start ? html.slice(start, end) : "";

  return {
    sourceUrl: url,
    sourceId: field("id"),
    sku: field("sku"),
    name: field("fullName") || decodeEntities(pick(/<h1>([^<]+)<\/h1>/)),
    brand: field("brandName"),
    brandSlug,
    categories,
    description: htmlToLines(descHtml),
  };
}

async function loadSitemapImages() {
  const map = new Map();
  for (const n of [1, 2]) {
    const xml = (await fetchBuffer(`${BASE}/xml/sitemap_image_${n}.xml`)).toString("utf8");
    for (const block of xml.split("<url>").slice(1)) {
      const loc = block.match(/<\/image:image><loc>([^<]+)<\/loc>|^<loc>([^<]+)<\/loc>/);
      const page = loc?.[1] ?? loc?.[2] ?? block.match(/<loc>(https:\/\/www\.motofit\.com\.tr\/urun\/[^<]+)<\/loc>/)?.[1];
      if (!page) continue;
      const imgs = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => decodeEntities(m[1]));
      map.set(page, imgs);
    }
    await sleep(2_000);
  }
  return map;
}

async function main() {
  await mkdir(path.dirname(OUT_JSON), { recursive: true });
  await mkdir(IMG_DIR, { recursive: true });

  const done = (await exists(OUT_JSON)) ? JSON.parse(await readFile(OUT_JSON, "utf8")) : [];
  const seen = new Set(done.map((p) => p.sourceUrl));

  const productXml = (await fetchBuffer(`${BASE}/xml/sitemap_product_1.xml`)).toString("utf8");
  const urls = [...productXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const images = await loadSitemapImages();
  console.log(`${urls.length} ürün, ${seen.size} tanesi zaten çekilmiş`);

  // Site sayfaları kimi zaman UTF-8, kimi zaman Windows-1254 döndürüyor: önce katı UTF-8 dene.
  const decode = (buf) => {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(buf);
    } catch {
      return new TextDecoder("windows-1254").decode(buf);
    }
  };
  for (const [i, url] of urls.entries()) {
    if (seen.has(url)) continue;
    try {
      const product = parseProduct(decode(await fetchBuffer(url)), url);
      const slug = url.split("/urun/")[1];
      product.slug = slug;
      product.images = [];
      for (const [n, imgUrl] of (images.get(url) ?? []).entries()) {
        const ext = (imgUrl.split("?")[0].match(/\.(jpe?g|png|webp)$/i)?.[1] ?? "jpg").toLowerCase();
        const file = `${slug}-${n + 1}.${ext}`;
        if (!(await exists(path.join(IMG_DIR, file)))) {
          await writeFile(path.join(IMG_DIR, file), await fetchBuffer(imgUrl));
          await sleep(IMAGE_DELAY_MS);
        }
        product.images.push(`/media/products/${file}`);
      }
      done.push(product);
      await writeFile(OUT_JSON, JSON.stringify(done, null, 2));
      console.log(`[${i + 1}/${urls.length}] ${product.sku || "?"} — ${product.name} (${product.images.length} görsel)`);
    } catch (err) {
      console.error(`[${i + 1}/${urls.length}] HATA ${url}: ${err.message}`);
    }
    await sleep(PAGE_DELAY_MS);
  }
  console.log(`Bitti: ${done.length} ürün → ${OUT_JSON}`);
}

main();
