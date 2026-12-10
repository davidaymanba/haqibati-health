"use client";

import { useLocale } from "next-intl";

import { getDirection } from "@/i18n/routing";
import type { Direction } from "@/lib/motion/direction";

export function useDirection(): Direction {
  return getDirection(useLocale());
}
