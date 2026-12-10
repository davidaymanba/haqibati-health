"use client";

import { useLocale } from "next-intl";
import { useRef } from "react";

import { BEAT, EASE, MOTION_OK } from "@/lib/motion/constants";
import { useGsapEffect } from "@/lib/motion/gsap";

export type SplitHeadingProps = {
  children: string;
  as?: "h1" | "h2" | "h3";
  /**
   * Unit of the reveal. "chars" is honoured in English only: splitting Arabic into letters
   * breaks the joining between them, so Arabic always falls back to "words".
   */
  by?: "words" | "lines" | "chars";
  className?: string;
};

/** Heading that rises line by line from behind a mask. Screen readers get the plain text. */
export function SplitHeading({
  children,
  as: Tag = "h2",
  by = "words",
  className,
}: SplitHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const locale = useLocale();
  const unit = by === "chars" && locale === "ar" ? "words" : by;

  useGsapEffect(
    ref,
    ({ gsap, plugin }) => {
      const el = ref.current;
      if (!el) return;
      const SplitText = plugin("SplitText");
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const split = SplitText.create(el, {
          type: unit === "chars" ? "chars,words,lines" : "words,lines",
          mask: "lines",
          autoSplit: true, // re-split after fonts load or the width changes
          aria: "auto",
          onSplit(self) {
            const parts =
              unit === "chars" ? self.chars : unit === "lines" ? self.lines : self.words;
            return gsap.from(parts, {
              yPercent: 110,
              duration: BEAT.reveal,
              ease: EASE.reveal,
              stagger: unit === "chars" ? BEAT.stagger / 4 : BEAT.stagger,
              scrollTrigger: { trigger: el, start: "top 85%", once: true },
            });
          },
        });
        return () => split.revert();
      });
      return () => mm.revert();
    },
    [unit, children],
    ["SplitText"],
  );

  return (
    <Tag ref={ref} className={className} data-split-heading={unit}>
      {children}
    </Tag>
  );
}
