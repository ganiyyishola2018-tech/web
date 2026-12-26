import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
export default [...next, ...ts, { ignores: [".next/**", ".data/**", "next-env.d.ts", "playwright-report/**", "test-results/**", "tech-mold/**"] },
  // Private evidence is streamed from an authenticated route, which the image optimiser cannot fetch.
  // Signing in and out does a full page load on purpose, so nothing from the previous session stays in memory.
  { rules: { "@next/next/no-img-element": "off", "@next/next/no-location-assign-relative-destination": "off" } }];
