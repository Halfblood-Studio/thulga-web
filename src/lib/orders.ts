import "server-only";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { computeTotals, type Totals } from "./money";
import { getDiscountTiers, getSettings } from "./settings";

const { cartItems, products, productPrices, productImages, orders, orderItems } = schema;

// Kullanıcıya gösterilebilecek iş kuralı hatası.
export class OrderError extends Error {}

export type CartLine = {
  productId: number;
  sku: string;
  slug: string;
  name: string;
  image: string | null;
  quantity: number;
  stock: number;
  isActive: boolean;
  unitPriceUsdCents: number | null;
};

export async function getCart(dealerId: number, tier: number): Promise<CartLine[]> {
  return db
    .select({
      productId: products.id,
      sku: products.sku,
      slug: products.slug,
      name: products.name,
      image: sql<string | null>`(
        select ${productImages.url} from ${productImages}
        where ${productImages.productId} = ${products.id}
        order by ${productImages.sortOrder} limit 1
      )`,
      quantity: cartItems.quantity,
      stock: products.stock,
      isActive: products.isActive,
      unitPriceUsdCents: productPrices.priceUsdCents,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .leftJoin(productPrices, and(eq(productPrices.productId, products.id), eq(productPrices.tier, tier)))
    .where(eq(cartItems.dealerId, dealerId))
    .orderBy(asc(products.name));
}

export async function getCartCount(dealerId: number): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${cartItems.quantity}), 0)::int` })
    .from(cartItems)
    .where(eq(cartItems.dealerId, dealerId));
  return row?.n ?? 0;
}

// Bir satırın sipariş edilmesine engel olan durum; yoksa null.
export function lineProblem(line: CartLine): string | null {
  if (!line.isActive) return "Bu ürün artık satışta değil.";
  if (line.unitPriceUsdCents == null) return "Bu ürün için fiyat tanımlı değil.";
  if (line.stock <= 0) return "Stokta yok.";
  if (line.quantity > line.stock) return `Stokta yalnızca ${line.stock} adet var.`;
  return null;
}

export async function getCartSummary(dealerId: number, tier: number) {
  const [lines, settings, tiers] = await Promise.all([getCart(dealerId, tier), getSettings(), getDiscountTiers()]);
  const priced = lines.filter((l) => l.unitPriceUsdCents != null) as (CartLine & { unitPriceUsdCents: number })[];
  const totals: Totals | null = settings.usdTryRate ? computeTotals(priced, settings.usdTryRate, tiers) : null;
  return { lines, totals, rate: settings.usdTryRate, tiers };
}

export async function placeOrder(dealerId: number, tier: number, note: string | null): Promise<number> {
  const [settings, tiers] = await Promise.all([getSettings(), getDiscountTiers()]);
  const rate = settings.usdTryRate;
  if (!rate) throw new OrderError("Döviz kuru henüz tanımlanmadı. Lütfen bizimle iletişime geçin.");

  return db.transaction(async (tx) => {
    // Sepet satırları kilitlenir: aynı bayi iki sekmeden aynı anda sipariş veremez.
    await tx.execute(sql`select 1 from ${cartItems} where ${cartItems.dealerId} = ${dealerId} for update`);
    const lines = await tx
      .select({
        productId: products.id,
        sku: products.sku,
        slug: products.slug,
        name: products.name,
        image: sql<string | null>`null`,
        quantity: cartItems.quantity,
        stock: products.stock,
        isActive: products.isActive,
        unitPriceUsdCents: productPrices.priceUsdCents,
      })
      .from(cartItems)
      .innerJoin(products, eq(products.id, cartItems.productId))
      .leftJoin(productPrices, and(eq(productPrices.productId, products.id), eq(productPrices.tier, tier)))
      .where(eq(cartItems.dealerId, dealerId));

    if (lines.length === 0) throw new OrderError("Sipariş listeniz boş.");
    for (const line of lines) {
      const problem = lineProblem(line);
      if (problem) throw new OrderError(`${line.name}: ${problem}`);
    }

    const priced = lines.map((l) => ({ ...l, unitPriceUsdCents: l.unitPriceUsdCents! }));
    const totals = computeTotals(priced, rate, tiers);
    const [order] = await tx
      .insert(orders)
      .values({
        dealerId,
        usdTryRate: rate,
        subtotalUsdCents: totals.subtotalUsdCents,
        discountBp: totals.discountBp,
        totalUsdCents: totals.totalUsdCents,
        totalTryKurus: totals.totalTryKurus,
        note,
      })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(
      priced.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        sku: l.sku,
        name: l.name,
        quantity: l.quantity,
        unitPriceUsdCents: l.unitPriceUsdCents,
      })),
    );
    await tx.delete(cartItems).where(eq(cartItems.dealerId, dealerId));
    return order.id;
  });
}

async function lockOrder(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], orderId: number) {
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
  if (!order) throw new OrderError("Sipariş bulunamadı.");
  return order;
}

// Onay: stok bu anda düşer. Herhangi bir kalemde stok yetmezse hiçbir şey değişmez.
export async function approveOrder(orderId: number) {
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.status !== "pending") throw new OrderError("Yalnızca onay bekleyen sipariş onaylanabilir.");
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    for (const item of items) {
      const updated = await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${item.quantity}`, updatedAt: new Date() })
        .where(and(eq(products.id, item.productId), gte(products.stock, item.quantity)))
        .returning({ id: products.id });
      if (updated.length === 0) throw new OrderError(`Stok yetersiz: ${item.name} (${item.sku}), istenen ${item.quantity} adet.`);
    }
    await tx.update(orders).set({ status: "approved", approvedAt: new Date() }).where(eq(orders.id, orderId));
  });
}

export async function shipOrder(orderId: number, carrier: string, trackingNumber: string) {
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.status !== "approved" && order.status !== "shipped")
      throw new OrderError("Yalnızca onaylanmış sipariş kargoya verilebilir.");
    await tx
      .update(orders)
      .set({ status: "shipped", shippedAt: order.shippedAt ?? new Date(), trackingCarrier: carrier, trackingNumber })
      .where(eq(orders.id, orderId));
  });
}

// İptal: onaylanmış siparişte düşülen stok geri eklenir. Kargolanmış sipariş iptal edilemez.
export async function cancelOrder(orderId: number, onlyForDealerId?: number) {
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (onlyForDealerId !== undefined) {
      if (order.dealerId !== onlyForDealerId) throw new OrderError("Sipariş bulunamadı.");
      if (order.status !== "pending") throw new OrderError("Onaylanmış sipariş için lütfen bizimle iletişime geçin.");
    }
    if (order.status === "cancelled") return;
    if (order.status === "shipped") throw new OrderError("Kargolanmış sipariş iptal edilemez.");
    if (order.status === "approved") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${item.quantity}`, updatedAt: new Date() })
          .where(eq(products.id, item.productId));
      }
    }
    await tx.update(orders).set({ status: "cancelled", cancelledAt: new Date() }).where(eq(orders.id, orderId));
  });
}

export const ORDER_STATUS_LABEL = {
  pending: "Onay bekliyor",
  approved: "Onaylandı",
  shipped: "Kargoya verildi",
  cancelled: "İptal edildi",
} as const;

export async function getOrderWithItems(orderId: number) {
  if (!Number.isInteger(orderId) || orderId <= 0) return null;
  return (
    (await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
      with: { items: { orderBy: asc(orderItems.id) }, dealer: true },
    })) ?? null
  );
}

export type OrderWithItems = NonNullable<Awaited<ReturnType<typeof getOrderWithItems>>>;
