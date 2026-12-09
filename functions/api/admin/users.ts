import { supabaseConfigured, supabaseSelect } from "../_supabase";
import { currentAdminIdentity, Env, json, originAllowed } from "./_auth";

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  if (actor.role === "employee") return json({ error: "Accès refusé." }, 403);
  try {
    const filter = actor.role === "developer"
      ? "select=email,full_name,role,shop_id,permissions,is_active,created_at&order=created_at.desc"
      : "select=email,full_name,role,shop_id,permissions,is_active,created_at&shop_id=eq." + encodeURIComponent(actor.shop_id || "") + "&role=eq.employee&order=created_at.desc";
    const users = await supabaseSelect(env, "admin_users", filter);
    const shops = actor.role === "developer" ? await supabaseSelect(env, "shops", "select=id,name,owner_email,status,created_at&order=created_at.desc") : [];
    return json({ users, shops, actor: { email: actor.email, role: actor.role, shopId: actor.shop_id } });
  } catch {
    return json({ error: "Impossible de charger les comptes." }, 500);
  }
};

// Création temporairement verrouillée : elle sera ouverte après l'isolation réelle des données de chaque boutique.
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  return json({ error: "Création momentanément verrouillée : l'isolation des données de chaque boutique doit être finalisée avant d'activer les comptes propriétaires et employés." }, 503);
};

export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  return json({ error: "La gestion des statuts sera activée avec le module complet de gestion des comptes." }, 503);
};
