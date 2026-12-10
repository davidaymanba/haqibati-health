"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ECGLine } from "@/components/motion/ecg-line";
import { Flatline, type FlatlineHandle } from "@/components/motion/flatline";
import { useMotion } from "@/components/motion/motion-provider";
import { HEARTBEAT_MS } from "@/lib/motion/constants";

import { INTRO_COOKIE } from "./intro-script";

export type IntroLabels = {
  compressions: string;
  soundOn: string;
  soundOff: string;
  revived: string;
};

/** Compressions before the pulse returns (§3.1: 6–8 on desktop, fewer on touch). */
const DESKTOP_STEPS = 7;
const TOUCH_STEPS = 4;
/** One compression per this many ms, however fast the wheel spins. */
const STEP_GAP_MS = 420;
const SCROLL_KEYS = new Set(["Space", "ArrowDown", "PageDown", "Enter"]);

/** The closest ancestor matching `selector`, for any event target (window, text nodes …). */
function closest(target: EventTarget | null, selector: string): Element | null {
  return target instanceof Element ? target.closest(selector) : null;
}

function beep(ctx: AudioContext) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.13);
}

/**
 * Drives the intro overlay rendered by <Intro />: every scroll step / Space / tap is a chest
 * compression; after enough of them the rhythm returns and the overlay lifts.
 */
export default function IntroController({ labels }: { labels: IntroLabels }) {
  const { lenis } = useMotion();
  const flatline = useRef<FlatlineHandle>(null);
  const audio = useRef<AudioContext | null>(null);
  const last = useRef(0);
  const finished = useRef(false);
  const lenisRef = useRef(lenis);
  const [count, setCount] = useState(0);
  const [sound, setSound] = useState(false);
  // Client-only component (ssr: false), so the DOM is there on first render.
  const [stage] = useState(() => document.getElementById("intro-stage"));
  const [steps] = useState(() =>
    window.matchMedia("(pointer: coarse)").matches ? TOUCH_STEPS : DESKTOP_STEPS,
  );
  const revived = count >= steps;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    const root = document.documentElement;
    document.cookie = `${INTRO_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
    const overlay = document.getElementById("intro");
    const done = () => {
      root.dataset.intro = "done";
      // The controller stays mounted after the intro: give scrolling back explicitly.
      lenisRef.current?.start();
      document.getElementById("main")?.focus({ preventScroll: true });
    };
    if (overlay) {
      overlay
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out" })
        .finished.then(done, done);
    } else done();
  }, []);

  const compress = useCallback(() => {
    const now = performance.now();
    if (finished.current || now - last.current < STEP_GAP_MS) return;
    last.current = now;
    flatline.current?.compress();
    if (audio.current) beep(audio.current);
    setCount((c) => c + 1);
  }, []);

  // Take over from the inline script.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-intro-ready", "");
    document.querySelector<HTMLButtonElement>("[data-intro-skip]")?.focus();
    return () => root.removeAttribute("data-intro-ready");
  }, []);

  useEffect(() => {
    lenisRef.current = lenis;
    if (!finished.current) lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  // Colour floods in with each compression.
  useEffect(() => {
    document
      .getElementById("intro")
      ?.style.setProperty("--flood", String(Math.min(1, count / steps)));
  }, [count, steps]);

  useEffect(() => {
    if (!revived) return;
    const id = window.setTimeout(finish, HEARTBEAT_MS * 3);
    return () => window.clearTimeout(id);
  }, [revived, finish]);

  useEffect(() => {
    const overlay = document.getElementById("intro");
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY > 0) compress();
    };
    const onKey = (e: KeyboardEvent) => {
      const onButton = closest(e.target, "button");
      if (onButton && (e.code === "Space" || e.code === "Enter")) return; // let buttons work
      if (!SCROLL_KEYS.has(e.code)) return;
      e.preventDefault();
      if (!e.repeat) compress();
    };
    const onPointer = (e: PointerEvent) => {
      if (closest(e.target, "button")) return;
      compress();
    };
    const onSkip = (e: MouseEvent) => {
      if (closest(e.target, "[data-intro-skip]")) finish();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    overlay?.addEventListener("pointerdown", onPointer);
    document.addEventListener("click", onSkip);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      overlay?.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("click", onSkip);
    };
  }, [compress, finish]);

  const toggleSound = () => {
    if (!sound) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } else {
      void audio.current?.suspend();
    }
    setSound(!sound);
  };

  if (!stage) return null;
  return createPortal(
    <div className="absolute inset-0">
      {revived ? (
        <ECGLine mode="beating" beats={4} className="h-full" />
      ) : (
        <Flatline ref={flatline} thumpTarget={{ current: stage }} className="h-full" />
      )}
      <div className="absolute inset-x-0 -bottom-12 flex items-center justify-between font-mono text-sm">
        <p aria-live="polite" className="text-muted">
          {revived ? (
            <span className="text-vital-green">{labels.revived}</span>
          ) : (
            <>
              {labels.compressions}:{" "}
              <span dir="ltr" className="text-vital-green tabular-nums">
                {count}/{steps}
              </span>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          aria-label={sound ? labels.soundOff : labels.soundOn}
          className="grid size-9 place-items-center rounded-md border border-line text-muted hover:text-foreground"
        >
          {sound ? (
            <Volume2 aria-hidden="true" className="size-4" />
          ) : (
            <VolumeX aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>
    </div>,
    stage,
  );
}
