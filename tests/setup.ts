import { Client } from "pg";
import { migrate } from "../scripts/migrate";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://identra:identra@localhost:5432/identra_test";
  if (!/test/.test(new URL(url).pathname)) throw new Error("Refusing to reset a database whose name does not contain 'test'.");
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query("set client_min_messages = warning; drop schema public cascade; create schema public;");
  await c.end();
  await migrate(url, () => {});
}
