import { Pool, type PoolClient } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __tabletapPool: Pool | undefined;
}

// One shared pool (survives Next.js hot reloads in development)
export const pool =
  global.__tabletapPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
if (process.env.NODE_ENV !== "production") global.__tabletapPool = pool;

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Errors with a message that is safe and friendly to show to staff */
export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
