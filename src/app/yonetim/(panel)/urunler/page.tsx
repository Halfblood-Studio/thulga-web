import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { ProductRow } from "./product-row";

export const metadata: Metadata = { title: "Ürünler ve fiyatlar" };

const { products, brands, productPrices, productImages } = schema;

const FILTERS = [
  { value: undefined, label: "Tümü" },
  { value: "fiyatsiz", label: "Fiyatı eksik" },
  { value: "azalan", label: "Stoğu azalan" },
  { value: "pasif", label: "Satışa kapalı" },
] as const;

// Panel sayfaları hızlı yüklenir; bekleme iskeleti göstermek yerine yeni sayfa hazır olana dek eskisi ekranda kalır.
// (İskelet gösterilince React onu en az ~300 ms tutar; bu her geçişte gereksiz bir gecikme yaratıyordu.)
export const instant = false;

export default async function AdminProducts({ searchParams }: PageProps<"/yonetim/urunler">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const filter = typeof sp.filtre === "string" ? sp.filtre : undefined;

  const conds: (SQL | undefined)[] = [];
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(products.name, like), ilike(products.sku, like), ilike(brands.name, like)));
  }
  if (filter === "fiyatsiz")
    conds.push(sql`(select count(*) from ${productPrices} where ${productPrices.productId} = ${products.id}) < 3`);
  if (filter === "azalan") conds.push(and(eq(products.isActive, true), lte(products.stock, 5)));
  if (filter === "pasif") conds.push(eq(products.isActive, false));

  const price = (tier: number) =>
    sql<number | null>`(select ${productPrices.priceUsdCents} from ${productPrices} where ${productPrices.productId} = ${products.id} and ${productPrices.tier} = ${tier})`;

  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      slug: products.slug,
      name: products.name,
      brand: brands.name,
      stock: products.stock,
      isActive: products.isActive,
      image: sql<string | null>`(select ${productImages.url} from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} limit 1)`,
      price1: price(1),
      price2: price(2),
      price3: price(3),
    })
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .where(and(...conds))
    .orderBy(asc(brands.name), asc(products.name), asc(products.id))
    .limit(300);

  return (
    <>
      <h1 className="display text-4xl">Ürünler ve fiyatlar</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Stok ve üç bayi sınıfının USD fiyatlarını buradan girin. Fiyatı olmayan ürün, o sınıftaki bayiye “fiyat sorunuz”
        olarak görünür ve sipariş edilemez.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <form className="flex-1 sm:max-w-xs">
          {filter && <input type="hidden" name="filtre" value={filter} />}
          <label className="sr-only" htmlFor="q">Ürün ara</label>
          <input id="q" type="search" name="q" defaultValue={q} placeholder="Ürün, marka ya da stok kodu" className="field field-sm h-10" />
        </form>
        <nav aria-label="Filtre" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.label}
              href={f.value ? `/yonetim/urunler?filtre=${f.value}` : "/yonetim/urunler"}
              aria-current={f.value === filter ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${f.value === filter ? "bg-ink text-ivory" : "border border-line bg-white hover:border-ink"}`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <p className="ml-auto text-sm text-muted">{rows.length} ürün</p>
      </div>

      <div className="card mt-5 overflow-x-auto">
        <table className="w-full min-w-[64rem] text-left text-[0.95rem]">
          <thead className="border-b border-line bg-paper text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Ürün</th>
              <th scope="col" className="px-2 py-3 font-semibold">Stok</th>
              <th scope="col" className="px-2 py-3 font-semibold">1. sınıf (USD)</th>
              <th scope="col" className="px-2 py-3 font-semibold">2. sınıf (USD)</th>
              <th scope="col" className="px-2 py-3 font-semibold">3. sınıf (USD)</th>
              <th scope="col" className="px-2 py-3 font-semibold">Satışta</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Kaydet</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-muted">Ürün bulunamadı.</td></tr>
            )}
            {rows.map((p) => (
              <ProductRow key={p.id} product={p} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
