import { getTranslations } from "next-intl/server";

import { Badge } from "./ui/primitives";

const ORDER_TONES = {
  paid: "green",
  pending: "amber",
  failed: "red",
  refunded: "blue",
  cancelled: "neutral",
} as const;

export async function OrderStatusBadge({ status }: { status: keyof typeof ORDER_TONES }) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.orderStatus" });
  return <Badge tone={ORDER_TONES[status]}>{t(status)}</Badge>;
}

const PRODUCT_TONES = { draft: "amber", published: "green", archived: "neutral" } as const;

export async function ProductStatusBadge({ status }: { status: keyof typeof PRODUCT_TONES }) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.productStatus" });
  return <Badge tone={PRODUCT_TONES[status]}>{t(status)}</Badge>;
}

const BOOKING_TONES = {
  pending: "amber",
  confirmed: "green",
  done: "blue",
  no_show: "red",
  cancelled: "neutral",
} as const;

export async function BookingStatusBadge({ status }: { status: keyof typeof BOOKING_TONES }) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.bookingStatus" });
  return <Badge tone={BOOKING_TONES[status]}>{t(status)}</Badge>;
}
