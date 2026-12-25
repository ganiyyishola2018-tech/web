// Gives the first staff member access: npm run admin:grant -- you@example.com [role]
import { audit } from "../src/server/audit";
import { closePool, tx } from "../src/server/db";
import { ROLE_LABEL } from "../src/server/permissions";

const [email, role = "super_admin"] = process.argv.slice(2);
if (!email || !(role in ROLE_LABEL)) { console.error(`Usage: npm run admin:grant -- <email> [${Object.keys(ROLE_LABEL).join("|")}]`); process.exit(1); }
await tx(async (t) => {
  const u = await t.one(`select id from users where email = $1 and status = 'active' and email_verified_at is not null`, [email.toLowerCase()]);
  if (!u) throw new Error("Create the account in the app and confirm its email address first.");
  await t.one(`insert into admin_users (user_id, role) values ($1,$2) on conflict (user_id) do update set role = $2, active = true`, [u.id, role]);
  await audit(t, { id: null, kind: "system" }, "staff.granted_from_console", ["user", u.id], { role });
}).then(() => console.log(`${email} is now ${role}.`), (e) => { console.error(e.message); process.exitCode = 1; });
await closePool();
