"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";

import { setProductFeaturedAction } from "@/lib/actions/admin/products";

import { useToast } from "../ui/toast";

/** Star toggle in the products table, updated optimistically (§8). */
export function FeaturedToggle({ id, isFeatured }: { id: string; isFeatured: boolean }) {
  const t = useTranslations("Admin");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(isFeatured);
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      aria-label={t("products.featured")}
      title={t("products.featured")}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          const result = await setProductFeaturedAction({ id, isFeatured: !optimistic });
          if (!result.ok) toast("error", t(`errors.${result.error}`));
        })
      }
      className="rounded p-1 hover:bg-surface-2"
    >
      <Star
        aria-hidden
        className={`size-4 ${optimistic ? "fill-warn-amber text-warn-amber" : "text-muted"}`}
      />
    </button>
  );
}
