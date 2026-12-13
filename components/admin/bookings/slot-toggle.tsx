"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { blockSlotAction, unblockSlotAction } from "@/lib/actions/admin/bookings";

import { Button } from "../ui/primitives";
import { useToast } from "../ui/toast";

/** Close an open time, or reopen a closed one, from the calendar. */
export function SlotToggle({
  startsAt,
  blocked,
  label,
}: {
  startsAt: string;
  blocked: boolean;
  label: string;
}) {
  const t = useTranslations("Admin.bookings");
  const tAdmin = useTranslations("Admin");
  const router = useRouter();
  const toast = useToast();
  const [, startTransition] = useTransition();
  // Optimistic (§8): the label flips at once; the refresh brings the calendar's colours.
  const [shown, setShown] = useOptimistic(blocked);
  return (
    <Button
      variant="ghost"
      className="px-2 py-0.5 text-xs"
      aria-label={`${shown ? t("reopen") : t("close")} ${label}`}
      onClick={() =>
        startTransition(async () => {
          const next = !shown;
          setShown(next);
          let result;
          try {
            result = await (next ? blockSlotAction : unblockSlotAction)({ startsAt });
          } catch {
            result = { ok: false as const, error: "generic" as const };
          }
          if (result.ok) {
            toast("success", next ? t("closed") : t("reopened"));
            router.refresh();
          } else {
            toast("error", tAdmin(`errors.${result.error}`));
          }
        })
      }
    >
      {shown ? t("reopen") : t("close")}
    </Button>
  );
}
