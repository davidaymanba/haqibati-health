import { HEARTBEAT_MS } from "./constants";

/** Index of the beat that `now` falls in, counting from `origin`. */
export function beatIndex(now: number, origin = 0, period = HEARTBEAT_MS): number {
  return Math.floor((now - origin) / period);
}

/** Milliseconds until the next beat starts (0 when exactly on a beat). */
export function nextBeatDelay(now: number, origin = 0, period = HEARTBEAT_MS): number {
  const into = (((now - origin) % period) + period) % period;
  return into === 0 ? 0 : period - into;
}
