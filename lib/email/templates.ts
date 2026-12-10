import { createTranslator } from "next-intl";

import { type Locale, routing } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

import type { EmailMessage } from "./send";

const MESSAGES = { ar, en } as const;

export function toLocale(value: unknown): Locale {
  return routing.locales.find((l) => l === value) ?? routing.defaultLocale;
}

function translator(locale: Locale) {
  return createTranslator({ locale, messages: MESSAGES[locale], namespace: "Email" });
}

function html(locale: Locale, body: string): string {
  const dir = locale === "ar" ? "rtl" : "ltr";
  return `<!doctype html><html lang="${locale}" dir="${dir}"><body style="font-family:system-ui,sans-serif;line-height:1.6;padding:24px">${body}</body></html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Plain bilingual-ready templates. Phase 4 replaces these with React Email. */
export function magicLinkEmail(to: string, url: string, locale: Locale): EmailMessage {
  const t = translator(locale);
  const brand = BRAND[locale];
  return {
    to,
    subject: t("magicLink.subject", { brand }),
    text: `${t("magicLink.intro")}\n\n${url}\n\n${t("magicLink.expiry")}\n${t("ignore")}`,
    html: html(
      locale,
      `<p>${escapeHtml(t("magicLink.intro"))}</p><p><a href="${escapeHtml(url)}">${escapeHtml(t("magicLink.cta"))}</a></p><p>${escapeHtml(t("magicLink.expiry"))}</p><p style="color:#666">${escapeHtml(t("ignore"))}</p>`,
    ),
  };
}

export function resetPasswordEmail(to: string, url: string, locale: Locale): EmailMessage {
  const t = translator(locale);
  const brand = BRAND[locale];
  return {
    to,
    subject: t("resetPassword.subject", { brand }),
    text: `${t("resetPassword.intro")}\n\n${url}\n\n${t("ignore")}`,
    html: html(
      locale,
      `<p>${escapeHtml(t("resetPassword.intro"))}</p><p><a href="${escapeHtml(url)}">${escapeHtml(t("resetPassword.cta"))}</a></p><p style="color:#666">${escapeHtml(t("ignore"))}</p>`,
    ),
  };
}

/** Owner notification for a contact-form message. The admin side is Arabic (§8). */
export function contactNotificationEmail(
  to: string,
  input: { name: string; email: string; phone?: string; message: string; locale: Locale },
): EmailMessage {
  const t = translator("ar");
  const brand = BRAND.ar;
  const rows: [string, string][] = [
    [t("contact.name"), input.name],
    [t("contact.email"), input.email],
    ...(input.phone ? ([[t("contact.phone"), input.phone]] as [string, string][]) : []),
    [t("contact.locale"), input.locale],
  ];
  return {
    to,
    subject: t("contact.subject", { name: input.name }),
    text: `${t("contact.intro", { brand })}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${input.message}`,
    html: html(
      "ar",
      `<p>${escapeHtml(t("contact.intro", { brand }))}</p><ul>${rows
        .map(([k, v]) => `<li><strong>${escapeHtml(k)}:</strong> <bdi>${escapeHtml(v)}</bdi></li>`)
        .join("")}</ul><p style="white-space:pre-line">${escapeHtml(input.message)}</p>`,
    ),
  };
}
