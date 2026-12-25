import { Pool, types, type PoolClient, type QueryResultRow } from "pg";
import { env } from "@/lib/env";

types.setTypeParser(1082, (v) => v);          // date stays "YYYY-MM-DD"
types.setTypeParser(20, (v) => Number(v));    // bigint ids and counts

const g = globalThis as unknown as { identraPool?: Pool };
const pool = () => (g.identraPool ??= new Pool({
  connectionString: env.databaseUrl, max: Number(process.env.DATABASE_POOL_MAX ?? 10), idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 8_000, statement_timeout: 15_000,
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
export type Db = {
  many<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | null>;
};
const wrap = (q: Pool | PoolClient): Db => ({
  many: async (sql, params) => (await q.query<QueryResultRow>(sql, params)).rows as never,
  one: async (sql, params) => ((await q.query<QueryResultRow>(sql, params)).rows[0] ?? null) as never,
});

export const db: Db = {
  many: (s, p) => wrap(pool()).many(s, p),
  one: (s, p) => wrap(pool()).one(s, p),
};

/** Runs `fn` in one transaction. Deadlocks are retried, so `fn` must only touch the database. */
export async function tx<T>(fn: (t: Db) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await once(fn); } catch (e) {
      if (attempt >= 3 || !["40P01", "40001"].includes(pgCode(e) ?? "")) throw e;
    }
  }
}
async function once<T>(fn: (t: Db) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(wrap(c));
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
export const closePool = async () => { await g.identraPool?.end(); g.identraPool = undefined; };

export const pgCode = (e: unknown) => (e as { code?: string })?.code;
export const pgConstraint = (e: unknown) => (e as { constraint?: string })?.constraint;
