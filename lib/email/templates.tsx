import { createTranslator } from "next-intl";
import { render, toPlainText } from "react-email";

import { Cta, EmailLayout, P, Rows } from "@/emails/layout";
import { type Locale, routing } from "@/i18n/routing";
import { formatSlot } from "@/lib/booking/time";
import { BRAND, SITE_DOMAIN } from "@/lib/brand";
import { env } from "@/lib/env";
import { formatSar } from "@/lib/money";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

import type { EmailAttachment, EmailMessage } from "./send";

/**
 * Bilingual email builders (§7.6), rendered with React Email. Each returns a complete message
 * (subject, HTML and plain text). Customer emails use the order's locale; staff emails are
 * Arabic, like the admin (§8).
 */

const MESSAGES = { ar, en } as const;

export function toLocale(value: unknown): Locale {
  return routing.locales.find((l) => l === value) ?? routing.defaultLocale;
}

function translator(locale: Locale) {
  return createTranslator({ locale, messages: MESSAGES[locale], namespace: "Email" });
}

/** Absolute link into the site, in the email's locale. */
export function siteUrl(locale: Locale, path: string): string {
  return `${env.NEXT_PUBLIC_SITE_URL}/${locale}${path === "/" ? "" : path}`;
}

async function build(
  locale: Locale,
  to: string,
  subject: string,
  body: React.ReactNode,
  extra: { preview?: string; attachments?: EmailAttachment[]; replyTo?: string } = {},
): Promise<EmailMessage> {
  const t = translator(locale);
  const html = await render(
    <EmailLayout
      locale={locale}
      brand={BRAND[locale]}
      preview={extra.preview ?? subject}
      footer={t("footer", { brand: BRAND[locale], domain: SITE_DOMAIN })}
    >
      {body}
    </EmailLayout>,
  );
  return {
    to,
    subject,
    html,
    text: toPlainText(html),
    attachments: extra.attachments,
    replyTo: extra.replyTo,
  };
}

// ── Auth ────────────────────────────────────────────────────────────────────

export async function magicLinkEmail(to: string, url: string, locale: Locale) {
  const t = translator(locale);
  return build(
    locale,
    to,
    t("magicLink.subject", { brand: BRAND[locale] }),
    <>
      <P>{t("magicLink.intro")}</P>
      <Cta href={url}>{t("magicLink.cta")}</Cta>
      <P muted>{t("magicLink.expiry")}</P>
      <P muted>{t("ignore")}</P>
    </>,
  );
}

export async function resetPasswordEmail(to: string, url: string, locale: Locale) {
  const t = translator(locale);
  return build(
    locale,
    to,
    t("resetPassword.subject", { brand: BRAND[locale] }),
    <>
      <P>{t("resetPassword.intro")}</P>
      <Cta href={url}>{t("resetPassword.cta")}</Cta>
      <P muted>{t("ignore")}</P>
    </>,
  );
}

/** Staff invitation (Arabic, like the admin). The link sets a password; 2FA follows at sign-in. */
export async function staffInviteEmail(
  to: string,
  data: { url: string; role: string; inviter: string; expiresAt: Date },
) {
  const t = translator("ar");
  return build(
    "ar",
    to,
    t("staffInvite.subject", { brand: BRAND.ar }),
    <>
      <P>{t("staffInvite.intro", { inviter: data.inviter, brand: BRAND.ar, role: data.role })}</P>
      <Cta href={data.url}>{t("staffInvite.cta")}</Cta>
      <P muted>{t("staffInvite.expiry", { when: formatSlot(data.expiresAt, "ar") })}</P>
      <P muted>{t("staffInvite.twoFactor")}</P>
      <P muted>{t("ignore")}</P>
    </>,
  );
}

// ── Orders ──────────────────────────────────────────────────────────────────

export type OrderEmailData = {
  locale: Locale;
  number: string;
  name: string;
  email: string;
  items: { title: string; amount: number }[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
  hasDownloads: boolean;
  hasVideos: boolean;
  hasService: boolean;
  hasBooking: boolean;
  newAccount: boolean;
};

function money(amount: number, locale: Locale, free: string) {
  return amount === 0 ? free : formatSar(amount, locale);
}

/** Order confirmation; for a free order (total 0) it doubles as the "free product delivery" email. */
export async function orderConfirmationEmail(order: OrderEmailData) {
  const { locale } = order;
  const t = translator(locale);
  const free = order.total === 0;
  const rows: [string, string][] = [
    ...order.items.map((i): [string, string] => [i.title, money(i.amount, locale, t("free"))]),
    ...(order.discount > 0
      ? [
          [
            order.couponCode
              ? t("order.discountWithCode", { code: order.couponCode })
              : t("order.discount"),
            `−${formatSar(order.discount, locale)}`,
          ] as [string, string],
        ]
      : []),
    [t("order.total"), money(order.total, locale, t("free"))],
  ];
  const ctaPath = order.hasDownloads
    ? "/account/downloads"
    : order.hasVideos
      ? "/account/videos"
      : order.hasBooking
        ? "/account/bookings"
        : "/account/orders";
  return build(
    locale,
    order.email,
    free
      ? t("order.subjectFree", { number: order.number, brand: BRAND[locale] })
      : t("order.subject", { number: order.number, brand: BRAND[locale] }),
    <>
      <P>{t("greeting", { name: order.name })}</P>
      <P>
        {free
          ? t("order.introFree", { number: order.number })
          : t("order.intro", { number: order.number })}
      </P>
      <Rows rows={rows} strongLast locale={locale} />
      {order.hasDownloads ? <P>{t("order.downloads")}</P> : null}
      {order.hasVideos ? <P>{t("order.videos")}</P> : null}
      {order.hasService ? <P>{t("order.service")}</P> : null}
      {order.hasBooking ? <P>{t("order.booking")}</P> : null}
      <Cta href={siteUrl(locale, ctaPath)}>{t("order.cta")}</Cta>
      <P muted>
        {order.newAccount
          ? t("order.newAccount", { email: order.email })
          : t("order.signIn", { email: order.email })}
      </P>
    </>,
  );
}

export type AdminOrderData = {
  number: string;
  name: string;
  email: string;
  phone: string | null;
  locale: Locale;
  items: string[];
  total: number;
  flag: string | null;
  bookingAt: Date | null;
};

/** Staff notification for a paid order (Arabic). */
export async function adminNewOrderEmail(to: string, order: AdminOrderData) {
  const t = translator("ar");
  const rows: [string, string][] = [
    [t("admin.number"), order.number],
    [t("admin.name"), order.name],
    [t("admin.email"), order.email],
    ...(order.phone ? [[t("admin.phone"), order.phone] as [string, string]] : []),
    [t("admin.locale"), order.locale],
    [t("admin.items"), order.items.join("، ")],
    ...(order.bookingAt
      ? [[t("admin.bookingAt"), formatSlot(order.bookingAt, "ar")] as [string, string]]
      : []),
    [t("admin.total"), money(order.total, "ar", t("free"))],
  ];
  return build(
    "ar",
    to,
    t("admin.subject", { number: order.number, total: money(order.total, "ar", t("free")) }),
    <>
      {order.flag === "slot_taken" ? <P>{t("admin.slotTaken")}</P> : null}
      <Rows rows={rows} strongLast locale="ar" />
      <Cta href={`${env.NEXT_PUBLIC_SITE_URL}/admin`}>{t("admin.cta")}</Cta>
    </>,
    { replyTo: order.email },
  );
}

// ── Bookings ────────────────────────────────────────────────────────────────

export type BookingEmailData = {
  locale: Locale;
  number: string;
  name: string;
  email: string;
  startsAt: Date;
  topic: string | null;
  meetingLink: string | null;
  ics: string;
};

export async function bookingConfirmedEmail(b: BookingEmailData) {
  const t = translator(b.locale);
  const rows: [string, string][] = [
    [t("booking.when"), formatSlot(b.startsAt, b.locale)],
    [t("booking.duration"), t("booking.durationValue")],
    [t("booking.timeZone"), t("booking.timeZoneValue")],
    ...(b.topic ? [[t("booking.topic"), b.topic] as [string, string]] : []),
  ];
  return build(
    b.locale,
    b.email,
    t("booking.subject", { number: b.number, brand: BRAND[b.locale] }),
    <>
      <P>{t("greeting", { name: b.name })}</P>
      <P>{t("booking.intro")}</P>
      <Rows rows={rows} locale={b.locale} />
      <P>{b.meetingLink ? t("booking.linkReady") : t("booking.linkLater")}</P>
      {b.meetingLink ? <Cta href={b.meetingLink}>{t("booking.join")}</Cta> : null}
      <P muted>{t("booking.calendar")}</P>
    </>,
    {
      attachments: [
        {
          filename: "consultation.ics",
          content: b.ics,
          contentType: "text/calendar; charset=utf-8; method=REQUEST",
        },
      ],
    },
  );
}

/** Sent when the owner changes the booking (meeting link, time) in admin (Phase 5). */
export async function bookingUpdatedEmail(b: BookingEmailData) {
  const t = translator(b.locale);
  const rows: [string, string][] = [
    [t("booking.when"), formatSlot(b.startsAt, b.locale)],
    [t("booking.timeZone"), t("booking.timeZoneValue")],
  ];
  return build(
    b.locale,
    b.email,
    t("booking.updatedSubject", { number: b.number, brand: BRAND[b.locale] }),
    <>
      <P>{t("greeting", { name: b.name })}</P>
      <P>{t("booking.updatedIntro")}</P>
      <Rows rows={rows} locale={b.locale} />
      {b.meetingLink ? (
        <Cta href={b.meetingLink}>{t("booking.join")}</Cta>
      ) : (
        <P>{t("booking.linkLater")}</P>
      )}
    </>,
    {
      attachments: [
        {
          filename: "consultation.ics",
          content: b.ics,
          contentType: "text/calendar; charset=utf-8; method=REQUEST",
        },
      ],
    },
  );
}

/** Staff notification for a confirmed booking (Arabic). */
export async function adminBookingEmail(
  to: string,
  b: BookingEmailData & { phone: string | null },
) {
  const t = translator("ar");
  const rows: [string, string][] = [
    [t("admin.number"), b.number],
    [t("admin.name"), b.name],
    [t("admin.email"), b.email],
    ...(b.phone ? [[t("admin.phone"), b.phone] as [string, string]] : []),
    [t("admin.bookingAt"), formatSlot(b.startsAt, "ar")],
    ...(b.topic ? [[t("booking.topic"), b.topic] as [string, string]] : []),
  ];
  return build(
    "ar",
    to,
    t("admin.bookingSubject", { number: b.number, when: formatSlot(b.startsAt, "ar") }),
    <>
      <Rows rows={rows} locale="ar" />
      <P>{t("admin.addLink")}</P>
    </>,
    {
      replyTo: b.email,
      attachments: [
        {
          filename: "consultation.ics",
          content: b.ics,
          contentType: "text/calendar; charset=utf-8; method=REQUEST",
        },
      ],
    },
  );
}

// ── Contact ─────────────────────────────────────────────────────────────────

/** Owner notification for a contact-form message (Arabic). */
export async function contactNotificationEmail(
  to: string,
  input: { name: string; email: string; phone?: string; message: string; locale: Locale },
) {
  const t = translator("ar");
  const rows: [string, string][] = [
    [t("contact.name"), input.name],
    [t("contact.email"), input.email],
    ...(input.phone ? ([[t("contact.phone"), input.phone]] as [string, string][]) : []),
    [t("contact.locale"), input.locale],
  ];
  return build(
    "ar",
    to,
    t("contact.subject", { name: input.name }),
    <>
      <P>{t("contact.intro", { brand: BRAND.ar })}</P>
      <Rows rows={rows} locale="ar" />
      <P>{input.message}</P>
    </>,
    { replyTo: input.email },
  );
}
