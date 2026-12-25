// Permanently deletes a participant and everything they entered. Administrator only.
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
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("Authorization") ?? "";

  const asCaller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: who, error: whoErr } = await asCaller.auth.getUser();
  if (whoErr || !who.user) return json({ error: "Please sign in again." }, 401);

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: row } = await admin.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!row) return json({ error: "Only the administrator can do this." }, 403);

  let body: { user_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const target = typeof body.user_id === "string" ? body.user_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(target)) return json({ error: "Invalid participant." }, 400);
  if (target === who.user.id) return json({ error: "You cannot remove your own account here." }, 400);

  const { data: isAdminTarget } = await admin.from("admins").select("user_id").eq("user_id", target).maybeSingle();
  if (isAdminTarget) return json({ error: "Administrators cannot be removed here." }, 400);

  const { error } = await admin.auth.admin.deleteUser(target);
  if (error) return json({ error: "Could not remove this participant." }, 500);
  return json({ ok: true });
});
