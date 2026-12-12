import { Env, clientHash, json, originAllowed, readBody } from "./admin/_auth";
import { supabaseConfigured, supabaseInsert, supabaseSelect } from "./_supabase";

type ReviewBody = { display_name?: unknown; rating?: unknown; comment?: unknown; website?: unknown };

export const onRequestGet = async ({ env }: { request: Request; env: Env }) => {
  if (!supabaseConfigured(env)) return json({ error: "Service momentanément indisponible." }, 503);
  try {
    const reviews = await supabaseSelect<any>(
      env,
      "customer_reviews",
      "select=id,display_name,rating,comment,sentiment,created_at&moderation_status=eq.approved&order=created_at.desc&limit=30",
    );
    return json({ reviews });
  } catch {
    return json({ error: "Impossible de charger les avis pour le moment." }, 503);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine non autorisée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Service momentanément indisponible." }, 503);

  let body: ReviewBody;
  try {
    body = await readBody(request) as ReviewBody;
  } catch {
    return json({ error: "Formulaire invalide." }, 400);
  }

  // Champ piège pour les robots : ne jamais publier son contenu.
  if (typeof body.website === "string" && body.website.trim()) {
    return json({ submitted: true, message: "Merci pour votre retour." }, 201);
  }

  const display_name = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  const rating = Number(body.rating);
  if (display_name.length < 2 || display_name.length > 60) {
    return json({ error: "Le nom doit contenir entre 2 et 60 caractères." }, 400);
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json({ error: "Choisissez une note de 1 à 5 étoiles." }, 400);
  }
  if (comment.length < 10 || comment.length > 1000) {
    return json({ error: "Le commentaire doit contenir entre 10 et 1 000 caractères." }, 400);
  }

  try {
    const now = Math.floor(Date.now() / 1000);
    const ipHash = "review:" + await clientHash(request);
    const attempts = await supabaseSelect<any>(
      env,
      "public_order_attempts",
      "select=id&ip_hash=eq." + encodeURIComponent(ipHash) + "&attempted_at=gt." + (now - 3600),
    );
    if (attempts.length >= 3) {
      return json({ error: "Limite atteinte : réessayez dans une heure." }, 429);
    }
    await supabaseInsert(env, "public_order_attempts", { ip_hash: ipHash, attempted_at: now });
    await supabaseInsert(env, "customer_reviews", { display_name, rating, comment });
    return json({
      submitted: true,
      message: "Votre avis a été envoyé. Il sera visible après vérification par la boutique.",
    }, 201);
  } catch {
    return json({ error: "Votre avis n'a pas pu être enregistré. Réessayez plus tard." }, 503);
  }
};
