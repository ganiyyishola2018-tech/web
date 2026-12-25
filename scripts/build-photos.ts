// Turns brand/photos/*.jpg into small WebP files, so the server never resizes pictures while people wait.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";
const SRC = "brand/photos", OUT = "public/photos", WIDTHS = [420, 760, 1200, 1800];
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
const all: Record<string, { w: number; h: number; color: string; files: [number, string][] }> = {};
for (const f of (await readdir(SRC)).filter((n) => n.endsWith(".jpg")).sort()) {
  const name = f.slice(0, -4), input = await readFile(`${SRC}/${f}`), meta = await sharp(input).rotate().toBuffer({ resolveWithObject: true });
  const { dominant: c } = await sharp(input).stats(), files: [number, string][] = [];
  for (const w of WIDTHS.filter((x, i) => x <= meta.info.width || i === 0)) {
    const out = await sharp(meta.data).resize({ width: w }).webp({ quality: w > 760 ? 66 : 72, effort: 6 }).toBuffer();
    const file = `${name}-${w}.${createHash("sha256").update(out).digest("hex").slice(0, 8)}.webp`;
    await writeFile(`${OUT}/${file}`, out); files.push([w, file]);
    console.log(file, `${Math.round(out.length / 1024)} KB`);
  }
  all[name] = { w: meta.info.width, h: meta.info.height, color: `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, files };
}
await writeFile("src/lib/photos.json", JSON.stringify(all, null, 2) + "\n");
