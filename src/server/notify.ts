import nodemailer, { type Transporter } from "nodemailer";
import * as webpush from "web-push";
import { decrypt, encrypt } from "@/lib/crypto";
import { env } from "@/lib/env";
import { db, type Db } from "./db";

/** `until` (ms): not worth sending later than this, such as a code that has expired. */
type Mail = { to: string; subject: string; text: string; href?: string; until?: number };
type Sms = { to: string; text: string };
type Push = { subscriptionId: string; title: string; body: string; href?: string };

const enqueue = (t: Db, channel: "email" | "push" | "sms", userId: string | null, payload: object) =>
  t.one(`insert into outbox (channel, user_id, payload_enc) values ($1,$2,$3)`,
    [channel, userId, encrypt(JSON.stringify(payload), "outbox")]);

export const sendMail = (t: Db, userId: string | null, m: Mail) => enqueue(t, "email", userId, m);
export const sendSms = (t: Db, userId: string, m: Sms) => enqueue(t, "sms", userId, m);

/** In-app notification, plus push to subscribed browsers and, for important events, email. */
export async function notify(t: Db, userId: string, n: { kind: string; title: string; body: string; href?: string; email?: boolean }) {
  await t.one(`insert into notifications (user_id, kind, title, body, href) values ($1,$2,$3,$4,$5)`,
    [userId, n.kind, n.title, n.body, n.href ?? null]);
  if (env.vapid)
    for (const s of await t.many<{ id: string }>(`select id from push_subscriptions where user_id = $1`, [userId]))
      await enqueue(t, "push", userId, { subscriptionId: s.id, title: n.title, body: n.body, href: n.href });
  if (n.email) {
    const u = await t.one<{ email: string }>(`select email from users where id = $1 and status <> 'deleted'`, [userId]);
    if (u) await sendMail(t, userId, { to: u.email, subject: n.title, text: n.body, href: n.href });
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export function renderMail(m: Mail) {
  const url = m.href ? env.appUrl + m.href : null;
  const paras = m.text.split("\n\n");
  return {
    text: `${m.text}${url ? `\n\n${url}` : ""}\n\nIDENTRA\nEvery asset. One identity.`,
    html: `<!doctype html><body style="margin:0;background:#F8FAFC;font-family:Inter,Arial,sans-serif;color:#101B32">
<div style="max-width:480px;margin:0 auto;padding:32px 24px"><p style="font-weight:800;letter-spacing:.08em;margin:0 0 24px">IDENTRA</p>
<h1 style="font-size:20px;line-height:1.3;margin:0 0 16px">${esc(m.subject)}</h1>
${paras.map((p) => /^\d{6}$/.test(p) ? `<p style="font-size:32px;font-weight:700;letter-spacing:.2em;margin:16px 0">${p}</p>` : `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${esc(p)}</p>`).join("")}
${url ? `<p style="margin:24px 0"><a href="${esc(url)}" style="background:#2563EB;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:600;display:inline-block">Open IDENTRA</a></p>` : ""}
<p style="font-size:13px;color:#5B6780;margin-top:32px">Every asset. One identity.</p></div></body>`,
  };
}

/** What scripts/gmail-sender.gs can answer, in words for whoever reads the server log. */
const GMAIL_PROBLEMS: Record<string, string> = {
  wrong_key: "GMAIL_SCRIPT_KEY is not the key that setup showed", daily_limit: "Gmail's daily limit is used up",
  bad_address: "the address is not one Gmail can send to", busy: "the script was busy", failed: "Gmail did not send it",
};
async function sendByGmail(g: { url: string; key: string }, id: string, m: Mail) {
  if (!/^https:\/\/script\.google\.com\/[\w./-]+\/exec$/.test(g.url)) throw new Error("GMAIL_SCRIPT_URL must start with https://script.google.com/ and end in /exec");
  // Google answers through a redirect, which fetch follows. The id stops a second copy if that answer gets lost.
  const r = await fetch(g.url, { method: "POST", signal: AbortSignal.timeout(30_000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: g.key, id, to: m.to, subject: m.subject, ...renderMail(m) }) });
  const result = await r.json().then((b) => b?.result, () => null);
  if (result !== "sent") throw new Error(`Gmail script: ${GMAIL_PROBLEMS[result] ?? `no proper answer (${r.status}). Deploy it as a web app that Anyone can access`}`);
}

let mailer: Transporter | undefined;
async function deliver(id: string, channel: string, payload: unknown): Promise<"sent" | "drop" | "unconfigured"> {
  if (channel === "email") {
    const m = payload as Mail, gmail = env.gmail;
    if (m.until && m.until < Date.now()) return "drop";
    if (gmail) { await sendByGmail(gmail, id, m); return "sent"; }
    if (!env.smtpUrl) return "unconfigured";
    mailer ??= nodemailer.createTransport(env.smtpUrl);
    await mailer.sendMail({ from: env.mailFrom, to: m.to, subject: m.subject, ...renderMail(m) });
    return "sent";
  }
  if (channel === "sms") {
    if (!env.sms) return "unconfigured";
    const m = payload as Sms;
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.sms.sid}/Messages.json`, {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Basic ${Buffer.from(`${env.sms.sid}:${env.sms.token}`).toString("base64")}` },
      body: new URLSearchParams({ To: m.to, From: env.sms.from, Body: m.text }),
    });
    if (!r.ok) throw new Error(`SMS provider answered ${r.status}`);
    return "sent";
  }
  if (!env.vapid) return "drop";
  const p = payload as Push;
  const s = await db.one(`select endpoint, p256dh, auth from push_subscriptions where id = $1`, [p.subscriptionId]);
  if (!s) return "drop";
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify({ title: p.title, body: p.body, href: p.href ?? "/notifications" }), { vapidDetails: env.vapid, TTL: 86_400, timeout: 10_000 });
    return "sent";
  } catch (e) {
    if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) {
      await db.one(`delete from push_subscriptions where id = $1`, [p.subscriptionId]);
      return "drop";
    }
    throw e;
  }
}

/** Sends what is due. Safe to run from several places at once: each row is leased first. */
export async function flushOutbox(max = 25) {
  const channels = ["push", ...(env.canMail ? ["email"] : []), ...(env.sms ? ["sms"] : [])];
  const rows = await db.many(
    `update outbox set attempts = attempts + 1, next_attempt_at = now() + (interval '1 minute' * power(3, least(attempts, 6)))
     where id in (select id from outbox where sent_at is null and attempts < 8 and next_attempt_at <= now() and channel = any($2)
                  order by id limit $1 for update skip locked)
     returning id, channel, payload_enc`, [max, channels]);
  let sent = 0;
  for (const r of rows) {
    try {
      const outcome = await deliver(String(r.id), r.channel, JSON.parse(decrypt(r.payload_enc, "outbox")));
      if (outcome === "unconfigured") continue;
      await db.one(`update outbox set sent_at = now(), last_error = null where id = $1`, [r.id]);
      if (outcome === "sent") sent++;
    } catch (e) {
      const why = String((e as Error).message).slice(0, 300);
      console.error(`${r.channel} not sent:`, why.replace(/\S+@\S+/g, "[address]"));
      await db.one(`update outbox set last_error = $2 where id = $1`, [r.id, why]);
    }
  }
  return sent;
}
