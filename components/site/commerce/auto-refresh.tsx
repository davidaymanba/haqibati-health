"use client";

import { useEffect } from "react";

import { useRouter } from "@/i18n/navigation";

/** Re-renders the page every few seconds while a payment is being confirmed by the webhook. */
export function AutoRefresh({
  everyMs = 3000,
  maxTimes = 20,
}: {
  everyMs?: number;
  maxTimes?: number;
}) {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const id = window.setInterval(() => {
      count += 1;
      if (count > maxTimes) return window.clearInterval(id);
      router.refresh();
    }, everyMs);
    return () => window.clearInterval(id);
  }, [router, everyMs, maxTimes]);
  return null;
}
