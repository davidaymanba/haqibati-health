import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/db";
import { quizQuestions } from "@/db/schema";
import { env } from "@/lib/env";

import { TAGS } from "./tags";

/** Drafts show outside production, or on a production build with SHOW_QUIZ_DRAFTS=1 (staging). */
export function showQuizDrafts(): boolean {
  return env.NODE_ENV !== "production" || env.SHOW_QUIZ_DRAFTS === "1";
}

export async function getQuizQuestions(quiz: string, includeDrafts: boolean) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.quiz);
  return db
    .select()
    .from(quizQuestions)
    .where(
      and(
        eq(quizQuestions.quiz, quiz),
        inArray(quizQuestions.status, includeDrafts ? ["draft", "published"] : ["published"]),
      ),
    )
    .orderBy(asc(quizQuestions.sort));
}
