// Server configuration, validated once. Missing secrets fail loudly at first use.
import { createHash } from "node:crypto";

const isProd = process.env.NODE_ENV === "production";

function secret(name: string): Buffer {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is not set. Run "npm run keys:generate" and add the output to .env.`);
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error(`${name} must be 32 bytes, base64 encoded.`);
  return key;
}

const cache = new Map<string, Buffer>();
function cached(name: string) {
  let v = cache.get(name);
  if (!v) cache.set(name, (v = secret(name)));
  return v;
}

export const env = {
  isProd,
  get databaseUrl() {
    const u = process.env.DATABASE_URL;
    if (!u) throw new Error("DATABASE_URL is not set.");
    return u;
  },
  /** Public origin, used in links, QR codes and the same-origin check. */
  get appUrl() {
    const u = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
    if (!u && isProd) throw new Error("APP_URL is not set.");
    return (u ?? "http://localhost:3000").replace(/\/$/, "");
  },
  get lookupKey() { return cached("IDENTIFIER_LOOKUP_KEY"); },
  get encryptionKey() { return cached("DATA_ENCRYPTION_KEY"); },
  /** RESEND_API_KEY is a shortcut. Port 2465 is used because some hosts block the usual mail ports. */
  get smtpUrl() {
    const key = process.env.RESEND_API_KEY?.trim();
    return process.env.SMTP_URL || (key ? `smtps://resend:${encodeURIComponent(key)}@smtp.resend.com:2465` : null);
  },
  /** Sending from a Gmail account through scripts/gmail-sender.gs. It wins over SMTP, and needs no domain. */
  get gmail() {
    const url = process.env.GMAIL_SCRIPT_URL?.trim(), key = process.env.GMAIL_SCRIPT_KEY?.trim();
    return url && key ? { url, key } : null;
  },
  get canMail() { return !!(env.gmail || env.smtpUrl); },
  /** Becomes super admin on confirming this address, but only while there are no staff at all. */
  get firstAdminEmail() { return process.env.FIRST_ADMIN_EMAIL?.trim().toLowerCase() || null; },
  get mailFrom() { return process.env.MAIL_FROM || "IDENTRA <no-reply@localhost>"; },
  get vapid() {
    const publicKey = process.env.VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY;
    return publicKey && privateKey
      ? { publicKey, privateKey, subject: process.env.VAPID_SUBJECT || env.appUrl } : null;
  },
  get sms() {
    const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM;
    return sid && token && from ? { sid, token, from } : null;
  },
  /** Local-only convenience: shows undelivered mail at /dev/inbox. Never on in a deployed app. */
  get devInbox() { return process.env.DEV_INBOX === "1" && /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(env.appUrl); },
  get requireStaffMfa() { return process.env.STAFF_MFA !== "off" || (isProd && !env.devInbox); },
  /** Number of trusted reverse proxies in front of the app. 0 means X-Forwarded-For is ignored. */
  get trustedProxies() { return Number(process.env.TRUSTED_PROXY_COUNT ?? 0); },
  get cronSecret() { return process.env.CRON_SECRET || null; },
  fingerprint: () => createHash("sha256").update(env.lookupKey).digest("hex").slice(0, 8),
};
