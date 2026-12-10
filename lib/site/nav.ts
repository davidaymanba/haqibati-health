import type { Messages } from "next-intl";

type NavKey = keyof Messages["Nav"];
export type NavItem = { href: string; key: NavKey };

/** Header navigation (desktop row and mobile menu). */
export const MAIN_NAV: NavItem[] = [
  { href: "/shop", key: "shop" },
  { href: "/consultation", key: "consultation" },
  { href: "/questions", key: "questions" },
  { href: "/jadah", key: "jadah" },
  { href: "/about", key: "about" },
  { href: "/contact", key: "contact" },
];

/** Footer "Explore" column: every public page is reachable from here. */
export const FOOTER_EXPLORE: NavItem[] = [
  { href: "/shop", key: "shop" },
  { href: "/consultation", key: "consultation" },
  { href: "/questions", key: "questions" },
  { href: "/quiz/bls", key: "quiz" },
  { href: "/heartcode", key: "heartcode" },
  { href: "/trainers", key: "trainers" },
  { href: "/jadah", key: "jadah" },
];

export const FOOTER_HELP: NavItem[] = [
  { href: "/about", key: "about" },
  { href: "/contact", key: "contact" },
  { href: "/account", key: "account" },
];

export const LEGAL_PAGES = ["terms", "privacy", "refund"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
