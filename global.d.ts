import type { formats } from "@/i18n/formats";
import type { routing } from "@/i18n/routing";
import type messages from "./messages/ar.json";

// Arabic is the source language, so its file defines the message shape.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
    Formats: typeof formats;
  }
}
