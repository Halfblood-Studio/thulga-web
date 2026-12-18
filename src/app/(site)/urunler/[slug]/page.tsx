import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser, isApprovedDealer } from "@/lib/auth";
import { getPricesForTier, getProductBySlug, listProductSlugs, type ProductDetail } from "@/lib/catalog";
import { formatTry, formatUsd, usdCentsToTryKurus } from "@/lib/money";
import { getSettings, whatsappLink } from "@/lib/settings";
import { AddToList } from "@/components/add-to-list";
import { Gallery } from "@/components/gallery";
import { StockBadge } from "@/components/product-card";
import { Lock, WhatsApp } from "@/components/icons";

// Ürün sayfalarının sabit bölümü (görseller, ad, açıklama) derlemede üretilir; yalnızca fiyat/stok paneli istek anında gelir.
// Sonradan eklenen ürünler ilk ziyarette üretilir. Katalog boşsa derleme en az bir parametre ister; yer tutucu "bulunamadı" sayfasına düşer.
export async function generateStaticParams() {
  const slugs = await listProductSlugs();
  return (slugs.length ? slugs : ["-"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/urunler/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Ürün bulunamadı" };
  return {
    title: product.name,
    description: product.description.slice(0, 3).join(" ").replace(/[•*] /g, "").slice(0, 160) || product.name,
  };
}

async function PurchasePanel({ product }: { product: ProductDetail }) {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);

  if (!isApprovedDealer(user)) {
    return (
      <div className="rounded-2xl bg-ivory p-6">
        <p className="flex items-center gap-2 font-semibold">
          <Lock width={18} height={18} /> Fiyat ve stok bilgisi bayilere özeldir
        </p>
        {user?.dealer ? (
          <p className="mt-2 text-sm text-muted">
            Bayi başvurunuz {user.dealer.status === "pending" ? "inceleniyor" : "onaylanmadı"}. Onaylandığında fiyatları burada göreceksiniz.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">Giriş yapın ya da bayi başvurusunda bulunun.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/giris?sonra=/urunler/${product.slug}`} className="btn btn-primary">Bayi girişi</Link>
              <Link href="/bayilik" className="btn btn-secondary">Bayi olun</Link>
            </div>
          </>
        )}
        {settings.contact.whatsapp && (
          <a
            href={whatsappLink(settings.contact.whatsapp, `Merhaba, ${product.name} (${product.sku}) hakkında bilgi almak istiyorum.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="link mt-5 inline-flex items-center gap-2 text-sm"
          >
            <WhatsApp width={18} height={18} /> Bu ürünü WhatsApp’tan sorun
          </a>
        )}
      </div>
    );
  }

  const price = (await getPricesForTier(user.dealer.tier, [product.id])).get(product.id);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {price != null ? (
          <div>
            <p className="text-sm text-muted">Bayi fiyatınız</p>
            <p className="display text-4xl tabular-nums">{formatUsd(price)}</p>
            {settings.usdTryRate && (
              <p className="mt-1 text-sm text-muted">Yaklaşık {formatTry(usdCentsToTryKurus(price, settings.usdTryRate))}</p>
            )}
          </div>
        ) : (
          <p className="text-muted">Bu ürün için fiyat henüz tanımlanmadı. Lütfen bizimle iletişime geçin.</p>
        )}
        <StockBadge stock={product.stock} />
      </div>
      {price != null && product.stock > 0 && <AddToList productId={product.id} maxQuantity={product.stock} />}
    </div>
  );
}

async function ProductView({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  // Kaynak metinde madde işareti "•", "*" ya da "-" olabiliyor.
  const bulletRe = /^[•*\-–]\s+/;
  const bullets = product.description.filter((l) => bulletRe.test(l)).map((l) => l.replace(bulletRe, ""));
  const paragraphs = product.description.filter((l) => !bulletRe.test(l) && l !== product.name);

  return (
    <>
      <nav aria-label="Konum" className="text-sm text-muted">
        <Link href="/urunler" className="hover:text-ink">Ürünler</Link>
        {product.categories[0] && (
          <>
            <span className="mx-2">/</span>
            <Link href={`/urunler?kategori=${product.categories[0].slug}`} className="hover:text-ink">
              {product.categories[0].name}
            </Link>
          </>
        )}
      </nav>
      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <Gallery images={product.images} alt={product.name} />
        <div className="lg:py-4">
          {product.brand && (
            <Link href={`/urunler?marka=${product.brand.slug}`} className="eyebrow hover:underline">
              {product.brand.name}
            </Link>
          )}
          <h1 className="display mt-3 text-3xl leading-tight sm:text-[2.6rem]">{product.name}</h1>
          <p className="mt-3 text-sm text-muted">
            Stok kodu: <span className="font-semibold text-ink">{product.sku}</span>
          </p>
          <div className="mt-8">
            <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-ivory" />}>
              <PurchasePanel product={product} />
            </Suspense>
          </div>
          {(bullets.length > 0 || paragraphs.length > 0) && (
            <section className="mt-10 border-t border-line pt-8">
              <h2 className="text-lg font-bold">Ürün bilgisi</h2>
              {paragraphs.length > 0 && (
                <div className="mt-4 space-y-3 leading-relaxed text-ink/80">
                  {paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              )}
              {bullets.length > 0 && (
                <ul className="mt-4 space-y-2.5 text-ink/80">
                  {bullets.map((b, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/urunler/[slug]">) {
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense
        fallback={
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="aspect-square animate-pulse rounded-[2rem] bg-ivory" />
            <div className="space-y-4 py-4">
              <div className="h-4 w-24 animate-pulse rounded bg-ivory" />
              <div className="h-10 w-4/5 animate-pulse rounded bg-ivory" />
              <div className="h-40 animate-pulse rounded-2xl bg-ivory" />
            </div>
          </div>
        }
      >
        <ProductView params={params} />
      </Suspense>
    </div>
  );
}
