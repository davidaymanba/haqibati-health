"use client";

import { useMemo, useRef } from "react";

import { BEAT, MOTION_OK } from "@/lib/motion/constants";
import { gsap, useGSAP } from "@/lib/motion/gsap";

export type CountUpProps = {
  to: number;
  from?: number;
  /** Seconds. Defaults to two heartbeats. */
  duration?: number;
  decimals?: number;
  /**
   * "latn" (75) for monitor/vital readouts, "arab" (٧٥) for Arabic body text.
   * Owner decision: monitors use Western digits, like real devices.
   */
  numerals?: "latn" | "arab";
  className?: string;
};

/**
 * Counts up to `to` when scrolled into view. The final value is in the server HTML and
 * always available to screen readers; the animated digits are aria-hidden.
 */
export function CountUp({
  to,
  from = 0,
  duration = BEAT.full * 2,
  decimals = 0,
  numerals = "latn",
  className,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const format = useMemo(() => {
    const nf = new Intl.NumberFormat(numerals === "arab" ? "ar-SA-u-nu-arab" : "en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return (n: number) => nf.format(n);
  }, [numerals, decimals]);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const state = { value: from };
        el.textContent = format(from);
        gsap.to(state, {
          value: to,
          duration,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = format(state.value);
          },
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
        return () => {
          el.textContent = format(to);
        };
      });
      return () => mm.revert();
    },
    { dependencies: [to, from, duration, format], revertOnUpdate: true },
  );

  const final = format(to);
  return (
    <span className={`font-mono tabular-nums ${className ?? ""}`}>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden="true">
        {final}
      </span>
    </span>
  );
}
