/**
 * Create (or reset the password of) a staff login for one clinic.
 *
 *   npm run admin:create -- <clinic> <username> "<Full Name>"
 *
 * The password is asked for interactively so it never lands in shell history.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { hashPassword } from "../src/lib/auth";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: join(root, ".dev.vars"), quiet: true });

const [clinic, username, name] = process.argv.slice(2);
if (!clinic || !username || !name) {
  console.error('Usage: npm run admin:create -- <clinic> <username> "<Full Name>"');
  process.exit(1);
}

const url = process.env[`DB_URL_${clinic.toUpperCase()}`];
if (!url) {
  console.error(`DB_URL_${clinic.toUpperCase()} is not set in apps/api/.dev.vars`);
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = process.env.ADMIN_PASSWORD ?? (await rl.question("Password (min 8 chars): "));
rl.close();
if (password.length < 8) {
  console.error("Password must be at least 8 characters");
  process.exit(1);
}

const sql = neon(url);
await sql`
  INSERT INTO staff_users (username, name, password_hash)
  VALUES (${username.toLowerCase()}, ${name}, ${await hashPassword(password)})
  ON CONFLICT (username) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash`;
console.log(`✔ Staff user "${username}" ready for clinic "${clinic}"`);
