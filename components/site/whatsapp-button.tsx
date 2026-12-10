import { getLocale, getTranslations } from "next-intl/server";

import { BRAND } from "@/lib/brand";
import { getSettings } from "@/lib/data/content";
import { whatsappUrl } from "@/lib/settings/schema";

/** Floating WhatsApp button (§5). Hidden until a WhatsApp number is set in site settings. */
export async function WhatsappButton() {
  const settings = await getSettings();
  const number = settings["contact.whatsapp"];
  if (!number) return null;
  const locale = await getLocale();
  const t = await getTranslations("Whatsapp");

  return (
    <a
      href={whatsappUrl(number, t("greeting", { brand: BRAND[locale] }))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("label")}
      className="fixed end-4 bottom-4 z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-[#0b3d20] shadow-lg shadow-black/40 transition-transform hover:scale-105 focus-visible:scale-105"
    >
      {/* WhatsApp glyph, simplified. */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3.9 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
      </svg>
    </a>
  );
}
