"use client";

import { useRef } from "react";

import { BEAT, EASE, MOTION_OK } from "@/lib/motion/constants";
import { dirX } from "@/lib/motion/direction";
import { gsap, useGSAP } from "@/lib/motion/gsap";

import { useDirection } from "./use-direction";

type From = "up" | "start" | "end" | "fade";

export type RevealProps = {
  children: React.ReactNode;
  /** Where the content comes from. "start"/"end" follow the reading direction. */
  from?: From;
  /** Animate direct children one after another instead of the wrapper as a whole. */
  stagger?: boolean;
  /** Extra delay in beats (0.8 s each). */
  delayBeats?: number;
  as?: "div" | "section" | "ul" | "ol";
  className?: string;
};

const DISTANCE = 32;

/**
 * Reveals content when it scrolls into view, on the heartbeat's timing.
 * Content is visible in the server HTML; the hidden start state is applied by GSAP after
 * hydration, so nothing is lost without JS. Under reduced motion it never animates.
 */
export function Reveal({
  children,
  from = "up",
  stagger = false,
  delayBeats = 0,
  as: Tag = "div",
  className,
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const dir = useDirection();

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const targets = stagger ? Array.from(el.children) : [el];
      const offset = {
        up: { y: DISTANCE },
        start: { x: dirX(dir, -DISTANCE) },
        end: { x: dirX(dir, DISTANCE) },
        fade: {},
      }[from];

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(targets, {
          ...offset,
          autoAlpha: 0,
          duration: BEAT.reveal,
          ease: EASE.reveal,
          delay: delayBeats * BEAT.full,
          stagger: stagger ? BEAT.stagger : 0,
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
      });
      return () => mm.revert();
    },
    { dependencies: [dir, from, stagger, delayBeats], revertOnUpdate: true },
  );

  return (
    // The union of tag types makes the ref type awkward; the element is always an HTMLElement.
    <Tag ref={ref as React.Ref<never>} className={className} data-reveal="">
      {children}
    </Tag>
  );
}
