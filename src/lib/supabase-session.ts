import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client acting as the logged-in staff member (session kept in a secure cookie).
 * Uses the publishable key, so the database's Row Level Security decides what they can see.
 */
export async function supabaseSession() {
  // Read cookies first: this marks the page as per-request, so it is never built ahead of time.
  const cookieStore = await cookies();

  const url = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY. Fill them in .env.local (see .env.example).",
    );
  }

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called while rendering a page, where cookies can't be set. src/proxy.ts refreshes them instead.
        }
      },
    },
  });
}
