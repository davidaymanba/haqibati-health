"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

import { HEARTBEAT_MS } from "@/lib/motion/constants";
import { gsap } from "@/lib/motion/gsap";
import { beatIndex } from "@/lib/motion/heartbeat";

import { useReducedMotion } from "./use-reduced-motion";

type Listener = (beat: number) => void;
type Registry = { listeners: Set<Listener>; subscribe: (listener: Listener) => () => void };

function createRegistry(): Registry {
  const listeners = new Set<Listener>();
  return {
    listeners,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const HeartbeatContext = createContext<Registry | null>(null);

/**
 * One shared 75 bpm clock for the whole page, so every pulse on screen beats together.
 * Runs on GSAP's ticker (pauses with the tab). Silent under prefers-reduced-motion.
 */
export function HeartbeatProvider({ children }: { children: React.ReactNode }) {
  const [registry] = useState(createRegistry);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    const origin = performance.now();
    let last = -1;
    const tick = () => {
      const beat = beatIndex(performance.now(), origin, HEARTBEAT_MS);
      if (beat === last) return;
      last = beat;
      registry.listeners.forEach((listener) => listener(beat));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [reducedMotion, registry]);

  return <HeartbeatContext value={registry}>{children}</HeartbeatContext>;
}

/** Calls `onBeat` on every heartbeat (never under reduced motion). */
export function useHeartbeat(onBeat: Listener) {
  const registry = useContext(HeartbeatContext);
  const callback = useRef(onBeat);
  useEffect(() => {
    callback.current = onBeat;
  });
  useEffect(() => {
    if (!registry) return;
    const unsubscribe = registry.subscribe((beat) => callback.current(beat));
    return () => {
      unsubscribe();
    };
  }, [registry]);
}
