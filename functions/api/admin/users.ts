import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseUpdate } from "../_supabase";
import { currentAdminIdentity, derivePassword, Env, json, originAllowed, readBody } from "./_auth";

const clean = (value: unknown, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function audit(env: Env, actor: string, action: string, target: string | null, shopId: string | null) {
  await supabaseInsert(env, "admin_audit_logs", { actor_email: actor, action, target_email: target, shop_id: shopId, details: {} });
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  if (actor.role === "employee") return json({ error: "Accès refusé." }, 403);
  try {
    const filter = actor.role === "developer" ? "select=email,full_name,role,shop_id,permissions,is_active,created_at&order=created_at.desc"
      : "select=email,full_name,role,shop_id,permissions,is_active,created_at&shop_id=eq." + encodeURIComponent(actor.shop_id || "") + "&role=eq.employee&order=created_at.desc";
    const users = await supabaseSelect(env, "admin_users", filter);
    const shops = actor.role === "developer" ? await supabaseSelect(env, "shops", "select=id,name,owner_email,status,created_at&order=created_at.desc") : [];
    return json({ users, shops, actor: { email: actor.email, role: actor.role, shopId: actor.shop_id } });
  } catch {
    return json({ error: "Impossible de charger les comptes." }, 500);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const email = clean(body.email, 254).toLowerCase();
  const fullName = clean(body.fullName, 120);
  const password = typeof body.password === "string" ? body.password : "";
  const requestedRole = clean(body.role, 20);
  const shopName = clean(body.shopName, 120);
  const allowed = actor.role === "developer" ? requestedRole === "admin" : actor.role === "admin" && requestedRole === "employee";
  if (!allowed) return json({ error: "Tu ne peux pas créer ce type de compte." }, 403);
  if (!emailPattern.test(email) || !fullName || password.length < 12 || password.length > 128) {
    return json({ error: "Nom, adresse e-mail valide et mot de passe de 12 à 128 caractères requis." }, 400);
  }
  const exists = await supabaseSelect(env, "admin_users", "select=email&email=eq." + encodeURIComponent(email) + "&limit=1");
  if (exists.length) return json({ error: "Cette adresse e-mail possède déjà un compte." }, 409);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of salt) binary += String.fromCharCode(byte);
  const saltEncoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const passwordHash = await derivePassword(password, salt);
  let shopId = actor.shop_id;
  let createdShop = false;
  try {
    if (actor.role === "developer") {
      if (!shopName) return json({ error: "Le nom de la boutique est obligatoire pour créer son propriétaire." }, 400);
      const shops = await supabaseInsert<{id:string}>(env, "shops", { name: shopName, owner_email: email, status: "active" });
      shopId = shops[0]?.id || null;
      if (!shopId) throw new Error("SHOP_CREATE_FAILED");
      createdShop = true;
    }
    const permissions = requestedRole === "admin"
      ? { products: true, stock: true, orders: true, invoices: true, finance: true, customers: true, loyalty: true, live: true, reports: true, employees: true, shop_settings: true }
      : { products: true, stock: true, orders: true, invoices: false, finance: false, customers: true, loyalty: false, live: false, reports: false, employees: false, shop_settings: false };
    await supabaseInsert(env, "admin_users", {
      email, full_name: fullName, role: requestedRole, shop_id: shopId, permissions,
      is_active: true, created_by: actor.email, password_hash: passwordHash, password_salt: saltEncoded,
    });
    await audit(env, actor.email, "account_created_" + requestedRole, email, shopId);
    return json({ success: true, email, role: requestedRole, shopId }, 201);
  } catch {
    if (createdShop && shopId) await supabaseDelete(env, "shops", "id=eq." + encodeURIComponent(shopId)).catch(() => []);
    return json({ error: "La création du compte a échoué. Vérifie que l'adresse n'est pas déjà utilisée." }, 500);
  }
};

export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service indisponible." }, 503);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification requise." }, 401);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }
  const target = clean(body.email, 254).toLowerCase();
  const active = body.isActive;
  if (!emailPattern.test(target) || typeof active !== "boolean") return json({ error: "Modification invalide." }, 400);
  const rows = await supabaseSelect<any>(env, "admin_users", "select=email,role,shop_id&email=eq." + encodeURIComponent(target) + "&limit=1");
  const user = rows[0];
  if (!user || user.role === "developer") return json({ error: "Compte introuvable ou protégé." }, 404);
  const allowed = actor.role === "developer" || (actor.role === "admin" && user.role === "employee" && user.shop_id === actor.shop_id);
  if (!allowed) return json({ error: "Tu ne peux pas modifier ce compte." }, 403);
  await supabaseUpdate(env, "admin_users", "email=eq." + encodeURIComponent(target), { is_active: active, updated_at: new Date().toISOString() });
  await audit(env, actor.email, active ? "account_activated" : "account_suspended", target, user.shop_id);
  return json({ success: true, email: target, isActive: active });
};
