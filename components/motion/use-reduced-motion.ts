"use client";

import { useSyncExternalStore } from "react";

import { REDUCED_MOTION } from "@/lib/motion/constants";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * Live `prefers-reduced-motion` value. On the server it returns true (assume the
 * calm version), so nothing animates before hydration knows better.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}
