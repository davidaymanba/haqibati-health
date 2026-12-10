import { Geist, IBM_Plex_Sans_Arabic, JetBrains_Mono } from "next/font/google";

export const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
});

// Not preloaded: Arabic pages set Latin in Plex (first in --font-arabic), and preloading it
// there competes with the Arabic font for bandwidth. English pages fetch it from the CSS.
export const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

// Monitor readouts only, never the LCP: not preloaded.
export const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const fontVariables = [plexArabic.variable, geist.variable, jetbrainsMono.variable].join(
  " ",
);
