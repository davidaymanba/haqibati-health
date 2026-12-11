import { Body, Button, Container, Head, Hr, Html, Preview, Section, Text } from "react-email";

import type { Locale } from "@/i18n/routing";

/**
 * Shared email chrome. Light theme (dark-mode support in email clients is unreliable), inline
 * styles only, `dir` per locale. Arabic falls back to Tahoma, which every client has.
 */

const COLORS = {
  text: "#16161a",
  muted: "#5b5b66",
  line: "#e6e6ea",
  cta: "#cc2a2e",
  bg: "#f6f6f8",
};

export function EmailLayout({
  locale,
  preview,
  brand,
  footer,
  children,
}: {
  locale: Locale;
  preview: string;
  brand: string;
  footer: string;
  children: React.ReactNode;
}) {
  const dir = locale === "ar" ? "rtl" : "ltr";
  const font =
    locale === "ar"
      ? "'IBM Plex Sans Arabic', Tahoma, 'Segoe UI', Arial, sans-serif"
      : "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  return (
    <Html lang={locale} dir={dir}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: COLORS.bg, margin: 0, padding: "24px 0", fontFamily: font }}>
        <Container
          style={{
            backgroundColor: "#ffffff",
            border: `1px solid ${COLORS.line}`,
            borderRadius: 12,
            maxWidth: 560,
            padding: "28px 28px 20px",
            direction: dir,
            textAlign: locale === "ar" ? "right" : "left",
            color: COLORS.text,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: 700, color: COLORS.cta, margin: "0 0 16px" }}>
            {brand}
          </Text>
          {children}
          <Hr style={{ borderColor: COLORS.line, margin: "24px 0 12px" }} />
          <Text style={{ fontSize: 12, color: COLORS.muted, margin: 0 }}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function P({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <Text
      style={{
        fontSize: 15,
        lineHeight: "24px",
        margin: "0 0 12px",
        color: muted ? COLORS.muted : COLORS.text,
        whiteSpace: "pre-line",
      }}
    >
      {children}
    </Text>
  );
}

export function Cta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Section style={{ margin: "20px 0" }}>
      <Button
        href={href}
        style={{
          backgroundColor: COLORS.cta,
          color: "#ffffff",
          borderRadius: 8,
          padding: "12px 22px",
          fontSize: 15,
          fontWeight: 700,
          textDecoration: "none",
        }}
      >
        {children}
      </Button>
    </Section>
  );
}

/** Label/value rows. Values are wrapped in <bdi> so emails, numbers and Latin text keep their order. */
export function Rows({
  rows,
  strongLast,
  locale,
}: {
  rows: [string, string][];
  strongLast?: boolean;
  locale: Locale;
}) {
  // Explicit sides: several email clients ignore logical values such as "end".
  const end = locale === "ar" ? "left" : "right";
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      style={{ borderCollapse: "collapse", margin: "8px 0 16px", fontSize: 15 }}
    >
      <tbody>
        {rows.map(([label, value], i) => {
          const strong = strongLast && i === rows.length - 1;
          return (
            <tr key={`${label}-${i}`}>
              <td
                style={{
                  padding: "8px 0",
                  borderTop: i === 0 ? "none" : `1px solid ${COLORS.line}`,
                  color: strong ? COLORS.text : COLORS.muted,
                  fontWeight: strong ? 700 : 400,
                }}
              >
                {label}
              </td>
              <td
                style={{
                  padding: "8px 0",
                  borderTop: i === 0 ? "none" : `1px solid ${COLORS.line}`,
                  textAlign: end,
                  fontWeight: strong ? 700 : 400,
                }}
              >
                <bdi>{value}</bdi>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
