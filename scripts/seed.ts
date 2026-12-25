// Sample data for previews. Every record is flagged is_sample and labelled "Sample data" in the app.
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { hashPassword } from "../src/lib/crypto";
import { env } from "../src/lib/env";
import * as adm from "../src/server/admin";
import * as con from "../src/server/contact";
import { closePool, db, tx } from "../src/server/db";
import { registerDevice, type NewDevice } from "../src/server/devices";
import { upload } from "../src/server/files";
import * as own from "../src/server/ownership";
import type { StaffRole } from "../src/server/permissions";
import * as rep from "../src/server/reports";
import type { User } from "../src/server/session";

if (!env.devInbox) { console.error("Sample data is only for local development (APP_URL on localhost and DEV_INBOX=1)."); process.exit(1); }
if (await db.one(`select 1 from users where is_sample`)) { console.log("Sample data is already there."); await closePool(); process.exit(0); }
const PASSWORD = "sample-pass-2027", hash = await hashPassword(PASSWORD);

async function person(name: string, email: string, role?: StaffRole): Promise<User> {
  const id = await tx(async (t) => {
    const u = await t.one(`insert into users (email, password_hash, email_verified_at, is_sample) values ($1,$2,now(),true) returning id`, [email, hash]);
    await t.one(`insert into user_profiles (user_id, full_name, onboarded_at) values ($1,$2,now())`, [u.id, name]);
    if (role) await t.one(`insert into admin_users (user_id, role) values ($1,$2)`, [u.id, role]);
    return u.id as string;
  });
  return { id, email, fullName: name, theme: "light", country: null, photoId: null, phoneLast4: null, phoneVerified: false, onboarded: true, deletionRequested: false, createdAt: new Date(), sessionId: randomUUID(), isDealer: false, staff: role ? { role, mfaReady: true, mfaEnrolled: false } : null };
}
const ada = await person("Ada Sample", "ada@sample.test"), ben = await person("Ben Sample", "ben@sample.test"), cleo = await person("Cleo Sample", "cleo@sample.test");
const admin = await person("Admin Sample", "admin@sample.test", "super_admin"), verifier = await person("Vera Sample", "verifier@sample.test", "verifier"), investigator = await person("Ivan Sample", "investigator@sample.test", "investigator");
await person("Suki Sample", "support@sample.test", "support"); await person("Aldo Sample", "auditor@sample.test", "auditor");

const receipt = async (u: User, line: string) => (await upload(u, "sample-receipt.png", await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="760"><rect width="600" height="760" fill="#fff"/><g font-family="sans-serif" fill="#101B32"><text x="40" y="70" font-size="30" font-weight="700">SAMPLE RECEIPT</text><text x="40" y="110" font-size="18">Not a real document. Generated for preview.</text><text x="40" y="190" font-size="22">${line}</text></g></svg>`)).png().toBuffer())).id;
const add = async (u: User, o: Partial<NewDevice>) => {
  const d = await registerDevice(u, { requestId: randomUUID(), category: "smartphone", brand: "", model: "", identification: "manufacturer", identifiers: [], photoIds: [], evidence: [], ...o });
  await db.one(`update devices set is_sample = true where id = $1`, [d.id]);
  return d;
};
// 001010 is the test-network IMEI range, so these cannot match a phone on sale.
const phone = await add(ada, { brand: "Google", model: "Pixel 9 Pro", colour: "Obsidian", identifiers: [{ kind: "imei", value: "001010000000016" }, { kind: "imei", value: "001010000000024" }], evidence: [{ fileId: await receipt(ada, "Google Pixel 9 Pro"), kind: "receipt" }] });
const laptop = await add(ada, { category: "laptop", brand: "Lenovo", model: "ThinkPad X1 Carbon", name: "Work laptop", colour: "Black", identifiers: [{ kind: "serial", value: "SAMPLE-PF4X1C" }] });
const cam = await add(ada, { category: "camera", brand: "Fujifilm", model: "X-T5", colour: "Silver", identifiers: [{ kind: "serial", value: "SAMPLE-3FX22" }] });
const stolen = await add(ben, { brand: "Samsung", model: "Galaxy S24", colour: "Violet", identifiers: [{ kind: "imei", value: "001010000000032" }] });
await add(ben, { category: "audio", brand: "Sony", model: "WH-1000XM5", colour: "Black", identifiers: [{ kind: "serial", value: "SAMPLE-WH5" }] });
const watch = await add(cleo, { category: "smartwatch", brand: "Garmin", model: "Fenix 8", colour: "Slate", identifiers: [{ kind: "serial", value: "SAMPLE-GF8" }] });

const send = async (u: User, id: string, line: string) => own.submitVerification(u, id, { method: "receipt", evidence: [{ fileId: await receipt(u, line), kind: "receipt" }], reuse: [] });
const v = await send(ada, phone.id, "Google Pixel 9 Pro, IMEI 001010000000016");
await adm.claimCase(verifier, "verification", v.id); await own.decideVerification(verifier, v.id, "approve", "");
await send(ada, cam.id, "Fujifilm X-T5"); await send(cleo, watch.id, "Garmin Fenix 8");
const today = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
const r = await rep.createReport(ben, { deviceId: stolen.id, kind: "stolen", date: today, location: "Central station", description: "Sample report: taken from a cafe table near the entrance.", fileIds: [] });
await adm.claimCase(investigator, "report", r.id); await rep.staffReportStatus(investigator, r.id, "confirmed", "Sample decision: the details are consistent.");
await rep.createReport(ada, { deviceId: laptop.id, kind: "lost", date: today, location: "Bus route 42", description: "Sample report: left on the back seat of the bus.", fileIds: [] });
await con.requestContact(cleo, { reference: laptop.reference, reason: "found", message: "Hi, I found a black ThinkPad on the 42 bus this morning. I would like to return it." });
await rep.openDispute(cleo, { reference: stolen.reference, kind: "false_report", statement: "Sample claim: I bought this phone from the person who reported it, and I have the messages.", fileIds: [] });
await db.one(`update users set created_at = now() - interval '40 days' where is_sample`);
await db.many(`update devices d set created_at = now() - (x.n * 4 + 2) * interval '1 day' from (select id, row_number() over (order by reference) as n from devices where is_sample) x where x.id = d.id`);
console.log(`Sample data is ready. Every sample account uses the password ${PASSWORD}
  ada@sample.test, ben@sample.test, cleo@sample.test
  ${admin.email} (super admin), ${verifier.email}, ${investigator.email}, support@sample.test, auditor@sample.test
Try checking IMEI 001010000000032 (reported stolen) or ${phone.reference} (verified).`);
await closePool();
