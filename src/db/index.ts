import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL tanımlı değil (.env.local dosyasına bakın).");

// Geliştirmede sıcak yeniden yükleme her seferinde yeni bağlantı havuzu açmasın.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// Supabase havuzu oturum modunda (port 5432) toplam 15 bağlantıya izin verir. Sunucusuz ortamda
// her işlev kopyası kendi havuzunu açtığı için kopya başına az bağlantı tutulur ve boşta kalan
// bağlantı hemen bırakılır. İşlem modu (port 6543) denendi: hazırlanmış sorgularla derleme
// sırasında takılıyor, onlarsız da paketlenmiş sürücüde hata veriyor; o yüzden kullanılmıyor.
const supabasePooler = /\.pooler\.supabase\.com/.test(url);
// pgbouncer benzeri işlem modlu havuzlarda hazırlanmış sorgular desteklenmez.
const transactionPooled = /:6543\b|pgbouncer=true/.test(url);
const client =
  globalForDb.pgClient ??
  postgres(url, {
    max: supabasePooler ? 2 : transactionPooled ? 5 : 10,
    idle_timeout: supabasePooler ? 10 : undefined,
    prepare: !transactionPooled,
  });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
