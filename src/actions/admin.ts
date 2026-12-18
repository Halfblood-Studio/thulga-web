"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { OrderError, approveOrder, cancelOrder, shipOrder } from "@/lib/orders";
import { parseAmount, parseRate } from "@/lib/money";
import { notifyDealerApproved, notifyOrderStatus } from "@/lib/notify";
import type { FormState } from "@/lib/form";

const { products, productPrices, dealers, orders, settings, discountTiers } = schema;

// Her eylem yetkiyi kendisi doğrular; arayüzdeki gizleme güvenlik sayılmaz.
async function assertAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/yonetim/giris");
  if (user.role !== "admin") redirect("/");
}

const toInt = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
};

async function runOrderAction(
  orderId: number,
  event: "approved" | "shipped" | "cancelled",
  fn: () => Promise<void>,
  message: string,
): Promise<FormState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message };
    throw e;
  }
  after(() => notifyOrderStatus(orderId, event)); // bayiye e-posta
  updateTag("catalog"); // stok değişmiş olabilir
  return { message };
}

export async function approveOrderAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const orderId = toInt(formData.get("orderId"));
  return runOrderAction(orderId, "approved", () => approveOrder(orderId), "Sipariş onaylandı, stok düşüldü.");
}

export async function cancelOrderAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const orderId = toInt(formData.get("orderId"));
  return runOrderAction(orderId, "cancelled", () => cancelOrder(orderId), "Sipariş iptal edildi.");
}

export async function shipOrderAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const carrier = String(formData.get("carrier") ?? "").trim();
  const tracking = String(formData.get("trackingNumber") ?? "").trim();
  if (!carrier || !tracking) return { error: "Kargo firması ve takip numarasını girin." };
  const orderId = toInt(formData.get("orderId"));
  return runOrderAction(orderId, "shipped", () => shipOrder(orderId, carrier, tracking), "Kargo bilgisi kaydedildi.");
}

export async function setErpSyncedAction(formData: FormData) {
  await assertAdmin();
  const synced = formData.get("synced") === "1";
  await db
    .update(orders)
    .set({ erpSyncedAt: synced ? new Date() : null })
    .where(eq(orders.id, toInt(formData.get("orderId"))));
  refresh();
}

export async function updateProductAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const productId = toInt(formData.get("productId"));
  const stock = toInt(formData.get("stock"));
  if (!(productId > 0)) return { error: "Ürün bulunamadı." };
  if (!(stock >= 0)) return { error: "Stok 0 ya da daha büyük bir tam sayı olmalı." };

  const prices: { tier: number; cents: number | null }[] = [];
  for (const tier of [1, 2, 3]) {
    const raw = String(formData.get(`price${tier}`) ?? "").trim();
    const cents = raw ? parseAmount(raw) : null;
    if (raw && (cents == null || cents <= 0)) return { error: `${tier}. sınıf fiyatı geçersiz. Örnek: 34,50` };
    prices.push({ tier, cents });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(products)
      .set({ stock, isActive: formData.get("isActive") === "on", updatedAt: new Date() })
      .where(eq(products.id, productId));
    for (const { tier, cents } of prices) {
      if (cents == null) {
        await tx.delete(productPrices).where(and(eq(productPrices.productId, productId), eq(productPrices.tier, tier)));
      } else {
        await tx
          .insert(productPrices)
          .values({ productId, tier, priceUsdCents: cents })
          .onConflictDoUpdate({ target: [productPrices.productId, productPrices.tier], set: { priceUsdCents: cents } });
      }
    }
  });
  updateTag("catalog");
  return { message: "Kaydedildi" };
}

export async function updateDealerAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const dealerId = toInt(formData.get("dealerId"));
  const tier = toInt(formData.get("tier"));
  const status = String(formData.get("status"));
  if (![1, 2, 3].includes(tier)) return { error: "Sınıf 1, 2 ya da 3 olmalı." };
  if (status !== "pending" && status !== "approved" && status !== "rejected") return { error: "Geçersiz durum." };
  const [before] = await db.select({ status: dealers.status }).from(dealers).where(eq(dealers.id, dealerId));
  if (!before) return { error: "Bayi bulunamadı." };
  await db.update(dealers).set({ tier, status }).where(eq(dealers.id, dealerId));
  if (status === "approved" && before.status !== "approved") after(() => notifyDealerApproved(dealerId));
  refresh();
  return { message: "Kaydedildi" };
}

export async function updateRateAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const rate = parseRate(String(formData.get("rate") ?? ""));
  if (!rate) return { error: "Geçerli bir kur girin. Örnek: 51,3250" };
  await db
    .insert(settings)
    .values({ key: "usdTryRate", value: rate })
    .onConflictDoUpdate({ target: settings.key, set: { value: rate, updatedAt: new Date() } });
  updateTag("settings");
  return { message: "Kur güncellendi." };
}

export async function updateContactAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const get = (k: string) => String(formData.get(k) ?? "").trim().slice(0, 300);
  const value = { phone: get("phone"), whatsapp: get("whatsapp"), email: get("email"), address: get("address") };
  if (value.whatsapp && value.whatsapp.replace(/\D/g, "").length < 10)
    return { error: "WhatsApp numarasını ülke koduyla girin. Örnek: +90 555 123 45 67" };
  await db
    .insert(settings)
    .values({ key: "contact", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  updateTag("settings");
  return { message: "İletişim bilgileri kaydedildi." };
}

export async function addDiscountTierAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const min = parseAmount(String(formData.get("minTotal") ?? ""));
  const percent = parseAmount(String(formData.get("percent") ?? ""));
  if (min == null || min <= 0) return { error: "Geçerli bir alt tutar girin. Örnek: 100000" };
  if (percent == null || percent <= 0 || percent >= 100_00) return { error: "İskonto oranı 0 ile 100 arasında olmalı." };
  await db
    .insert(discountTiers)
    .values({ minTotalTryKurus: min, percentBp: percent })
    .onConflictDoUpdate({ target: discountTiers.minTotalTryKurus, set: { percentBp: percent } });
  updateTag("settings");
  return { message: "İskonto basamağı kaydedildi." };
}

export async function removeDiscountTierAction(formData: FormData) {
  await assertAdmin();
  await db.delete(discountTiers).where(eq(discountTiers.id, toInt(formData.get("id"))));
  updateTag("settings");
}
