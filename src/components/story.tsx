"use client";
import { useEffect, useRef, useState } from "react";
import { Photo, type PhotoName } from "./photo";
import { cx } from "./ui";

export type Chapter = { photo: PhotoName; at?: string; title: string; text: string };
/** On wide screens the photo stays put and changes with the chapter being read. On phones each chapter has its own. */
export function Story({ chapters }: { chapters: Chapter[] }) {
  const [on, set] = useState(0), list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) set(Number((e.target as HTMLElement).dataset.n)); }, { rootMargin: "-50% 0px -50% 0px" });
    for (const li of list.current!.children) seen.observe(li);
    return () => seen.disconnect();
  }, []);
  return (
    <div className="mt-10 grid gap-x-16 lg:mt-4 lg:grid-cols-[1fr_minmax(0,28rem)]">
      <ol ref={list} className="grid gap-14 lg:gap-0">{chapters.map((c, i) => (
        <li key={c.title} data-n={i} className="lg:flex lg:min-h-[60vh] lg:flex-col lg:justify-center">
          <Photo name={c.photo} at={c.at} sizes="(min-width: 640px) 34rem, 92vw" closing="scroll" className="mb-5 aspect-[5/4] w-full max-w-[34rem] rounded-3xl lg:hidden" />
          <div className={cx("transition-opacity duration-300", i !== on && "lg:opacity-45")}><h3 className="text-2xl font-extrabold sm:text-3xl">{c.title}</h3><p className="mt-2 max-w-md text-lg text-muted">{c.text}</p></div>
        </li>))}</ol>
      <div aria-hidden className="hidden lg:block"><div className="sticky top-[14vh] h-[72vh] max-h-[44rem]">{chapters.map((c, i) => (
        <div key={c.title} className={cx("absolute inset-0 transition-opacity duration-300", i === on ? "opacity-100" : "opacity-0")}><Photo key={i === on ? "on" : "off"} name={c.photo} at={c.at} sizes="28rem" closing={i === on ? "load" : undefined} className="size-full rounded-3xl" /></div>))}</div></div>
    </div>
  );
}
