"use client";

import { useRef } from "react";

import { BEAT, EASE, MOTION_OK } from "@/lib/motion/constants";
import { ecgPath, flatPath } from "@/lib/motion/ecg";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/motion/gsap";

export type ECGLineProps = {
  /**
   * flat:    a still flatline.
   * beating: a steady rhythm with a glowing trace sweeping across it (one beat per 0.8 s).
   * scroll:  draws as `scrollTrigger` scrolls through the viewport, and pulses once when
   *          any `[data-pulse-section]` inside it enters.
   */
  mode?: "flat" | "beating" | "scroll";
  beats?: number;
  /** Element (or selector) whose scroll drives mode="scroll". Defaults to the SVG's parent. */
  scrollTrigger?: string | Element | null;
  className?: string;
  /** Accessible label. Omit for purely decorative lines (aria-hidden). */
  label?: string;
};

const HEIGHT = 100;
const BEAT_WIDTH = 100;

/**
 * The line is drawn with a horizontal clip-path window rather than DrawSVG: an ECG only ever
 * moves forward in x, so clipping x is the same as drawing along the path, and it works with
 * preserveAspectRatio="none" + non-scaling-stroke (which DrawSVG cannot measure).
 * Insets are in % of the path's box; the negative top/bottom keep the peaks and stroke uncut.
 */
const clip = (start: number, end: number) => `inset(-50% ${end}% -50% ${start}%)`;
const TRACE = 6; // width of the sweeping trace, % of the line

/**
 * The brand's ECG line. Travels right→left in Arabic (mirrored with rtl:), left→right in English.
 * Under reduced motion it is drawn statically.
 */
export function ECGLine({
  mode = "beating",
  beats = 6,
  scrollTrigger,
  className,
  label,
}: ECGLineProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const baseRef = useRef<SVGPathElement>(null);
  const traceRef = useRef<SVGPathElement>(null);
  const d =
    mode === "flat"
      ? flatPath({ beats, beatWidth: BEAT_WIDTH, height: HEIGHT })
      : ecgPath({ beats, beatWidth: BEAT_WIDTH, height: HEIGHT });

  useGSAP(
    () => {
      const svg = svgRef.current;
      const base = baseRef.current;
      const trace = traceRef.current;
      if (!svg || !base || mode === "flat") return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        if (mode === "beating") {
          if (!trace) return;
          // A short bright segment sweeping along the line, one beat per HEARTBEAT.
          gsap.fromTo(
            trace,
            { clipPath: clip(0, 100 - TRACE), autoAlpha: 1 },
            {
              clipPath: clip(100 - TRACE, 0),
              duration: BEAT.full * beats,
              ease: "none",
              repeat: -1,
            },
          );
          return;
        }

        // mode === "scroll"
        const trigger =
          typeof scrollTrigger === "string"
            ? document.querySelector(scrollTrigger)
            : (scrollTrigger ?? svg.parentElement);
        if (!trigger) return;
        gsap.fromTo(
          base,
          { clipPath: clip(-1, 100) },
          {
            clipPath: clip(-1, -1),
            ease: "none",
            scrollTrigger: { trigger, start: "top center", end: "bottom center", scrub: true },
          },
        );
        trigger.querySelectorAll<HTMLElement>("[data-pulse-section]").forEach((section) => {
          ScrollTrigger.create({
            trigger: section,
            start: "top 60%",
            onEnter: () =>
              gsap.fromTo(
                svg,
                { scaleY: 1 },
                { scaleY: 1.5, duration: BEAT.systole, ease: EASE.spike, yoyo: true, repeat: 1 },
              ),
          });
        });
      });
      return () => mm.revert();
    },
    { dependencies: [mode, beats, scrollTrigger], revertOnUpdate: true },
  );

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${beats * BEAT_WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={`block w-full overflow-visible text-pulse-red rtl:-scale-x-100 ${className ?? ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-ecg-mode={mode}
    >
      <path
        ref={baseRef}
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        // Dimmed under the sweeping trace; fully drawn and static under reduced motion.
        className={mode === "beating" ? "opacity-35 motion-reduce:opacity-100" : undefined}
      />
      {mode === "beating" ? (
        <path
          ref={traceRef}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="opacity-0 drop-shadow-[0_0_6px_var(--pulse-red)]"
        />
      ) : null}
    </svg>
  );
}
