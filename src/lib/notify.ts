import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatPercent, formatTry, formatUsd, orderNumber } from "./money";
import { getOrderWithItems, type OrderWithItems } from "./orders";

// E-posta bildirimleri. SMTP ayarları ortam değişkenlerinden okunur (bkz. .env.example).
// SMTP tanımlı değilse ileti gönderilmez, sunucu günlüğüne yazılır; böylece geliştirme ortamı hesap gerektirmez.
// Bildirim hiçbir zaman asıl işlemi (sipariş, onay) bozmaz: hatalar yutulur ve günlüğe yazılır.

type Mail = { to: string[]; subject: string; text: string };

const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

let transport: Transporter | null | undefined;
function getTransport() {
  if (transport !== undefined) return transport;
  const host = process.env.SMTP_HOST;
  if (!host) return (transport = null);
  const port = Number(process.env.SMTP_PORT || 587);
  transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
  });
  return transport;
}

async function send(mail: Mail) {
  const to = [...new Set(mail.to.filter(Boolean))];
  if (to.length === 0) return;
  try {
    const t = getTransport();
    if (!t) {
      console.log(`[bildirim] SMTP tanımlı değil, e-posta gönderilmedi.\nKime: ${to.join(", ")}\nKonu: ${mail.subject}\n${mail.text}\n`);
      return;
    }
    await t.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject: mail.subject,
      text: mail.text,
    });
  } catch (e) {
    console.error("[bildirim] E-posta gönderilemedi:", mail.subject, e);
  }
}

// Firma tarafındaki alıcılar: ORDER_NOTIFY_EMAIL (virgülle birden çok adres) ya da tüm yönetici hesapları.
async function firmRecipients(): Promise<string[]> {
  const fromEnv = (process.env.ORDER_NOTIFY_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (fromEnv.length) return fromEnv;
  const admins = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.role, "admin"));
  return admins.map((a) => a.email);
}

async function dealerRecipients(dealerId: number): Promise<string[]> {
  const rows = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.dealerId, dealerId));
  return rows.map((r) => r.email);
}

function orderLines(order: OrderWithItems): string {
  const items = order.items.map((i) => `- ${i.quantity} × ${i.name} (${i.sku}) — ${formatUsd(i.unitPriceUsdCents * i.quantity)}`);
  const totals = [
    order.discountBp > 0 ? `Ara toplam: ${formatUsd(order.subtotalUsdCents)}` : null,
    order.discountBp > 0 ? `Tutar iskontosu: ${formatPercent(order.discountBp)}` : null,
    `Toplam: ${formatUsd(order.totalUsdCents)} (${formatTry(order.totalTryKurus)}, kur ${order.usdTryRate.replace(".", ",")})`,
  ].filter(Boolean);
  return [...items, "", ...totals].join("\n");
}

export async function notifyNewOrder(orderId: number) {
  try {
    const order = await getOrderWithItems(orderId);
    if (!order) return;
    const no = orderNumber(order.id, order.createdAt);
    const d = order.dealer;
    await send({
      to: await firmRecipients(),
      subject: `Yeni sipariş ${no} — ${d.companyName}`,
      text: [
        `${d.companyName} yeni bir sipariş gönderdi. Sipariş onayınızı bekliyor; stok onayla birlikte düşer.`,
        "",
        `Sipariş no: ${no}`,
        `Bayi: ${d.companyName} (${d.tier}. sınıf)`,
        `Yetkili: ${d.contactName} · ${d.phone}`,
        "",
        orderLines(order),
        order.note ? `\nBayi notu: ${order.note}` : "",
        "",
        `Siparişi açın: ${siteUrl()}/yonetim/siparisler/${order.id}`,
      ].join("\n"),
    });
  } catch (e) {
    console.error("[bildirim] Yeni sipariş bildirimi hazırlanamadı:", e);
  }
}

export async function notifyOrderStatus(orderId: number, event: "approved" | "shipped" | "cancelled") {
  try {
    const order = await getOrderWithItems(orderId);
    if (!order || order.status !== event) return;
    const no = orderNumber(order.id, order.createdAt);
    const link = `${siteUrl()}/hesabim/siparisler/${order.id}`;
    const body =
      event === "approved"
        ? ["Siparişiniz onaylandı. Ertesi iş günü kargoya verilecek.", "", orderLines(order)]
        : event === "shipped"
          ? ["Siparişiniz kargoya verildi.", "", `Kargo firması: ${order.trackingCarrier}`, `Takip numarası: ${order.trackingNumber}`]
          : ["Siparişiniz iptal edildi. Sorunuz varsa bizimle iletişime geçebilirsiniz."];
    const subject =
      event === "approved" ? `Siparişiniz onaylandı — ${no}` : event === "shipped" ? `Siparişiniz kargoda — ${no}` : `Siparişiniz iptal edildi — ${no}`;
    await send({
      to: await dealerRecipients(order.dealerId),
      subject,
      text: [`Sayın ${order.dealer.contactName},`, "", ...body, "", `Sipariş ayrıntıları: ${link}`, "", "Thulga"].join("\n"),
    });
  } catch (e) {
    console.error("[bildirim] Sipariş durumu bildirimi hazırlanamadı:", e);
  }
}

export async function notifyDealerApplication(dealerId: number) {
  try {
    const d = await db.query.dealers.findFirst({ where: eq(schema.dealers.id, dealerId) });
    if (!d) return;
    await send({
      to: await firmRecipients(),
      subject: `Yeni bayi başvurusu — ${d.companyName}`,
      text: [
        "Yeni bir bayi başvurusu onayınızı bekliyor.",
        "",
        `Firma: ${d.companyName}`,
        `Vergi / TC no: ${d.taxId}${d.taxOffice ? ` · ${d.taxOffice}` : ""}`,
        `Yetkili: ${d.contactName} · ${d.phone}`,
        `Adres: ${d.address}, ${d.city}`,
        "",
        `Başvuruyu açın: ${siteUrl()}/yonetim/bayiler`,
      ].join("\n"),
    });
  } catch (e) {
    console.error("[bildirim] Bayi başvurusu bildirimi hazırlanamadı:", e);
  }
}

export async function notifyDealerApproved(dealerId: number) {
  try {
    const d = await db.query.dealers.findFirst({ where: eq(schema.dealers.id, dealerId) });
    if (!d || d.status !== "approved") return;
    await send({
      to: await dealerRecipients(dealerId),
      subject: "Bayi hesabınız onaylandı — Thulga",
      text: [
        `Sayın ${d.contactName},`,
        "",
        `${d.companyName} için bayi hesabınız onaylandı. Giriş yaparak fiyatlarınızı görebilir ve sipariş verebilirsiniz.`,
        "",
        `Giriş: ${siteUrl()}/giris`,
        "",
        "Thulga",
      ].join("\n"),
    });
  } catch (e) {
    console.error("[bildirim] Bayi onayı bildirimi hazırlanamadı:", e);
  }
}
