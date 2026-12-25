import type { CSSProperties } from "react";
import PHOTOS from "@/lib/photos.json";
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export type PhotoName = keyof typeof PHOTOS;
export const ALT: Record<PhotoName, string> = {
  pair: "Two men in embroidered caps look at a phone together", register: "A smiling man in a kente cap holds his phone", look: "A woman in a patterned headwrap looks at her phone",
  thanks: "A man in a yellow shirt holds his phone, one hand on his chest", handover: "Two men sit side by side", hands: "Hands hold a phone", hold: "Two hands hold a white phone",
  home: "A man in blue checks his phone", start: "A man in light blue with a phone on a stand", laptop: "A person works on a laptop, sitting on a paved square",
};
type Closing = "load" | "scroll";
/**
 * A photograph. With `closing`, it arrives as the IDENTRA mark does: two halves slide together and lock.
 * The parent sets the shape. Sources and usage rules are in brand/photos/README.md.
 */
export function Photo({ name, sizes, at = "50% 50%", closing, eager, className }: { name: PhotoName; sizes: string; at?: string; closing?: Closing; eager?: boolean; className?: string }) {
  const p = PHOTOS[name], srcSet = p.files.map(([w, f]) => `/photos/${f} ${w}w`).join(", ");
  const img = (extra: string, alt: string) => <img src={`/photos/${p.files[Math.min(1, p.files.length - 1)][1]}`} srcSet={srcSet} sizes={sizes} width={p.w} height={p.h} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={cx("absolute inset-0 size-full rounded-[inherit] object-cover", extra)} style={{ objectPosition: at }} />;
  return <div className={cx("photo relative", className)} data-closing={closing} style={{ "--photo": p.color } as CSSProperties}>{img("photo-whole", ALT[name])}{closing && <>{img("photo-a", "")}{img("photo-b", "")}</>}</div>;
}
/** The two halves of the mark, closing around whatever is being checked. */
export const Brackets = ({ className, style }: { className?: string; style?: CSSProperties }) => <svg viewBox="0 0 100 100" aria-hidden fill="none" strokeWidth="5" className={cx("brackets pointer-events-none absolute overflow-visible", className)} style={style}><path stroke="#fff" d="M64 3H22A19 19 0 0 0 3 22V64" /><path stroke="#5B8DF7" d="M36 97H78A19 19 0 0 0 97 78V36" /></svg>;
