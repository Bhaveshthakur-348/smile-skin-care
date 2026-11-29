/**
 * Apply SQL migrations to EVERY clinic database.
 *
 *   npm run db:migrate              # all clinics found in .dev.vars / env
 *   npm run db:migrate -- smile     # only one clinic
 *
 * Reads DB_URL_<CLINIC> from apps/api/.dev.vars (or the real environment in CI).
 * Each file in migrations/ runs once per database, tracked in schema_migrations.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { Pool, neonConfig } from "@neondatabase/serverless";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: join(root, ".dev.vars"), quiet: true });

// Node 22+ ships a global WebSocket; Pool needs it for multi-statement SQL files.
neonConfig.webSocketConstructor = WebSocket;

const only = process.argv[2]?.toLowerCase();
const targets = Object.entries(process.env)
  .filter(([key, value]) => key.startsWith("DB_URL_") && value)
  .map(([key, url]) => ({ clinic: key.slice("DB_URL_".length).toLowerCase(), url: url! }))
  .filter((t) => !only || t.clinic === only);

if (targets.length === 0) {
  console.error("No DB_URL_<CLINIC> variables found. Copy .dev.vars.example to .dev.vars and fill it in.");
  process.exit(1);
}

const migrationsDir = join(root, "migrations");
const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

let failed = false;
for (const { clinic, url } of targets) {
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await pool.query<{ name: string }>("SELECT name FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.name));

    for (const file of files.filter((f) => !applied.has(f))) {
      const sqlText = readFileSync(join(migrationsDir, file), "utf8");
      // Each migration runs in a transaction: all of it or none of it.
      await pool.query(`BEGIN;\n${sqlText}\nINSERT INTO schema_migrations (name) VALUES ('${file}');\nCOMMIT;`);
      console.log(`✔ ${clinic}: applied ${file}`);
    }
    console.log(`✔ ${clinic}: up to date`);
  } catch (err) {
    failed = true;
    console.error(`✘ ${clinic}: migration failed`, err);
  } finally {
    await pool.end();
  }
}
process.exit(failed ? 1 : 0);
