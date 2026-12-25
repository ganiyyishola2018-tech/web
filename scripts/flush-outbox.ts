import { closePool } from "../src/server/db";
import { maintain } from "../src/server/maintenance";
console.log(await maintain());
await closePool();
