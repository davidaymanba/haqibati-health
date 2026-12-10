"use client";

import {
  BookOpen,
  File,
  FileText,
  LayoutTemplate,
  ListChecks,
  NotebookText,
  Presentation,
  Video,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useRef } from "react";

import type { CONTENT_KINDS } from "@/db/schema/catalog";
import { BEAT, EASE, MOTION_OK } from "@/lib/motion/constants";
import { useGsapEffect } from "@/lib/motion/gsap";

type Kind = (typeof CONTENT_KINDS)[number];

const ICONS: Record<Kind, LucideIcon> = {
  slides: Presentation,
  form: FileText,
  checklist: ListChecks,
  template: LayoutTemplate,
  record: NotebookText,
  guide: BookOpen,
  video: Video,
  other: File,
};

export type BagItem = {
  id: string;
  title: string;
  kind: Kind;
  kindLabel: string;
  countLabel: string | null;
  previewImage: string | null;
};

/** Pinned, scrubbed sequence on wide screens with motion; a static layout everywhere else. */
const WIDE_MOTION = `${MOTION_OK} and (min-width: 768px)`;

function BagArt({ lidRef }: { lidRef: React.Ref<SVGGElement> }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 200"
      className="h-40 w-48 overflow-visible sm:h-48 sm:w-56"
    >
      <g ref={lidRef} data-bag-lid="">
        <path d="M30 70h180l-12-26H42z" className="fill-surface-2 stroke-line" strokeWidth="2" />
        <path
          d="M95 44v-14a8 8 0 0 1 8-8h34a8 8 0 0 1 8 8v14"
          className="stroke-muted"
          strokeWidth="6"
          fill="none"
        />
      </g>
      <rect
        x="30"
        y="70"
        width="180"
        height="120"
        rx="16"
        className="fill-surface stroke-line"
        strokeWidth="2"
      />
      <rect x="108" y="102" width="24" height="56" rx="4" className="fill-pulse-red" />
      <rect x="92" y="118" width="56" height="24" rx="4" className="fill-pulse-red" />
    </svg>
  );
}

function ItemCard({ item }: { item: BagItem }) {
  const Icon = ICONS[item.kind];
  return (
    <div className="relative h-full overflow-hidden rounded-xl border border-line bg-surface p-4">
      {item.previewImage ? (
        <Image
          src={item.previewImage}
          alt=""
          fill
          unoptimized
          sizes="200px"
          className="scale-110 object-cover opacity-20 blur-sm"
        />
      ) : null}
      <div className="relative space-y-2">
        <Icon aria-hidden="true" className="size-5 text-vital-green" />
        <p className="text-sm leading-snug font-semibold">{item.title}</p>
        <p className="text-xs text-muted">
          {item.kindLabel}
          {item.countLabel ? ` · ${item.countLabel}` : null}
        </p>
      </div>
    </div>
  );
}

/**
 * "Open the bag" (§3.3): the kit opens, its contents fly out into a labelled grid, go back in,
 * and the price lands. Contents come from product_contents. The plain list below the art is
 * the accessible source of truth; the animated grid is decorative.
 */
export function OpenTheBag({
  items,
  labels,
  children,
}: {
  items: BagItem[];
  labels: { title: string; intro: string; pending: string; count: string };
  /** Price + buy button: "lands" at the end of the sequence. */
  children: React.ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const lid = useRef<SVGGElement>(null);
  const bag = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const price = useRef<HTMLDivElement>(null);

  useGsapEffect(
    stage,
    ({ gsap }) => {
      if (items.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add(WIDE_MOTION, () => {
        const cards = Array.from(grid.current?.children ?? []) as HTMLElement[];
        const bagEl = bag.current;
        if (!bagEl || cards.length === 0) return;
        // Offsets from each card to the bag's centre (layout positions, unaffected by transforms).
        const centre = (el: HTMLElement) => {
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        };
        const b = centre(bagEl);
        const deltas = cards.map((c) => {
          const p = centre(c);
          return { x: b.x - p.x, y: b.y - p.y };
        });
        const intoBag = {
          x: (i: number) => deltas[i]!.x,
          y: (i: number) => deltas[i]!.y,
          scale: 0.2,
          autoAlpha: 0,
        };
        const rtl = document.documentElement.dir === "rtl";

        gsap.set(cards, intoBag);
        gsap.set(price.current, { y: 40, autoAlpha: 0 });
        gsap
          .timeline({
            defaults: { ease: EASE.reveal },
            scrollTrigger: {
              trigger: stage.current,
              start: "top top",
              end: "+=200%",
              scrub: 0.5,
              pin: true,
            },
          })
          .to(lid.current, {
            rotate: rtl ? 28 : -28,
            transformOrigin: rtl ? "100% 100%" : "0% 100%",
            duration: 0.6,
          })
          .to(cards, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: 1, stagger: BEAT.stagger / 2 })
          .to({}, { duration: 1 }) // hold: read the contents
          .to(cards, { ...intoBag, duration: 1, stagger: BEAT.stagger / 2 })
          .to(lid.current, { rotate: 0, duration: 0.5 })
          .to(price.current, { y: 0, autoAlpha: 1, duration: 0.6 });
      });
      return () => mm.revert();
    },
    [items.length],
  );

  return (
    <section aria-labelledby="bag-title" className="border-y border-line bg-surface/30">
      <div
        ref={stage}
        className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-6 py-16 md:min-h-dvh md:justify-center"
      >
        <header className="space-y-2 text-center">
          <h2 id="bag-title" className="text-3xl font-bold">
            {labels.title}
          </h2>
          <p className="text-muted">{items.length > 0 ? labels.intro : labels.pending}</p>
        </header>
        <div ref={bag}>
          <BagArt lidRef={lid} />
        </div>
        {items.length > 0 ? (
          <>
            <p className="font-mono text-sm text-vital-green">{labels.count}</p>
            <ul
              ref={grid}
              aria-hidden="true"
              className="grid w-full grid-cols-2 gap-3 md:grid-cols-4"
            >
              {items.map((item) => (
                <li key={item.id}>
                  <ItemCard item={item} />
                </li>
              ))}
            </ul>
            <ul className="sr-only">
              {items.map((item) => (
                <li key={item.id}>
                  {item.title} ({item.kindLabel}
                  {item.countLabel ? ` · ${item.countLabel}` : ""})
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div ref={price} className="w-full max-w-md">
          {children}
        </div>
      </div>
    </section>
  );
}
