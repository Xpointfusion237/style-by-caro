import { supabaseConfigured, supabaseDelete } from "../_supabase";
import { Env, getCookie, json, originAllowed, sessionCookie, sha256 } from "./_auth";

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const token = getCookie(request, "admin_session");
  if (token) {
    const tokenHash = await sha256(token);
    if (supabaseConfigured(env)) await supabaseDelete(env, "admin_sessions", "token_hash=eq." + tokenHash);
    else await env.AUTH_DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ success: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
};
