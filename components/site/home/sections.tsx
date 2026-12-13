import {
  BriefcaseMedical,
  ClipboardCheck,
  CreditCard,
  Download,
  FileQuestion,
  MessagesSquare,
  PlayCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { CountUp } from "@/components/motion/count-up";
import { ECGLine } from "@/components/motion/ecg-line";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";
import { ProductGrid } from "@/components/site/catalog/product-card";
import { FaqList } from "@/components/site/faq-list";
import { Section } from "@/components/site/section";
import { Link } from "@/i18n/navigation";
import { getHomeProducts } from "@/lib/data/catalog";
import { getContentBlock, getFaqs, getSettings, getTestimonials } from "@/lib/data/content";
import { clientMessages } from "@/lib/i18n/client-messages";
import { localized } from "@/lib/i18n/pick";

import { CprLoader } from "./cpr-loader";

const primaryButton =
  "inline-flex items-center justify-center rounded-md bg-cta px-6 py-3 font-medium text-white transition-colors hover:bg-pulse-deep";
const secondaryButton =
  "inline-flex items-center justify-center rounded-md border border-line px-6 py-3 font-medium transition-colors hover:bg-surface";

function digits(n: number, locale: string) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-arab" : "en").format(n);
}

type HeroOverride = { eyebrow?: string | null; title?: string | null; body?: string | null };

export async function Hero() {
  const [t, locale, block] = await Promise.all([
    getTranslations("Home.hero"),
    getLocale(),
    getContentBlock("home.hero"),
  ]);
  // The owner may override the hero copy in admin; each empty field keeps the default text.
  const own = ((locale === "en" ? block?.valueEn : block?.valueAr) ?? {}) as HeroOverride;
  const text = {
    eyebrow: own.eyebrow || t("eyebrow"),
    title: own.title || t("title"),
    body: own.body || t("body"),
  };
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 pt-20 pb-12 sm:pt-28">
        <p className="font-mono text-xs tracking-widest text-vital-green">{text.eyebrow}</p>
        <h1
          id="hero-title"
          className="mt-4 max-w-4xl text-4xl leading-tight font-bold text-balance sm:text-6xl"
        >
          {text.title}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{text.body}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/shop" className={primaryButton}>
            {t("ctaShop")}
          </Link>
          <Link href="/consultation" className={secondaryButton}>
            {t("ctaConsult")}
          </Link>
        </div>
      </div>
      <div className="h-24 w-full px-0 sm:h-32">
        <ECGLine mode="beating" beats={8} className="h-full" />
      </div>
    </section>
  );
}

const SERVICES = [
  { key: "kits", href: "/shop", Icon: BriefcaseMedical },
  { key: "consultation", href: "/consultation", Icon: MessagesSquare },
  { key: "questions", href: "/questions", Icon: FileQuestion },
  { key: "videos", href: "/heartcode", Icon: PlayCircle },
  { key: "jadah", href: "/jadah", Icon: ShieldCheck },
] as const;

export async function Services() {
  const t = await getTranslations("Home.services");
  return (
    <Section id="services" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <Reveal as="ul" stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map(({ key, href, Icon }) => (
          <li
            key={key}
            className="relative rounded-2xl border border-line bg-surface p-6 transition-colors hover:border-vital-green/40"
          >
            <Icon aria-hidden="true" className="size-7 text-pulse-red" />
            <h3 className="mt-4 text-lg font-semibold">
              <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl">
                {t(`${key}.title`)}
              </Link>
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(`${key}.body`)}</p>
          </li>
        ))}
      </Reveal>
    </Section>
  );
}

export async function CprSection() {
  const t = await getTranslations("Home.cpr");
  const cpr = await getTranslations("Cpr");
  return (
    <Section
      id="cpr"
      eyebrow={t("eyebrow")}
      title={t("title")}
      intro={t("intro")}
      data-pulse-section=""
    >
      <NextIntlClientProvider messages={await clientMessages("Common", "Cpr")}>
        <CprLoader loadingLabel={cpr("loading")} />
      </NextIntlClientProvider>
    </Section>
  );
}

/** Monitor-style stats (§3.4). Real numbers only: hidden until the owner sets them. */
export async function Vitals() {
  const [settings, locale, t] = await Promise.all([
    getSettings(),
    getLocale(),
    getTranslations("Home.vitals"),
  ]);
  const stats = settings.stats ?? [];
  if (stats.length === 0) return null;
  return (
    <Section id="vitals" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <li key={s.key} className="rounded-2xl border border-line bg-surface scanlines p-6">
            <p dir="ltr" className="font-mono text-xs text-muted">
              {s.monitorLabel}
            </p>
            <p dir="ltr" className="mt-2 text-5xl text-vital-green">
              <CountUp to={s.value} />
              {s.suffix ?? ""}
            </p>
            <p className="mt-3 text-sm text-muted">{localized(s, "label", locale)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export async function FeaturedKits() {
  const [t, products] = await Promise.all([getTranslations("Home.featured"), getHomeProducts(6)]);
  if (products.length === 0) return null;
  return (
    <Section id="featured" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <ProductGrid products={products} />
      <div className="mt-8">
        <Link href="/shop" className={secondaryButton}>
          {t("viewAll")}
        </Link>
      </div>
    </Section>
  );
}

const STEPS = [
  { key: "choose", Icon: Search },
  { key: "pay", Icon: CreditCard },
  { key: "download", Icon: Download },
] as const;

export async function HowItWorks() {
  const [t, locale] = await Promise.all([getTranslations("Home.how"), getLocale()]);
  return (
    <Section id="how" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <Reveal as="ol" from="start" stagger className="grid gap-4 md:grid-cols-3">
        {STEPS.map(({ key, Icon }, i) => (
          <li key={key} className="rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full border border-vital-green/50 font-mono text-vital-green">
                {digits(i + 1, locale)}
              </span>
              <Icon aria-hidden="true" className="size-5 text-muted" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">{t(`steps.${key}.title`)}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(`steps.${key}.body`)}</p>
          </li>
        ))}
      </Reveal>
    </Section>
  );
}

export async function ConsultationCta() {
  const t = await getTranslations("Home.consult");
  return (
    <Section id="consult" data-pulse-section="">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-8 sm:p-12">
        <div aria-hidden="true" className="absolute inset-0 scanlines" />
        <div className="relative max-w-2xl space-y-4">
          <p className="font-mono text-xs tracking-widest text-vital-green">{t("eyebrow")}</p>
          <SplitHeading as="h2" className="text-3xl font-bold text-balance sm:text-4xl">
            {t("title")}
          </SplitHeading>
          <p className="text-lg text-muted">{t("body")}</p>
          <Link href="/consultation" className={`${primaryButton} mt-4`}>
            <ClipboardCheck aria-hidden="true" className="me-2 size-5" />
            {t("cta")}
          </Link>
        </div>
      </div>
    </Section>
  );
}

/** Published, consented testimonials only (§10); hidden when there are none. */
export async function Testimonials() {
  const [rows, locale, t] = await Promise.all([
    getTestimonials(),
    getLocale(),
    getTranslations("Home.testimonials"),
  ]);
  if (rows.length === 0) return null;
  return (
    <Section id="testimonials" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <li key={row.id}>
            <figure className="h-full rounded-2xl border border-line bg-surface p-6">
              <blockquote className="leading-relaxed">{localized(row, "quote", locale)}</blockquote>
              <figcaption className="mt-4 text-sm text-muted">
                <span className="font-semibold text-foreground">{row.name}</span>
                {row.roleAr ? ` · ${localized(row, "role", locale)}` : null}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export async function HomeFaq() {
  const [rows, locale, t] = await Promise.all([
    getFaqs("home"),
    getLocale(),
    getTranslations("Home.faq"),
  ]);
  if (rows.length === 0) return null;
  return (
    <Section id="faq" eyebrow={t("eyebrow")} title={t("title")} data-pulse-section="">
      <FaqList
        items={rows.map((r) => ({ q: localized(r, "q", locale), a: localized(r, "a", locale) }))}
      />
    </Section>
  );
}

export async function FinalCta() {
  const t = await getTranslations("Home.final");
  return (
    <Section id="final" className="text-center" data-pulse-section="">
      <div className="mx-auto max-w-2xl space-y-5">
        <h2 className="text-3xl font-bold text-balance sm:text-5xl">{t("title")}</h2>
        <p className="text-lg text-muted">{t("body")}</p>
        <Link href="/shop" className={primaryButton}>
          {t("cta")}
        </Link>
      </div>
    </Section>
  );
}
