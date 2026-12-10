// Permanently deletes the signed-in user's account, their rows (via ON DELETE CASCADE)
// and their uploaded photos. Called from the app's "Delete account" button.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) return json({ error: "Sign in again to delete your account." }, 401);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Remove uploaded files first; database rows cascade from auth.users.
  for (const bucket of ["listing-photos", "avatars"]) {
    const folders = [user.id];
    while (folders.length) {
      const folder = folders.pop()!;
      const { data: entries } = await admin.storage.from(bucket).list(folder, { limit: 1000 });
      const files: string[] = [];
      for (const entry of entries ?? []) {
        if (entry.id) files.push(`${folder}/${entry.name}`);
        else folders.push(`${folder}/${entry.name}`);
      }
      if (files.length) await admin.storage.from(bucket).remove(files);
    }
  }

  // The public agent profile would otherwise outlive the account (user_id is set null).
  await admin.from("agents").delete().eq("user_id", user.id);

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json({ error: "Your account could not be deleted. Please retry." }, 500);
  return json({ deleted: true });
});
