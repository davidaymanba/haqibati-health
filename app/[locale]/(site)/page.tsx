import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ECGLine } from "@/components/motion/ecg-line";
import { Intro } from "@/components/site/home/intro";
import {
  ConsultationCta,
  CprSection,
  FeaturedKits,
  FinalCta,
  Hero,
  HomeFaq,
  HowItWorks,
  Services,
  Testimonials,
  Vitals,
} from "@/components/site/home/sections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");
  return { title: { absolute: t("metaTitle") }, description: t("metaDescription") };
}

export default function HomePage() {
  return (
    <>
      <Intro />
      <Hero />
      {/* §3.1.7: after the intro, the ECG runs down the page as a thread, pulsing per section. */}
      <div id="home-thread" className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none sticky top-16 z-10 -mb-8 h-8 opacity-60"
        >
          <ECGLine mode="scroll" beats={12} scrollTrigger="#home-thread" className="h-full" />
        </div>
        <Services />
        <CprSection />
        <Vitals />
        <FeaturedKits />
        <HowItWorks />
        <ConsultationCta />
        <Testimonials />
        <HomeFaq />
        <FinalCta />
      </div>
    </>
  );
}
