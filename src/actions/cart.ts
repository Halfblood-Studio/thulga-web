"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { refresh, revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, isApprovedDealer } from "@/lib/auth";
import { OrderError, cancelOrder, placeOrder } from "@/lib/orders";
import { notifyNewOrder } from "@/lib/notify";
import type { FormState } from "@/lib/form";

const { cartItems, products } = schema;
const MAX_QTY = 9999;

async function dealerOrError() {
  const user = await getCurrentUser();
  return isApprovedDealer(user) ? user : null;
}

const toInt = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
};

export async function addToCart(_: FormState, formData: FormData): Promise<FormState> {
  const user = await dealerOrError();
  if (!user) return { error: "Sipariş listesi için bayi girişi yapın." };
  const productId = toInt(formData.get("productId"));
  const quantity = toInt(formData.get("quantity") ?? "1");
  if (!(productId > 0) || !(quantity > 0) || quantity > MAX_QTY) return { error: "Geçersiz adet." };

  const product = await db.query.products.findFirst({
    where: and(eq(products.id, productId), eq(products.isActive, true)),
    columns: { id: true, stock: true },
  });
  if (!product) return { error: "Ürün bulunamadı." };

  const [row] = await db
    .insert(cartItems)
    .values({ dealerId: user.dealer.id, productId, quantity })
    .onConflictDoUpdate({
      target: [cartItems.dealerId, cartItems.productId],
      set: { quantity: sql`least(${cartItems.quantity} + ${quantity}, ${MAX_QTY})` },
    })
    .returning({ quantity: cartItems.quantity });

  refresh();
  const over = row.quantity > product.stock;
  return {
    message: over
      ? `Listeye eklendi. Listenizde ${row.quantity} adet var, stokta ${product.stock} adet.`
      : `Listeye eklendi. Listenizde ${row.quantity} adet var.`,
  };
}

export async function setCartQuantity(formData: FormData) {
  const user = await dealerOrError();
  if (!user) return;
  const productId = toInt(formData.get("productId"));
  const quantity = toInt(formData.get("quantity"));
  if (!(productId > 0) || Number.isNaN(quantity)) return;
  const where = and(eq(cartItems.dealerId, user.dealer.id), eq(cartItems.productId, productId));
  if (quantity <= 0) await db.delete(cartItems).where(where);
  else await db.update(cartItems).set({ quantity: Math.min(quantity, MAX_QTY) }).where(where);
  refresh();
}

export async function submitOrder(_: FormState, formData: FormData): Promise<FormState> {
  const user = await dealerOrError();
  if (!user) return { error: "Sipariş vermek için bayi girişi yapın." };
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000) || null;
  let orderId: number;
  try {
    orderId = await placeOrder(user.dealer.id, user.dealer.tier, note);
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message };
    throw e;
  }
  // Firmaya bildirim yanıt gönderildikten sonra gider; e-posta gecikmesi bayiyi bekletmez.
  after(() => notifyNewOrder(orderId));
  // Üst menüdeki liste sayacı ortak düzende durur; yönlendirmede yenilenmesi için düzen geçersiz kılınır.
  revalidatePath("/", "layout");
  redirect(`/hesabim/siparisler/${orderId}?yeni=1`);
}

export async function cancelOwnOrder(_: FormState, formData: FormData): Promise<FormState> {
  const user = await dealerOrError();
  if (!user) return { error: "Oturumunuz kapanmış." };
  try {
    await cancelOrder(toInt(formData.get("orderId")), user.dealer.id);
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message };
    throw e;
  }
  refresh();
  return { message: "Sipariş iptal edildi." };
}
