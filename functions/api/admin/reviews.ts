import { currentAdminIdentity, Env, json, originAllowed, readBody } from "./_auth";
import { supabaseConfigured, supabaseSelect, supabaseUpdate } from "../_supabase";

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const identity = await currentAdminIdentity(request, env);
  if (!identity) return json({ error: "Connexion administrateur requise." }, 401);
  if (identity.role === "employee" && identity.permissions?.reviews !== true) {
    return json({ error: "Accès non autorisé." }, 403);
  }
  try {
    const reviews = await supabaseSelect<any>(
      env,
      "customer_reviews",
      "select=id,display_name,rating,comment,sentiment,moderation_status,created_at,moderated_at&order=created_at.desc&limit=200",
    );
    return json({ reviews });
  } catch {
    return json({ error: "Impossible de charger les avis." }, 503);
  }
};

export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine non autorisée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const identity = await currentAdminIdentity(request, env);
  if (!identity) return json({ error: "Connexion administrateur requise." }, 401);
  if (identity.role === "employee" && identity.permissions?.reviews !== true) {
    return json({ error: "Accès non autorisé." }, 403);
  }
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Requête invalide." }, 400); }
  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["approved", "rejected", "pending"].includes(String(status))) {
    return json({ error: "Avis ou statut invalide." }, 400);
  }
  try {
    const updated = await supabaseUpdate<any>(
      env,
      "customer_reviews",
      "id=eq." + encodeURIComponent(id),
      { moderation_status: status, moderated_at: status === "pending" ? null : new Date().toISOString() },
    );
    if (!updated.length) return json({ error: "Avis introuvable." }, 404);
    return json({ updated: true, status });
  } catch {
    return json({ error: "La mise à jour de l'avis a échoué." }, 503);
  }
};
