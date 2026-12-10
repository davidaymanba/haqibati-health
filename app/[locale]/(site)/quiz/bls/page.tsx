import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { BlsQuiz, type QuizQuestionView } from "@/components/site/forms/bls-quiz";
import { Section } from "@/components/site/section";
import { getQuizQuestions, showQuizDrafts } from "@/lib/data/quiz";
import { clientMessages } from "@/lib/i18n/client-messages";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Quiz");
  return pageMetadata({ href: "/quiz/bls", title: t("title"), description: t("metaDescription") });
}

export default async function BlsQuizPage() {
  const drafts = showQuizDrafts();
  const [t, locale, rows] = await Promise.all([
    getTranslations("Quiz"),
    getLocale(),
    getQuizQuestions("bls", drafts),
  ]);
  const hasDrafts = rows.some((r) => r.status === "draft");
  const questions: QuizQuestionView[] = rows.map((r) => ({
    id: r.id,
    prompt: localized(r, "prompt", locale),
    options: r.options.map((o) => (locale === "en" && o.en ? o.en : o.ar)),
    correctIndex: r.correctIndex,
    explanation: localized(r, "explanation", locale),
  }));

  return (
    <Section title={t("title")} intro={t("intro")} headingLevel="h1">
      <div className="max-w-3xl space-y-6">
        {hasDrafts ? (
          <p
            role="note"
            className="rounded-md border border-warn-amber/50 bg-warn-amber/10 px-4 py-3 text-sm"
          >
            {t("draftBanner")}
          </p>
        ) : null}
        <p className="text-sm text-muted">{t("practice")}</p>
        {questions.length > 0 ? (
          <NextIntlClientProvider messages={await clientMessages("Common", "Quiz", "Forms")}>
            <BlsQuiz questions={questions} />
          </NextIntlClientProvider>
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
            {t("comingSoon")}
          </p>
        )}
      </div>
    </Section>
  );
}
