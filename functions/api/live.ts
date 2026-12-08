import { currentAdmin, Env as AdminEnv, originAllowed } from "./admin/_auth";
import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseUpdate, SupabaseEnv } from "./_supabase";

interface Statement {
  bind(...values: Array<string | number | null>): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}
interface DB { prepare(sql: string): Statement }
interface Env extends AdminEnv, SupabaseEnv { AUTH_DB: DB }
type LiveRow = { id:string; title:string; status:string; provider:string; created_at:string; started_at:string|null; ended_at:string|null };
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const clean=(value:unknown,max=160)=>typeof value==="string"?value.trim().slice(0,max):"";
const makeId=()=>crypto.randomUUID();
const validId=(value:string)=>/^[0-9a-f-]{36}$/i.test(value);

async function ensureSchema(db:DB){
 await db.prepare(`CREATE TABLE IF NOT EXISTS live_sessions (
  id TEXT PRIMARY KEY,title TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'planned',
  provider TEXT NOT NULL DEFAULT 'webrtc_p2p',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at TEXT,ended_at TEXT
 )`).run();
 await db.prepare(`CREATE TABLE IF NOT EXISTS live_participants (
  id TEXT PRIMARY KEY,session_id TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('host','viewer')),
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(session_id) REFERENCES live_sessions(id) ON DELETE CASCADE
 )`).run();
 await db.prepare(`CREATE TABLE IF NOT EXISTS live_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,session_id TEXT NOT NULL,from_id TEXT NOT NULL,to_id TEXT NOT NULL,
  payload TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
 )`).run();
 await db.prepare("CREATE INDEX IF NOT EXISTS idx_live_signals_recipient ON live_signals(session_id,to_id,id)").run();
 await db.prepare("CREATE INDEX IF NOT EXISTS idx_live_participants_session ON live_participants(session_id,last_seen)").run();
 const columns=await db.prepare("PRAGMA table_info(live_sessions)").all<{name:string}>();
 const existing=new Set(columns.results.map(column=>column.name));
 if(!existing.has("started_at"))await db.prepare("ALTER TABLE live_sessions ADD COLUMN started_at TEXT").run();
 if(!existing.has("ended_at"))await db.prepare("ALTER TABLE live_sessions ADD COLUMN ended_at TEXT").run();
 await db.prepare("UPDATE live_sessions SET status='ended',ended_at=CURRENT_TIMESTAMP WHERE provider!='webrtc_p2p' AND status='live'").run();
}
async function readBody(request:Request){try{return await request.json() as Record<string,unknown>}catch{return null}}

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(supabaseConfigured(env)){
  try{
   const admin=await currentAdmin(request,env);
   if(admin){const sessions=await supabaseSelect<LiveRow>(env,"live_sessions","select=*&order=created_at.desc&limit=30");return json({sessions});}
   const sessions=await supabaseSelect<LiveRow>(env,"live_sessions","select=id,title,status,provider,created_at&status=eq.live&provider=eq.webrtc_p2p&order=created_at.desc&limit=1");
   return json({live:sessions[0]||null});
  }catch{return json({error:"Le service LIVE Supabase est temporairement indisponible."},500)}
 }

 try{
  const admin=await currentAdmin(request,env);
  if(admin){
   await ensureSchema(env.AUTH_DB);
   const rows=await env.AUTH_DB.prepare("SELECT id,title,status,provider,created_at,started_at,ended_at FROM live_sessions ORDER BY created_at DESC LIMIT 30").all<LiveRow>();
   return json({sessions:rows.results});
  }
  const row=await env.AUTH_DB.prepare("SELECT id,title,status,provider,created_at FROM live_sessions WHERE status='live' AND provider='webrtc_p2p' ORDER BY created_at DESC LIMIT 1").first<LiveRow>();
  return json({live:row||null});
 }catch{return json({error:"Le service LIVE est temporairement indisponible."},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(supabaseConfigured(env)){
  if(!originAllowed(request))return json({error:"Origine de requête refusée."},403);
  const body=await readBody(request);if(!body)return json({error:"Données invalides."},400);
  const action=clean(body.action,30),admin=await currentAdmin(request,env);
  const sessionId=clean(body.id,80);
  try{
   if(["create","start","stop","host_poll","host_signal"].includes(action)&&!admin)return json({error:"Authentification administrateur requise."},401);
   if(action==="create"){
    const title=clean(body.title,160);if(!title)return json({error:"Le titre du direct est obligatoire."},400);
    const id=makeId();await supabaseInsert(env,"live_sessions",{id,title,status:"ready",provider:"webrtc_p2p"});
    await supabaseInsert(env,"live_participants",{id:"host-"+id,session_id:id,role:"host"});
    return json({success:true,session:{id,title,status:"ready",provider:"webrtc_p2p"}},201);
   }
   if(action==="start"||action==="stop"){
    if(!validId(sessionId))return json({error:"Session invalide."},400);
    const rows=await supabaseSelect<any>(env,"live_sessions","select=id,status&id=eq."+sessionId+"&limit=1");
    const session=rows[0];if(!session)return json({error:"Session introuvable."},404);
    if(action==="start"){
     if(!["ready","live"].includes(session.status))return json({error:"Cette session ne peut pas démarrer."},409);
     await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{status:"live",started_at:new Date().toISOString(),ended_at:null});
    }else{
     await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{status:"ended",ended_at:new Date().toISOString()});
     await supabaseDelete(env,"live_participants","session_id=eq."+sessionId);
     await supabaseDelete(env,"live_signals","session_id=eq."+sessionId);
    }
    return json({success:true,status:action==="start"?"live":"ended"});
   }
   if(action==="join"){
    if(!validId(sessionId))return json({error:"Session invalide."},400);
    const sessions=await supabaseSelect<any>(env,"live_sessions","select=id&id=eq."+sessionId+"&status=eq.live&limit=1");
    if(!sessions.length)return json({error:"Aucun direct disponible."},404);
    const cutoff=new Date(Date.now()-45000).toISOString();
    const active=await supabaseSelect<any>(env,"live_participants","select=id&session_id=eq."+sessionId+"&role=eq.viewer&last_seen=gte."+encodeURIComponent(cutoff));
    if(active.length>=4)return json({error:"Le direct de test accepte actuellement 4 spectateurs simultanés au maximum."},429);
    const viewerId=makeId();await supabaseInsert(env,"live_participants",{id:viewerId,session_id:sessionId,role:"viewer"});
    return json({success:true,viewer_id:viewerId});
   }
   if(["viewer_signal","viewer_poll","leave"].includes(action)){
    const viewerId=clean(body.viewer_id,80);
    if(!validId(sessionId)||!validId(viewerId))return json({error:"Participant invalide."},400);
    const participant=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+viewerId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
    if(!participant.length)return json({error:"Connexion spectateur expirée."},404);
    if(action==="leave"){
     await supabaseDelete(env,"live_participants","id=eq."+viewerId);
     await supabaseDelete(env,"live_signals","session_id=eq."+sessionId+"&or=(from_id.eq."+viewerId+",to_id.eq."+viewerId+")");
     return json({success:true});
    }
    await supabaseUpdate(env,"live_participants","id=eq."+viewerId,{last_seen:new Date().toISOString()});
    if(action==="viewer_signal"){
     const payload=body.payload as Record<string,unknown>|undefined,serialized=JSON.stringify(payload||{});
     if(serialized.length>12000||!payload||!["offer","candidate"].includes(clean(payload.type,20)))return json({error:"Signal WebRTC invalide."},400);
     await supabaseInsert(env,"live_signals",{session_id:sessionId,from_id:viewerId,to_id:"host-"+sessionId,payload});
     return json({success:true});
    }
    const messages=await supabaseSelect<any>(env,"live_signals","select=id,payload&id=gt.0&session_id=eq."+sessionId+"&to_id=eq."+viewerId+"&order=id.asc&limit=30");
    if(messages.length)await supabaseDelete(env,"live_signals","id=in.("+messages.map(x=>x.id).join(",")+")");
    return json({messages:messages.map(x=>x.payload).filter(Boolean)});
   }
   if(action==="host_signal"||action==="host_poll"){
    if(!validId(sessionId))return json({error:"Session invalide."},400);
    const hostId="host-"+sessionId;
    if(action==="host_signal"){
     const to=clean(body.to,80),payload=body.payload as Record<string,unknown>|undefined,serialized=JSON.stringify(payload||{});
     const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+to+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
     if(!participants.length||serialized.length>12000||!payload||!["answer","candidate"].includes(clean(payload.type,20)))return json({error:"Signal WebRTC invalide."},400);
     await supabaseInsert(env,"live_signals",{session_id:sessionId,from_id:hostId,to_id:to,payload});
     return json({success:true});
    }
    const messages=await supabaseSelect<any>(env,"live_signals","select=id,from_id,payload&session_id=eq."+sessionId+"&to_id=eq."+hostId+"&order=id.asc&limit=50");
    if(messages.length)await supabaseDelete(env,"live_signals","id=in.("+messages.map(x=>x.id).join(",")+")");
    await supabaseUpdate(env,"live_participants","id=eq."+hostId,{last_seen:new Date().toISOString()});
    return json({messages:messages.map(x=>({from:x.from_id,...(x.payload||{})}))});
   }
   return json({error:"Action LIVE inconnue."},400);
  }catch(e){return json({error:"Opération LIVE Supabase impossible.",detail:String(e)},500)}
 }

 if(!originAllowed(request))return json({error:"Origine de requête refusée."},403);
 const body=await readBody(request);
 if(!body)return json({error:"Données invalides."},400);
 const action=clean(body.action,30);
 const admin=await currentAdmin(request,env);
 try{
  if(action==="create"||action==="start"||action==="stop"||action==="host_poll"||action==="host_signal"){
   if(!admin)return json({error:"Authentification administrateur requise."},401);
   await ensureSchema(env.AUTH_DB);
  }
  if(action==="create"){
   const title=clean(body.title,160);
   if(!title)return json({error:"Le titre du direct est obligatoire."},400);
   const id=makeId();
   await env.AUTH_DB.prepare("INSERT INTO live_sessions(id,title,status,provider) VALUES(?,?,'ready','webrtc_p2p')").bind(id,title).run();
   await env.AUTH_DB.prepare("INSERT INTO live_participants(id,session_id,role) VALUES('host',?,'host')").bind(id).run();
   return json({success:true,session:{id,title,status:"ready",provider:"webrtc_p2p"}},201);
  }
  if(action==="start"||action==="stop"){
   const id=clean(body.id,80);
   if(!validId(id))return json({error:"Session invalide."},400);
   const session=await env.AUTH_DB.prepare("SELECT id,status FROM live_sessions WHERE id=?").bind(id).first<{id:string;status:string}>();
   if(!session)return json({error:"Session introuvable."},404);
   if(action==="start"){
    if(session.status!=="ready"&&session.status!=="live")return json({error:"Cette session ne peut pas démarrer."},409);
    await env.AUTH_DB.prepare("UPDATE live_sessions SET status='live',started_at=CURRENT_TIMESTAMP,ended_at=NULL WHERE id=?").bind(id).run();
   }else{
    await env.AUTH_DB.prepare("UPDATE live_sessions SET status='ended',ended_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
    await env.AUTH_DB.prepare("DELETE FROM live_participants WHERE session_id=?").bind(id).run();
    await env.AUTH_DB.prepare("DELETE FROM live_signals WHERE session_id=?").bind(id).run();
   }
   return json({success:true,status:action==="start"?"live":"ended"});
  }
  if(action==="join"){
   const id=clean(body.id,80);
   if(!validId(id))return json({error:"Session invalide."},400);
   const session=await env.AUTH_DB.prepare("SELECT id FROM live_sessions WHERE id=? AND status='live'").bind(id).first<{id:string}>();
   if(!session)return json({error:"Aucun direct disponible."},404);
   const active=await env.AUTH_DB.prepare("SELECT COUNT(*) AS total FROM live_participants WHERE session_id=? AND role='viewer' AND last_seen>=datetime('now','-45 seconds')").bind(id).first<{total:number}>();
   if((active?.total||0)>=4)return json({error:"Le direct de test accepte actuellement 4 spectateurs simultanés au maximum."},429);
   const viewerId=makeId();
   await env.AUTH_DB.prepare("INSERT INTO live_participants(id,session_id,role) VALUES(?,?,'viewer')").bind(viewerId,id).run();
   return json({success:true,viewer_id:viewerId});
  }
  if(action==="viewer_signal"||action==="viewer_poll"||action==="leave"){
   const id=clean(body.id,80),viewerId=clean(body.viewer_id,80);
   if(!validId(id)||!validId(viewerId))return json({error:"Participant invalide."},400);
   const participant=await env.AUTH_DB.prepare("SELECT id FROM live_participants WHERE id=? AND session_id=? AND role='viewer'").bind(viewerId,id).first<{id:string}>();
   if(!participant)return json({error:"Connexion spectateur expirée."},404);
   if(action==="leave"){
    await env.AUTH_DB.prepare("DELETE FROM live_participants WHERE id=?").bind(viewerId).run();
    await env.AUTH_DB.prepare("DELETE FROM live_signals WHERE session_id=? AND (from_id=? OR to_id=?)").bind(id,viewerId,viewerId).run();
    return json({success:true});
   }
   await env.AUTH_DB.prepare("UPDATE live_participants SET last_seen=CURRENT_TIMESTAMP WHERE id=? AND last_seen < datetime('now','-10 seconds')").bind(viewerId).run();
   if(action==="viewer_signal"){
    const payload=body.payload as Record<string,unknown>|undefined;
    const serialized=JSON.stringify(payload||{});
    if(serialized.length>12000||!payload||!["offer","candidate"].includes(clean(payload.type,20)))return json({error:"Signal WebRTC invalide."},400);
    await env.AUTH_DB.prepare("INSERT INTO live_signals(session_id,from_id,to_id,payload) VALUES(?,?, 'host', ?)").bind(id,viewerId,serialized).run();
    return json({success:true});
   }
   const rows=await env.AUTH_DB.prepare("SELECT id,payload FROM live_signals WHERE session_id=? AND to_id=? ORDER BY id LIMIT 30").bind(id,viewerId).all<{id:number;payload:string}>();
   if(rows.results.length)await env.AUTH_DB.prepare("DELETE FROM live_signals WHERE id IN ("+rows.results.map(()=>"?").join(",")+")").bind(...rows.results.map(x=>x.id)).run();
   return json({messages:rows.results.map(x=>{try{return JSON.parse(x.payload)}catch{return null}}).filter(Boolean)});
  }
  if(action==="host_signal"||action==="host_poll"){
   const id=clean(body.id,80);
   if(!validId(id))return json({error:"Session invalide."},400);
   if(action==="host_signal"){
    const to=clean(body.to,80),payload=body.payload as Record<string,unknown>|undefined;
    const participant=await env.AUTH_DB.prepare("SELECT id FROM live_participants WHERE id=? AND session_id=? AND role='viewer'").bind(to,id).first<{id:string}>();
    const serialized=JSON.stringify(payload||{});
    if(!participant||serialized.length>12000||!payload||!["answer","candidate"].includes(clean(payload.type,20)))return json({error:"Signal WebRTC invalide."},400);
    await env.AUTH_DB.prepare("INSERT INTO live_signals(session_id,from_id,to_id,payload) VALUES(?,'host',?,?)").bind(id,to,serialized).run();
    return json({success:true});
   }
   const rows=await env.AUTH_DB.prepare("SELECT id,from_id,payload FROM live_signals WHERE session_id=? AND to_id='host' ORDER BY id LIMIT 50").bind(id).all<{id:number;from_id:string;payload:string}>();
   if(rows.results.length)await env.AUTH_DB.prepare("DELETE FROM live_signals WHERE id IN ("+rows.results.map(()=>"?").join(",")+")").bind(...rows.results.map(x=>x.id)).run();
   await env.AUTH_DB.prepare("UPDATE live_participants SET last_seen=CURRENT_TIMESTAMP WHERE id='host' AND session_id=? AND last_seen < datetime('now','-10 seconds')").bind(id).run();
   return json({messages:rows.results.map(x=>{try{return {from:x.from_id,...JSON.parse(x.payload)}}catch{return null}}).filter(Boolean)});
  }
  return json({error:"Action LIVE inconnue."},400);
 }catch{return json({error:"Opération LIVE impossible. Réessayez."},500)}
};
