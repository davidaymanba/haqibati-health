import { describe, expect, it } from "vitest";

import { scoreQuiz } from "@/lib/quiz/score";
import { contactSchema } from "@/lib/validation/site";

describe("scoreQuiz", () => {
  it("counts correct answers and treats unanswered as wrong", () => {
    expect(scoreQuiz([0, 2, null, 1], [0, 1, 3, 1])).toEqual({
      correct: 2,
      total: 4,
      percent: 50,
      band: "review",
      results: [true, false, false, true],
    });
  });

  it("rounds the percentage down and bands it", () => {
    expect(scoreQuiz([0, 0, 1], [0, 0, 0])).toMatchObject({ percent: 66, band: "good" });
    expect(scoreQuiz([0, 0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0, 0])).toMatchObject({
      percent: 85,
      band: "excellent",
    });
  });

  it("handles an empty quiz", () => {
    expect(scoreQuiz([], [])).toMatchObject({ correct: 0, total: 0, percent: 0 });
  });
});

describe("contactSchema", () => {
  const valid = {
    name: "علي",
    email: "A@Example.com ",
    message: "مرحبا، عندي استفسار عن الحقائب.",
  };

  it("accepts a valid message and normalises the email", () => {
    const r = contactSchema.parse({ ...valid, phone: "", website: "" });
    expect(r.email).toBe("a@example.com");
  });

  it("rejects short messages and bad phones with message keys", () => {
    const r = contactSchema.safeParse({ ...valid, message: "قصير", phone: "abc" });
    expect(r.success).toBe(false);
    const keys = r.error!.issues.map((i) => i.message).sort();
    expect(keys).toEqual(["invalidPhone", "messageTooShort"]);
  });

  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
  });
});
