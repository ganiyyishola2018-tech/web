// Prints fresh secrets for .env. Losing DATA_ENCRYPTION_KEY makes identifiers and evidence unreadable.
import { randomBytes } from "node:crypto";
import * as webpush from "web-push";
const v = webpush.generateVAPIDKeys();
console.log(`IDENTIFIER_LOOKUP_KEY=${randomBytes(32).toString("base64")}
DATA_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}
CRON_SECRET=${randomBytes(24).toString("base64url")}
VAPID_PUBLIC_KEY=${v.publicKey}
VAPID_PRIVATE_KEY=${v.privateKey}`);
