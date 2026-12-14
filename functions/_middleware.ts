// En-têtes de sécurité appliqués à la boutique et aux API Cloudflare Pages.
export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const response = await context.next();
  const headers = new Headers(response.headers);

  // Empêche le navigateur d'interpréter un contenu avec un type MIME différent.
  headers.set("X-Content-Type-Options", "nosniff");
  // Empêche l'intégration du site dans une iframe (protection anti-clickjacking).
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

  // Le LIVE a besoin de la caméra et du microphone sur le site lui-même.
  headers.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");

  // Les réponses API contiennent parfois des données personnelles ou de session.
  // Elles ne doivent pas être conservées dans les caches partagés ou du navigateur.
  const url = new URL(context.request.url);
  if (url.pathname.startsWith("/api/")) {
    headers.set("Cache-Control", "private, no-store, max-age=0");
    headers.set("Pragma", "no-cache");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
