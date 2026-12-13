"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  markPaidAction,
  markRefundedAction,
  regenerateGrantsAction,
  resendConfirmationAction,
} from "@/lib/actions/admin/orders";

import { Dialog } from "../ui/dialog";
import { TextArea } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useToast } from "../ui/toast";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

type Status = "pending" | "paid" | "failed" | "refunded" | "cancelled";

/** Order detail actions (§8). Manual money changes ask for a reason, which goes to the audit log. */
export function OrderActions({
  id,
  status,
  hasDownloads,
}: {
  id: string;
  status: Status;
  hasDownloads: boolean;
}) {
  const t = useTranslations("Admin.orders");
  const toast = useToast();
  const router = useRouter();
  const [dialog, setDialog] = useState<"paid" | "refunded" | null>(null);
  const resend = useAdminAction(resendConfirmationAction);
  const regenerate = useAdminAction(regenerateGrantsAction);
  const done = () => router.refresh();

  return (
    <div className="flex flex-wrap gap-2">
      {status === "paid" ? (
        <>
          <Button
            pending={resend.pending}
            onClick={() => resend.run({ id }, { success: t("resent"), onSuccess: done })}
          >
            {t("resend")}
          </Button>
          {hasDownloads ? (
            <Button
              pending={regenerate.pending}
              onClick={() =>
                regenerate.run(
                  { id },
                  {
                    onSuccess: (r) => {
                      toast("success", t("regenerated", { n: r.added }));
                      done();
                    },
                  },
                )
              }
            >
              {t("regenerate")}
            </Button>
          ) : null}
          <Button variant="danger" onClick={() => setDialog("refunded")}>
            {t("markRefunded")}
          </Button>
        </>
      ) : null}
      {status === "pending" || status === "failed" || status === "cancelled" ? (
        <Button variant="primary" onClick={() => setDialog("paid")}>
          {t("markPaid")}
        </Button>
      ) : null}
      <ReasonDialog
        open={dialog !== null}
        kind={dialog ?? "paid"}
        id={id}
        onClose={() => setDialog(null)}
        onDone={() => {
          setDialog(null);
          done();
        }}
      />
    </div>
  );
}

function ReasonDialog({
  open,
  kind,
  id,
  onClose,
  onDone,
}: {
  open: boolean;
  kind: "paid" | "refunded";
  id: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("Admin.orders");
  const msg = useValidationMessage();
  const paid = useAdminAction(markPaidAction);
  const refunded = useAdminAction(markRefundedAction);
  const action = kind === "paid" ? paid : refunded;
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={kind === "paid" ? t("markPaid") : t("markRefunded")}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run({ id, reason }, { success: t("updated"), onSuccess: onDone });
        }}
      >
        <p className="text-sm text-muted">
          {kind === "paid" ? t("markPaidHint") : t("markRefundedHint")}
        </p>
        <TextArea
          label={t("reason")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={msg(action.fieldErrors.reason?.[0])}
          required
          rows={3}
        />
        <Button
          type="submit"
          variant={kind === "paid" ? "primary" : "danger"}
          pending={action.pending}
        >
          {t("confirm")}
        </Button>
      </form>
    </Dialog>
  );
}
