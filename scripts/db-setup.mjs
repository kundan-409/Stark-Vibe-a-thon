// Creates the tables and fills them with demo data.  Usage: npm run db:setup
import { readFileSync, existsSync } from "node:fs";
import pg from "pg";
import { applySchema, seed } from "../db/seed.mjs";

for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env.local and edit it.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await applySchema(client);
  await seed(client);
  const { rows } = await client.query("SELECT count(*)::int AS n FROM bookings");
  console.log(`TableTap database ready: 12 tables, ${rows[0].n} bookings, 2 people waiting.`);
} catch (err) {
  console.error("Database setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
