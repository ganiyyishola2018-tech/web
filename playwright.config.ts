import { defineConfig, devices } from "@playwright/test";
// Runs against a production build ("npm run build" first) and its own database, which it resets.
const key = Buffer.alloc(32, 9).toString("base64"), url = "http://localhost:3100";
export const DB = process.env.E2E_DATABASE_URL ?? "postgres://identra:identra@localhost:5432/identra_e2e";
export default defineConfig({
  testDir: "e2e", globalSetup: "./e2e/setup.ts", workers: 3, fullyParallel: false, timeout: 60_000, reporter: "list", forbidOnly: !!process.env.CI,
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [{ name: "android", use: { ...devices["Pixel 7"] } }],
  webServer: { command: "npx next start -p 3100", url: `${url}/manifest.webmanifest`, reuseExistingServer: false,
    env: { DATABASE_URL: DB, APP_URL: url, IDENTIFIER_LOOKUP_KEY: key, DATA_ENCRYPTION_KEY: key, CRON_SECRET: "e2e-secret", STORAGE_DRIVER: "disk", STORAGE_DIR: "./.data/e2e-files", DEV_INBOX: "1", STAFF_MFA: "on", RATE_LIMIT_SCALE: "100", SMTP_URL: "", RESEND_API_KEY: "", GMAIL_SCRIPT_URL: "", GMAIL_SCRIPT_KEY: "", FIRST_ADMIN_EMAIL: "", TWILIO_ACCOUNT_SID: "" } },
});
