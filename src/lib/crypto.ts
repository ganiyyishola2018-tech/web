import {
  createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { env } from "./env";

/** AES-256-GCM. `context` is authenticated, so a value cannot be moved between fields. */
export function encryptBytes(plain: Buffer, context: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", env.encryptionKey, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
}
export function decryptBytes(blob: Buffer, context: string): Buffer {
  if (blob[0] !== 1) throw new Error("Unknown ciphertext version");
  const d = createDecipheriv("aes-256-gcm", env.encryptionKey, blob.subarray(1, 13));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(blob.subarray(13, 29));
  return Buffer.concat([d.update(blob.subarray(29)), d.final()]);
}
export const encrypt = (s: string, context: string) => encryptBytes(Buffer.from(s, "utf8"), context).toString("base64");
export const decrypt = (s: string, context: string) => decryptBytes(Buffer.from(s, "base64"), context).toString("utf8");

export const keyedHash = (s: string) => createHmac("sha256", env.lookupKey).update(s).digest();
export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest();

export const newToken = () => randomBytes(32).toString("base64url");
export const newOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

// Crockford base32: no I, L, O or U, so references survive being read aloud or handwritten.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const chunk = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(32)]).join("");
export const newReference = (prefix: "IDT" | "RPT" | "OWN" | "DSP" | "APL") => `${prefix}-${chunk(4)}-${chunk(4)}`;

const SCRYPT = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 2 ** 20 } satisfies ScryptOptions;
const derive = (pw: string, salt: Buffer, len: number, o: ScryptOptions) =>
  new Promise<Buffer>((ok, no) => scrypt(pw.normalize("NFKC"), salt, len, o, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await derive(pw, salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString("base64")}$${key.toString("base64")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [alg, n, salt, key] = stored.split("$");
  if (alg !== "scrypt") return false;
  const want = Buffer.from(key, "base64");
  const got = await derive(pw, Buffer.from(salt, "base64"), want.length, { ...SCRYPT, N: Number(n) });
  return timingSafeEqual(got, want);
}

// RFC 6238 time-based codes for staff sign-in.
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  const bits = [...randomBytes(20)].map((b) => b.toString(2).padStart(8, "0")).join("");
  return bits.match(/.{5}/g)!.map((b) => B32[parseInt(b, 2)]).join("");
}
export function totp(secret: string, step: number) {
  const bits = [...secret].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Returns the matched time step, so the caller can refuse to accept it twice. */
export function matchTotp(secret: string, code: string, now = Date.now()): number | null {
  const t = Math.floor(now / 30_000);
  for (const s of [t, t - 1, t + 1])
    if (code.length === 6 && timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code.padEnd(6).slice(0, 6)))) return s;
  return null;
}
