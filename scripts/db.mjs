// Yerel geliştirme için gerçek bir PostgreSQL sunucusu başlatır (ayrıca kurulum gerektirmez).
// Kullanım: npm run db   — Ctrl+C ile durur. Canlıda DATABASE_URL yönetilen bir Postgres'i gösterir.
//
// PostgreSQL Windows'ta ASCII dışı karakter içeren yollarda çalışmıyor. Bu yüzden hem program dosyaları
// (embedded-postgres paketinden kopyalanır) hem veriler kullanıcı klasöründe, ~/.thulga-dev altında tutulur.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 54329;
const USER = "thulga";
const PASSWORD = "thulga";
const DB = "thulga";

const home = process.env.THULGA_DEV_DIR ?? path.join(os.homedir(), ".thulga-dev");
const binRoot = path.join(home, "pg");
const dataDir = path.join(home, "pgdata");
const platformPkg = `${{ win32: "windows", darwin: "darwin", linux: "linux" }[process.platform]}-${process.arch}`;
const exe = (name) => path.join(binRoot, "bin", process.platform === "win32" ? `${name}.exe` : name);

if (!existsSync(exe("postgres"))) {
  const src = path.resolve("node_modules/@embedded-postgres", platformPkg, "native");
  if (!existsSync(src)) throw new Error(`PostgreSQL dosyaları bulunamadı: ${src} (npm install çalıştırın)`);
  console.log("PostgreSQL dosyaları kopyalanıyor (yalnızca ilk çalıştırmada)…");
  // fs.cpSync, Windows'ta ASCII dışı kaynak yollarında çöküyor; bu yüzden elle kopyalanır.
  const copyDir = (from, to) => {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const [a, b] = [path.join(from, entry.name), path.join(to, entry.name)];
      if (entry.isDirectory()) copyDir(a, b);
      else copyFileSync(a, b);
    }
  };
  copyDir(src, binRoot);
}

const run = (name, args) => {
  const r = spawnSync(exe(name), args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${name} başarısız:\n${r.stderr || r.stdout}`);
};

const fresh = !existsSync(path.join(dataDir, "PG_VERSION"));
if (fresh) {
  const pwFile = path.join(home, "pwfile");
  writeFileSync(pwFile, PASSWORD);
  run("initdb", ["-D", dataDir, "-U", USER, `--pwfile=${pwFile}`, "--auth=scram-sha-256", "--locale=C", "--encoding=UTF8"]);
  rmSync(pwFile);
}

const server = spawn(exe("postgres"), ["-D", dataDir, "-p", String(PORT), "-c", "listen_addresses=localhost"], {
  stdio: ["ignore", "ignore", "pipe"],
});
let ready = false;
server.stderr.on("data", (chunk) => {
  const text = String(chunk);
  if (!ready && text.includes("ready to accept connections")) {
    ready = true;
    if (fresh) {
      const r = spawnSync(exe("postgres"), ["--version"], { encoding: "utf8" });
      console.log(r.stdout.trim());
      const { default: postgres } = awaitImport;
      const sql = postgres({ host: "localhost", port: PORT, user: USER, password: PASSWORD, database: "postgres" });
      sql.unsafe(`create database ${DB}`).then(
        () => sql.end().then(announce),
        (e) => {
          console.error(e.message);
          process.exit(1);
        },
      );
    } else announce();
  }
  if (/FATAL|PANIC/.test(text)) process.stderr.write(text);
});
server.on("exit", (code) => process.exit(code ?? 0));

const awaitImport = await import("postgres");
function announce() {
  console.log(`PostgreSQL hazır: postgres://${USER}:${PASSWORD}@localhost:${PORT}/${DB}`);
}

const stop = () => server.kill("SIGINT");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
