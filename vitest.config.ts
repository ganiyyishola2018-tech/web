import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const key = Buffer.alloc(32, 7).toString("base64");
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"], globalSetup: "tests/setup.ts", testTimeout: 30_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://identra:identra@localhost:5432/identra_test",
      APP_URL: "http://localhost:3000", IDENTIFIER_LOOKUP_KEY: key, DATA_ENCRYPTION_KEY: key,
      STORAGE_DRIVER: "disk", STORAGE_DIR: "./.data/test-files", TRUSTED_PROXY_COUNT: "1", DATABASE_POOL_MAX: "8", DEV_INBOX: "1",
    },
  },
});
