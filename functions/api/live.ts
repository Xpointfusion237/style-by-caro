import { currentAdminIdentity, Env, originAllowed } from "./admin/_auth";
import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseUpdate } from "./_supabase";

type LiveRow = { id:string; title:string; status:string; provider:string; created_at:string; started_at:string|null; ended_at:string|null };
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const clean=(value:unknown,max=160)=>typeof value==="string"?value.trim().slice(0,max):"";
const makeId=()=>crypto.randomUUID();
const validId=(value:string)=>/^[0-9a-f-]{36}$/i.test(value);
async function readBody(request:Request){try{return await request.json() as Record<string,unknown>}catch{return null}}

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service Supabase indisponible."},503);
 try{
  const actor=await currentAdminIdentity(request,env);
  const canManage=Boolean(actor&&(actor.role!=="employee"||actor.permissions?.live===true));
  if(canManage){
   const scope=actor?.role==="developer"?"":actor?.shop_id?"&shop_id=eq."+actor.shop_id:"&shop_id=is.null";
   const sessions=await supabaseSelect<LiveRow>(env,"live_sessions","select=*&order=created_at.desc"+scope+"&limit=30");
   const active=await supabaseSelect<any>(env,"live_sessions","select=id,title,status,provider,created_at,pinned_product_id&status=eq.live&provider=eq.webrtc_p2p"+scope+"&order=created_at.desc&limit=1");
   const live=active[0]||null;
   let pinned_product=null;
   if(live?.pinned_product_id){
    const products=await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock&active=eq.true&id=eq."+encodeURIComponent(live.pinned_product_id)+"&limit=1");
    const p=products[0];if(p)pinned_product={id:p.id,name:p.name,image_url:p.image_url,price:p.promo_price??p.sale_price,stock:Number(p.stock)||0};
   }
   return json({sessions,live,pinned_product});
  }
  const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,title,status,provider,created_at,pinned_product_id&status=eq.live&provider=eq.webrtc_p2p&order=created_at.desc&limit=1");
  const live=sessions[0]||null;
  let pinned_product=null;
  if(live?.pinned_product_id){
   const products=await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock&active=eq.true&id=eq."+encodeURIComponent(live.pinned_product_id)+"&limit=1");
   const p=products[0];
   if(p)pinned_product={id:p.id,name:p.name,image_url:p.image_url,price:p.promo_price??p.sale_price,stock:Number(p.stock)||0};
  }
  return json({live,pinned_product});
 }catch{return json({error:"Le service LIVE Supabase est temporairement indisponible."},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service Supabase indisponible."},503);
 if(!originAllowed(request))return json({error:"Origine de requête refusée."},403);
 const body=await readBody(request);if(!body)return json({error:"Données invalides."},400);
 const action=clean(body.action,30),actor=await currentAdminIdentity(request,env),sessionId=clean(body.id,80);
 const canManage=Boolean(actor&&(actor.role!=="employee"||actor.permissions?.live===true));
 try{
  if(["create","start","stop","pin_product","host_poll","host_signal"].includes(action)&&!canManage)return json({error:actor?"Permission LIVE requise.":"Authentification administrateur requise."},actor?403:401);
  if(action==="create"){
   const title=clean(body.title,160);if(!title)return json({error:"Le titre du direct est obligatoire."},400);
   const id=makeId();await supabaseInsert(env,"live_sessions",{id,title,status:"ready",provider:"webrtc_p2p",shop_id:actor?.role==="developer"?null:actor?.shop_id??null});
   await supabaseInsert(env,"live_participants",{id:"host-"+id,session_id:id,role:"host"});
   return json({success:true,session:{id,title,status:"ready",provider:"webrtc_p2p"}},201);
  }
  if(action==="pin_product"||action==="unpin_product"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id&id=eq."+sessionId+"&limit=1");
   const session=sessions[0];if(!session)return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   if(action==="unpin_product"){
    await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{pinned_product_id:null});
    return json({success:true,pinned_product:null});
   }
   const productId=clean(body.product_id,100);if(!productId)return json({error:"Choisis un article à épingler."},400);
   const productFilter=actor?.role==="developer"?"":"&shop_id=is.null";
   const products=await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock,shop_id&active=eq.true&id=eq."+encodeURIComponent(productId)+(actor?.role==="developer"?"":session.shop_id? "&shop_id=eq."+session.shop_id:productFilter)+"&limit=1");
   const product=products[0];if(!product)return json({error:"Article introuvable dans cette boutique."},404);
   await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{pinned_product_id:product.id});
   return json({success:true,pinned_product:{id:product.id,name:product.name,image_url:product.image_url,price:product.promo_price??product.sale_price,stock:Number(product.stock)||0}});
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
   const cutoff=new Date(Date.now()-45000).toISOString();
   const viewers=await supabaseSelect<any>(env,"live_participants","select=id&session_id=eq."+sessionId+"&role=eq.viewer&last_seen=gte."+encodeURIComponent(cutoff));
   return json({messages:messages.map(x=>({from:x.from_id,...(x.payload||{})})),viewer_count:viewers.length});
  }
  return json({error:"Action LIVE inconnue."},400);
 }catch(e){return json({error:"Opération LIVE Supabase impossible.",detail:String(e)},500)}
};
