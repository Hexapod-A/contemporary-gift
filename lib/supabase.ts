import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when the Supabase env vars are set. Without them the site uses demo data. */
export const hasSupabase = Boolean(url && anon);

let browserClient: SupabaseClient | null = null;

/** Public (anon) client - safe in the browser and on the server. */
export function getSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null;
  if (!browserClient) browserClient = createClient(url!, anon!);
  return browserClient;
}

/** Server-only client with the service role key (used to write orders). */
export function getSupabaseAdmin(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
