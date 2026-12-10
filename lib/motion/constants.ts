/** Base rhythm: 75 bpm → one beat every 800 ms. All pulse animations derive from this. */
export const HEARTBEAT_BPM = 75;
export const HEARTBEAT_MS = 60_000 / HEARTBEAT_BPM; // 800
export const HEARTBEAT_S = HEARTBEAT_MS / 1000; // 0.8

/** Durations derived from the beat (seconds, for GSAP). */
export const BEAT = {
  full: HEARTBEAT_S, // 0.8  one cycle
  reveal: HEARTBEAT_S * 0.75, // 0.6  section/element reveal
  stagger: HEARTBEAT_S / 8, // 0.1  between siblings
  systole: HEARTBEAT_S / 6, // ≈0.13 the sharp QRS spike
  diastole: HEARTBEAT_S * 0.45, // 0.36 relaxing back to baseline
} as const;

export const EASE = {
  reveal: "power3.out",
  spike: "power4.out",
  settle: "power2.inOut",
} as const;

/** Media queries used with gsap.matchMedia(). Animate only under NO_PREFERENCE. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
