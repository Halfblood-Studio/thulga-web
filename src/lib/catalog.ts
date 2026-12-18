import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, count, eq, exists, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";

const { products, brands, categories, productCategories, productImages, productPrices } = schema;

export const PAGE_SIZE = 24;

export type ProductCard = {
  id: number;
  sku: string;
  slug: string;
  name: string;
  brand: string | null;
  image: string | null;
  stock: number;
};

export type CatalogQuery = { category?: string; brand?: string; q?: string; page?: number };

const primaryImage = sql<string | null>`(
  select ${productImages.url} from ${productImages}
  where ${productImages.productId} = ${products.id}
  order by ${productImages.sortOrder} limit 1
)`;

function buildWhere({ category, brand, q }: CatalogQuery): SQL | undefined {
  const conds: (SQL | undefined)[] = [eq(products.isActive, true)];
  if (brand) conds.push(eq(brands.slug, brand));
  if (category) {
    conds.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(productCategories)
          .innerJoin(categories, eq(categories.id, productCategories.categoryId))
          .where(and(eq(productCategories.productId, products.id), eq(categories.slug, category))),
      ),
    );
  }
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(or(ilike(products.name, like), ilike(products.sku, like), ilike(brands.name, like)));
  }
  return and(...conds);
}

export async function listProducts(query: CatalogQuery): Promise<{ items: ProductCard[]; total: number }> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");
  const where = buildWhere(query);
  const page = Math.max(1, query.page ?? 1);
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: products.id,
        sku: products.sku,
        slug: products.slug,
        name: products.name,
        brand: brands.name,
        image: primaryImage,
        stock: products.stock,
      })
      .from(products)
      .leftJoin(brands, eq(brands.id, products.brandId))
      .where(where)
      .orderBy(asc(brands.name), asc(products.name), asc(products.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(products).leftJoin(brands, eq(brands.id, products.brandId)).where(where),
  ]);
  return { items, total };
}

export type Facet = { slug: string; name: string; count: number };

export async function getFacets(): Promise<{ categories: Facet[]; brands: Facet[] }> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");
  const [cats, brs] = await Promise.all([
    db
      .select({ slug: categories.slug, name: categories.name, count: count(products.id) })
      .from(categories)
      .innerJoin(productCategories, eq(productCategories.categoryId, categories.id))
      .innerJoin(products, and(eq(products.id, productCategories.productId), eq(products.isActive, true)))
      .groupBy(categories.id)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    db
      .select({ slug: brands.slug, name: brands.name, count: count(products.id) })
      .from(brands)
      .innerJoin(products, and(eq(products.brandId, brands.id), eq(products.isActive, true)))
      .groupBy(brands.id)
      .orderBy(asc(brands.name)),
  ]);
  return { categories: cats, brands: brs };
}

export type ProductDetail = {
  id: number;
  sku: string;
  slug: string;
  name: string;
  brand: { slug: string; name: string } | null;
  description: string[];
  stock: number;
  images: string[];
  categories: { slug: string; name: string }[];
};

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");
  const row = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.isActive, true)),
    with: {
      brand: true,
      images: { orderBy: asc(productImages.sortOrder) },
      categories: { with: { category: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    brand: row.brand ? { slug: row.brand.slug, name: row.brand.name } : null,
    description: row.description,
    stock: row.stock,
    images: row.images.map((i) => i.url),
    categories: row.categories.map((c) => ({ slug: c.category.slug, name: c.category.name })),
  };
}

// Bayi sınıfına özel fiyatlar. Kişiye özel olduğu için önbelleğe alınmaz.
export async function getPricesForTier(tier: number, productIds: number[]): Promise<Map<number, number>> {
  if (productIds.length === 0) return new Map();
  const rows = await db
    .select({ productId: productPrices.productId, price: productPrices.priceUsdCents })
    .from(productPrices)
    .where(and(eq(productPrices.tier, tier), inArray(productPrices.productId, productIds)));
  return new Map(rows.map((r) => [r.productId, r.price]));
}

// Derleme anında önceden üretilecek ürün sayfaları.
export async function listProductSlugs(): Promise<string[]> {
  const rows = await db.select({ slug: products.slug }).from(products).where(eq(products.isActive, true));
  return rows.map((r) => r.slug);
}
