"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

import type { IntroLabels } from "./intro-controller";

const IntroController = dynamic(() => import("./intro-controller"), { ssr: false });

const subscribe = () => () => {};

/** Loads the intro controller only when the inline script decided the intro plays. */
export function IntroLoader({ labels }: { labels: IntroLabels }) {
  const playing = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.intro === "play",
    () => false,
  );
  return playing ? <IntroController labels={labels} /> : null;
}
