/** Maps a Better Auth client error to one of our message keys. */
export function authErrorKey(error: { status?: number; code?: string } | null | undefined) {
  if (!error) return "generic" as const;
  if (error.status === 429) return "tooManyRequests" as const;
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) return "emailTaken" as const;
  if (error.code === "INVALID_TWO_FACTOR_AUTHENTICATION" || error.code?.includes("CODE")) {
    return "invalidCode" as const;
  }
  if (error.status === 401 || error.code === "INVALID_EMAIL_OR_PASSWORD") {
    return "invalidCredentials" as const;
  }
  return "generic" as const;
}
