import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import type { DiscountTier } from "./money";

export type ContactSettings = { phone: string; whatsapp: string; email: string; address: string };

export type SiteSettings = {
  usdTryRate: string | null;
  usdTryRateUpdatedAt: string | null;
  contact: ContactSettings;
};

const EMPTY_CONTACT: ContactSettings = { phone: "", whatsapp: "", email: "", address: "" };

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag("settings");
  cacheLife("hours");
  const rows = await db.select().from(schema.settings);
  const map = new Map(rows.map((r) => [r.key, r]));
  const rate = map.get("usdTryRate");
  return {
    usdTryRate: (rate?.value as string | undefined) ?? null,
    usdTryRateUpdatedAt: rate?.updatedAt.toISOString() ?? null,
    contact: { ...EMPTY_CONTACT, ...((map.get("contact")?.value as Partial<ContactSettings> | undefined) ?? {}) },
  };
}

export async function getDiscountTiers(): Promise<(DiscountTier & { id: number })[]> {
  "use cache";
  cacheTag("settings");
  cacheLife("hours");
  return db
    .select({
      id: schema.discountTiers.id,
      minTotalTryKurus: schema.discountTiers.minTotalTryKurus,
      percentBp: schema.discountTiers.percentBp,
    })
    .from(schema.discountTiers)
    .orderBy(asc(schema.discountTiers.minTotalTryKurus));
}

// WhatsApp bağlantısı için numarayı yalnızca rakamlara indirger ("+90 555 ..." → "90555...").
export const whatsappLink = (number: string, text?: string) => {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
