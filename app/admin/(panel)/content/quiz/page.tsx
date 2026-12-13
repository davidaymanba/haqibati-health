import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { QuizManager } from "@/components/admin/content/quiz-manager";
import { Card, Skeleton } from "@/components/admin/ui/primitives";
import { quizForEdit } from "@/lib/admin/queries/content";
import { requireStaff } from "@/lib/auth/guards";

async function Quiz() {
  await requireStaff({ permission: "content:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const rows = await quizForEdit();
  return (
    <Card title={t("content.tabs.quiz")}>
      <p className="mb-4 text-sm text-muted">{t("content.quiz.hint")}</p>
      <QuizManager
        key={rows.map((r) => `${r.id}:${r.updatedAt.getTime()}`).join()}
        rows={rows.map((q) => ({
          id: q.id,
          promptAr: q.promptAr,
          promptEn: q.promptEn ?? "",
          options: q.options.map((o) => ({ ar: o.ar, en: o.en ?? "" })),
          correctIndex: q.correctIndex,
          explanationAr: q.explanationAr ?? "",
          explanationEn: q.explanationEn ?? "",
          source: q.source ?? "",
          status: q.status,
        }))}
      />
    </Card>
  );
}

export default function QuizPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Quiz />
    </Suspense>
  );
}
