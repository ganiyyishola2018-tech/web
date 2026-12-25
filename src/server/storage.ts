// Private evidence storage. Files are encrypted before they leave this process, so neither the
// disk nor the object store ever holds a readable document.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { AwsClient } from "aws4fetch";
import { decryptBytes, encryptBytes } from "@/lib/crypto";
import { db } from "./db";

interface Driver { put(key: string, b: Buffer): Promise<void>; get(key: string): Promise<Buffer>; del(key: string): Promise<void> }

const disk = (): Driver => {
  const root = resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "./.data/files");
  return {
    async put(k, b) { const p = join(root, k); await mkdir(dirname(p), { recursive: true, mode: 0o700 }); await writeFile(p, b, { mode: 0o600 }); },
    get: (k) => readFile(join(root, k)),
    del: (k) => rm(join(root, k), { force: true }),
  };
};
const s3 = (): Driver => {
  const need = (n: string) => { const v = process.env[n]; if (!v) throw new Error(`${n} is required for STORAGE_DRIVER=s3`); return v; };
  const client = new AwsClient({ accessKeyId: need("S3_ACCESS_KEY_ID"), secretAccessKey: need("S3_SECRET_ACCESS_KEY"), region: process.env.S3_REGION || "us-east-1", service: "s3" });
  const base = `${need("S3_ENDPOINT").replace(/\/$/, "")}/${need("S3_BUCKET")}`;
  const call = async (method: string, key: string, body?: Buffer) => {
    const r = await client.fetch(`${base}/${key}`, { method, body: body && new Uint8Array(body), signal: AbortSignal.timeout(30_000) });
    if (!r.ok && !(method === "DELETE" && r.status === 404)) throw new Error(`Object storage ${method} failed: ${r.status}`);
    return r;
  };
  return {
    async put(k, b) { await call("PUT", k, b); },
    async get(k) { return Buffer.from(await (await call("GET", k)).arrayBuffer()); },
    async del(k) { await call("DELETE", k); },
  };
};
const database = (): Driver => ({
  async put(k, b) { await db.one(`insert into stored_objects (key, data) values ($1,$2)`, [k, b]); },
  async get(k) {
    const r = await db.one<{ data: Buffer }>(`select data from stored_objects where key = $1`, [k]);
    if (!r) throw new Error("Stored file not found");
    return r.data;
  },
  async del(k) { await db.one(`delete from stored_objects where key = $1`, [k]); },
});
const DRIVERS: Record<string, () => Driver> = { disk, s3, database };
let driver: Driver | undefined;
const store = () => {
  const name = process.env.STORAGE_DRIVER || "disk";
  if (!DRIVERS[name]) throw new Error(`STORAGE_DRIVER must be one of: ${Object.keys(DRIVERS).join(", ")}`);
  return (driver ??= DRIVERS[name]());
};

export const putFile = (key: string, plain: Buffer) => store().put(key, encryptBytes(plain, `file:${key}`));
export const getFile = async (key: string) => decryptBytes(await store().get(key), `file:${key}`);
export const deleteFile = (key: string) => store().del(key);
