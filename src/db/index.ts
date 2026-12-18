import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL tanımlı değil (.env.local dosyasına bakın).");

// Geliştirmede sıcak yeniden yükleme her seferinde yeni bağlantı havuzu açmasın.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };
// İşlem modlu bağlantı havuzlarında (ör. Supabase pooler, port 6543) hazırlanmış sorgular desteklenmez.
const pooled = /:6543\b|pgbouncer=true/.test(url);
const client = globalForDb.pgClient ?? postgres(url, { max: pooled ? 5 : 10, prepare: !pooled });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
