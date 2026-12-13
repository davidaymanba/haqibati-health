import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

import { slugField } from "@/lib/validation/admin/common";
import { AccessDeniedError, assertStaff } from "@/lib/auth/guards";

/**
 * "Preview" in the product editor (§8): Draft Mode for this browser, then the public page, where
 * drafts render (lib/data/catalog.ts). ?off=1 ends it. Staff only.
 */
export async function GET(request: Request) {
  try {
    await assertStaff("products:manage");
  } catch (error) {
    if (error instanceof AccessDeniedError) return new Response(null, { status: 403 });
    throw error;
  }
  const url = new URL(request.url);
  const draft = await draftMode();
  if (url.searchParams.get("off") === "1") {
    draft.disable();
    redirect("/admin/products");
  }
  const slug = slugField.safeParse(url.searchParams.get("slug"));
  const locale = url.searchParams.get("locale") === "en" ? "en" : "ar";
  if (!slug.success) return new Response(null, { status: 400 });
  draft.enable();
  redirect(`/${locale}/shop/${slug.data}`);
}
