import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { getFacets, listProducts } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { ArrowRight, Check } from "@/components/icons";

const STEPS = [
  {
    title: "Bayi başvurusu yapın",
    text: "Firma bilgilerinizi girin. Başvurunuzu inceleyip hesabınızı onaylıyoruz.",
  },
  {
    title: "Size özel fiyatları görün",
    text: "Giriş yaptığınızda her ürünün yanında bayi fiyatınız ve güncel stok durumu görünür.",
  },
  {
    title: "Sipariş listenizi gönderin",
    text: "Ürünleri listenize ekleyip tek adımda gönderin. Onaylanan siparişler ertesi gün kargoya verilir.",
  },
];

export default async function HomePage() {
  "use cache";
  cacheLife("hours");
  const [{ items, total }, facets] = await Promise.all([listProducts({}), getFacets()]);
  const featured = items.filter((p) => p.image).slice(0, 8);
  const hero = featured[0];

  return (
    <>
      <section className="border-b border-line/70">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div>
            <p className="eyebrow">Bayilere özel toptan satış</p>
            <h1 className="display mt-5 text-[2.6rem] leading-[1.05] sm:text-6xl lg:text-[4.4rem]">
              Motosiklet ekipmanında güvenilir tedarik.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Kask, ekipman ve aksesuarları tek yerden inceleyin. Bayi hesabınızla fiyatlarınızı görün, siparişinizi
              dakikalar içinde verin.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/urunler" className="btn btn-primary h-14 px-8 text-base">
                Ürünleri inceleyin <ArrowRight />
              </Link>
              <Link href="/bayilik" className="btn btn-secondary h-14 px-8 text-base">
                Bayi olun
              </Link>
            </div>
            <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-line pt-6">
              <div>
                <dt className="text-sm text-muted">Ürün</dt>
                <dd className="display text-3xl tabular-nums">{total}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Marka</dt>
                <dd className="display text-3xl tabular-nums">{facets.brands.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Kargo</dt>
                <dd className="display text-3xl">Ertesi gün</dd>
              </div>
            </dl>
          </div>
          {hero?.image && (
            <Link href={`/urunler/${hero.slug}`} className="group relative block">
              <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-ivory">
                <Image
                  src={hero.image}
                  alt={hero.name}
                  fill
                  priority
                  sizes="(min-width: 768px) 45vw, 100vw"
                  className="object-contain p-10 mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-4 rounded-2xl bg-white/90 px-5 py-4 backdrop-blur">
                <div className="min-w-0">
                  {hero.brand && <p className="eyebrow">{hero.brand}</p>}
                  <p className="truncate font-semibold">{hero.name}</p>
                </div>
                <ArrowRight className="shrink-0" />
              </div>
            </Link>
          )}
        </div>
      </section>

      {facets.categories.length > 0 && (
        <section className="container-page py-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="display text-3xl sm:text-4xl">Kategoriler</h2>
            <Link href="/urunler" className="link text-sm">Tüm ürünler</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {facets.categories.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/urunler?kategori=${c.slug}`}
                  className="flex h-full items-center justify-between gap-3 rounded-2xl border border-line bg-white px-5 py-5 transition-colors hover:border-ink"
                >
                  <span className="font-semibold leading-snug">{c.name}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featured.length > 0 && (
        <section className="container-page pb-20">
          <h2 className="display text-3xl sm:text-4xl">Öne çıkan ürünler</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/urunler" className="btn btn-secondary">
              {total} ürünün tamamını görün <ArrowRight />
            </Link>
          </div>
        </section>
      )}

      <section className="bg-ivory">
        <div className="container-page py-20">
          <p className="eyebrow">Nasıl çalışır</p>
          <h2 className="display mt-4 max-w-2xl text-3xl sm:text-4xl">Üç adımda bayi siparişi</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t border-ink/15 pt-6">
                <span className="display text-5xl text-brass">{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page py-20">
        <div className="grid items-center gap-8 rounded-[2rem] bg-ink px-8 py-14 text-ivory md:grid-cols-[1.3fr_1fr] md:px-14">
          <div>
            <h2 className="display text-3xl sm:text-4xl">Bayimiz olun, fiyatlarınızı hemen görün.</h2>
            <ul className="mt-6 space-y-2.5 text-ivory/80">
              {["Bayi sınıfınıza özel fiyat listesi", "Sipariş tutarına göre ek iskonto", "Sipariş ve kargo takibi tek ekranda"].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <Check className="shrink-0 text-brass" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/bayilik" className="btn btn-light h-14 px-8 text-base">
              Başvuru yapın <ArrowRight />
            </Link>
            <Link href="/giris" className="btn h-14 border border-ivory/25 px-8 text-base text-ivory hover:bg-ivory/10">
              Giriş yapın
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
