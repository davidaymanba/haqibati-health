"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const CprTest = dynamic(() => import("./cpr-test"), { ssr: false });

/**
 * Loads the CPR test when it approaches the viewport. The placeholder reserves the same
 * height, so nothing shifts (CLS) when it arrives.
 */
export function CprLoader({ loadingLabel }: { loadingLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="min-h-[34rem] lg:min-h-[22rem]">
      {near ? <CprTest /> : <p className="py-24 text-center text-sm text-muted">{loadingLabel}</p>}
    </div>
  );
}
