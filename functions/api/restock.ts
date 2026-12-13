import { currentAdminIdentity, Env, originAllowed } from "./admin/_auth";
import { currentCustomer } from "./_customer";
import { supabaseConfigured, supabaseInsert, supabaseSelect, supabaseSelectAll, supabaseUpdate } from "./_supabase";

const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const clean=(value:unknown,max=180)=>typeof value==="string"?value.trim().slice(0,max):"";
const eq=(value:string)=>"eq."+encodeURIComponent(value);

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service indisponible."},503);
 const admin=await currentAdminIdentity(request,env);
 if(!admin)return json({error:"Authentification requise."},401);
 if(admin.role==="employee"&&admin.permissions?.stock!==true&&admin.permissions?.products!==true)return json({error:"Accès non autorisé."},403);
 const shopFilter=admin.shop_id?"&shop_id="+eq(admin.shop_id):"&shop_id=is.null";
 try{
  const rows=await supabaseSelectAll<any>(env,"restock_requests","select=id,product_id,customer_id,contact_name,contact_email,contact_phone,status,created_at,available_at,shop_id&order=created_at.desc&limit=300"+shopFilter);
  const ids=[...new Set(rows.map((row:any)=>String(row.product_id)))];
  const products=ids.length?await supabaseSelectAll<any>(env,"products","select=id,name,category,stock,image_url&id=in.("+ids.map(encodeURIComponent).join(",")+")"+shopFilter):[];
  const byId=new Map(products.map((product:any)=>[product.id,product]));
  return json({requests:rows.map((row:any)=>({...row,product:byId.get(row.product_id)||null}))});
 }catch{return json({error:"Impossible de charger les demandes de retour en stock."},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service indisponible."},503);
 if(!originAllowed(request)||request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Origine refusée."},403);
 let body:any;try{body=await request.json()}catch{return json({error:"Données invalides."},400)}
 const productId=clean(body.product_id,80),name=clean(body.name,120);
 const email=clean(body.email,160).toLowerCase(),rawPhone=clean(body.phone,40);
 const phoneDigits=rawPhone.replace(/\\D/g,"");
 const phone=rawPhone?(rawPhone.startsWith("+")?"+"+phoneDigits:phoneDigits.startsWith("225")?"+"+phoneDigits:phoneDigits.length===8||phoneDigits.length===10?"+225"+phoneDigits:"+"+phoneDigits):"";
 if(!productId||(!email&&!phone))return json({error:"Indiquez un e-mail ou un numéro de téléphone."},400);
 if(email&&!/^\\S+@\\S+\\.\\S+$/.test(email))return json({error:"Adresse e-mail invalide."},400);
 if(phone&&!/^\\+[1-9]\\d{7,14}$/.test(phone))return json({error:"Numéro de téléphone invalide."},400);
 try{
  const product=(await supabaseSelect<any>(env,"products","select=id,name,stock,active,shop_id&id="+eq(productId)+"&active=eq.true&limit=1"))[0];
  if(!product)return json({error:"Cet article n'est plus disponible dans le catalogue."},404);
  if(Number(product.stock)>0)return json({error:"Cet article est déjà disponible. Actualisez la fiche produit."},409);
  const identity=await currentCustomer(request,env);
  const payload={id:crypto.randomUUID(),product_id:product.id,customer_id:identity?.customer?.id||null,contact_name:name||identity?.customer?.name||"Client",contact_email:email||identity?.customer?.email||null,contact_phone:phone||identity?.customer?.phone||null,status:"pending",shop_id:product.shop_id||null};
  try{await supabaseInsert(env,"restock_requests",payload)}catch(error){
   const message=String(error);
   if(message.includes("duplicate")||message.includes("23505")||message.includes("unique"))return json({success:true,already_registered:true,message:"Votre demande est déjà enregistrée pour cet article."});
   throw error;
  }
  return json({success:true,message:"Votre demande est enregistrée. Si vous avez un compte client, une notification apparaîtra lorsque l'article sera de nouveau disponible."},201);
 }catch(error){return json({error:"La demande n'a pas pu être enregistrée.",detail:String(error).slice(0,180)},500)}
};

export const onRequestPatch=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service indisponible."},503);
 if(!originAllowed(request))return json({error:"Origine refusée."},403);
 const admin=await currentAdminIdentity(request,env);
 if(!admin)return json({error:"Authentification requise."},401);
 if(admin.role==="employee"&&admin.permissions?.stock!==true&&admin.permissions?.products!==true)return json({error:"Accès non autorisé."},403);
 let body:any;try{body=await request.json()}catch{return json({error:"Données invalides."},400)}
 const requestId=clean(body.id,50);
 if(!/^[0-9a-f-]{36}$/i.test(requestId))return json({error:"Demande invalide."},400);
 try{
  const filter="id="+eq(requestId)+(admin.shop_id?"&shop_id="+eq(admin.shop_id):"&shop_id=is.null");
  await supabaseUpdate(env,"restock_requests",filter,{status:"closed"});
  return json({success:true});
 }catch{return json({error:"Impossible de clôturer cette demande."},500)}
};
