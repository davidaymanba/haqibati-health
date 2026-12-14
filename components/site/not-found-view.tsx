import { flatPath } from "@/lib/motion/ecg";

const FLAT = flatPath({ beats: 3, beatWidth: 100, height: 100 });

/**
 * The 404 screen: a flatline on a monitor ("no pulse on this page") and a few ways back.
 * Server-only and static: Next ships not-found UI with every route under its segment, so it
 * must not pull client code. Used by app/[locale]/not-found.tsx and app/global-not-found.tsx.
 */
export function NotFoundView({
  eyebrow,
  title,
  body,
  readout,
  links,
}: {
  eyebrow: string;
  title: string;
  body: string;
  readout: string;
  /** Rendered links (locale-aware Link inside the site, plain <a> in global-not-found). */
  links: React.ReactNode;
}) {
  return (
    <section className="mx-auto flex min-h-[70svh] max-w-6xl flex-col justify-center px-6 py-16 sm:py-24">
      <div className="max-w-2xl space-y-4">
        <p className="font-mono text-xs tracking-widest text-vital-green uppercase">{eyebrow}</p>
        <h1 className="text-3xl font-bold text-balance sm:text-5xl">{title}</h1>
        <p className="text-lg text-muted">{body}</p>
      </div>

      <div
        className="relative my-10 overflow-hidden rounded-lg border border-line bg-surface"
        aria-hidden="true"
      >
        {/* Monitor readout: Western digits and dashes, like a real device with no signal. */}
        <div
          dir="ltr"
          className="absolute start-4 top-3 flex items-baseline gap-2 font-mono text-pulse-red"
        >
          <span className="text-xs">HR</span>
          <span className="text-3xl">---</span>
          <span className="text-xs">bpm</span>
        </div>
        <p className="absolute end-4 top-4 font-mono text-xs text-muted">{readout}</p>
        <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="mt-10 h-28 w-full">
          <path
            d={FLAT}
            fill="none"
            stroke="var(--pulse-red)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="flex flex-wrap gap-4">{links}</div>
    </section>
  );
}

export const PRIMARY_LINK =
  "rounded-md bg-cta px-6 py-3 font-medium text-white hover:bg-pulse-deep";
export const SECONDARY_LINK = "rounded-md border border-line px-6 py-3 hover:bg-surface";
