"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyDealerApplication } from "@/lib/notify";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, destroySession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { FormState } from "@/lib/form";

// Yalnızca site içi yollara yönlendir (açık yönlendirme önlemi).
const safeNext = (value: FormDataEntryValue | null) => {
  const s = typeof value === "string" ? value : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : null;
};

// Aynı e-posta için 15 dakikada en fazla 8 hatalı deneme. Sayaç veritabanında durur; sunucusuz ortamda da geçerlidir.
const MAX_FAILED = 8;

async function tooManyAttempts(email: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.email, email), gt(schema.loginAttempts.createdAt, sql`now() - interval '15 minutes'`)));
  return (row?.n ?? 0) >= MAX_FAILED;
}

// Bayi ve yönetici girişleri ayrıdır: bayi formu yönetici hesabını, yönetici formu bayi hesabını kabul etmez.
// Yanlış formda da aynı genel hata döner; hesabın türü dışarıya sızmaz.
async function authenticate(formData: FormData, role: "dealer" | "admin"): Promise<{ userId: number } | { state: FormState }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { state: { error: "E-posta ve şifrenizi girin.", values: { email } } };
  if (await tooManyAttempts(email))
    return { state: { error: "Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra yeniden deneyin.", values: { email } } };

  const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  // Kullanıcı yoksa da aynı süre harcansın diye sahte bir özet doğrulanır.
  const ok = await verifyPassword(password, user?.passwordHash ?? "scrypt$00$00");
  if (!user || !ok || user.role !== role) {
    await db.insert(schema.loginAttempts).values({ email });
    return { state: { error: "E-posta ya da şifre hatalı.", values: { email } } };
  }
  await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, email));
  return { userId: user.id };
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const result = await authenticate(formData, "dealer");
  if ("state" in result) return result.state;
  await createSession(result.userId);
  const next = safeNext(formData.get("sonra"));
  redirect(next && !next.startsWith("/yonetim") ? next : "/urunler");
}

export async function adminLogin(_: FormState, formData: FormData): Promise<FormState> {
  const result = await authenticate(formData, "admin");
  if ("state" in result) return result.state;
  await createSession(result.userId);
  redirect("/yonetim");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function adminLogout() {
  await destroySession();
  redirect("/yonetim/giris");
}

const applicationSchema = z.object({
  companyName: z.string().trim().min(2, "Firma adını girin."),
  taxId: z
    .string()
    .trim()
    .regex(/^\d{10,11}$/, "Vergi no 10, TC kimlik no 11 haneli olmalı."),
  taxOffice: z.string().trim().max(80).optional(),
  contactName: z.string().trim().min(2, "Ad soyad girin."),
  phone: z
    .string()
    .trim()
    .regex(/^[\d\s+()-]{10,20}$/, "Geçerli bir telefon numarası girin."),
  city: z.string().trim().min(2, "Şehir girin."),
  address: z.string().trim().min(10, "Açık adresinizi girin."),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin."),
  password: z.string().min(8, "Şifre en az 8 karakter olmalı."),
});

export async function applyForDealership(_: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData);
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) if (k !== "password" && typeof v === "string") values[k] = v;
  const parsed = applicationSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Lütfen işaretli alanları düzeltin.", fieldErrors, values };
  }
  const d = parsed.data;

  const existing = await db.query.users.findFirst({ where: eq(schema.users.email, d.email), columns: { id: true } });
  if (existing) return { error: "Bu e-posta ile bir hesap zaten var.", fieldErrors: { email: "Giriş yapmayı deneyin." }, values };

  const passwordHash = await hashPassword(d.password);
  const created = await db.transaction(async (tx) => {
    const [dealer] = await tx
      .insert(schema.dealers)
      .values({
        companyName: d.companyName,
        taxId: d.taxId,
        taxOffice: d.taxOffice || null,
        contactName: d.contactName,
        phone: d.phone,
        city: d.city,
        address: d.address,
      })
      .returning({ id: schema.dealers.id });
    const [user] = await tx
      .insert(schema.users)
      .values({ email: d.email, passwordHash, name: d.contactName, role: "dealer", dealerId: dealer.id })
      .returning({ id: schema.users.id });
    return { userId: user.id, dealerId: dealer.id };
  });
  after(() => notifyDealerApplication(created.dealerId));

  await createSession(created.userId);
  redirect("/hesabim");
}
