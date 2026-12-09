import { SUPABASE_URL, supabaseConfigured, supabaseInsert, supabaseSelect } from "../_supabase";
import { Env, clientHash, isRateLimited, json, originAllowed, readBody, recordAttempt } from "./_auth";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_wCJkSrfrSoBu87r6DmxbNw_i4-U8Wcx";
const encoder = new TextEncoder();

async function noAdminExists(env: Env) {
  const existing = (await supabaseSelect<{email:string}>(env, "admin_users", "select=email&limit=1"))[0] || null;
  return !existing;
}
export const onRequestGet = async ({ env }: { request: Request; env: Env }) => {
  if (!supabaseConfigured(env)) return json({ needsSetup: false }, 503);
  try { return json({ needsSetup: await noAdminExists(env) }); }
  catch { return json({ needsSetup: false }, 503); }
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Initialisation indisponible : la connexion serveur à Supabase n'est pas configurée." }, 503);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }
  const ipHash = await clientHash(request);
  let stage = "contrôles de sécurité";
  try {
    if (await isRateLimited(env, ipHash)) return json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, 429, { "Retry-After": "900" });
    if (!(await noAdminExists(env))) return json({ error: "Le compte administrateur est déjà initialisé." }, 409);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!env.ADMIN_EMAIL || email !== env.ADMIN_EMAIL.trim().toLowerCase()) {
      await recordAttempt(env, ipHash, false);
      return json({ error: "Adresse administrateur non autorisée." }, 403);
    }
    if (body.action === "send_link") {
      stage = "envoi du lien Supabase";
      const response = await fetch(SUPABASE_URL + "/auth/v1/otp", {
        method: "POST",
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email, create_user: true }),
      });
      if (!response.ok) {
        await recordAttempt(env, ipHash, false);
        return json({ error: "Supabase n'a pas pu envoyer le lien. Vérifiez la configuration des e-mails Auth." }, 502);
      }
      await recordAttempt(env, ipHash, true);
      return json({ success: true, message: "Lien de vérification envoyé." }, 200);
    }
    if (body.action !== "complete") return json({ error: "Action d'initialisation inconnue." }, 400);
    const password = typeof body.password === "string" ? body.password : "";
    const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
    if (password.length < 8 || password.length > 128) return json({ error: "Choisissez un mot de passe de 8 à 128 caractères." }, 400);
    if (!accessToken || accessToken.length > 4096) {
      await recordAttempt(env, ipHash, false);
      return json({ error: "Le lien de vérification est absent ou expiré. Demandez un nouveau lien." }, 401);
    }
    stage = "validation du lien e-mail";
    const verifiedResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + accessToken },
    });
    if (!verifiedResponse.ok) {
      await recordAttempt(env, ipHash, false);
      return json({ error: "Le lien de vérification est invalide ou expiré. Demandez un nouveau lien." }, 401);
    }
    stage = "lecture de la confirmation e-mail";
    const verifiedUser = await verifiedResponse.json() as { email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };
    if (typeof verifiedUser.email !== "string" || verifiedUser.email.trim().toLowerCase() !== email || !(verifiedUser.email_confirmed_at || verifiedUser.confirmed_at)) {
      await recordAttempt(env, ipHash, false);
      return json({ error: "L'adresse e-mail n'a pas été vérifiée ou ne correspond pas au compte développeur." }, 403);
    }
    stage = "génération du sel cryptographique";
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    let binary = "";
    for (const byte of salt) binary += String.fromCharCode(byte);
    const saltEncoded = btoa(binary);

    stage = "importation de la clé PBKDF2";
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    stage = "dérivation PBKDF2-SHA-256";
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, material, 256);
    stage = "encodage du résultat cryptographique";
    let hashBinary = "";
    for (const byte of new Uint8Array(bits)) hashBinary += String.fromCharCode(byte);
    const passwordHash = btoa(hashBinary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

    stage = "enregistrement du compte développeur";
    await supabaseInsert(env, "admin_users", {
      email, full_name: "", role: "developer", shop_id: null, permissions: {},
      is_active: true, created_by: null, password_hash: passwordHash, password_salt: saltEncoded,
    });
    await recordAttempt(env, ipHash, true);
    return json({ success: true, message: "Compte développeur créé. Vous pouvez vous connecter." }, 201);
  } catch (error) {
    console.error("admin_setup_failed", stage, error instanceof Error ? error.message : String(error));
    return json({ error: "Échec pendant : " + stage + ". La vérification e-mail est conservée ; vous pouvez réessayer après correction." }, 503);
  }
};
