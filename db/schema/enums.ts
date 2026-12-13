/**
 * Enum values shared by the schema and by client code (admin forms). No drizzle imports here,
 * so client bundles can use them without pulling in the ORM.
 */
export const CATEGORY_FAMILIES = [
  "aha",
  "sha",
  "questions",
  "video",
  "consultation",
  "jadah",
] as const;
export const PRODUCT_TYPES = ["kit", "file", "video", "consultation", "service", "free"] as const;
export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export const PRODUCT_LEVELS = ["provider", "instructor"] as const;
export const CONTENT_KINDS = [
  "slides",
  "form",
  "checklist",
  "template",
  "record",
  "guide",
  "video",
  "other",
] as const;
export const VIDEO_PROVIDERS = ["youtube_unlisted", "bunny", "url"] as const;
