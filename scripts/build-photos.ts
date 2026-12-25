// Turns brand/photos/*.jpg into small WebP files, so the server never resizes pictures while people wait.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";
const SRC = "brand/photos", OUT = "public/photos", WIDTHS = [420, 760, 1200, 1800];
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
const all: Record<string, { w: number; h: number; color: string; files: [number, string][]; back?: string; front?: [number, string][] }> = {};
const save = async (label: string, out: Buffer) => { const file = `${label}.${createHash("sha256").update(out).digest("hex").slice(0, 8)}.webp`; await writeFile(`${OUT}/${file}`, out); console.log(file, `${Math.round(out.length / 1024)} KB`); return file; };
for (const f of (await readdir(SRC)).filter((n) => n.endsWith(".jpg")).sort()) {
  const name = f.slice(0, -4), input = await readFile(`${SRC}/${f}`), meta = await sharp(input).rotate().toBuffer({ resolveWithObject: true });
  const { dominant: c } = await sharp(input).stats(), files: [number, string][] = [];
  for (const w of WIDTHS.filter((x, i) => x <= meta.info.width || i === 0)) {
    const out = await sharp(meta.data).resize({ width: w }).webp({ quality: w > 760 ? 66 : 72, effort: 6 }).toBuffer();
    files.push([w, await save(`${name}-${w}`, out)]);
  }
  // Where layers/ has a cut-out, the person and the background are saved apart, so they can move at different depths.
  const mask = `${SRC}/layers/${name}.mask.png`, front: [number, string][] = []; let back: string | undefined;
  if (existsSync(mask)) {
    back = await save(`${name}-back`, await sharp(`${SRC}/layers/${name}.back.jpg`).resize({ width: 640 }).webp({ quality: 58, effort: 6 }).toBuffer());
    const cut = await sharp(meta.data).removeAlpha().joinChannel(await sharp(mask).resize(meta.info.width, meta.info.height).extractChannel(0).raw().toBuffer(), { raw: { width: meta.info.width, height: meta.info.height, channels: 1 } }).png().toBuffer();
    for (const w of [760, 1200]) front.push([w, await save(`${name}-front-${w}`, await sharp(cut).resize({ width: w }).webp({ quality: w > 760 ? 64 : 72, alphaQuality: 82, effort: 6 }).toBuffer())]);
  }
  all[name] = { w: meta.info.width, h: meta.info.height, color: `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`, files, ...(back && { back, front }) };
}
await writeFile("src/lib/photos.json", JSON.stringify(all, null, 2) + "\n");
