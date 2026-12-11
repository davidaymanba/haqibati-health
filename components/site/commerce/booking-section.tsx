import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { connection } from "next/server";

import type { Locale } from "@/i18n/routing";
import { getSession } from "@/lib/auth/guards";
import { availableSlots, releaseExpiredHolds } from "@/lib/booking/hold";
import { groupByDay } from "@/lib/booking/slots";
import { formatDayShort, formatTime } from "@/lib/booking/time";
import { clientMessages } from "@/lib/i18n/client-messages";

import { BookingForm } from "./booking-form";

/** Free consultation times (request-time data: render inside <Suspense>). */
export async function BookingSection() {
  await connection(); // live availability: never part of the prerendered shell
  const locale = (await getLocale()) as Locale;
  await releaseExpiredHolds(); // on-read cleanup (§7.5); the cron does the same
  const [slots, session] = await Promise.all([availableSlots(), getSession()]);
  const days = groupByDay(slots).map(({ day, starts }) => ({
    day,
    label: formatDayShort(starts[0]!, locale),
    slots: starts.map((s) => ({ iso: s.toISOString(), label: formatTime(s, locale) })),
  }));
  return (
    <NextIntlClientProvider
      messages={await clientMessages("Common", "Booking", "Checkout", "Forms")}
    >
      <BookingForm
        days={days}
        defaults={{ name: session?.user.name ?? "", email: session?.user.email ?? "" }}
        emailLocked={Boolean(session)}
      />
    </NextIntlClientProvider>
  );
}
