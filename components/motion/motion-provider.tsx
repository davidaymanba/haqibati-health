"use client";

import type Lenis from "lenis";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useState } from "react";

import { publicEnv } from "@/lib/public-env";
import { gsapIfLoaded, loadGsap } from "@/lib/motion/gsap";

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
 * - Lenis and GSAP are imported lazily after hydration, so they are not part of the initial JS.
 * - Under prefers-reduced-motion it is never created (native scrolling, §3.7).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    let cancelled = false;
    let instance: Lenis | null = null;
    const tick = (time: number) => instance?.raf(time * 1000);

    void Promise.all([import("lenis"), loadGsap()]).then(
      ([{ default: L }, { gsap, ScrollTrigger }]) => {
        if (cancelled) return;
        instance = new L({ autoRaf: false, anchors: true });
        instance.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        setLenis(instance);
      },
    );

    return () => {
      cancelled = true;
      const kit = gsapIfLoaded();
      kit?.gsap.ticker.remove(tick);
      kit?.gsap.ticker.lagSmoothing(500, 33);
      instance?.destroy();
      setLenis(null);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && publicEnv.NEXT_PUBLIC_MOTION_DEBUG !== "1") return;
    window.__motionDebug = {
      triggers: () => gsapIfLoaded()?.ScrollTrigger.getAll().length ?? 0,
      lenis: () => document.documentElement.classList.contains("lenis"),
    };
  }, []);

  return (
    <MotionContext value={{ lenis, reducedMotion }}>
      {children}
      {/* The pathname is request data on dynamic routes: keep it out of the static shell. */}
      <Suspense fallback={null}>
        <RemeasureOnNavigation lenis={lenis} />
      </Suspense>
    </MotionContext>
  );
}

/** After a client-side navigation the page height changes: re-measure. */
function RemeasureOnNavigation({ lenis }: { lenis: Lenis | null }) {
  const pathname = usePathname();
  useEffect(() => {
    lenis?.resize();
    const id = requestAnimationFrame(() => gsapIfLoaded()?.ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname, lenis]);
  return null;
}
