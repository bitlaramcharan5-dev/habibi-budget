// Verify the caller's Supabase session token on API routes.
// Returns the user id when the token is valid, null otherwise (or when
// Supabase is not configured, where there is nothing to verify against).
import { createClient } from "@supabase/supabase-js";

export async function verifyUser(req: Request): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const configured = url.startsWith("https://") && url.includes(".supabase.co") && anon.length > 20;
  if (!configured) return null;

  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;

  try {
    const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

export function supabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return url.startsWith("https://") && url.includes(".supabase.co") && anon.length > 20;
}
