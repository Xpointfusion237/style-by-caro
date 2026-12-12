import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseUpdate } from "../_supabase";
import { currentAdminIdentity, Env, json, originAllowed, readBody, derivePassword } from "./_auth";

const PERMISSIONS = ["products","stock","pos","orders","invoices","finance","customers","loyalty","reviews","live","reports"] as const;
type Permission = typeof PERMISSIONS[number];
type Role = "developer" | "admin" | "employee";

function cleanPermissions(value: unknown): Record<string, boolean> {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(PERMISSIONS.map(key => [key, input[key] === true]));
}
function makeSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
async function audit(env: Env, actor: { email: string; shop_id: string | null }, action: string, target: string, details: Record<string, unknown> = {}) {
  await supabaseInsert(env, "admin_audit_logs", {
    actor_email: actor.email, action, target_email: target, shop_id: actor.shop_id, details,
  });
}
const shopFilter = (shopId: string | null) => shopId
  ? "shop_id=eq." + encodeURIComponent(shopId)
  : "shop_id=is.null";
async function getActor(request: Request, env: Env) {
  if (!supabaseConfigured(env)) return null;
  return currentAdminIdentity(request, env);
}
function canManage(actor: { role: Role }, targetRole: Role) {
  if (actor.role === "developer") return targetRole === "admin" || targetRole === "employee";
  return actor.role === "admin" && targetRole === "employee";
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await getActor(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  if (actor.role === "employee") return json({ error: "Accès réservé aux responsables." }, 403);
  try {
    const filter = actor.role === "developer"
      ? "select=email,full_name,role,permissions,is_active,created_at,created_by,shop_id&order=created_at.desc"
      : "select=email,full_name,role,permissions,is_active,created_at,created_by,shop_id&role=eq.employee&" + shopFilter(actor.shop_id) + "&order=created_at.desc";
    const users = await supabaseSelect(env, "admin_users", filter);
    const logs = actor.role === "developer"
      ? await supabaseSelect(env, "admin_audit_logs", "select=id,actor_email,action,target_email,details,created_at&order=created_at.desc&limit=50")
      : await supabaseSelect(env, "admin_audit_logs", "select=id,actor_email,action,target_email,details,created_at&" + shopFilter(actor.shop_id) + "&order=created_at.desc&limit=50");
    return json({ users, logs, actor: { email: actor.email, fullName: actor.full_name, role: actor.role } });
  } catch {
    return json({ error: "Impossible de charger les comptes." }, 500);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await getActor(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  if (actor.role !== "developer" && actor.role !== "admin") return json({ error: "Accès refusé." }, 403);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = (body.role === "admin" ? "admin" : "employee") as Role;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Adresse e-mail invalide." }, 400);
  if (!fullName) return json({ error: "Le nom complet est obligatoire." }, 400);
  if (password.length < 8 || password.length > 128) return json({ error: "Le mot de passe doit contenir entre 8 et 128 caractères." }, 400);
  if (!canManage(actor, role)) return json({ error: "Un administrateur ne peut créer que des comptes employés." }, 403);

  const permissions = role === "employee" ? cleanPermissions(body.permissions) : {};
  if (role === "employee" && !PERMISSIONS.some(key => permissions[key])) {
    return json({ error: "Attribue au moins une permission à cet employé." }, 400);
  }
  try {
    const existing = (await supabaseSelect(env, "admin_users", "select=email&email=eq." + encodeURIComponent(email) + "&limit=1"))[0];
    if (existing) return json({ error: "Cette adresse e-mail possède déjà un accès." }, 409);
    const salt = makeSalt();
    const passwordHash = await derivePassword(password, Uint8Array.from(atob(salt), c => c.charCodeAt(0)));
    await supabaseInsert(env, "admin_users", {
      email, full_name: fullName, role, shop_id: actor.role === "admin" ? actor.shop_id : null, permissions, is_active: true,
      created_by: actor.email, password_hash: passwordHash, password_salt: salt,
    });
    await audit(env, actor, "account.created", email, { role, permissions });
    return json({ success: true, email, role }, 201);
  } catch {
    return json({ error: "Création impossible. Vérifie si cette adresse existe déjà." }, 500);
  }
};

export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await getActor(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  if (actor.role !== "developer" && actor.role !== "admin") return json({ error: "Accès refusé." }, 403);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return json({ error: "Adresse du compte manquante." }, 400);
  if (email === actor.email) return json({ error: "Tu ne peux pas désactiver ou modifier tes propres accès depuis cet écran." }, 403);
  try {
    const targetFilter = "email=eq." + encodeURIComponent(email) + (actor.role === "admin" ? "&" + shopFilter(actor.shop_id) : "");
    const target = (await supabaseSelect<any>(env, "admin_users", "select=email,role,is_active,shop_id&" + targetFilter + "&limit=1"))[0];
    if (!target) return json({ error: "Compte introuvable." }, 404);
    if (!canManage(actor, target.role as Role)) return json({ error: "Tu ne peux pas gérer ce niveau de compte." }, 403);

    const values: Record<string, unknown> = { updated_at: new Date().toISOString() };
    const actions: string[] = [];
    if (typeof body.isActive === "boolean") { values.is_active = body.isActive; actions.push(body.isActive ? "account.activated" : "account.disabled"); }
    if (typeof body.fullName === "string") {
      const name = body.fullName.trim().slice(0, 120);
      if (!name) return json({ error: "Le nom ne peut pas être vide." }, 400);
      values.full_name = name; actions.push("account.name_updated");
    }
    if (body.permissions && target.role === "employee") {
      const permissions = cleanPermissions(body.permissions);
      values.permissions = permissions; actions.push("account.permissions_updated");
    }
    if (typeof body.password === "string" && body.password.length) {
      if (body.password.length < 8 || body.password.length > 128) return json({ error: "Le nouveau mot de passe doit contenir entre 8 et 128 caractères." }, 400);
      const salt = makeSalt();
      const saltBytes = Uint8Array.from(atob(salt), c => c.charCodeAt(0));
      values.password_salt = salt;
      values.password_hash = await derivePassword(body.password, saltBytes);
      actions.push("account.password_reset");
    }
    if (!actions.length) return json({ error: "Aucune modification demandée." }, 400);
    await supabaseUpdate(env, "admin_users", targetFilter, values);
    if (actions.includes("account.password_reset")) {
      await supabaseDelete(env, "admin_sessions", "email=eq." + encodeURIComponent(email));
    }
    for (const action of actions) await audit(env, actor, action, email, {});
    return json({ success: true, email, actions });
  } catch {
    return json({ error: "Modification impossible." }, 500);
  }
};
