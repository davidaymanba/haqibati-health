"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  rescheduleBookingAction,
  setBookingStatusAction,
  setMeetingLinkAction,
} from "@/lib/actions/admin/bookings";

import { CheckboxField, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useToast } from "../ui/toast";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

/** Meeting link: saving a new link emails the customer the link and an updated .ics. */
export function MeetingLinkForm({ id, initial }: { id: string; initial: string | null }) {
  const t = useTranslations("Admin.bookings");
  const toast = useToast();
  const router = useRouter();
  const msg = useValidationMessage();
  const save = useAdminAction(setMeetingLinkAction);
  const [link, setLink] = useState(initial ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(
          { id, meetingLink: link },
          {
            onSuccess: (r) => {
              toast("success", r.emailed ? t("linkSent") : t("linkSaved"));
              router.refresh();
            },
          },
        );
      }}
    >
      <TextField
        label={t("meetingLink")}
        type="url"
        dir="ltr"
        inputMode="url"
        placeholder="https://"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        error={msg(save.fieldErrors.meetingLink?.[0])}
        hint={t("meetingLinkHint")}
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("saveLink")}
      </Button>
    </form>
  );
}

export type SlotOption = {
  day: string;
  dayLabel: string;
  options: { value: string; label: string }[];
};

/** Move the booking to a free time in the schedule. */
export function RescheduleForm({ id, groups }: { id: string; groups: SlotOption[] }) {
  const t = useTranslations("Admin.bookings");
  const router = useRouter();
  const move = useAdminAction(rescheduleBookingAction);
  const [startsAt, setStartsAt] = useState("");
  const [notify, setNotify] = useState(true);
  if (groups.length === 0) return <p className="text-sm text-muted">{t("noFreeTimes")}</p>;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!startsAt) return;
        void move.run(
          { id, startsAt, notify },
          { success: t("rescheduled"), onSuccess: () => router.refresh() },
        );
      }}
    >
      <label className="block space-y-1.5 text-sm">
        <span className="block font-medium">{t("newTime")}</span>
        <select
          required
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          className="block w-full rounded-md border border-line bg-background px-3 py-2 text-sm"
        >
          <option value="">{t("pickTime")}</option>
          {groups.map((g) => (
            <optgroup key={g.day} label={g.dayLabel}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <CheckboxField
        label={t("notifyCustomer")}
        checked={notify}
        onChange={(e) => setNotify(e.target.checked)}
      />
      <Button type="submit" variant="primary" pending={move.pending} disabled={!startsAt}>
        {t("reschedule")}
      </Button>
    </form>
  );
}

/** After the session time: done or no-show. */
export function OutcomeButtons({ id, status }: { id: string; status: string }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const set = useAdminAction(setBookingStatusAction);
  return (
    <div className="flex flex-wrap gap-2">
      {(["done", "no_show"] as const).map((s) => (
        <Button
          key={s}
          variant={status === s ? "primary" : "secondary"}
          aria-pressed={status === s}
          pending={set.pending}
          onClick={() =>
            set.run(
              { id, status: s },
              { success: t("bookings.outcomeSaved"), onSuccess: () => router.refresh() },
            )
          }
        >
          {t(`bookingStatus.${s}`)}
        </Button>
      ))}
    </div>
  );
}
