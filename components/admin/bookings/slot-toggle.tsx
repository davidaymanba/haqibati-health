"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { blockSlotAction, unblockSlotAction } from "@/lib/actions/admin/bookings";

import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";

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
  const router = useRouter();
  const block = useAdminAction(blockSlotAction);
  const unblock = useAdminAction(unblockSlotAction);
  const action = blocked ? unblock : block;
  return (
    <Button
      variant="ghost"
      className="px-2 py-0.5 text-xs"
      pending={action.pending}
      aria-label={`${blocked ? t("reopen") : t("close")} ${label}`}
      onClick={() =>
        action.run(
          { startsAt },
          { success: blocked ? t("reopened") : t("closed"), onSuccess: () => router.refresh() },
        )
      }
    >
      {blocked ? t("reopen") : t("close")}
    </Button>
  );
}
