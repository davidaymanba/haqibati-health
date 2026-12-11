import type { CATEGORY_FAMILIES, PRODUCT_LEVELS, PRODUCT_TYPES } from "../schema/catalog";

/**
 * Development / staging seed data (PROJECT_BRIEF §13).
 *
 * - Prices are the CURRENT selling prices, stored as regularPrice. salePrice is null:
 *   no discounts are shown until the owner confirms which "regular" prices are genuine (§16.4).
 * - TODO(content): titles are descriptive placeholders. The real titles, descriptions and kit contents
 *   come from the WooCommerce import (Phase 6) and the owner (admin). Nothing here is invented content.
 */

type Family = (typeof CATEGORY_FAMILIES)[number];

export const CATEGORY_SEED: {
  slug: string;
  family: Family;
  nameAr: string;
  nameEn: string;
}[] = [
  { slug: "aha", family: "aha", nameAr: "حقائب دورات AHA", nameEn: "AHA course kits" },
  { slug: "sha", family: "sha", nameAr: "حقائب دورات SHA", nameEn: "SHA course kits" },
  { slug: "questions", family: "questions", nameAr: "أسئلة تدريبية", nameEn: "Practice questions" },
  { slug: "videos", family: "video", nameAr: "فيديوهات تدريبية", nameEn: "Training videos" },
  { slug: "consultation", family: "consultation", nameAr: "الاستشارات", nameEn: "Consultations" },
  { slug: "jadah", family: "jadah", nameAr: "جادة", nameEn: "Jadah" },
];

export type ProductSeed = {
  slug: string;
  category: string;
  type: (typeof PRODUCT_TYPES)[number];
  level: (typeof PRODUCT_LEVELS)[number] | null;
  titleAr: string;
  titleEn: string;
  priceSar: number;
};

const ORG_NAME = { aha: "AHA", sha: "SHA" } as const;

/** Course kits: "{course}-{org}" or "{course}-instructor-{org}" (one legacy slug is "{course}-{org}-instructor"). */
const KIT_SLUGS: [slug: string, priceSar: number][] = [
  ["hasfa-aha", 38],
  ["bls-aha", 145],
  ["acls-aha", 377],
  ["pals-aha", 377],
  ["nrp-aha", 305],
  ["bls-instructor-aha", 715],
  ["acls-instructor-aha", 760],
  ["pals-instructor-aha", 377],
  ["bls-sha", 133],
  ["acls-sha", 266],
  ["pals-sha", 266],
  ["nrp-sha", 266],
  ["hasfa-sha", 38],
  ["itls-sha", 377],
  ["atls-sha", 757],
  ["bls-instructor-sha", 715],
  ["acls-instructor-sha", 760],
  ["pals-instructor-sha", 874],
  ["nrp-instructor-sha", 190],
  ["hasfa-sha-instructor", 190],
];

function kit(slug: string, priceSar: number): ProductSeed {
  const parts = slug.split("-");
  const org = parts.includes("aha") ? "aha" : "sha";
  const instructor = parts.includes("instructor");
  const course = (parts[0] ?? slug).toUpperCase();
  const orgName = ORG_NAME[org];
  return {
    slug,
    category: org,
    type: "kit",
    level: instructor ? "instructor" : "provider",
    // §10: descriptive use of third-party names ("aligned with … guidelines"), no affiliation implied.
    titleAr: instructor
      ? `حقيبة تنظيم دورة مدرب ${course} وفق إرشادات ${orgName}`
      : `حقيبة تنظيم دورة ${course} وفق إرشادات ${orgName}`,
    titleEn: instructor
      ? `${course} Instructor course-organizing kit (${orgName} guidelines)`
      : `${course} course-organizing kit (${orgName} guidelines)`,
    priceSar,
  };
}

export const PRODUCT_SEED: ProductSeed[] = [
  {
    slug: "bls-free-quiz",
    category: "questions",
    type: "free",
    level: null,
    titleAr: "اختبار BLS تدريبي مجاني",
    titleEn: "Free BLS practice quiz",
    priceSar: 0,
  },
  {
    slug: "bls-sha-questions",
    category: "questions",
    type: "file",
    level: null,
    titleAr: "أسئلة BLS تدريبية (SHA) — ملف PDF",
    titleEn: "BLS practice questions (SHA) — PDF",
    priceSar: 29,
  },
  {
    slug: "heartcode",
    category: "videos",
    type: "video",
    level: null,
    titleAr: "فيديو التحضير لـ HeartCode",
    titleEn: "HeartCode preparation video",
    priceSar: 49,
  },
  {
    slug: "trainers",
    category: "videos",
    type: "video",
    level: "instructor",
    titleAr: "فيديو تأهيل المدربين",
    titleEn: "Instructor preparation video",
    priceSar: 399,
  },
  {
    slug: "consultation",
    category: "consultation",
    type: "consultation",
    level: null,
    titleAr: "استشارة فردية (٦٠ دقيقة)",
    titleEn: "One-to-one consultation (60 min)",
    priceSar: 500,
  },
  {
    slug: "jadah-full",
    category: "jadah",
    type: "service",
    level: null,
    titleAr: "جادة — الحقيبة الكاملة مع استشارة مباشرة",
    titleEn: "Jadah — full bag + live consultation",
    priceSar: 439,
  },
  {
    slug: "jadah-comprehensive",
    category: "jadah",
    type: "service",
    level: null,
    titleAr: "جادة الشامل (٨٦ نقطة)",
    titleEn: "Jadah comprehensive (86 points)",
    priceSar: 139,
  },
  {
    slug: "jadah-ten",
    category: "jadah",
    type: "free",
    level: null,
    titleAr: "جادة — فحص النقاط العشر",
    titleEn: "Jadah ten-point check",
    priceSar: 0,
  },
  {
    slug: "jadah-apps",
    category: "jadah",
    type: "service",
    level: null,
    titleAr: "جادة للتطبيقات (٨١ نقطة)",
    titleEn: "Jadah for apps (81 points)",
    priceSar: 89,
  },
  {
    slug: "jadah-websites",
    category: "jadah",
    type: "service",
    level: null,
    titleAr: "جادة للمواقع (٧٤ نقطة)",
    titleEn: "Jadah for websites (74 points)",
    priceSar: 89,
  },
  ...KIT_SLUGS.map(([slug, price]) => kit(slug, price)),
];

/** Products whose new home is a dedicated page rather than /shop/{slug}. */
const DEDICATED_PAGES: Record<string, string> = {
  consultation: "/ar/consultation",
  heartcode: "/ar/heartcode",
  trainers: "/ar/trainers",
  "bls-free-quiz": "/ar/quiz/bls",
};

/**
 * 301s from the old WordPress URLs (§9). Paths are stored decoded.
 * TODO(Phase 6): add the real legacy product slugs found during the WooCommerce import.
 */
export const REDIRECT_SEED: { fromPath: string; toPath: string }[] = [
  ...PRODUCT_SEED.map((p) => ({
    fromPath: `/product/${p.slug}/`,
    toPath: DEDICATED_PAGES[p.slug] ?? `/ar/shop/${p.slug}`,
  })),
  { fromPath: "/shop/", toPath: "/ar/shop" },
  ...Array.from({ length: 9 }, (_, i) => ({
    fromPath: `/shop/page/${i + 2}/`,
    toPath: "/ar/shop",
  })),
  { fromPath: "/product-category/جادة/", toPath: "/ar/jadah" },
  { fromPath: "/questions/", toPath: "/ar/questions" },
  { fromPath: "/consultation/", toPath: "/ar/consultation" },
  { fromPath: "/heartcode", toPath: "/ar/heartcode" },
  { fromPath: "/heartcode/", toPath: "/ar/heartcode" },
  { fromPath: "/trainers/", toPath: "/ar/trainers" },
  { fromPath: "/contact-us/", toPath: "/ar/contact" },
  { fromPath: "/cart-online-course-v1/", toPath: "/ar/cart" },
];

/**
 * Initial site settings. Inserted only when missing: admin edits are never overwritten.
 * - contact.phone is given in PROJECT_BRIEF §5.
 * - TODO(content): contact.whatsapp assumes WhatsApp uses the same number (§16.3, to confirm).
 *   Social links, email and stats stay unset until the owner provides them (§16.3, §16.7).
 */
export const SETTINGS_SEED: { key: string; value: unknown }[] = [
  { key: "contact.phone", value: "+966554889296" },
  { key: "contact.whatsapp", value: "+966554889296" },
];

/**
 * TODO(content): Ali's real consultation hours (Riyadh time). Placeholder so booking can be
 * tested: Sunday–Thursday, 17:00–21:00 (four 60-minute slots). Replaced in admin (Phase 5).
 */
export const AVAILABILITY_SEED = [0, 1, 2, 3, 4].map((weekday) => ({
  weekday,
  startMinute: 17 * 60,
  endMinute: 21 * 60,
}));
