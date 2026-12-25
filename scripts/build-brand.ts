// Regenerates every logo and app icon from src/lib/mark.ts.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { MARK } from "../src/lib/mark";

const NAVY = "#101B32", BLUE = "#2563EB", WHITE = "#F8FAFC", BLUE_ON_NAVY = "#5B8DF7";
const mark = (a: string, b: string) => `<path fill="${a}" d="${MARK.first}"/><path fill="${b}" d="${MARK.second}"/><rect x="${MARK.core.x}" y="${MARK.core.y}" width="${MARK.core.size}" height="${MARK.core.size}" rx="${MARK.core.r}" fill="${a}"/>`;
const svg = (body: string, w = 64, h = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
const icon = (scale: number, radius: number) => svg(`<rect width="64" height="64" rx="${radius}" fill="${NAVY}"/><g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${mark(WHITE, BLUE_ON_NAVY)}</g>`);

mkdirSync("public/icons", { recursive: true });
mkdirSync("brand", { recursive: true });
writeFileSync("brand/identra-mark.svg", svg(mark(NAVY, BLUE)));
writeFileSync("brand/identra-mark-on-dark.svg", svg(mark(WHITE, BLUE_ON_NAVY)));
writeFileSync("brand/identra-mark-mono.svg", svg(mark("currentColor", "currentColor")));
writeFileSync("brand/identra-app-icon.svg", icon(0.66, 14));
writeFileSync("src/app/icon.svg", icon(0.78, 14));
const png = (source: string, size: number, out: string) => sharp(Buffer.from(source), { density: 72 * (size / 64) }).resize(size, size).png().toFile(out);
await Promise.all([
  png(icon(0.66, 14), 192, "public/icons/icon-192.png"), png(icon(0.66, 14), 512, "public/icons/icon-512.png"),
  png(icon(0.52, 0), 512, "public/icons/maskable-512.png"), png(icon(0.62, 0), 180, "src/app/apple-icon.png"),
  png(svg(mark("#fff", "#fff")), 96, "public/icons/badge-96.png"), png(icon(0.62, 0), 1024, "brand/identra-app-icon-1024.png"),
]);
console.log("brand assets written");
