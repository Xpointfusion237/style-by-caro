import { Env, originAllowed } from "./admin/_auth";
import { currentCustomer } from "./_customer";
import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelectAll, supabaseSelect } from "./_supabase";

const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const clean=(value:unknown,max=100)=>typeof value==="string"?value.trim().slice(0,max):"";
const eq=(value:string)=>"eq."+encodeURIComponent(value);

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service indisponible."},503);
 const identity=await currentCustomer(request,env);
 if(!identity)return json({error:"Connexion client requise."},401);
 try{
  const rows=await supabaseSelectAll<any>(env,"customer_favorites","select=product_id&customer_id="+eq(identity.customer.id)+"&order=created_at.desc");
  return json({favorites:rows.map(row=>String(row.product_id))});
 }catch{return json({error:"Impossible de charger les favoris."},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service indisponible."},503);
 if(!originAllowed(request)||request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Origine refusée."},403);
 const identity=await currentCustomer(request,env);
 if(!identity)return json({error:"Connectez-vous pour synchroniser vos favoris."},401);
 let body:any;try{body=await request.json()}catch{return json({error:"Données invalides."},400)}
 const productId=clean(body.product_id,100),favorite=body.favorite===true;
 if(!productId)return json({error:"Article invalide."},400);
 try{
  if(favorite){
   const product=(await supabaseSelect<any>(env,"products","select=id&"+ "id="+eq(productId)+"&active=eq.true&shop_id=is.null&limit=1"))[0];
   if(!product)return json({error:"Article introuvable."},404);
   try{await supabaseInsert(env,"customer_favorites",{customer_id:identity.customer.id,product_id:productId})}catch(error){if(!String(error).includes("duplicate")&&!String(error).includes("23505"))throw error;}
  }else{
   await supabaseDelete(env,"customer_favorites","customer_id="+eq(identity.customer.id)+"&product_id="+eq(productId));
  }
  return json({success:true});
 }catch{return json({error:"Impossible de mettre à jour vos favoris."},500)}
};
