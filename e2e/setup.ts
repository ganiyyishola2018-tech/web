import { Client } from "pg";
import { DB } from "../playwright.config";
import { migrate } from "../scripts/migrate";
export default async function setup() {
  if (!/e2e/.test(new URL(DB).pathname)) throw new Error("Refusing to reset a database whose name does not contain 'e2e'.");
  const c = new Client({ connectionString: DB });
  await c.connect();
  await c.query("set client_min_messages = warning; drop schema public cascade; create schema public;");
  await c.end();
  await migrate(DB, () => {});
}
