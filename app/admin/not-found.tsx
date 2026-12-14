import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** notFound() in admin pages (unknown order, product, customer or booking id). */
export default async function AdminNotFound() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.notFound" });
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-6">
      <p className="font-mono text-xs tracking-widest text-vital-green uppercase">404</p>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      <Link
        href="/admin"
        className="self-start rounded-md bg-cta px-5 py-2.5 text-sm font-medium text-white hover:bg-pulse-deep"
      >
        {t("back")}
      </Link>
    </main>
  );
}
