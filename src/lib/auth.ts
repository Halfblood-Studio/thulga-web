import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const COOKIE = "thulga_oturum";
const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "dealer";
  dealer: { id: number; companyName: string; tier: number; status: "pending" | "approved" | "rejected" } | null;
};

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)));
  store.delete(COOKIE);
}

// İstek başına bir kez çalışır (React cache); her çağrıda oturum veritabanından doğrulanır.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      dealerId: schema.dealers.id,
      companyName: schema.dealers.companyName,
      tier: schema.dealers.tier,
      status: schema.dealers.status,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .leftJoin(schema.dealers, eq(schema.dealers.id, schema.users.dealerId))
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, sql`now()`)));
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    dealer:
      row.dealerId && row.companyName && row.tier && row.status
        ? { id: row.dealerId, companyName: row.companyName, tier: row.tier, status: row.status }
        : null,
  };
});

export type ApprovedDealer = CurrentUser & { dealer: NonNullable<CurrentUser["dealer"]> };

// Onaylı bayi mi? Fiyat görme ve sipariş verme yetkisinin tek ölçütü budur.
export function isApprovedDealer(user: CurrentUser | null): user is ApprovedDealer {
  return !!user && user.role === "dealer" && user.dealer?.status === "approved";
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/yonetim/giris");
  if (user.role !== "admin") redirect("/");
  return user;
}

export async function requireDealer(next = "/hesabim"): Promise<ApprovedDealer> {
  const user = await getCurrentUser();
  if (!user) redirect(`/giris?sonra=${encodeURIComponent(next)}`);
  if (!isApprovedDealer(user)) redirect(user.role === "admin" ? "/yonetim" : "/hesabim");
  return user;
}
