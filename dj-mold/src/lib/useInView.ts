import { useEffect, useRef, useState } from "react";

/** True once `threshold` (0…1) of the element has been visible. */
export function useInView<T extends HTMLElement>(threshold: number) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || inView) return;
    const observer = new IntersectionObserver(
      (entries) => {
        // The first callback fires at any ratio, so check the ratio as well.
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= threshold)) setInView(true);
      },
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold, inView]);

  return [ref, inView] as const;
}
