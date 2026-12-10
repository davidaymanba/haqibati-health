import { getTranslations } from "next-intl/server";

import { FamilyPage, familyMetadata } from "@/components/site/family-page";
import { Link } from "@/i18n/navigation";
import { getProducts } from "@/lib/data/catalog";

export const generateMetadata = () => familyMetadata("questions");

export default async function QuestionsPage() {
  const [t, products] = await Promise.all([
    getTranslations("Families.questions"),
    getProducts({ family: "questions" }),
  ]);
  return (
    <FamilyPage
      page="questions"
      products={products}
      extra={
        <Link
          href="/quiz/bls"
          className="inline-flex rounded-md bg-pulse-red px-6 py-3 font-medium text-white hover:bg-pulse-deep"
        >
          {t("quizCta")}
        </Link>
      }
    />
  );
}
