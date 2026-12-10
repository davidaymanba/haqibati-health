export type QuizBand = "excellent" | "good" | "review";

export type QuizScore = {
  correct: number;
  total: number;
  /** 0–100, rounded down so a score is never overstated. */
  percent: number;
  band: QuizBand;
  /** Per question: was the chosen option correct? Unanswered counts as wrong. */
  results: boolean[];
};

/** Scores a quiz. `answers[i]` is the chosen option index for question i, or null. */
export function scoreQuiz(
  answers: readonly (number | null)[],
  correctIndexes: readonly number[],
): QuizScore {
  const results = correctIndexes.map((correct, i) => answers[i] === correct);
  const correct = results.filter(Boolean).length;
  const total = correctIndexes.length;
  const percent = total === 0 ? 0 : Math.floor((correct * 100) / total);
  const band: QuizBand = percent >= 85 ? "excellent" : percent >= 60 ? "good" : "review";
  return { correct, total, percent, band, results };
}
