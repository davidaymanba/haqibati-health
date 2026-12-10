"use client";

/**
 * Single entry point for GSAP in the app. Registers only the light, always-needed pieces.
 * Heavier plugins (SplitText, MorphSVG, Flip) are registered in the component
 * that uses them, so they stay out of pages that don't.
 */
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

export { gsap, ScrollTrigger, useGSAP };
