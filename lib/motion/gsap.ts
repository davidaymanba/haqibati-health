"use client";

/**
 * GSAP is loaded lazily, after hydration, so it is never part of a page's initial JS
 * (home budget: ~200 KB gzip, PROJECT_BRIEF §11). Nothing may import "gsap" statically:
 * use `useGsapEffect` (or `loadGsap` / `loadPlugin`) from here.
 *
 * Content never waits for GSAP: initial states are applied by `gsap.from` once it has
 * loaded, so the server HTML is complete and visible on its own.
 */
import type { gsap as GsapCore } from "gsap";
import type { ScrollTrigger as ScrollTriggerType } from "gsap/ScrollTrigger";
import { useEffect, useRef, type DependencyList, type RefObject } from "react";

export type Gsap = typeof GsapCore;
export type GsapKit = { gsap: Gsap; ScrollTrigger: typeof ScrollTriggerType };
export type GsapContext = ReturnType<Gsap["context"]>;

let kitPromise: Promise<GsapKit> | null = null;
let loadedKit: GsapKit | null = null;

/** GSAP core + ScrollTrigger, loaded and registered once. */
export function loadGsap(): Promise<GsapKit> {
  kitPromise ??= Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
    ([{ gsap }, { ScrollTrigger }]) => {
      gsap.registerPlugin(ScrollTrigger);
      loadedKit = { gsap, ScrollTrigger };
      return loadedKit;
    },
  );
  return kitPromise;
}

/** The kit if it has already loaded, else null (for synchronous reads, e.g. test hooks). */
export function gsapIfLoaded(): GsapKit | null {
  return loadedKit;
}

const pluginLoaders = {
  MorphSVG: () => import("gsap/MorphSVGPlugin").then((m) => m.MorphSVGPlugin),
  SplitText: () => import("gsap/SplitText").then((m) => m.SplitText),
  Flip: () => import("gsap/Flip").then((m) => m.Flip),
} as const;

export type PluginName = keyof typeof pluginLoaders;
type PluginOf<N extends PluginName> = Awaited<ReturnType<(typeof pluginLoaders)[N]>>;

const pluginPromises = new Map<PluginName, Promise<unknown>>();
const loadedPlugins = new Map<PluginName, unknown>();

/** A plugin that has already loaded (throws otherwise: request it in useGsapEffect's `plugins`). */
export function plugin<N extends PluginName>(name: N): PluginOf<N> {
  if (!loadedPlugins.has(name)) throw new Error(`GSAP plugin ${name} is not loaded yet`);
  return loadedPlugins.get(name) as PluginOf<N>;
}

/** A heavier plugin, loaded on first use and registered once. */
export function loadPlugin<N extends PluginName>(name: N): Promise<PluginOf<N>> {
  let promise = pluginPromises.get(name);
  if (!promise) {
    promise = Promise.all([loadGsap(), pluginLoaders[name]()]).then(([{ gsap }, plugin]) => {
      gsap.registerPlugin(plugin);
      loadedPlugins.set(name, plugin);
      return plugin;
    });
    pluginPromises.set(name, promise);
  }
  return promise as Promise<PluginOf<N>>;
}

export type GsapSetup = (
  kit: GsapKit & { ctx: GsapContext; plugin: typeof plugin },
) => void | (() => void);

/**
 * `useGSAP` without the static import: loads GSAP (and `plugins`), then runs `setup` inside a
 * `gsap.context` scoped to `scope`. Everything created in it (tweens, ScrollTriggers,
 * matchMedia) is reverted on unmount or when `deps` change.
 *
 * Returns a ref to the context, for event handlers: `ctxRef.current?.add(() => …)` makes
 * animations started later part of the same cleanup (like useGSAP's contextSafe).
 */
export function useGsapEffect(
  scope: RefObject<Element | null>,
  setup: GsapSetup,
  deps: DependencyList,
  plugins: readonly PluginName[] = [],
): RefObject<GsapContext | null> {
  const ctxRef = useRef<GsapContext | null>(null);
  const setupRef = useRef(setup);
  useEffect(() => {
    setupRef.current = setup;
  });

  useEffect(() => {
    let cancelled = false;
    let cleanup: void | (() => void);
    void Promise.all([loadGsap(), ...plugins.map((p) => loadPlugin(p))]).then(([kit]) => {
      if (cancelled || !scope.current) return;
      const ctx = kit.gsap.context(() => {}, scope.current);
      ctxRef.current = ctx;
      ctx.add(() => {
        cleanup = setupRef.current({ ...kit, ctx, plugin });
      });
    });
    return () => {
      cancelled = true;
      if (typeof cleanup === "function") cleanup();
      ctxRef.current?.revert();
      ctxRef.current = null;
    };
    // `deps` is the caller's dependency list, as with useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ctxRef;
}
