import { supabaseConfigured, supabaseInsert, supabaseSelect } from "../_supabase";
import { Env, clientHash, constantTimeEqual, derivePassword, isRateLimited, json, originAllowed, readBody, recordAttempt } from "./_auth";

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Initialisation indisponible : la connexion serveur à Supabase n'est pas configurée." }, 503);
  if (!env.ADMIN_SETUP_TOKEN || env.ADMIN_SETUP_TOKEN.length < 32) {
    return json({ error: "Le code de configuration sécurisé n'est pas encore installé dans Cloudflare." }, 503);
  }
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const ipHash = await clientHash(request);
  if (await isRateLimited(env, ipHash)) {
    return json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, 429, { "Retry-After": "900" });
  }

  const existing = (await supabaseSelect<{email:string}>(env, "admin_users", "select=email&limit=1"))[0] || null;
  if (existing) return json({ error: "Le compte administrateur est déjà initialisé." }, 409);

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const setupToken = typeof body.setupToken === "string" ? body.setupToken : "";
  if (!email || email !== env.ADMIN_EMAIL.toLowerCase()) {
    await recordAttempt(env, ipHash, false);
    return json({ error: "Adresse administrateur non autorisée." }, 403);
  }
  if (!setupToken || setupToken.length > 256 || !constantTimeEqual(setupToken, env.ADMIN_SETUP_TOKEN)) {
    await recordAttempt(env, ipHash, false);
    return json({ error: "Code de configuration incorrect." }, 401);
  }
  if (password.length < 10 || password.length > 128) {
    return json({ error: "Choisissez un mot de passe de 10 à 128 caractères." }, 400);
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  let binary = "";
  for (const byte of salt) binary += String.fromCharCode(byte);
  const saltEncoded = btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
  const passwordHash = await derivePassword(password, salt);
  try {
    await supabaseInsert(env, "admin_users", { email, full_name: "", role: "developer", shop_id: null, permissions: {}, is_active: true, created_by: null, password_hash: passwordHash, password_salt: saltEncoded });
  } catch {
    return json({ error: "L'initialisation a déjà été effectuée ou n'a pas pu être enregistrée." }, 409);
  }
  await recordAttempt(env, ipHash, true);
  return json({ success: true, message: "Compte administrateur créé. Vous pouvez vous connecter." }, 201);
};
