import { currentAdminIdentity, Env, originAllowed } from "./admin/_auth";
import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseUpdate, supabaseRpc } from "./_supabase";
import { currentCustomer } from "./_customer";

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
    const p=products[0];if(p){const photos=await supabaseSelect<any>(env,"product_images","select=image_url,is_primary,sort_order&product_id=eq."+encodeURIComponent(p.id)+"&order=is_primary.desc,sort_order.asc");const images=photos.map((photo:any)=>photo.image_url).filter(Boolean);pinned_product={id:p.id,name:p.name,image_url:images[0]||p.image_url,images:images.length?images:(p.image_url?[p.image_url]:[]),price:p.promo_price??p.sale_price,stock:Number(p.stock)||0};}
   }
   if(live){const activeOffers=await supabaseSelect<any>(env,"live_offers","select=id,live_price,quantity_limit,ends_at,product_id&session_id=eq."+encodeURIComponent(live.id)+"&status=eq.active&starts_at=lte."+encodeURIComponent(new Date().toISOString())+"&ends_at=gt."+encodeURIComponent(new Date().toISOString())+"&order=created_at.desc&limit=5");
   if(pinned_product){const offer=activeOffers.find((item:any)=>item.product_id===pinned_product.id);if(offer){const reservations=await supabaseSelect<any>(env,"live_offer_reservations","select=quantity&offer_id=eq."+offer.id+"&status=eq.reserved&expires_at=gt."+encodeURIComponent(new Date().toISOString()));const reserved=reservations.reduce((sum:number,row:any)=>sum+Number(row.quantity||0),0);pinned_product.live_offer={id:offer.id,price:Number(offer.live_price),remaining:Math.max(0,Number(offer.quantity_limit)-reserved),ends_at:offer.ends_at};}}}
   return json({sessions,live,pinned_product});
  }
  const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,title,status,provider,created_at,pinned_product_id&status=eq.live&provider=eq.webrtc_p2p&order=created_at.desc&limit=1");
  const live=sessions[0]||null;
  let pinned_product=null;
  if(live?.pinned_product_id){
   const products=await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock&active=eq.true&id=eq."+encodeURIComponent(live.pinned_product_id)+"&limit=1");
   const p=products[0];
   if(p){const photos=await supabaseSelect<any>(env,"product_images","select=image_url,is_primary,sort_order&product_id=eq."+encodeURIComponent(p.id)+"&order=is_primary.desc,sort_order.asc");const images=photos.map((photo:any)=>photo.image_url).filter(Boolean);pinned_product={id:p.id,name:p.name,image_url:images[0]||p.image_url,images:images.length?images:(p.image_url?[p.image_url]:[]),price:p.promo_price??p.sale_price,stock:Number(p.stock)||0};}
  }
  if(live){const activeOffers=await supabaseSelect<any>(env,"live_offers","select=id,live_price,quantity_limit,ends_at,product_id&session_id=eq."+encodeURIComponent(live.id)+"&status=eq.active&starts_at=lte."+encodeURIComponent(new Date().toISOString())+"&ends_at=gt."+encodeURIComponent(new Date().toISOString())+"&order=created_at.desc&limit=5");
   if(pinned_product){const offer=activeOffers.find((item:any)=>item.product_id===pinned_product.id);if(offer){const reservations=await supabaseSelect<any>(env,"live_offer_reservations","select=quantity&offer_id=eq."+offer.id+"&status=eq.reserved&expires_at=gt."+encodeURIComponent(new Date().toISOString()));const reserved=reservations.reduce((sum:number,row:any)=>sum+Number(row.quantity||0),0);pinned_product.live_offer={id:offer.id,price:Number(offer.live_price),remaining:Math.max(0,Number(offer.quantity_limit)-reserved),ends_at:offer.ends_at};}}}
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
  if(["create","start","stop","pin_product","unpin_product","product_list","queue_list","queue_add","queue_remove","queue_next","offer_list","offer_create","offer_end","poll_create","poll_close","live_metrics","host_poll","host_signal","auction_start","auction_end","auction_cancel"].includes(action)&&!canManage)return json({error:actor?"Permission LIVE requise.":"Authentification administrateur requise."},actor?403:401);
  if(action==="create"){
   const title=clean(body.title,160);if(!title)return json({error:"Le titre du direct est obligatoire."},400);
   const id=makeId();await supabaseInsert(env,"live_sessions",{id,title,status:"ready",provider:"webrtc_p2p",shop_id:actor?.role==="developer"?null:actor?.shop_id??null});
   await supabaseInsert(env,"live_participants",{id:"host-"+id,session_id:id,role:"host"});
   return json({success:true,session:{id,title,status:"ready",provider:"webrtc_p2p"}},201);
  }
  if(action==="product_list"){
   if(!canManage)return json({error:"Permission LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&limit=1");
   const session=sessions[0];if(!session)return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const scope=actor?.role==="developer"?"":session.shop_id?"&shop_id=eq."+session.shop_id:"&shop_id=is.null";
   const products=await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock&active=eq.true"+scope+"&order=name.asc&limit=200");
   const enriched=await Promise.all(products.map(async(p:any)=>{const photos=await supabaseSelect<any>(env,"product_images","select=image_url,is_primary,sort_order&product_id=eq."+encodeURIComponent(p.id)+"&order=is_primary.desc,sort_order.asc");const images=photos.map((photo:any)=>photo.image_url).filter(Boolean);return {id:p.id,name:p.name,image_url:images[0]||p.image_url||"",images,price:p.promo_price??p.sale_price,stock:Number(p.stock)||0};}));
   const current=await supabaseSelect<any>(env,"live_sessions","select=pinned_product_id&id=eq."+sessionId+"&limit=1");
   return json({products:enriched,pinned_product_id:current[0]?.pinned_product_id||null});
  }
  if(action==="live_metrics"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const session=(await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&limit=1"))[0];
   if(!session)return json({error:"Session introuvable."},404);
   if(!canManage)return json({error:actor?"Permission LIVE requise.":"Authentification administrateur requise."},actor?403:401);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const orders=await supabaseSelect<any>(env,"orders","select=id,total,status,payment_status,created_at&source_live_session_id=eq."+sessionId+"&order=created_at.desc&limit=500");
   const orderIds=orders.map((order:any)=>String(order.id)).filter((value:string)=>/^[0-9a-f-]{36}$/i.test(value));
   const orderItems=orderIds.length?await supabaseSelect<any>(env,"order_items","select=order_id,product_name,quantity,line_total&order_id=in.("+orderIds.join(",")+")"): [];
   const paid=orders.filter((order:any)=>order.payment_status==="paid");
   const sum=(rows:any[],field:string)=>rows.reduce((total:number,row:any)=>total+Number(row[field]||0),0);
   const top=new Map<string,{name:string;quantity:number;revenue:number}>();
   orderItems.forEach((item:any)=>{const row=top.get(item.product_name)||{name:item.product_name,quantity:0,revenue:0};row.quantity+=Number(item.quantity)||0;row.revenue+=Number(item.line_total)||0;top.set(item.product_name,row);});
   return json({metrics:{orders:orders.length,paid_orders:paid.length,unpaid_orders:orders.length-paid.length,paid_revenue:sum(paid,"total"),ordered_revenue:sum(orders,"total"),units:sum(orderItems,"quantity"),top_products:Array.from(top.values()).sort((a,b)=>b.quantity-a.quantity).slice(0,5)}});
  }
  if(["poll_current","poll_vote","poll_create","poll_close"].includes(action)){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const session=(await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id&id=eq."+sessionId+"&limit=1"))[0];
   if(!session)return json({error:"Session introuvable."},404);
   if(action==="poll_vote"&&session.status!=="live")return json({error:"Le direct est terminé."},409);
   if(action==="poll_current"&&session.status!=="live")await supabaseUpdate(env,"live_polls","session_id=eq."+sessionId+"&status=eq.open",{status:"closed"});
   if(action==="poll_create"||action==="poll_close"){
    if(!canManage)return json({error:actor?"Permission LIVE requise.":"Authentification administrateur requise."},actor?403:401);
    if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   }
   if(action==="poll_create"){
    if(session.status!=="live")return json({error:"Démarre le direct avant de lancer un sondage."},409);
    const question=clean(body.question,240),options=Array.isArray(body.options)?body.options.map((value:unknown)=>clean(value,80)).filter(Boolean):[],duration=Number(body.duration_minutes||3);
    if(question.length<3||options.length<2||options.length>4||new Set(options.map((value:string)=>value.toLocaleLowerCase())).size!==options.length||!Number.isInteger(duration)||duration<1||duration>30)return json({error:"Un sondage exige une question, 2 à 4 réponses différentes et une durée de 1 à 30 minutes."},400);
    await supabaseUpdate(env,"live_polls","session_id=eq."+sessionId+"&status=eq.open",{status:"closed"});
    const now=new Date(),endsAt=new Date(now.getTime()+duration*60000).toISOString();
    const poll=(await supabaseInsert<any>(env,"live_polls",{id:makeId(),session_id:sessionId,question,options,ends_at:endsAt,status:"open"}))[0];
    return json({success:true,poll:{...poll,counts:options.map(()=>0),total:0,my_vote:null}},201);
   }
   if(action==="poll_close"){
    const pollId=clean(body.poll_id,80);if(!validId(pollId))return json({error:"Sondage invalide."},400);
    await supabaseUpdate(env,"live_polls","id=eq."+pollId+"&session_id=eq."+sessionId+"&status=eq.open",{status:"closed"});
   }
   const polls=await supabaseSelect<any>(env,"live_polls","select=id,question,options,status,created_at,ends_at&session_id=eq."+sessionId+"&order=created_at.desc&limit=1");
   const poll=polls[0];if(!poll)return json({poll:null});
   if(poll.status==="open"&&new Date(poll.ends_at).getTime()<=Date.now()){await supabaseUpdate(env,"live_polls","id=eq."+poll.id+"&status=eq.open",{status:"closed"});poll.status="closed";}
   if(action==="poll_vote"){
    const viewerId=clean(body.viewer_id,80),optionIndex=Number(body.option_index);
    if(!validId(viewerId))return json({error:"Identité spectateur invalide."},400);
    const participant=(await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+viewerId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1"))[0];
    if(!participant)return json({error:"Connexion spectateur expirée."},403);
    if(poll.id!==clean(body.poll_id,80)||poll.status!=="open"||new Date(poll.ends_at).getTime()<=Date.now())return json({error:"Ce sondage est terminé."},409);
    if(!Number.isInteger(optionIndex)||optionIndex<0||optionIndex>=poll.options.length)return json({error:"Réponse invalide."},400);
    try{await supabaseInsert(env,"live_poll_votes",{id:makeId(),poll_id:poll.id,viewer_id:viewerId,option_index:optionIndex});}
    catch{return json({error:"Tu as déjà voté à ce sondage."},409);}
   }
   const votes=await supabaseSelect<any>(env,"live_poll_votes","select=option_index,viewer_id&poll_id=eq."+poll.id);
   const counts=(poll.options as string[]).map((_:string,index:number)=>votes.filter((vote:any)=>Number(vote.option_index)===index).length);
   const viewerId=clean(body.viewer_id,80),mine=votes.find((vote:any)=>vote.viewer_id===viewerId);
   return json({poll:{...poll,counts,total:votes.length,my_vote:mine?Number(mine.option_index):null}});
  }
  if(["offer_list","offer_create","offer_end"].includes(action)){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id,pinned_product_id&id=eq."+sessionId+"&limit=1");
   const session=sessions[0];if(!session)return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   if(action==="offer_list"){
    const offers=await supabaseSelect<any>(env,"live_offers","select=id,product_id,live_price,quantity_limit,starts_at,ends_at,status,created_at&session_id=eq."+sessionId+"&order=created_at.desc&limit=20");
    const enriched=await Promise.all(offers.map(async(offer:any)=>{const product=(await supabaseSelect<any>(env,"products","select=name&id=eq."+encodeURIComponent(offer.product_id)+"&limit=1"))[0];const reservations=await supabaseSelect<any>(env,"live_offer_reservations","select=quantity&offer_id=eq."+offer.id+"&status=eq.reserved&expires_at=gt."+encodeURIComponent(new Date().toISOString()));const reserved=reservations.reduce((sum:number,row:any)=>sum+Number(row.quantity||0),0);return {...offer,product_name:product?.name||"Article",remaining:Math.max(0,Number(offer.quantity_limit)-reserved)};}));
    return json({offers:enriched});
   }
   if(action==="offer_create"){
    const productId=clean(body.product_id,100),price=Number(body.live_price),quantity=Number(body.quantity_limit),duration=Number(body.duration_minutes);
    if(!productId||!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(quantity)||quantity<1||quantity>1000||!Number.isInteger(duration)||duration<1||duration>1440)return json({error:"Renseigne un article, un prix, un quota et une durée valides (1 à 1 440 minutes)."},400);
    if(session.status!=="live")return json({error:"Démarre le direct avant de lancer une offre flash."},409);
    const scope=session.shop_id?"&shop_id=eq."+session.shop_id:"&shop_id=is.null";
    const product=(await supabaseSelect<any>(env,"products","select=id,name,stock,sale_price,promo_price,active&id=eq."+encodeURIComponent(productId)+scope+"&limit=1"))[0];
    if(!product||product.active!==true)return json({error:"Article actif introuvable dans cette boutique."},404);
    const regularPrice=Number(product.promo_price??product.sale_price);
    if(price>=regularPrice)return json({error:"Le prix Live doit être inférieur au prix actuel du catalogue."},400);
    if(quantity>Math.floor(Number(product.stock)||0))return json({error:"Le quota ne peut pas dépasser le stock disponible."},409);
    const nowIso=new Date().toISOString();await supabaseUpdate(env,"live_offers","session_id=eq."+sessionId+"&product_id=eq."+encodeURIComponent(productId)+"&status=eq.active&ends_at=lte."+encodeURIComponent(nowIso),{status:"ended"});
    const existing=await supabaseSelect<any>(env,"live_offers","select=id&session_id=eq."+sessionId+"&product_id=eq."+encodeURIComponent(productId)+"&status=eq.active&ends_at=gt."+encodeURIComponent(nowIso)+"&limit=1");
    if(existing.length)return json({error:"Une offre active existe déjà pour cet article."},409);
    const now=new Date(),endsAt=new Date(now.getTime()+duration*60000).toISOString();
    const offer=(await supabaseInsert<any>(env,"live_offers",{id:makeId(),session_id:sessionId,product_id:productId,shop_id:session.shop_id,live_price:price,quantity_limit:quantity,starts_at:now.toISOString(),ends_at:endsAt,status:"active"}))[0];
    return json({success:true,offer:{...offer,product_name:product.name,remaining:quantity}},201);
   }
   const offerId=clean(body.offer_id,80);
   if(!validId(offerId))return json({error:"Offre invalide."},400);
   await supabaseUpdate(env,"live_offers","id=eq."+offerId+"&session_id=eq."+sessionId+"&status=eq.active",{status:"ended"});
   return json({success:true});
  }
  if(["queue_list","queue_add","queue_remove","queue_next"].includes(action)){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id,pinned_product_id&id=eq."+sessionId+"&limit=1");
   const session=sessions[0];if(!session)return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   if(action==="queue_list"){
    const rows=await supabaseSelect<any>(env,"live_product_queue","select=id,product_id,position,status,created_at&session_id=eq."+sessionId+"&order=position.asc");
    const products=await Promise.all(rows.map(async(row:any)=>{
     const product=(await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock,active&id=eq."+encodeURIComponent(row.product_id)+"&limit=1"))[0];
     if(!product)return null;
     const photos=await supabaseSelect<any>(env,"product_images","select=image_url,is_primary,sort_order&product_id=eq."+encodeURIComponent(product.id)+"&order=is_primary.desc,sort_order.asc");
     const images=photos.map((photo:any)=>photo.image_url).filter(Boolean);
     return {id:row.id,product_id:product.id,position:row.position,status:row.status,name:product.name,image_url:images[0]||product.image_url||"",price:Number(product.promo_price??product.sale_price??0),stock:Number(product.stock)||0,active:product.active===true};
    }));
    return json({queue:products.filter(Boolean),pinned_product_id:session.pinned_product_id||null});
   }
   if(action==="queue_add"){
    const productId=clean(body.product_id,100);if(!productId)return json({error:"Choisis un article à ajouter à la file."},400);
    const scope=actor?.role==="developer"?"":session.shop_id?"&shop_id=eq."+session.shop_id:"&shop_id=is.null";
    const product=(await supabaseSelect<any>(env,"products","select=id,stock,active&id=eq."+encodeURIComponent(productId)+scope+"&limit=1"))[0];
    if(!product||product.active!==true)return json({error:"Article actif introuvable dans cette boutique."},404);
    if(Number(product.stock)<=0)return json({error:"Cet article est en rupture de stock."},409);
    const existing=(await supabaseSelect<any>(env,"live_product_queue","select=id&session_id=eq."+sessionId+"&product_id=eq."+encodeURIComponent(productId)+"&limit=1"))[0];
    if(existing)return json({error:"Cet article est déjà dans la file de présentation."},409);
    const last=(await supabaseSelect<any>(env,"live_product_queue","select=position&session_id=eq."+sessionId+"&order=position.desc&limit=1"))[0];
    const position=Number(last?.position||0)+1;
    const row=(await supabaseInsert<any>(env,"live_product_queue",{id:makeId(),session_id:sessionId,product_id:productId,position,status:"queued"}))[0];
    return json({success:true,item:{id:row?.id,product_id:productId,position,status:"queued"}},201);
   }
   if(action==="queue_remove"){
    const queueId=clean(body.queue_id,80);if(!validId(queueId))return json({error:"Entrée de file invalide."},400);
    await supabaseDelete(env,"live_product_queue","id=eq."+queueId+"&session_id=eq."+sessionId+"&status=eq.queued");
    return json({success:true});
   }
   if(session.status!=="live")return json({error:"Le direct doit être actif pour passer au produit suivant."},409);
   const next=(await supabaseSelect<any>(env,"live_product_queue","select=id,product_id,position&session_id=eq."+sessionId+"&status=eq.queued&order=position.asc&limit=1"))[0];
   if(!next)return json({error:"La file de présentation est vide."},404);
   const product=(await supabaseSelect<any>(env,"products","select=id,name,image_url,sale_price,promo_price,stock,active&id=eq."+encodeURIComponent(next.product_id)+"&limit=1"))[0];
   if(!product||product.active!==true||Number(product.stock)<=0){
    await supabaseUpdate(env,"live_product_queue","id=eq."+next.id,{status:"shown"});
    return json({error:"Le prochain article n’est plus disponible. Il a été écarté de la file."},409);
   }
   await supabaseUpdate(env,"live_product_queue","session_id=eq."+sessionId+"&status=eq.featured",{status:"shown"});
   await supabaseUpdate(env,"live_product_queue","id=eq."+next.id,{status:"featured"});
   await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{pinned_product_id:product.id});
   const photos=await supabaseSelect<any>(env,"product_images","select=image_url,is_primary,sort_order&product_id=eq."+encodeURIComponent(product.id)+"&order=is_primary.desc,sort_order.asc");
   const images=photos.map((photo:any)=>photo.image_url).filter(Boolean);
   return json({success:true,pinned_product:{id:product.id,name:product.name,image_url:images[0]||product.image_url||"",images,price:product.promo_price??product.sale_price,stock:Number(product.stock)||0},queue_item_id:next.id});
  }
  if(action==="pin_product"||action==="unpin_product"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id&id=eq."+sessionId+"&limit=1");
   const session=sessions[0];if(!session)return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const openAuction=(await supabaseSelect<any>(env,"live_auctions","select=id,status,winner_participant_id&session_id=eq."+sessionId+"&status=in.(active,ended)&order=created_at.desc&limit=1"))[0];
   if(openAuction&&(openAuction.status==="active"||openAuction.winner_participant_id))return json({error:"Termine ou libère l’enchère avant de changer l’article épinglé."},409);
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
    const activeAuctions=await supabaseSelect<any>(env,"live_auctions","select=id&session_id=eq."+sessionId+"&status=eq.active");
    for(const auction of activeAuctions)await supabaseRpc<any>(env,"end_live_auction_atomic",{p_auction_id:auction.id,p_session_id:sessionId,p_cancel:false});
    await supabaseUpdate(env,"live_sessions","id=eq."+sessionId,{status:"ended",ended_at:new Date().toISOString()});
    await supabaseUpdate(env,"live_offers","session_id=eq."+sessionId+"&status=eq.active",{status:"ended"});
    await supabaseUpdate(env,"live_polls","session_id=eq."+sessionId+"&status=eq.open",{status:"closed"});
    await supabaseDelete(env,"live_participants","session_id=eq."+sessionId);
    await supabaseDelete(env,"live_signals","session_id=eq."+sessionId);
   }
   return json({success:true,status:action==="start"?"live":"ended"});
  }
  if(action==="moderator_join"){
    if(!canManage)return json({error:"Accès modérateur requis."},actor?403:401);
    if(!validId(sessionId))return json({error:"Session invalide."},400);
    const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&status=eq.live&limit=1");
    if(!sessions[0])return json({error:"Aucun direct disponible."},404);
    if(actor?.role!=="developer"&&sessions[0].shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
    const moderatorId=makeId();await supabaseInsert(env,"live_participants",{id:moderatorId,session_id:sessionId,role:"moderator"});
    return json({success:true,viewer_id:moderatorId});
   }
   if(action==="join"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id&id=eq."+sessionId+"&status=eq.live&limit=1");
   if(!sessions.length)return json({error:"Aucun direct disponible."},404);
   const requestedViewerId=clean(body.viewer_id,80),cutoff=new Date(Date.now()-45000).toISOString();
   if(validId(requestedViewerId)){
    const existing=await supabaseSelect<any>(env,"live_participants","select=id,role&id=eq."+requestedViewerId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
    if(existing[0]){
     const others=await supabaseSelect<any>(env,"live_participants","select=id&session_id=eq."+sessionId+"&role=eq.viewer&last_seen=gte."+encodeURIComponent(cutoff)+"&id=neq."+requestedViewerId);
     if(others.length>=4)return json({error:"Le direct de test accepte actuellement 4 spectateurs simultanés au maximum."},429);
     await supabaseUpdate(env,"live_participants","id=eq."+requestedViewerId,{last_seen:new Date().toISOString()});return json({success:true,viewer_id:requestedViewerId,reconnected:true});
    }
   }
   const active=await supabaseSelect<any>(env,"live_participants","select=id&session_id=eq."+sessionId+"&role=eq.viewer&last_seen=gte."+encodeURIComponent(cutoff));
   if(active.length>=4)return json({error:"Le direct de test accepte actuellement 4 spectateurs simultanés au maximum."},429);
   let viewerId=validId(requestedViewerId)?requestedViewerId:makeId();
   const used=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+viewerId+"&limit=1");
   if(used.length)viewerId=makeId();
   await supabaseInsert(env,"live_participants",{id:viewerId,session_id:sessionId,role:"viewer"});
   return json({success:true,viewer_id:viewerId});
  }
  if(["viewer_signal","viewer_poll","leave"].includes(action)){
   const viewerId=clean(body.viewer_id,80);
   if(!validId(sessionId)||!validId(viewerId))return json({error:"Participant invalide."},400);
   const participant=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+viewerId+"&session_id=eq."+sessionId+"&role=in.(viewer,moderator)&limit=1");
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
    if(payload.type==="offer"&&typeof payload.sdp==="string"){
     const audioSection=payload.sdp.split(/\r?\nm=/).find((section:string)=>section.startsWith("audio "));
     const sendsAudio=Boolean(audioSection&&/(?:^|\r?\n)a=(?:sendrecv|sendonly)(?:\r?\n|$)/.test(audioSection));
     if(sendsAudio){
      const permission=await supabaseSelect<any>(env,"live_speaker_requests","select=id&session_id=eq."+sessionId+"&participant_id=eq."+viewerId+"&status=eq.approved&limit=1");
      if(!permission.length)return json({error:"Le modérateur doit autoriser ton microphone avant son activation."},403);
     }
    }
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
    const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+to+"&session_id=eq."+sessionId+"&role=in.(viewer,moderator)&limit=1");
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
  if(action==="chat_send"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const participantId=clean(body.participant_id,80),displayName=clean(body.display_name,40)||"Visiteur",message=clean(body.message,500);
   if(!validId(participantId)||!message)return json({error:"Écris un commentaire avant l’envoi."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id&id=eq."+sessionId+"&status=eq.live&limit=1");
   const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+participantId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
   if(!sessions.length||!participants.length)return json({error:"Tu n’es plus connecté à ce direct."},403);
   const blocked=await supabaseSelect<any>(env,"live_chat_blocks","select=id&session_id=eq."+sessionId+"&participant_id=eq."+participantId+"&limit=1");
   if(blocked.length)return json({error:"Tu ne peux plus commenter sur ce direct."},403);
   const recent=await supabaseSelect<any>(env,"live_chat_messages","select=id&session_id=eq."+sessionId+"&participant_id=eq."+participantId+"&created_at=gte."+encodeURIComponent(new Date(Date.now()-10000).toISOString()));
   if(recent.length>=4)return json({error:"Patiente quelques secondes avant de commenter à nouveau."},429);
   const rows=await supabaseInsert(env,"live_chat_messages",{session_id:sessionId,participant_id:participantId,display_name:displayName,message});
   return json({success:true});
  }
  if(action==="chat_block"){
   if(!canManage)return json({error:"Permission de modération LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&status=eq.live&limit=1");
   if(!sessions[0])return json({error:"Session introuvable ou terminée."},404);
   if(actor?.role!=="developer"&&sessions[0].shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const participantId=clean(body.participant_id,80);
   if(!validId(participantId))return json({error:"Participant invalide."},400);
   const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+participantId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
   if(!participants.length)return json({error:"Spectateur introuvable."},404);
   const existing=await supabaseSelect<any>(env,"live_chat_blocks","select=id&session_id=eq."+sessionId+"&participant_id=eq."+participantId+"&limit=1");
   if(!existing.length)await supabaseInsert(env,"live_chat_blocks",{session_id:sessionId,participant_id:participantId});
   await supabaseDelete(env,"live_chat_messages","session_id=eq."+sessionId+"&participant_id=eq."+participantId);
   return json({success:true,blocked_participant_id:participantId});
  }
  if(action==="chat_delete"){
   if(!canManage)return json({error:"Permission de modération LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&status=eq.live&limit=1");
   if(!sessions[0])return json({error:"Session introuvable ou terminée."},404);
   if(actor?.role!=="developer"&&sessions[0].shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const messageId=Number(body.message_id);
   if(!Number.isSafeInteger(messageId)||messageId<=0)return json({error:"Commentaire invalide."},400);
   await supabaseDelete(env,"live_chat_messages","id=eq."+messageId+"&session_id=eq."+sessionId);
   return json({success:true,deleted_id:messageId});
  }
  if(action==="chat_poll"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id&id=eq."+sessionId+"&status=eq.live&limit=1");
   if(!sessions.length)return json({messages:[]});
   const afterId=Number(body.after),hasCursor=Number.isSafeInteger(afterId)&&afterId>0;
   const messages=await supabaseSelect<any>(env,"live_chat_messages","select=id,participant_id,display_name,message,created_at&session_id=eq."+sessionId+(hasCursor?"&id=gt."+afterId+"&order=id.asc":"&order=id.desc")+"&limit=60");
   return json({messages:hasCursor?messages:messages.reverse()});
  }
  if(action==="auction_poll"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id,pinned_product_id&id=eq."+sessionId+"&limit=1");
   if(!sessions[0])return json({error:"Session introuvable."},404);
   let auctions=await supabaseSelect<any>(env,"live_auctions","select=*&session_id=eq."+sessionId+"&order=created_at.desc&limit=1");
   let auction=auctions[0]||null;
   if(auction?.status==="active"&&new Date(auction.ends_at).getTime()<=Date.now()){
    const ended=await supabaseRpc<any>(env,"end_live_auction_atomic",{p_auction_id:auction.id,p_session_id:sessionId,p_cancel:false});
    if(ended?.success)auction=ended.auction;
    else{auctions=await supabaseSelect<any>(env,"live_auctions","select=*&session_id=eq."+sessionId+"&order=created_at.desc&limit=1");auction=auctions[0]||null;}
   }
   const bids=auction?await supabaseSelect<any>(env,"live_bids","select=id,display_name,amount,created_at&auction_id=eq."+auction.id+"&order=created_at.desc&limit=20"):[];
   let displayStatus=auction?.status;
   if(auction?.status==="claimed"&&auction.winner_order_id){
    const order=(await supabaseSelect<any>(env,"orders","select=status&id=eq."+encodeURIComponent(auction.winner_order_id)+"&limit=1"))[0];
    if(order?.status==="cancelled")displayStatus="cancelled";
   }
   const safeAuction=auction?{id:auction.id,session_id:auction.session_id,product_id:auction.product_id,status:displayStatus,starting_price:auction.starting_price,current_price:auction.current_price,minimum_increment:auction.minimum_increment,duration_seconds:auction.duration_seconds,ends_at:auction.ends_at,winner_display_name:auction.winner_display_name,created_at:auction.created_at}:null;
   const viewerId=clean(body.viewer_id,80),isWinner=Boolean(auction&&viewerId&&viewerId===auction.winner_participant_id&&displayStatus!=="cancelled");
   let winnerOrderNumber="";
   if(isWinner&&auction?.winner_order_id){const order=(await supabaseSelect<any>(env,"orders","select=order_number&id=eq."+encodeURIComponent(auction.winner_order_id)+"&limit=1"))[0];winnerOrderNumber=order?.order_number||"";}
   return json({auction:safeAuction,bids:bids.reverse(),is_winner:isWinner,winner_order_number:winnerOrderNumber});
  }
  if(action==="auction_start"){
   if(!canManage)return json({error:"Permission LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id,pinned_product_id,status&id=eq."+sessionId+"&status=eq.live&limit=1");
   const session=sessions[0];if(!session)return json({error:"Le direct doit être en cours."},404);
   if(actor?.role!=="developer"&&session.shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   if(!session.pinned_product_id)return json({error:"Épingle d'abord l'article à mettre aux enchères."},409);
   const startingPrice=Number(body.starting_price),increment=Number(body.minimum_increment),duration=Number(body.duration_seconds)||120;
   if(!Number.isSafeInteger(startingPrice)||startingPrice<1||!Number.isSafeInteger(increment)||increment<1||!Number.isInteger(duration)||duration<30||duration>600)return json({error:"Prix de départ, incrément et durée invalides."},400);
   const result=await supabaseRpc<any>(env,"start_live_auction_atomic",{p_session_id:sessionId,p_product_id:session.pinned_product_id,p_starting_price:startingPrice,p_increment:increment,p_duration:duration,p_created_by:actor?.email||""});
   if(!result?.success)return json({error:result?.error||"Démarrage de l’enchère impossible."},409);
   return json({success:true,auction:result.auction},201);
  }
  if(action==="auction_end"||action==="auction_cancel"){
   if(!canManage)return json({error:"Permission LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id,status&id=eq."+sessionId+"&limit=1");
   if(!sessions[0])return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&sessions[0].shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   const auctionId=clean(body.auction_id,80);if(!validId(auctionId))return json({error:"Enchère invalide."},400);
   const result=await supabaseRpc<any>(env,"end_live_auction_atomic",{p_auction_id:auctionId,p_session_id:sessionId,p_cancel:action==="auction_cancel"});
   if(!result?.success)return json({error:result?.error||"Impossible de terminer l'enchère."},409);
   return json({success:true,auction:result.auction});
  }
  if(action==="auction_bid"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const viewerId=clean(body.viewer_id,80),amount=Number(body.amount);
   if(!validId(viewerId)||!Number.isSafeInteger(amount)||amount<1)return json({error:"Mise invalide."},400);
   const session=(await supabaseSelect<any>(env,"live_sessions","select=id,status&id=eq."+sessionId+"&status=eq.live&limit=1"))[0];
   if(!session)return json({error:"Le direct n'est plus actif."},409);
   const participant=(await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+viewerId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1"))[0];
   if(!participant)return json({error:"Participant du direct introuvable."},403);
   const auction=(await supabaseSelect<any>(env,"live_auctions","select=id&session_id=eq."+sessionId+"&status=eq.active&order=created_at.desc&limit=1"))[0];
   if(!auction)return json({error:"Aucune enchère active."},409);
   const account=await currentCustomer(request,env).catch(()=>null);
   const displayName=clean(body.display_name,80)||(account?.customer?.name?String(account.customer.name).split(/\s+/)[0]:"Visiteur");
   const result=await supabaseRpc<any>(env,"place_live_bid_atomic",{p_auction_id:auction.id,p_session_id:sessionId,p_participant_id:viewerId,p_display_name:displayName,p_amount:amount});
   if(!result?.success)return json({error:result?.error||"Mise refusée."},409);
   return json({success:true,auction:{id:result.auction?.id,current_price:result.auction?.current_price,ends_at:result.auction?.ends_at,status:result.auction?.status},bid:{id:result.bid?.id,display_name:result.bid?.display_name,amount:result.bid?.amount,created_at:result.bid?.created_at}});
  }
  if(action==="auction_claim"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const viewerId=clean(body.viewer_id,80),auctionId=clean(body.auction_id,80);
   if(!validId(viewerId)||!validId(auctionId))return json({error:"Réclamation invalide."},400);
   const session=(await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&limit=1"))[0];
   if(!session)return json({error:"Session introuvable."},404);
   const account=await currentCustomer(request,env).catch(()=>null);
   const name=clean(body.customer_name,120)||(account?.customer?.name||"");
   const phone=clean(body.customer_phone,40)||(account?.customer?.phone||"");
   const email=clean(body.customer_email,160)||(account?.customer?.email||"");
   const accountMatches=Boolean(account&&(account.customer.shop_id===null||account.customer.shop_id===session.shop_id)&&((phone.replace(/\D/g,"")&&phone.replace(/\D/g,"")===String(account.customer.phone||"").replace(/\D/g,""))||(email&&email.toLowerCase()===String(account.customer.email||"").toLowerCase())));
   const orderId=makeId(),orderNumber="SBC-CMD-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+orderId.slice(0,6).toUpperCase();
   const result=await supabaseRpc<any>(env,"claim_live_auction_atomic",{p_auction_id:auctionId,p_session_id:sessionId,p_participant_id:viewerId,p_customer_name:name,p_customer_phone:phone,p_customer_email:email,p_order_id:orderId,p_order_number:orderNumber,p_customer_id:accountMatches?account.customer.id:null});
   if(!result?.success)return json({error:result?.error||"Réclamation impossible."},409);
   return json({success:true,order:result.order},201);
  }
  if(action==="speaker_request"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const participantId=clean(body.participant_id,80),displayName=clean(body.display_name,40)||"Visiteur";
   if(!validId(participantId))return json({error:"Participant invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id&id=eq."+sessionId+"&status=eq.live&limit=1");
   const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+participantId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
   if(!sessions.length||!participants.length)return json({error:"Connexion au direct introuvable."},403);
   const existing=await supabaseSelect<any>(env,"live_speaker_requests","select=id,status&session_id=eq."+sessionId+"&participant_id=eq."+participantId+"&limit=1");
   if(existing[0]?.status==="pending"||existing[0]?.status==="approved")return json({success:true,status:existing[0].status});
   if(existing[0])await supabaseUpdate(env,"live_speaker_requests","id=eq."+existing[0].id,{status:"pending",display_name:displayName,updated_at:new Date().toISOString()});
   else await supabaseInsert(env,"live_speaker_requests",{session_id:sessionId,participant_id:participantId,display_name:displayName});
   return json({success:true,status:"pending"});
  }
  if(action==="speaker_status"){
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const participantId=clean(body.participant_id,80);
   if(!validId(participantId))return json({error:"Participant invalide."},400);
   const participants=await supabaseSelect<any>(env,"live_participants","select=id&id=eq."+participantId+"&session_id=eq."+sessionId+"&role=eq.viewer&limit=1");
   if(!participants.length)return json({error:"Connexion au direct introuvable."},403);
   const rows=await supabaseSelect<any>(env,"live_speaker_requests","select=status&session_id=eq."+sessionId+"&participant_id=eq."+participantId+"&limit=1");
   return json({status:rows[0]?.status||"none"});
  }
  if(action==="speaker_poll"||action==="speaker_decide"){
   if(!canManage)return json({error:"Permission LIVE requise."},actor?403:401);
   if(!validId(sessionId))return json({error:"Session invalide."},400);
   const sessions=await supabaseSelect<any>(env,"live_sessions","select=id,shop_id&id=eq."+sessionId+"&status=eq.live&limit=1");
   if(!sessions[0])return json({error:"Session introuvable."},404);
   if(actor?.role!=="developer"&&sessions[0].shop_id!==actor?.shop_id)return json({error:"Cette session appartient à une autre boutique."},403);
   if(action==="speaker_poll"){
    const requests=await supabaseSelect<any>(env,"live_speaker_requests","select=id,participant_id,display_name,status,created_at&session_id=eq."+sessionId+"&status=in.(pending,approved)&order=created_at.asc&limit=30");
    return json({requests});
   }
   const requestId=clean(body.request_id,80),decision=clean(body.decision,20);
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["approved","rejected","ended"].includes(decision))return json({error:"Décision invalide."},400);
   const requestRows=await supabaseSelect<any>(env,"live_speaker_requests","select=id,participant_id,status&session_id=eq."+sessionId+"&id=eq."+requestId+"&limit=1");
   if(!requestRows[0])return json({error:"Demande de parole introuvable."},404);
   if(decision==="approved"){
    const participant=await supabaseSelect<any>(env,"live_participants","select=id&session_id=eq."+sessionId+"&id=eq."+requestRows[0].participant_id+"&role=eq.viewer&limit=1");
    if(!participant.length)return json({error:"Ce spectateur a quitté le direct."},409);
   }
   await supabaseUpdate(env,"live_speaker_requests","id=eq."+requestId+"&session_id=eq."+sessionId,{status:decision,updated_at:new Date().toISOString()});
   return json({success:true,status:decision,participant_id:requestRows[0].participant_id});
  }
  return json({error:"Action LIVE inconnue."},400);
 }catch(e){return json({error:"Opération LIVE Supabase impossible.",detail:String(e)},500)}
};
