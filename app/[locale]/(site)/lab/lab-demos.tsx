"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { CountUp } from "@/components/motion/count-up";
import { ECGLine } from "@/components/motion/ecg-line";
import { Flatline, type FlatlineHandle } from "@/components/motion/flatline";
import { useHeartbeat } from "@/components/motion/heartbeat-provider";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";
import Magnet from "@/components/reactbits/Magnet";
import MonitorCard from "@/components/reactbits/MonitorCard";
import { BEAT, HEARTBEAT_BPM } from "@/lib/motion/constants";
import { gsap } from "@/lib/motion/gsap";

// Decorative canvas: client only, never in the server HTML.
const Noise = dynamic(() => import("@/components/reactbits/Noise"), { ssr: false });

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-line pt-10">
      <h2 className="text-xl font-semibold">{title}</h2>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      {children}
    </section>
  );
}

function FlatlineDemo() {
  const t = useTranslations("Lab");
  const flatline = useRef<FlatlineHandle>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  const compress = () => {
    flatline.current?.compress();
    setCount((c) => c + 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.code !== "Space" || target.closest("input, textarea, button, a, select")) return;
      event.preventDefault();
      flatline.current?.compress();
      setCount((c) => c + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Section title={t("flatlineTitle")} hint={t("flatlineHint")}>
      <div ref={panel} className="space-y-4 rounded-xl border border-line bg-surface p-6">
        <div className="h-24">
          <Flatline ref={flatline} thumpTarget={panel} className="h-full" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={compress}
            className="rounded-md bg-pulse-red px-5 py-2.5 font-medium text-white hover:bg-pulse-deep"
            data-testid="compress"
          >
            {t("compress")}
          </button>
          <p aria-live="polite" className="font-mono text-sm text-muted">
            {t("compressions")}:{" "}
            <span className="text-vital-green tabular-nums" data-testid="compress-count">
              {count}
            </span>
          </p>
        </div>
      </div>
    </Section>
  );
}

function HeartbeatDemo() {
  const t = useTranslations("Lab");
  const dot = useRef<HTMLSpanElement>(null);
  useHeartbeat(() => {
    if (!dot.current) return;
    gsap.fromTo(
      dot.current,
      { scale: 1 },
      { scale: 1.6, duration: BEAT.systole, ease: "power2.out", yoyo: true, repeat: 1 },
    );
  });
  return (
    <Section title={t("heartbeatTitle")} hint={t("heartbeatHint")}>
      <span
        ref={dot}
        className="inline-block size-4 rounded-full bg-pulse-red"
        aria-hidden="true"
      />
    </Section>
  );
}

export function LabDemos() {
  const t = useTranslations("Lab");

  return (
    <div className="space-y-16">
      <Section title={t("ecgTitle")}>
        <div className="h-28 rounded-xl border border-line bg-surface p-4">
          <ECGLine mode="beating" beats={6} label={t("ecgLabel")} className="h-full" />
        </div>
      </Section>

      <FlatlineDemo />
      <HeartbeatDemo />

      <Section title={t("splitTitle")}>
        <SplitHeading as="h3" by="chars" className="text-4xl font-bold text-balance">
          {t("splitSample")}
        </SplitHeading>
      </Section>

      <Section title={t("countTitle")} hint={t("countHint")}>
        <div className="flex flex-wrap gap-6">
          {[
            { label: "HR", value: HEARTBEAT_BPM },
            { label: "SpO₂", value: 98 },
          ].map((vital) => (
            <div key={vital.label} className="rounded-lg border border-line bg-surface px-6 py-4">
              <span dir="ltr" className="block font-mono text-xs text-muted">
                {vital.label}
              </span>
              <CountUp to={vital.value} className="text-5xl text-vital-green" />
            </div>
          ))}
        </div>
      </Section>

      <Section title={t("revealTitle")}>
        <Reveal from="start" stagger as="ul" className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="rounded-lg border border-line bg-surface p-6">
              {t("card", { n })} · {t("revealStart")}
            </li>
          ))}
        </Reveal>
        <Reveal from="end" className="rounded-lg border border-line bg-surface p-6">
          {t("revealEnd")}
        </Reveal>
      </Section>

      <Section title={t("monitorTitle")} hint={t("monitorHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <MonitorCard key={n} className="min-h-40">
              <Noise opacity={0.06} scanlines={0.25} />
              <p className="relative">{t("card", { n })}</p>
              <button
                type="button"
                className="relative mt-4 rounded-md border border-line px-3 py-1.5 text-sm"
              >
                {t("monitorButton")}
              </button>
            </MonitorCard>
          ))}
        </div>
      </Section>

      <Section title={t("magnetTitle")}>
        <Magnet padding={60} magnetStrength={3}>
          <a
            href="#main"
            className="inline-block rounded-full bg-pulse-red px-6 py-3 font-medium text-white"
          >
            {t("magnetButton")}
          </a>
        </Magnet>
      </Section>

      <section id="lab-thread" className="relative border-t border-line pt-10">
        <h2 className="text-xl font-semibold">{t("threadTitle")}</h2>
        <div className="sticky top-20 z-10 h-20 py-4">
          <ECGLine mode="scroll" beats={8} scrollTrigger="#lab-thread" className="h-full" />
        </div>
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            data-pulse-section=""
            className="flex min-h-[60vh] items-center justify-center rounded-xl border border-dashed border-line"
          >
            <p className="font-mono text-muted">{t("threadSection", { n })}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
