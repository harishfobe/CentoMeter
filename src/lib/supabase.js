import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Unit tests and builds without keys keep the bundled demo data and on-device storage.
export const backendEnabled =
  Boolean(url && key) && import.meta.env.MODE !== "test";

export const supabase = backendEnabled
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        storageKey: "centometer-auth",
      },
    })
  : null;

export const PHOTO_BUCKET = "listing-photos";
export const AVATAR_BUCKET = "avatars";

/** Turn a Supabase/PostgREST error into one plain sentence for the person. */
export function friendlyError(
  error,
  fallback = "Something went wrong. Please try again.",
) {
  if (!error) return fallback;
  const message = String(error.message || error);
  if (/Failed to fetch|NetworkError|Load failed/i.test(message))
    return "You appear to be offline. Check your connection and try again.";
  if (
    /JWT|not authenticated|permission denied|42501/i.test(message) &&
    !/Sign in|only|yours/.test(message)
  )
    return "Please log in again to continue.";
  if (/Invalid login credentials/i.test(message))
    return "That email and password don’t match an account.";
  if (/Email not confirmed/i.test(message))
    return "Confirm your email first. Tap Resend email to get a new link.";
  if (/User already registered/i.test(message))
    return "An account already exists for that email. Log in instead.";
  if (/rate limit|too many/i.test(message))
    return "Too many attempts. Wait a minute and try again.";
  return message.length < 160 ? message : fallback;
}
