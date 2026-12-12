/**
 * Accès serveur à Supabase depuis les Cloudflare Pages Functions.
 * La clé service_role doit rester exclusivement dans les secrets Cloudflare.
 * Ne jamais importer ce module dans le code navigateur (src/).
 */
export interface SupabaseEnv {
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export const SUPABASE_URL = "https://pyjhdofomcseyvnvtvab.supabase.co";

export function supabaseConfigured(env: SupabaseEnv): boolean {
  return typeof env.SUPABASE_SERVICE_ROLE_KEY === "string"
    && env.SUPABASE_SERVICE_ROLE_KEY.length > 30;
}

export async function supabaseRequest<T = unknown>(
  env: SupabaseEnv,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.length < 30) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY_MISSING");
  }

  // Les chemins sont internes aux fonctions serveur, jamais fournis directement par le navigateur.
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Authorization", `Bearer ${key}`);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${SUPABASE_URL}/rest/v1${normalizedPath}`, {
    ...init,
    headers,
  });

  const raw = await response.text();
  if (!response.ok) {
    // Éviter de renvoyer au client les détails internes de Postgres ou les secrets.
    throw new Error(`SUPABASE_HTTP_${response.status}: ${raw.slice(0, 500)}`);
  }

  if (!raw) return undefined as T;
  return JSON.parse(raw) as T;
}

export function supabaseSelect<T = Record<string, unknown>>(
  env: SupabaseEnv,
  table: string,
  query = "select=*",
): Promise<T[]> {
  return supabaseRequest<T[]>(env, `/${encodeURIComponent(table)}?${query}`);
}

export function supabaseInsert<T = Record<string, unknown>>(
  env: SupabaseEnv,
  table: string,
  rows: Record<string, unknown> | Record<string, unknown>[],
): Promise<T[]> {
  return supabaseRequest<T[]>(env, `/${encodeURIComponent(table)}`, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(rows),
  });
}

export function supabaseUpdate<T = Record<string, unknown>>(
  env: SupabaseEnv,
  table: string,
  query: string,
  values: Record<string, unknown>,
): Promise<T[]> {
  return supabaseRequest<T[]>(env, `/${encodeURIComponent(table)}?${query}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(values),
  });
}

export function supabaseDelete<T = Record<string, unknown>>(
  env: SupabaseEnv,
  table: string,
  query: string,
): Promise<T[]> {
  return supabaseRequest<T[]>(env, `/${encodeURIComponent(table)}?${query}`, {
    method: "DELETE",
    headers: { Prefer: "return=representation" },
  });
}

export function supabaseRpc<T = unknown>(
  env: SupabaseEnv,
  functionName: string,
  args: Record<string, unknown>,
): Promise<T> {
  return supabaseRequest<T>(env, `/rpc/${encodeURIComponent(functionName)}`, {
    method: "POST",
    body: JSON.stringify(args),
  });
}


/**
 * Charge toutes les lignes par pages pour éviter les bilans incomplets
 * lorsque PostgREST limite une réponse à 1 000 enregistrements.
 */
export async function supabaseSelectAll<T = Record<string, unknown>>(
  env: SupabaseEnv,
  table: string,
  query = "select=*",
): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const page = await supabaseRequest<T[]>(
      env,
      `/${encodeURIComponent(table)}?${query}`,
      {
        headers: {
          "Range-Unit": "items",
          "Range": `${offset}-${offset + pageSize - 1}`,
        },
      },
    );
    rows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return rows;
}
