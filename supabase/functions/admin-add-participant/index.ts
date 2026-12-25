// Adds one invited participant. Only an administrator can call this.
// Single file on purpose, so it can be pasted into the Supabase dashboard editor.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!; // stays on the server, never in the browser
  const auth = req.headers.get("Authorization") ?? "";

  // 1. Who is calling?
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: who, error: whoErr } = await asCaller.auth.getUser();
  if (whoErr || !who.user) return json({ error: "Please sign in again." }, 401);

  // 2. Are they an administrator?
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: row } = await admin.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!row) return json({ error: "Only the administrator can do this." }, 403);

  // 3. Check the input.
  let body: { full_name?: unknown; email?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (fullName.length < 1 || fullName.length > 120) return json({ error: "Enter a name (up to 120 characters)." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);

  // 4. Create the account. email_confirm lets them sign in with a code straight away.
  //    The database creates their profile and empty plan automatically.
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    return json({ error: exists ? "That email is already on the list." : "Could not add this person." }, exists ? 409 : 500);
  }
  return json({ id: data.user?.id });
});
