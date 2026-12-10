"use client";

import type Lenis from "lenis";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

import { gsap, ScrollTrigger } from "@/lib/motion/gsap";

import { useReducedMotion } from "./use-reduced-motion";

type MotionContextValue = { lenis: Lenis | null; reducedMotion: boolean };

const MotionContext = createContext<MotionContextValue>({ lenis: null, reducedMotion: true });

export function useMotion() {
  return useContext(MotionContext);
}

declare global {
  interface Window {
    __motionDebug?: { triggers: () => number; lenis: () => boolean };
  }
}

/**
 * Smooth scrolling (Lenis) driven by GSAP's ticker and synced with ScrollTrigger.
 * - Lenis is imported lazily after hydration, so it is not part of the initial JS.
 * - Under prefers-reduced-motion it is never created (native scrolling, §3.7).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (reducedMotion) return;
    let cancelled = false;
    let instance: Lenis | null = null;
    const tick = (time: number) => instance?.raf(time * 1000);

    void import("lenis").then(({ default: L }) => {
      if (cancelled) return;
      instance = new L({ autoRaf: false, anchors: true });
      instance.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      setLenis(instance);
    });

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      instance?.destroy();
      setLenis(null);
    };
  }, [reducedMotion]);

  // After a client-side navigation the page height changes: re-measure.
  useEffect(() => {
    lenis?.resize();
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname, lenis]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_MOTION_DEBUG) return;
    window.__motionDebug = {
      triggers: () => ScrollTrigger.getAll().length,
      lenis: () => document.documentElement.classList.contains("lenis"),
    };
  }, []);

  return <MotionContext value={{ lenis, reducedMotion }}>{children}</MotionContext>;
}
