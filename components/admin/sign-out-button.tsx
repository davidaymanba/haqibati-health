"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth/client";

export function AdminSignOutButton() {
  const t = useTranslations("Admin");
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/admin/login");
        router.refresh();
      }}
      className="rounded-md border border-line px-4 py-2 text-sm hover:bg-surface-2"
    >
      {t("signOut")}
    </button>
  );
}
