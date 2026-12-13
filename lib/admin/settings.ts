import "server-only";

import { eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import type { z } from "zod";

import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { TAGS } from "@/lib/data/tags";
import type { Settings } from "@/lib/settings/schema";
import type { settingsFormSchema } from "@/lib/validation/admin/settings";

import type { AdminContext } from "./action";
import { audit, diffOf } from "./audit";

const KEYS = [
  "contact.phone",
  "contact.whatsapp",
  "contact.email",
  "social",
  "announcement",
] as const;

/** Writes every settings key of the form: set values are upserted, blank ones deleted. */
export async function saveSettings(input: z.output<typeof settingsFormSchema>, ctx: AdminContext) {
  const social = Object.fromEntries(Object.entries(input.social).filter(([, url]) => url));
  const a = input.announcement;
  const next: Record<(typeof KEYS)[number], unknown> = {
    "contact.phone": input.phone,
    "contact.whatsapp": input.whatsapp,
    "contact.email": input.email,
    social: Object.keys(social).length > 0 ? social : null,
    announcement: a.enabled
      ? ({
          textAr: a.textAr,
          textEn: a.textEn || null,
          href: a.href || null,
        } satisfies Settings["announcement"])
      : null,
  };
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(inArray(siteSettings.key, [...KEYS]));
    const before = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    for (const key of KEYS) {
      const value = next[key];
      if (value === null) {
        await tx.delete(siteSettings).where(eq(siteSettings.key, key));
      } else {
        await tx
          .insert(siteSettings)
          .values({ key, value, updatedBy: ctx.userId })
          .onDuplicateKeyUpdate({ set: { value, updatedBy: ctx.userId } });
      }
    }
    const diff = diffOf(before, next);
    if (Object.keys(diff).length > 0) {
      await audit(tx, ctx, { action: "settings.update", entity: "settings", diff });
    }
  });
  updateTag(TAGS.settings);
}
