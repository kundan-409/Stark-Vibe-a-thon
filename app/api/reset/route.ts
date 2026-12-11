import { handle } from "@/lib/api";
import { pool } from "@/lib/db";
import { seed } from "@/db/seed.mjs";

/** Reloads fresh demo data (times are relative to now). */
export const POST = () =>
  handle(async () => {
    const client = await pool.connect();
    try {
      await seed(client);
      return { ok: true };
    } finally {
      client.release();
    }
  });
