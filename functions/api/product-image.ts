import { currentAdminIdentity, Env, originAllowed } from "./admin/_auth";
import { supabaseConfigured, SUPABASE_URL } from "./_supabase";

const BUCKET = "style-by-caro-products";
const MAX_BYTES = 5 * 1024 * 1024;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
});

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!supabaseConfigured(env)) return json({ error: "Stockage indisponible." }, 503);
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);

  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification administrateur requise." }, 401);
  if (actor.role === "employee" && actor.permissions?.products !== true) {
    return json({ error: "Cette opération n'est pas autorisée pour ton compte." }, 403);
  }

  try {
    const raw = await request.text();
    if (raw.length > 7_100_000) return json({ error: "Image trop volumineuse. Maximum : 5 Mo." }, 413);
    const body = JSON.parse(raw) as { dataUrl?: unknown };
    if (typeof body.dataUrl !== "string") return json({ error: "Fichier image invalide." }, 400);

    const match = body.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return json({ error: "Format accepté : JPEG, PNG ou WebP." }, 415);

    const mime = match[1];
    const binary = atob(match[2]);
    if (!binary.length || binary.length > MAX_BYTES) return json({ error: "Image trop volumineuse. Maximum : 5 Mo." }, 413);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));

    const validSignature =
      (mime === "image/png" && bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
      (mime === "image/jpeg" && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
      (mime === "image/webp" && bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP");
    if (!validSignature) return json({ error: "Le contenu du fichier ne correspond pas à une image valide." }, 415);

    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
    const path = `products/${crypto.randomUUID()}.${extension}`;
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`,
        "Content-Type": mime,
        "Cache-Control": "max-age=31536000",
        "x-upsert": "false",
      },
      body: bytes,
    });
    if (!response.ok) {
      await response.text();
      return json({ error: "Le stockage a refusé l'image. Réessaie avec un autre fichier." }, 502);
    }

    const imageUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
    return json({ success: true, image_url: imageUrl }, 201);
  } catch {
    return json({ error: "Impossible de traiter cette image." }, 400);
  }
};

export const onRequestDelete = async ({ request, env }: { request: Request; env: Env }) => {
  if (!supabaseConfigured(env)) return json({ error: "Stockage indisponible." }, 503);
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const actor = await currentAdminIdentity(request, env);
  if (!actor) return json({ error: "Authentification administrateur requise." }, 401);
  if (actor.role === "employee" && actor.permissions?.products !== true) return json({ error: "Cette opération n'est pas autorisée pour ton compte." }, 403);
  try {
    const body = await request.json() as { image_url?: unknown };
    if (typeof body.image_url !== "string") return json({ error: "Adresse de photo invalide." }, 400);
    const prefix = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/products/`;
    if (!body.image_url.startsWith(prefix)) return json({ success: true, skipped: true });
    const path = body.image_url.slice(prefix.length);
    if (!/^[a-f0-9-]{36}\\.(?:jpg|png|webp)$/i.test(path)) return json({ error: "Adresse de photo non autorisée." }, 400);
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/products/${path}`, {
      method: "DELETE", headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}` }
    });
    if (!response.ok && response.status !== 404) return json({ error: "Suppression de la photo impossible." }, 502);
    return json({ success: true });
  } catch { return json({ error: "Impossible de supprimer cette photo." }, 400); }
};
