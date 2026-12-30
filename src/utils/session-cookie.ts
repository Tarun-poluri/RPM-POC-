/** How long a phone stays signed in after its last visit. */
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * Settings for the cookies that hold the access token and the refresh token. Scripts cannot
 * read them. An empty value is Supabase removing the cookie.
 */
export const sessionCookie = <T extends object>(value: string, options: T) => ({
  ...options,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: value ? SESSION_MAX_AGE : 0,
});
