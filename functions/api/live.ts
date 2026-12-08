import { currentAdmin, Env as AdminEnv, originAllowed } from "./admin/_auth";

interface Statement {
  bind(...values: Array<string | number | null>): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}
interface DB { prepare(sql: string): Statement }
interface Env extends AdminEnv {
  AUTH_DB: DB;
  STREAM_API_TOKEN?: string;
  STREAM_ACCOUNT_ID?: string;
}
type LiveRow = {
  id: string; title: string; status: string; provider: string;
  stream_uid: string | null; whip_url: string | null; whep_url: string | null;
  hls_url: string | null; created_at: string; started_at: string | null; ended_at: string | null;
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
});
const clean = (value: unknown, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";
const makeId = () => crypto.randomUUID();

async function ensureSchema(db: DB) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS live_sessions (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'planned',
    provider TEXT NOT NULL DEFAULT 'cloudflare_stream', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  const info = await db.prepare("PRAGMA table_info(live_sessions)").all<{ name: string }>();
  const existing = new Set(info.results.map(column => column.name));
  const columns: Array<[string, string]> = [
    ["stream_uid", "TEXT"], ["whip_url", "TEXT"], ["whep_url", "TEXT"],
    ["hls_url", "TEXT"], ["started_at", "TEXT"], ["ended_at", "TEXT"]
  ];
  for (const [name, type] of columns) {
    if (!existing.has(name)) await db.prepare(`ALTER TABLE live_sessions ADD COLUMN ${name} ${type}`).run();
  }
}

async function readBody(request: Request) {
  try { return await request.json() as Record<string, unknown>; } catch { return null; }
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const admin = await currentAdmin(request, env);
    if (admin) {
      await ensureSchema(env.AUTH_DB);
      const rows = await env.AUTH_DB.prepare("SELECT id,title,status,provider,stream_uid,whip_url,whep_url,hls_url,created_at,started_at,ended_at FROM live_sessions ORDER BY created_at DESC LIMIT 30").all<LiveRow>();
      return json({ sessions: rows.results });
    }
    try {
      const row = await env.AUTH_DB.prepare("SELECT id,title,status,provider,stream_uid,whep_url,hls_url,created_at,started_at FROM live_sessions WHERE status='live' ORDER BY started_at DESC LIMIT 1").first<Omit<LiveRow, "whip_url" | "ended_at">>();
      return json({ live: row || null });
    } catch { return json({ live: null }); }
  } catch {
    return json({ error: "Le service LIVE est temporairement indisponible." }, 500);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  const admin = await currentAdmin(request, env);
  if (!admin) return json({ error: "Authentification administrateur requise." }, 401);
  const body = await readBody(request);
  if (!body) return json({ error: "Données invalides." }, 400);
  const action = clean(body.action, 30);
  try {
    await ensureSchema(env.AUTH_DB);
    if (action === "create") {
      const title = clean(body.title, 160);
      if (!title) return json({ error: "Le titre du direct est obligatoire." }, 400);
      if (!env.STREAM_API_TOKEN || !env.STREAM_ACCOUNT_ID) {
        return json({ error: "Configuration incomplète : activez Cloudflare Stream et ajoutez STREAM_API_TOKEN et STREAM_ACCOUNT_ID dans les secrets Cloudflare du projet." }, 503);
      }
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.STREAM_ACCOUNT_ID)}/stream/live_inputs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.STREAM_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          meta: { name: title, application: "Style By Caro" },
          preferLowLatency: true,
          recording: { mode: "off" }
        })
      });
      const result = await response.json() as {
        success?: boolean; errors?: Array<{ message?: string }>;
        result?: { uid?: string; webRTC?: { url?: string }; webRTCPlayback?: { url?: string }; playback?: { hls?: string } };
      };
      if (!response.ok || !result.success || !result.result?.uid || !result.result.webRTC?.url || !result.result.webRTCPlayback?.url) {
        const message = result.errors?.map(error => error.message).filter(Boolean).join(" ") || "";
        if (response.status === 403 || /not enabled|subscription|billing/i.test(message)) {
          return json({ error: "Cloudflare Stream n'est pas activé ou autorisé sur ce compte. Activez une souscription Stream, puis réessayez." }, 503);
        }
        return json({ error: "Cloudflare n'a pas pu créer la session LIVE. Vérifiez le jeton Stream et les autorisations Stream Write." }, 502);
      }
      const stream = result.result;
      const id = makeId();
      await env.AUTH_DB.prepare("INSERT INTO live_sessions(id,title,status,provider,stream_uid,whip_url,whep_url,hls_url) VALUES(?,?,'ready','cloudflare_stream',?,?,?,?)")
        .bind(id, title, stream.uid!, stream.webRTC!.url!, stream.webRTCPlayback!.url!, stream.playback?.hls || null).run();
      return json({ success: true, session: { id, title, status: "ready", stream_uid: stream.uid, whip_url: stream.webRTC.url, whep_url: stream.webRTCPlayback.url, hls_url: stream.playback?.hls || null } }, 201);
    }
    if (action === "start" || action === "stop") {
      const id = clean(body.id, 80);
      if (!id) return json({ error: "Session invalide." }, 400);
      const session = await env.AUTH_DB.prepare("SELECT id,status,whip_url,stream_uid FROM live_sessions WHERE id=?").bind(id).first<{ id: string; status: string; whip_url: string | null; stream_uid: string | null }>();
      if (!session) return json({ error: "Session introuvable." }, 404);
      if (action === "start") {
        if (!session.whip_url) return json({ error: "Cette session ne possède pas de point de diffusion." }, 409);
        await env.AUTH_DB.prepare("UPDATE live_sessions SET status='live',started_at=CURRENT_TIMESTAMP,ended_at=NULL WHERE id=?").bind(id).run();
      } else {
        if (env.STREAM_API_TOKEN && env.STREAM_ACCOUNT_ID && session.stream_uid) {
          const disablePath = "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(env.STREAM_ACCOUNT_ID) + "/stream/live_inputs/" + encodeURIComponent(session.stream_uid) + "/disable";
          const disabled = await fetch(disablePath, { method: "POST", headers: { Authorization: "Bearer " + env.STREAM_API_TOKEN } });
          if (!disabled.ok) return json({ error: "Cloudflare n\u0027a pas confirmé l\u0027arrêt du flux. Réessayez." }, 502);
        }
        await env.AUTH_DB.prepare("UPDATE live_sessions SET status='ended',ended_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
      }
      return json({ success: true, status: action === "start" ? "live" : "ended" });
    }
    return json({ error: "Action LIVE inconnue." }, 400);
  } catch {
    return json({ error: "Opération LIVE impossible. Réessayez." }, 500);
  }
};
