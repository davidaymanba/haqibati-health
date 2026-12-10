import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("checkEmailTitle"), robots: { index: false } };
}

export default async function CheckEmailPage() {
  const t = await getTranslations("Auth");
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-4 text-3xl font-bold">{t("checkEmailTitle")}</h1>
      <p className="text-muted" role="status">
        {t("checkEmailBody")}
      </p>
    </div>
  );
}
