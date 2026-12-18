// Veritabanını başlangıç verisiyle doldurur. Tekrar çalıştırılabilir: var olan kayıtları ezmez,
// yalnızca eksikleri ekler ve Motofit'ten gelen ürün içeriğini (ad, açıklama, görsel) günceller.
// Stok, fiyat ve bayi verisine dokunmaz.
// Kullanım: npm run db:seed
import { readFileSync, existsSync } from "node:fs";
import { eq, sql } from "drizzle-orm";

// ENV_FILE ile başka bir ortam dosyası seçilebilir (ör. canlı veritabanı için .env.canli).
process.loadEnvFile(process.env.ENV_FILE ?? ".env.local");

type Scraped = {
  sourceUrl: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  brandSlug: string;
  categories: { slug: string; name: string }[];
  description: string[];
  images: string[];
};

// Motofit'te marka adıyla açılmış kategoriler var; bizde marka ayrı bir alan olduğu için atlanır.
const titleCase = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/(^|\s)\p{L}/gu, (m) => m.toLocaleUpperCase("tr"));

// Eski çekimlerden kalan veriyi de temizler: "Yorumlar" sekmesi, yarım etiketler, farklı madde işaretleri.
function cleanDescription(lines: string[]): string[] {
  const end = lines.indexOf("Yorumlar");
  return (end === -1 ? lines : lines.slice(0, end))
    .filter((l) => !l.startsWith("<"))
    .map((l) => l.replace(/^[*\-–]\s+/, "• "))
    .filter((l, i, arr) => arr.indexOf(l) === i);
}

async function main() {
  const { db, schema } = await import("../src/db");
  const { hashPassword } = await import("../src/lib/password");
  const { brands, categories, products, productCategories, productImages, users, dealers, settings, discountTiers } = schema;

  // --- Ürünler ---
  const file = "data/motofit/products.json";
  const scraped: Scraped[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const brandSlugs = new Set(scraped.map((p) => p.brandSlug).filter(Boolean));
  let added = 0;
  const usedSkus = new Map<string, string>();

  for (const p of scraped) {
    if (!p.sku || !p.name) {
      console.warn(`Atlandı (kod ya da ad yok): ${p.sourceUrl}`);
      continue;
    }
    const clash = usedSkus.get(p.sku);
    if (clash && clash !== p.slug) {
      console.warn(`Atlandı (aynı stok kodu iki üründe): ${p.sku} → ${p.slug} ve ${clash}`);
      continue;
    }
    usedSkus.set(p.sku, p.slug);

    let brandId: number | null = null;
    if (p.brandSlug) {
      const [b] = await db
        .insert(brands)
        .values({ slug: p.brandSlug, name: p.brand })
        .onConflictDoUpdate({ target: brands.slug, set: { name: p.brand } })
        .returning({ id: brands.id });
      brandId = b.id;
    }

    const content = { name: p.name, slug: p.slug, brandId, description: cleanDescription(p.description), source: "motofit", sourceUrl: p.sourceUrl };
    const existing = await db.query.products.findFirst({ where: eq(products.sku, p.sku), columns: { id: true } });
    let productId: number;
    if (existing) {
      productId = existing.id;
      await db.update(products).set({ ...content, updatedAt: new Date() }).where(eq(products.id, productId));
    } else {
      const [row] = await db.insert(products).values({ sku: p.sku, ...content }).returning({ id: products.id });
      productId = row.id;
      added++;
    }

    await db.delete(productImages).where(eq(productImages.productId, productId));
    if (p.images.length)
      await db.insert(productImages).values(p.images.map((url, i) => ({ productId, url, sortOrder: i })));

    await db.delete(productCategories).where(eq(productCategories.productId, productId));
    for (const c of p.categories.filter((c) => !brandSlugs.has(c.slug))) {
      const [cat] = await db
        .insert(categories)
        .values({ slug: c.slug, name: titleCase(c.name) })
        .onConflictDoUpdate({ target: categories.slug, set: { name: titleCase(c.name) } })
        .returning({ id: categories.id });
      await db.insert(productCategories).values({ productId, categoryId: cat.id }).onConflictDoNothing();
    }
  }
  console.log(`Ürünler: ${scraped.length} kayıt okundu, ${added} yeni ürün eklendi.`);

  // --- Ayarlar ---
  await db
    .insert(settings)
    .values([
      // Başlangıç kuru; yönetim panelinden güncellenir.
      { key: "usdTryRate", value: "51.3241" },
      { key: "contact", value: { phone: "", whatsapp: "", email: "", address: "" } },
    ])
    .onConflictDoNothing();
  // Toplantıda örnek verilen basamak: 100.000 TL üzeri %5. Kesin oranlar panelden girilir.
  await db.insert(discountTiers).values({ minTotalTryKurus: 100_000_00, percentBp: 500 }).onConflictDoNothing();

  // --- Yerel test hesapları ---
  const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_DEALER_EMAIL, DEMO_DEALER_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    await db
      .insert(users)
      .values({ email: ADMIN_EMAIL, passwordHash: await hashPassword(ADMIN_PASSWORD), name: "Yönetici", role: "admin" })
      .onConflictDoNothing();
  }
  if (DEMO_DEALER_EMAIL && DEMO_DEALER_PASSWORD) {
    const has = await db.query.users.findFirst({ where: eq(users.email, DEMO_DEALER_EMAIL) });
    if (!has) {
      const [dealer] = await db
        .insert(dealers)
        .values({
          companyName: "Örnek Motor (test bayisi)",
          taxId: "1234567890",
          taxOffice: "Test",
          contactName: "Test Bayi",
          phone: "0000 000 00 00",
          city: "İstanbul",
          address: "Test adresi",
          tier: 2,
          status: "approved",
        })
        .returning({ id: dealers.id });
      await db.insert(users).values({
        email: DEMO_DEALER_EMAIL,
        passwordHash: await hashPassword(DEMO_DEALER_PASSWORD),
        name: "Test Bayi",
        role: "dealer",
        dealerId: dealer.id,
      });
    }
  }

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(products);
  console.log(`Veritabanında toplam ${n} ürün var.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
