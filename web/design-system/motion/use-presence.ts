import type { RefObject } from "react";
import { useEffect, useState } from "react";
import type { MotionDuration } from "./motion-types.ts";
import { motionMs } from "./motion-ms.ts";
import { prefersReducedMotion } from "./prefers-reduced-motion.ts";

/** Keeps an expandable panel mounted until its CSS close transition finishes, handling rapid toggles and reduced motion. */
export function usePresence(open: boolean, ref: RefObject<HTMLElement | null>, property: string, duration: MotionDuration = "base"): boolean {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) { setMounted(true); return undefined; }
    if (!mounted) return undefined;
    const node = ref.current;
    if (!node || prefersReducedMotion()) { setMounted(false); return undefined; }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setMounted(false);
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target === node && event.propertyName === property) finish();
    };
    node.addEventListener("transitionend", onEnd);
    const fallback = window.setTimeout(finish, motionMs(duration) + 80);
    return () => {
      done = true;
      node.removeEventListener("transitionend", onEnd);
      window.clearTimeout(fallback);
    };
  }, [open, mounted, ref, property, duration]);

  return open || mounted;
}
