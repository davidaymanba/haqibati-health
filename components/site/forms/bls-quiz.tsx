"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Field, FormAlert, FormSuccess, Honeypot, SubmitButton } from "@/components/forms/field";
import { submitQuizLead } from "@/lib/actions/forms";
import { type QuizScore, scoreQuiz } from "@/lib/quiz/score";
import type { z } from "zod";

import { type QuizLeadInput, quizLeadSchema } from "@/lib/validation/site";

export type QuizQuestionView = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
};

type ErrorKey = "invalidEmail" | "invalid" | "rateLimited" | "generic";

function LeadForm() {
  const t = useTranslations("Quiz");
  const forms = useTranslations("Forms");
  const locale = useLocale();
  const [alert, setAlert] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const form = useForm<z.input<typeof quizLeadSchema>, unknown, QuizLeadInput>({
    resolver: zodResolver(quizLeadSchema),
    defaultValues: { marketingConsent: false },
  });
  const err = (key?: string) => (key ? forms(`errors.${key as ErrorKey}`) : undefined);

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    const result = await submitQuizLead(locale, values);
    if (!result.ok) return setAlert(err(result.error) ?? null);
    setDone(true);
  });

  if (done) return <FormSuccess message={t("leadDone")} />;
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="relative space-y-4 rounded-2xl border border-line bg-surface p-6"
    >
      <h2 className="text-lg font-semibold">{t("leadTitle")}</h2>
      <p className="text-sm text-muted">{t("leadBody")}</p>
      <FormAlert message={alert} />
      <Field
        label={t("email")}
        type="email"
        autoComplete="email"
        dir="ltr"
        error={err(form.formState.errors.email?.message)}
        {...form.register("email")}
      />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1 accent-vital-green"
          {...form.register("marketingConsent")}
        />
        {t("consent")}
      </label>
      <Honeypot label="website" {...form.register("website")} />
      <SubmitButton pending={form.formState.isSubmitting} variant="secondary">
        {t("leadSubmit")}
      </SubmitButton>
    </form>
  );
}

/** The free BLS quiz: answer all, submit, see the score and an explanation per question. */
export function BlsQuiz({ questions }: { questions: QuizQuestionView[] }) {
  const t = useTranslations("Quiz");
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [score, setScore] = useState<QuizScore | null>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const unanswered = answers.filter((a) => a === null).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setScore(
      scoreQuiz(
        answers,
        questions.map((q) => q.correctIndex),
      ),
    );
    requestAnimationFrame(() => scoreRef.current?.focus());
  };

  const retry = () => {
    setAnswers(questions.map(() => null));
    setScore(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-8">
      {score ? (
        <div
          ref={scoreRef}
          tabIndex={-1}
          role="status"
          className="space-y-2 rounded-2xl border border-vital-green/40 bg-vital-green/5 p-6 focus:outline-none"
        >
          <p className="text-2xl font-bold">
            {t("score", { correct: score.correct, total: score.total, percent: score.percent })}
          </p>
          <p className="text-muted">{t(`bands.${score.band}`)}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 rounded-md border border-line px-4 py-2"
          >
            {t("retry")}
          </button>
        </div>
      ) : null}

      <form onSubmit={submit} className="space-y-6">
        <ol className="space-y-6">
          {questions.map((q, i) => {
            const result = score?.results[i];
            return (
              <li key={q.id}>
                <fieldset
                  className="space-y-3 rounded-2xl border border-line bg-surface/40 p-5"
                  disabled={score !== null}
                >
                  <legend className="sr-only">
                    {t("question", { n: i + 1, total: questions.length })}
                  </legend>
                  <p className="text-xs text-muted" aria-hidden="true">
                    {t("question", { n: i + 1, total: questions.length })}
                  </p>
                  <p className="font-semibold">{q.prompt}</p>
                  <div className="space-y-2">
                    {q.options.map((option, j) => {
                      const chosen = answers[i] === j;
                      const isCorrect = score !== null && j === q.correctIndex;
                      return (
                        <label
                          key={j}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                            isCorrect
                              ? "border-vital-green/60 bg-vital-green/10"
                              : chosen && score !== null
                                ? "border-pulse-red/60 bg-pulse-red/10"
                                : chosen
                                  ? "border-vital-green/50"
                                  : "border-line hover:bg-surface"
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={j}
                            checked={chosen}
                            onChange={() =>
                              setAnswers((prev) => prev.map((a, k) => (k === i ? j : a)))
                            }
                            className="mt-1 accent-vital-green"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                  {score !== null ? (
                    <div className="space-y-1 pt-2 text-sm">
                      <p
                        className={`flex items-center gap-2 font-medium ${result ? "text-vital-green" : "text-pulse-red"}`}
                      >
                        {result ? (
                          <CheckCircle2 aria-hidden="true" className="size-4" />
                        ) : (
                          <XCircle aria-hidden="true" className="size-4" />
                        )}
                        {result ? t("correct") : t("wrong")}
                      </p>
                      {!result ? (
                        <p>{t("answer", { answer: q.options[q.correctIndex] ?? "" })}</p>
                      ) : null}
                      {q.explanation ? <p className="text-muted">{q.explanation}</p> : null}
                    </div>
                  ) : null}
                </fieldset>
              </li>
            );
          })}
        </ol>
        {score === null ? (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              className="rounded-md bg-pulse-red px-6 py-3 font-medium text-white hover:bg-pulse-deep"
            >
              {t("submit")}
            </button>
            {unanswered > 0 ? (
              <p className="text-sm text-muted">{t("unanswered", { count: unanswered })}</p>
            ) : null}
          </div>
        ) : null}
      </form>

      {score ? <LeadForm /> : null}
    </div>
  );
}
