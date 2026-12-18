import Image from "next/image";
import Link from "next/link";
import type { ProductCard as Product } from "@/lib/catalog";
import { formatUsd } from "@/lib/money";
import { QuickAdd } from "./quick-add";

export function ProductImage({ src, alt, sizes, priority }: { src: string | null; alt: string; sizes: string; priority?: boolean }) {
  // Ürün fotoğrafları beyaz zeminli; "multiply" ile zemin kartın fildişi rengine karışır.
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-ivory">
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-contain p-5 mix-blend-multiply" />
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-muted">Görsel yok</div>
      )}
    </div>
  );
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <span className="badge bg-ink/5 text-muted">Stokta yok</span>;
  if (stock <= 5) return <span className="badge bg-warn/10 text-warn">Son {stock} adet</span>;
  return <span className="badge bg-ok/10 text-ok">Stokta</span>;
}

// price: undefined → ziyaretçi (fiyat gösterilmez); null → bayi ama fiyat tanımlı değil.
// Kart tek bir bağlantı değildir: "+" düğmesi bağlantının dışında durur ki ürün sayfası açılmadan listeye eklenebilsin.
export function ProductCard({ product, price, priority }: { product: Product; price?: number | null; priority?: boolean }) {
  const isDealer = price !== undefined;
  const canOrder = price != null && product.stock > 0;
  return (
    <div className="group flex flex-col rounded-2xl border border-transparent p-2 transition-all duration-200 hover:border-line hover:bg-white hover:shadow-card">
      <Link href={`/urunler/${product.slug}`} className="flex flex-1 flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
        <ProductImage
          src={product.image}
          alt={product.name}
          priority={priority}
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
        />
        <div className="flex flex-1 flex-col px-2 pt-4">
          {product.brand && <p className="eyebrow">{product.brand}</p>}
          <h3 className="mt-1.5 line-clamp-2 text-[0.98rem] font-semibold leading-snug text-ink">{product.name}</h3>
          <p className="mt-1 text-xs text-muted">Kod: {product.sku}</p>
        </div>
      </Link>
      {isDealer ? (
        <div className="flex items-end justify-between gap-2 px-2 pb-2 pt-4">
          <div className="min-w-0">
            <p className="text-lg font-bold tabular-nums">
              {price != null ? formatUsd(price) : <span className="text-sm font-medium text-muted">Fiyat sorunuz</span>}
            </p>
            <div className="mt-1.5">
              <StockBadge stock={product.stock} />
            </div>
          </div>
          {canOrder && <QuickAdd productId={product.id} name={product.name} />}
        </div>
      ) : (
        <div className="pb-2" />
      )}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="fade-in-late grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="p-2">
          <div className="aspect-square animate-pulse rounded-xl bg-ivory" />
          <div className="mt-4 h-3 w-16 animate-pulse rounded bg-ivory" />
          <div className="mt-2 h-4 w-4/5 animate-pulse rounded bg-ivory" />
        </div>
      ))}
    </div>
  );
}
