import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser, isApprovedDealer } from "@/lib/auth";
import { PAGE_SIZE, getFacets, getPricesForTier, listProducts, type Facet } from "@/lib/catalog";
import { ProductCard, ProductGridSkeleton } from "@/components/product-card";
import { Lock, Search } from "@/components/icons";

export const metadata: Metadata = {
  title: "Ürünler",
  description: "Thulga ürün kataloğu: motosiklet kaskları, ekipman ve aksesuarlar.",
};

type Params = { kategori?: string; marka?: string; q?: string; sayfa?: string };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

function hrefWith(current: Params, patch: Params) {
  const merged = { ...current, sayfa: undefined, ...patch };
  const qs = new URLSearchParams(Object.entries(merged).filter((e): e is [string, string] => !!e[1]));
  const s = qs.toString();
  return s ? `/urunler?${s}` : "/urunler";
}

function FacetList({ title, items, active, param, current }: { title: string; items: Facet[]; active?: string; param: "kategori" | "marka"; current: Params }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{title}</h2>
      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
        {items.map((item) => {
          const isActive = item.slug === active;
          return (
            <li key={item.slug} className="shrink-0">
              <Link
                href={hrefWith(current, { [param]: isActive ? undefined : item.slug })}
                aria-current={isActive ? "true" : undefined}
                className={`flex items-center justify-between gap-3 rounded-full border px-4 py-2 text-sm font-medium transition-colors lg:rounded-lg lg:border-0 lg:px-3 ${
                  isActive ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink/85 hover:bg-ink/5 lg:bg-transparent"
                }`}
              >
                <span>{item.name}</span>
                <span className={`tabular-nums ${isActive ? "text-ivory/70" : "text-muted"}`}>{item.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

async function Catalog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const current: Params = { kategori: one(sp.kategori), marka: one(sp.marka), q: one(sp.q)?.trim().slice(0, 80), sayfa: one(sp.sayfa) };
  const page = Math.max(1, Number.parseInt(current.sayfa ?? "1", 10) || 1);

  const [user, facets, { items, total }] = await Promise.all([
    getCurrentUser(),
    getFacets(),
    listProducts({ category: current.kategori, brand: current.marka, q: current.q, page }),
  ]);
  const dealer = isApprovedDealer(user) ? user : null;
  const prices = dealer ? await getPricesForTier(dealer.dealer.tier, items.map((p) => p.id)) : null;
  const pages = Math.ceil(total / PAGE_SIZE);
  const hasFilter = !!(current.kategori || current.marka || current.q);
  const activeName =
    facets.categories.find((c) => c.slug === current.kategori)?.name ?? facets.brands.find((b) => b.slug === current.marka)?.name;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
      <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
        <form action="/urunler" role="search">
          {current.kategori && <input type="hidden" name="kategori" value={current.kategori} />}
          {current.marka && <input type="hidden" name="marka" value={current.marka} />}
          <label className="relative block">
            <span className="sr-only">Ürünlerde ara</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width={18} height={18} />
            <input type="search" name="q" defaultValue={current.q} placeholder="Ürün ya da stok kodu" className="field pl-11" />
          </label>
        </form>
        <FacetList title="Kategori" items={facets.categories} active={current.kategori} param="kategori" current={current} />
        <FacetList title="Marka" items={facets.brands} active={current.marka} param="marka" current={current} />
      </aside>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <p className="text-sm text-muted" aria-live="polite">
            <strong className="font-semibold text-ink">{total}</strong> ürün
            {activeName && <> · {activeName}</>}
            {current.q && <> · “{current.q}”</>}
          </p>
          {hasFilter && (
            <Link href="/urunler" className="link text-sm">
              Filtreleri temizle
            </Link>
          )}
        </div>

        {!dealer && (
          <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-ivory px-4 py-3 text-sm text-ink/80">
            <Lock width={16} height={16} className="shrink-0" />
            Fiyatlar yalnızca bayilere gösterilir.
            {user ? (
              <span>Bayi hesabınız onaylandığında fiyatları burada göreceksiniz.</span>
            ) : (
              <>
                <Link href="/giris?sonra=/urunler" className="link">Giriş yapın</Link> ya da
                <Link href="/bayilik" className="link">bayi olun</Link>.
              </>
            )}
          </p>
        )}

        {items.length === 0 ? (
          <div className="py-24 text-center">
            <p className="display text-2xl">Aradığınız ürünü bulamadık.</p>
            <p className="mt-2 text-muted">Farklı bir arama deneyin ya da filtreleri temizleyin.</p>
            <Link href="/urunler" className="btn btn-secondary mt-6">Tüm ürünler</Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
            {items.map((p, i) => (
              <ProductCard key={p.id} product={p} price={prices ? (prices.get(p.id) ?? null) : undefined} priority={i < 4} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Sayfalar" className="mt-12 flex flex-wrap justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={hrefWith(current, { sayfa: n === 1 ? undefined : String(n) })}
                aria-current={n === page ? "page" : undefined}
                className={`flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold tabular-nums ${
                  n === page ? "bg-ink text-ivory" : "border border-line bg-white hover:border-ink"
                }`}
              >
                {n}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/urunler">) {
  return (
    <div className="container-page py-10 sm:py-14">
      <h1 className="display text-4xl sm:text-5xl">Ürünler</h1>
      <div className="mt-8">
        <Suspense
          fallback={
            <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
              <div className="hidden h-64 animate-pulse rounded-2xl bg-ivory lg:block" />
              <ProductGridSkeleton count={12} />
            </div>
          }
        >
          <Catalog searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
