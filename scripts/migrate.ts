import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

export async function migrate(url: string, log = console.log) {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    await c.query("select pg_advisory_lock(727000)");
    await c.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    await c.query("alter table schema_migrations enable row level security");
    const done = new Set((await c.query("select name from schema_migrations")).rows.map((r) => r.name));
    const dir = join(process.cwd(), "db/migrations");
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(f)) continue;
      await c.query("begin");
      try {
        await c.query(readFileSync(join(dir, f), "utf8"));
        await c.query("insert into schema_migrations (name) values ($1)", [f]);
        await c.query("commit");
        log(`applied ${f}`);
      } catch (e) { await c.query("rollback"); throw e; }
    }
  } finally { await c.end(); }
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set."); process.exit(1); }
  migrate(process.env.DATABASE_URL).then(() => console.log("database is up to date"), (e) => { console.error(e); process.exit(1); });
}
