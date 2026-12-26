import type { CSSProperties } from "react";

type Props = { text: string; from?: number; step: number; className?: string };

/** One inline-block span per letter, each with its own --delay in seconds. */
export function Letters({ text, from = 0, step, className = "" }: Props) {
  return [...text].map((letter, i) => (
    <span
      key={i}
      aria-hidden="true"
      className={`letter ${className}`}
      style={{ "--delay": `${(from + i * step).toFixed(3)}s` } as CSSProperties}
    >
      {letter}
    </span>
  ));
}
