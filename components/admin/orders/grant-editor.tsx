"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateGrantAction } from "@/lib/actions/admin/orders";

import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";

/** Inline "extend" form for one download grant: max downloads and last day of access. */
export function GrantEditor({
  id,
  maxDownloads,
  expiresOn,
  label,
}: {
  id: string;
  maxDownloads: number;
  expiresOn: string;
  label: string;
}) {
  const t = useTranslations("Admin.orders");
  const router = useRouter();
  const update = useAdminAction(updateGrantAction);
  const [max, setMax] = useState(String(maxDownloads));
  const [until, setUntil] = useState(expiresOn);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void update.run(
          { id, maxDownloads: max, expiresOn: until },
          { success: t("updated"), onSuccess: () => router.refresh() },
        );
      }}
    >
      <label className="text-xs">
        <span className="block text-muted">{t("maxDownloads")}</span>
        <input
          type="number"
          min={0}
          max={1000}
          value={max}
          onChange={(e) => setMax(e.target.value)}
          aria-label={`${t("maxDownloads")} — ${label}`}
          className="w-20 rounded-md border border-line bg-background px-2 py-1 text-sm"
        />
      </label>
      <label className="text-xs">
        <span className="block text-muted">{t("expiresOn")}</span>
        <input
          type="date"
          value={until}
          onChange={(e) => setUntil(e.target.value)}
          aria-label={`${t("expiresOn")} — ${label}`}
          className="rounded-md border border-line bg-background px-2 py-1 text-sm"
        />
      </label>
      <Button type="submit" pending={update.pending} className="py-1">
        {t("apply")}
      </Button>
    </form>
  );
}
