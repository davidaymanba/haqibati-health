"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import * as ops from "@/lib/admin/content";
import { idField } from "@/lib/validation/admin/common";
import {
  heroSchema,
  orderSchema,
  quizQuestionSchema,
  quizStatusSchema,
  richBlockSchema,
  siteFaqsSchema,
  statsSchema,
  testimonialSchema,
} from "@/lib/validation/admin/content";

export const saveRichBlockAction = adminAction(
  "content:manage",
  richBlockSchema,
  ops.saveRichBlock,
);
export const saveHeroAction = adminAction("content:manage", heroSchema, ops.saveHero);
export const saveStatsAction = adminAction("content:manage", statsSchema, ops.saveStats);

export const saveTestimonialAction = adminAction(
  "content:manage",
  testimonialSchema,
  ops.saveTestimonial,
);
export const deleteTestimonialAction = adminAction(
  "content:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteTestimonial(id, ctx),
);
export const reorderTestimonialsAction = adminAction(
  "content:manage",
  orderSchema,
  ops.reorderTestimonials,
);

export const saveSiteFaqsAction = adminAction("content:manage", siteFaqsSchema, ops.saveSiteFaqs);

export const saveQuizQuestionAction = adminAction(
  "content:manage",
  quizQuestionSchema,
  ops.saveQuizQuestion,
);
export const setQuizStatusAction = adminAction(
  "content:manage",
  quizStatusSchema,
  ops.setQuizStatus,
);
export const deleteQuizQuestionAction = adminAction(
  "content:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteQuizQuestion(id, ctx),
);
export const reorderQuizAction = adminAction("content:manage", orderSchema, ops.reorderQuiz);
