// Optional, read-only Google permissions. None are requested at sign-in: each
// is granted separately when a user clicks its Connect button. Keep them out
// of the Google connection's scopes in the Clerk dashboard, which should stay
// at openid, email and profile.
export const GOOGLE_SCOPES = {
  calendar: "https://www.googleapis.com/auth/calendar.readonly",
  // File names and dates only; cannot open or download file contents.
  drive: "https://www.googleapis.com/auth/drive.metadata.readonly",
} as const;

export type GoogleService = keyof typeof GOOGLE_SCOPES;
