import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** False until the two public variables are set (see .env.example). */
export const supabaseConfigured = Boolean(url && key);

// Only the public anon key is used here. The service-role key must never be in this app.
export const supabase = createClient(url ?? "http://localhost:54321", key ?? "missing-anon-key");
