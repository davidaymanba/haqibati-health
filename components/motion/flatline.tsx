"use client";

import { useImperativeHandle, useRef } from "react";

import { BEAT, EASE, MOTION_OK } from "@/lib/motion/constants";
import { ecgPath, flatPath } from "@/lib/motion/ecg";
import { gsapIfLoaded, useGsapEffect } from "@/lib/motion/gsap";

import { useReducedMotion } from "./use-reduced-motion";

export type FlatlineHandle = {
  /** One chest compression: the line spikes into a QRS complex and the screen "thumps". */
  compress: () => void;
};

export type FlatlineProps = {
  ref?: React.Ref<FlatlineHandle>;
  /** Element that gets the subtle thump (scale 1 → 0.985 → 1). Defaults to none. */
  thumpTarget?: React.RefObject<HTMLElement | null>;
  className?: string;
};

const WIDTH = 300;
const HEIGHT = 100;
// Three "beats" wide; only the middle one ever comes alive, so the spike sits centred.
const FLAT = flatPath({ beats: 3, beatWidth: WIDTH / 3, height: HEIGHT });
const SPIKE = ecgPath({ beats: 3, beatWidth: WIDTH / 3, height: HEIGHT, alive: (i) => i === 1 });

/**
 * The flatline of the home intro (§3.1). Purely visual: the caller decides what a compression
 * means (counter, colour flood, …). Under reduced motion the spike shows without animation.
 */
export function Flatline({ ref, thumpTarget, className }: FlatlineProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const reducedMotion = useReducedMotion();
  // Nothing animates on mount: this only preloads GSAP + MorphSVG and owns the cleanup.
  const ctxRef = useGsapEffect(svgRef, () => {}, [], ["MorphSVG"]);

  useImperativeHandle(
    ref,
    () => ({
      compress: () => {
        const path = pathRef.current;
        if (!path) return;
        const ctx = ctxRef.current;
        const kit = gsapIfLoaded();
        // Reduced motion, or GSAP still loading: show the spike without animating.
        if (reducedMotion || !window.matchMedia(MOTION_OK).matches || !ctx || !kit) {
          path.setAttribute("d", SPIKE);
          return;
        }
        const { gsap } = kit;
        ctx.add(() => {
          gsap.killTweensOf(path);
          gsap
            .timeline()
            .to(path, { morphSVG: SPIKE, duration: BEAT.systole, ease: EASE.spike })
            .to(path, { morphSVG: FLAT, duration: BEAT.diastole, ease: EASE.settle });
          const target = thumpTarget?.current;
          if (target) {
            gsap.fromTo(
              target,
              { scale: 1 },
              { scale: 0.985, duration: BEAT.systole, ease: "power2.out", yoyo: true, repeat: 1 },
            );
          }
        });
      },
    }),
    [ctxRef, reducedMotion, thumpTarget],
  );

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block w-full overflow-visible text-pulse-red rtl:-scale-x-100 ${className ?? ""}`}
    >
      <path
        ref={pathRef}
        d={FLAT}
        data-flatline=""
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
