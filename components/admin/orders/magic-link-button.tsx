"use client";

import { useTranslations } from "next-intl";

import { resendMagicLinkAction } from "@/lib/actions/admin/orders";

import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";

export function MagicLinkButton({ id }: { id: string }) {
  const t = useTranslations("Admin.customers");
  const action = useAdminAction(resendMagicLinkAction);
  return (
    <Button pending={action.pending} onClick={() => action.run({ id }, { success: t("linkSent") })}>
      {t("sendLink")}
    </Button>
  );
}
