import { randomInt, randomUUID } from "node:crypto";
import { expect } from "vitest";
import { decrypt } from "@/lib/crypto";
import { luhnValid } from "@/lib/identifiers";
import * as acc from "@/server/accounts";
import { db } from "@/server/db";
import { registerDevice, type NewDevice } from "@/server/devices";
import { upload } from "@/server/files";
import type { StaffRole } from "@/server/permissions";
import { userFromToken, type User } from "@/server/session";

export const PASSWORD = "correct horse 42";
export const meta = () => ({ ip: `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}`, userAgent: "vitest" });
export const newEmail = (n = "user") => `${n}-${randomUUID().slice(0, 8)}@example.test`.toLowerCase();

export async function lastMail(to: string) {
  for (const r of await db.many(`select payload_enc from outbox where channel = 'email' order by id desc limit 300`)) {
    const m = JSON.parse(decrypt(r.payload_enc, "outbox"));
    if (m.to === to) return m as { subject: string; text: string; href?: string };
  }
  return null;
}
export const codeFor = async (to: string) => (await lastMail(to))!.text.match(/\b\d{6}\b/)![0];

export async function person(name = "user"): Promise<User> {
  const email = newEmail(name), m = meta();
  await acc.signUp({ email, password: PASSWORD, fullName: `${name} Test` }, m);
  return (await userFromToken((await acc.verifyEmail(email, await codeFor(email), m)).token))!;
}
export async function staff(role: StaffRole): Promise<User> {
  const u = await person(role);
  await db.one(`insert into admin_users (user_id, role) values ($1,$2)`, [u.id, role]);
  return { ...u, staff: { role, mfaReady: true, mfaEnrolled: true } };
}
export function imei() {
  const base = "35" + Array.from({ length: 12 }, () => randomInt(10)).join("");
  for (let d = 0; d < 10; d++) if (luhnValid(base + d)) return base + d;
  throw new Error("unreachable");
}
export const serial = () => `SN${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
export const phone = (o: Partial<NewDevice> = {}): NewDevice => ({
  requestId: randomUUID(), category: "smartphone", brand: "Google", model: "Pixel 9", identification: "manufacturer",
  identifiers: [{ kind: "imei", value: imei() }], photoIds: [], evidence: [], ...o,
});
export const register = (u: User, o: Partial<NewDevice> = {}) => registerDevice(u, phone(o));
export const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(randomUUID())]);
export const file = async (u: User) => (await upload(u, "receipt.png", png())).id;
export const status = async (id: string) => (await db.one(`select device_status, ownership_status, current_owner_id from devices where id = $1`, [id]))!;
export const refuses = (p: Promise<unknown>, code: string) => expect(p).rejects.toMatchObject({ code });
