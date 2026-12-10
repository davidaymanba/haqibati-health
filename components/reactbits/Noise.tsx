/**
 * Adapted from React Bits (Noise, TS + Tailwind variant), https://reactbits.dev
 * License: MIT + Commons Clause (use in this site is permitted; do not resell the component itself).
 * Fetched 2026-12-10.
 *
 * Haqibati: trimmed to the patient-monitor look: animated grain + scanlines only
 * (film dust, hairs and scratches removed). Static under prefers-reduced-motion,
 * paused when off-screen. Decorative: always aria-hidden.
 */
"use client";

import { useEffect, useRef } from "react";

export type NoiseProps = {
  opacity?: number;
  fps?: number;
  contrast?: number;
  scanlines?: number;
  fixed?: boolean;
  className?: string;
};

const TILE = 256;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Deterministic PRNG so the grain tile is identical between renders. */
function generator(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintTile(contrast: number): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(TILE, TILE);
  const random = generator(1013904223);
  const range = 0.5 + contrast * 1.1;
  for (let i = 0; i < image.data.length; i += 4) {
    const value = clamp(0.5 + (random() + random() - 1) * range, 0, 1) * 255;
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export default function Noise({
  opacity = 0.08,
  fps = 18,
  contrast = 0.6,
  scanlines = 0.35,
  fixed = false,
  className = "",
}: NoiseProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const grainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const grain = grainRef.current;
    if (!root || !grain) return undefined;

    let alive = true;
    let url = "";
    paintTile(clamp(contrast, 0, 1))?.toBlob((blob) => {
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      grain.style.backgroundImage = `url("${url}")`;
    });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rate = reduce ? 0 : clamp(fps, 0, 60);
    let raf = 0;
    let last = 0;
    let visible = true;

    const tick = (now: number) => {
      raf = 0;
      if (!alive || !visible || rate === 0) return;
      if (now - last >= 1000 / rate) {
        last = now;
        grain.style.backgroundPosition = `${(Math.random() * TILE).toFixed(0)}px ${(Math.random() * TILE).toFixed(0)}px`;
      }
      raf = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    observer.observe(root);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [contrast, fps]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`pointer-events-none ${fixed ? "fixed" : "absolute"} inset-0 overflow-hidden ${className}`}
    >
      <div
        ref={grainRef}
        className="absolute inset-0 bg-repeat mix-blend-overlay [image-rendering:pixelated]"
        style={{ opacity: clamp(opacity, 0, 1), backgroundSize: `${TILE}px ${TILE}px` }}
      />
      {scanlines > 0 ? (
        <div
          className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgba(0,0,0,0.55)_0,rgba(0,0,0,0.55)_1px,transparent_1px,transparent_3px)]"
          style={{ opacity: clamp(scanlines, 0, 1) }}
        />
      ) : null}
    </div>
  );
}
