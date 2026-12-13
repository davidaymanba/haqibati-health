"use server";

import { unstable_rethrow } from "next/navigation";

import { acceptInvite, InviteError } from "@/lib/admin/team";
import { acceptInviteSchema, type AcceptInviteInput } from "@/lib/validation/admin/team";

export type AcceptInviteResult =
  | { ok: true }
  | {
      ok: false;
      error: "invalidInvite" | "invalid" | "generic";
      fieldErrors?: Record<string, string[]>;
    };

/**
 * Public: the invite token is the credential (256-bit, single use, 48h). The person signs in
 * afterwards, with password + a newly enrolled 2FA.
 */
export async function acceptInviteAction(input: AcceptInviteInput): Promise<AcceptInviteResult> {
  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      (fieldErrors[issue.path.join(".") || "_"] ??= []).push(issue.message);
    }
    if (fieldErrors.token) return { ok: false, error: "invalidInvite" };
    return { ok: false, error: "invalid", fieldErrors };
  }
  try {
    await acceptInvite(parsed.data);
    return { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof InviteError) return { ok: false, error: "invalidInvite" };
    console.error("[invite]", error);
    return { ok: false, error: "generic" };
  }
}
