import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseSelectAll, supabaseUpdate } from "./_supabase";
import { Env, clientHash, constantTimeEqual, derivePassword, json, originAllowed, sha256 } from "./admin/_auth";
import { currentCustomer, customerSessionCookie, customerTokenHash } from "./_customer";

const eq=(value:string)=>"eq."+encodeURIComponent(value);
const clean=(value:unknown,max=160)=>typeof value==="string"?value.trim().slice(0,max):"";
const normalizePhone=(value:string)=>{const raw=value.trim(),digits=raw.replace(/\D/g,"");if(!digits)return "";if(raw.startsWith("+"))return "+"+digits;if(digits.startsWith("00"))return "+"+digits.slice(2);if(digits.startsWith("225"))return "+"+digits;if(digits.length===8||digits.length===10)return "+225"+digits;return "+"+digits;};
const validPhone=(value:string)=>/^\+[1-9]\d{7,14}$/.test(value);
const makeSalt=()=>{
 const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
 let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary);
};
const makeToken=()=>{
 const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
 let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
};
async function rateLimit(env:Env,request:Request,limit:number){
 const ipHash=await clientHash(request),now=Math.floor(Date.now()/1000);
 const rows=await supabaseSelect<any>(env,"public_order_attempts","select=id&ip_hash="+eq(ipHash)+"&attempted_at=gt."+(now-3600));
 if(rows.length>=limit)return false;
 await supabaseInsert(env,"public_order_attempts",{ip_hash:ipHash,attempted_at:now});
 return true;
}
async function createSession(env:Env,accountId:string){
 const token=makeToken(),tokenHash=await sha256(token);
 await supabaseInsert(env,"customer_sessions",{account_id:accountId,token_hash:tokenHash,expires_at:new Date(Date.now()+30*24*60*60*1000).toISOString()});
 return token;
}

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service client indisponible."},503);
 try{
  const identity=await currentCustomer(request,env);
  if(!identity)return json({authenticated:false});
  const customer=identity.customer;
  const [orders,notifications]=await Promise.all([
   supabaseSelect<any>(env,"orders","select=id,order_number,customer_name,customer_phone,status,payment_status,subtotal,delivery_fee,delivery_fee_confirmed,total,created_at,delivery_address,delivery_zone,estimated_delivery_at,delivered_at&customer_id="+eq(customer.id)+"&order=created_at.desc&limit=100"),
   supabaseSelect<any>(env,"customer_notifications","select=id,order_id,notification_type,title,message,created_at,read_at&customer_id="+eq(customer.id)+"&order=created_at.desc&limit=50")
  ]);
  const orderIds=orders.map((order:any)=>String(order.id)).filter((value:string)=>/^[0-9a-f-]{36}$/i.test(value));
  const orderFilter=orderIds.length?"&order_id=in.("+orderIds.join(",")+")":"";
  const [allItems,allTimeline]=orderIds.length?await Promise.all([
   supabaseSelectAll<any>(env,"order_items","select=order_id,product_name,quantity,unit_price,line_total"+orderFilter+"&order=id.asc"),
   supabaseSelectAll<any>(env,"order_status_history","select=order_id,event_type,status,payment_status,changed_at"+orderFilter+"&order=changed_at.asc,id.asc")
  ]):[[],[]];
  const itemsByOrder=new Map<string,any[]>(),timelineByOrder=new Map<string,any[]>();
  for(const item of allItems)itemsByOrder.set(item.order_id,[...(itemsByOrder.get(item.order_id)||[]),item]);
  for(const event of allTimeline)timelineByOrder.set(event.order_id,[...(timelineByOrder.get(event.order_id)||[]),event]);
  const detailed=orders.map((order:any)=>({...order,items:itemsByOrder.get(order.id)||[],timeline:timelineByOrder.get(order.id)||[]}));
  return json({authenticated:true,customer,orders:detailed,notifications});
 }catch{return json({error:"Impossible de charger le compte client."},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Service client indisponible."},503);
 const origin=request.headers.get("Origin");
 if(!origin||origin!==new URL(request.url).origin||!originAllowed(request))return json({error:"Origine de requête refusée."},403);
 let body:Record<string,unknown>;
 try{body=await request.json() as Record<string,unknown>}catch{return json({error:"Données invalides."},400)}
 const action=clean(body.action,30);
 try{
  if(action==="notification_read"||action==="notifications_read_all"){
   const identity=await currentCustomer(request,env);
   if(!identity)return json({error:"Connexion client requise."},401);
   if(action==="notifications_read_all"){
    await supabaseUpdate(env,"customer_notifications","customer_id="+eq(identity.customer.id)+"&read_at=is.null",{read_at:new Date().toISOString()});
   }else{
    const notificationId=clean(body.notification_id,50);
    if(!/^[0-9a-f-]{36}$/i.test(notificationId))return json({error:"Notification invalide."},400);
    await supabaseUpdate(env,"customer_notifications","id="+eq(notificationId)+"&customer_id="+eq(identity.customer.id)+"&read_at=is.null",{read_at:new Date().toISOString()});
   }
   return json({success:true});
  }
  if(action==="register"){
   if(!await rateLimit(env,request,5))return json({error:"Trop de tentatives. Réessaie plus tard."},429,{"Retry-After":"3600"});
   const identifier=clean(body.identifier||body.email||body.phone,160),password=typeof body.password==="string"?body.password:"";
   const email=identifier.includes("@")?identifier.toLowerCase():"",phone=email?"":normalizePhone(identifier);
   if((email?!/^\S+@\S+\.\S+$/.test(email):!validPhone(phone))||password.length<8||password.length>128)return json({error:"Saisis une adresse e-mail valide ou un numéro de téléphone valide, puis un mot de passe de 8 caractères minimum."},400);
   const existingAccount=await supabaseSelect<any>(env,"customer_accounts","select=id&"+(email?"email="+eq(email):"phone="+eq(phone))+"&limit=1");
   if(existingAccount.length)return json({error:"Un compte existe déjà avec cet identifiant."},409);
   const existingCustomer=await supabaseSelect<any>(env,"customers","select=id&"+(email?"email="+eq(email):"phone="+eq(phone))+"&shop_id=is.null&limit=1");
   if(existingCustomer.length)return json({error:"Une fiche client existe déjà avec cet identifiant. La boutique doit vérifier et rattacher son historique avant toute création de compte."},409);
   const name=clean(body.name,120)||"Profil à compléter";
   const rows=await supabaseInsert<any>(env,"customers",{id:crypto.randomUUID(),name,phone:phone||null,email:email||null,notes:"",loyalty_points:0,lifetime_spend:0,loyalty_tier:"Fidèle",shop_id:null});
   const customer=rows[0];
   const salt=makeSalt(),saltBytes=Uint8Array.from(atob(salt),value=>value.charCodeAt(0));
   const passwordHash=await derivePassword(password,saltBytes);
   const accounts=await supabaseInsert<any>(env,"customer_accounts",{customer_id:customer.id,email:email||null,phone:phone||null,password_hash:passwordHash,password_salt:salt,is_active:true});
   const token=await createSession(env,accounts[0].id);
   return json({success:true,authenticated:true,customer},201,{"Set-Cookie":customerSessionCookie(token)});
  }
  if(action==="login"){
   if(!await rateLimit(env,request,8))return json({error:"Trop de tentatives. Réessaie plus tard."},429,{"Retry-After":"3600"});
   const identifier=clean(body.identifier||body.email||body.phone,160),password=typeof body.password==="string"?body.password:"";
   const email=identifier.includes("@")?identifier.toLowerCase():"",phone=email?"":normalizePhone(identifier);
   if((email?!/^\S+@\S+\.\S+$/.test(email):!validPhone(phone))||!password)return json({error:"Adresse e-mail ou numéro de téléphone et mot de passe requis."},400);
   const accounts=await supabaseSelect<any>(env,"customer_accounts","select=id,customer_id,email,phone,password_hash,password_salt,is_active&"+(email?"email="+eq(email):"phone="+eq(phone))+"&is_active=eq.true&limit=1");
   const account=accounts[0];
   if(!account)return json({error:"Identifiants incorrects."},401);
   const saltBytes=Uint8Array.from(atob(account.password_salt),value=>value.charCodeAt(0));
   const candidate=await derivePassword(password,saltBytes);
   if(!constantTimeEqual(candidate,account.password_hash))return json({error:"Identifiants incorrects."},401);
   const customers=await supabaseSelect<any>(env,"customers","select=id,name,phone,email,loyalty_points,lifetime_spend,loyalty_tier&id="+eq(account.customer_id)+"&shop_id=is.null&limit=1");
   if(!customers[0])return json({error:"Fiche client introuvable."},404);
   // Ne créer une session qu'après validation de la fiche client associée.
   const token=await createSession(env,account.id);
   return json({success:true,authenticated:true,customer:customers[0]},200,{"Set-Cookie":customerSessionCookie(token)});
  }
  if(action==="logout"){
   const tokenHash=await customerTokenHash(request);
   if(tokenHash)await supabaseDelete(env,"customer_sessions","token_hash="+eq(tokenHash));
   return json({success:true},200,{"Set-Cookie":customerSessionCookie("",0)});
  }
  if(action==="password_update"){
   const identity=await currentCustomer(request,env);
   if(!identity)return json({error:"Connexion client requise."},401);
   if(!await rateLimit(env,request,5))return json({error:"Trop de tentatives. Réessaie plus tard."},429,{"Retry-After":"3600"});
   const currentPassword=typeof body.current_password==="string"?body.current_password:"";
   const newPassword=typeof body.new_password==="string"?body.new_password:"";
   if(!currentPassword||newPassword.length<8||newPassword.length>128)return json({error:"Mot de passe actuel requis et nouveau mot de passe de 8 caractères minimum."},400);
   const accounts=await supabaseSelect<any>(env,"customer_accounts","select=id,password_hash,password_salt&id="+eq(identity.accountId)+"&is_active=eq.true&limit=1");
   const account=accounts[0];
   if(!account)return json({error:"Compte client introuvable."},404);
   const oldSalt=Uint8Array.from(atob(account.password_salt),value=>value.charCodeAt(0));
   const oldHash=await derivePassword(currentPassword,oldSalt);
   if(!constantTimeEqual(oldHash,account.password_hash))return json({error:"Mot de passe actuel incorrect."},401);
   const salt=makeSalt(),saltBytes=Uint8Array.from(atob(salt),value=>value.charCodeAt(0));
   const passwordHash=await derivePassword(newPassword,saltBytes);
   await supabaseUpdate(env,"customer_accounts","id="+eq(identity.accountId),{password_hash:passwordHash,password_salt:salt,updated_at:new Date().toISOString()});
   await supabaseDelete(env,"customer_sessions","account_id="+eq(identity.accountId));
   const token=await createSession(env,identity.accountId);
   return json({success:true},200,{"Set-Cookie":customerSessionCookie(token)});
  }
  if(action==="profile_update"){
   const identity=await currentCustomer(request,env);
   if(!identity)return json({error:"Connexion client requise."},401);
   const name=clean(body.name,120)||identity.customer.name||"Profil à compléter";
   const submittedEmail=clean(body.email,160).toLowerCase(),submittedPhone=clean(body.phone,40);
   const email=submittedEmail||identity.accountEmail||identity.customer.email||"";
   const phone=submittedPhone?normalizePhone(submittedPhone):(identity.accountPhone||identity.customer.phone||"");
   if(name.length<2||(!email&&!phone)||(email&&!/^\S+@\S+\.\S+$/.test(email))||(phone&&!validPhone(phone)))return json({error:"Nom valide et au moins un moyen de connexion valide requis."},400);
   if(email){const otherEmail=await supabaseSelect<any>(env,"customer_accounts","select=id&email="+eq(email)+"&id=neq."+encodeURIComponent(identity.accountId)+"&limit=1");if(otherEmail.length)return json({error:"Cette adresse e-mail est déjà utilisée."},409);const otherCustomerEmail=await supabaseSelect<any>(env,"customers","select=id&email="+eq(email)+"&id=neq."+encodeURIComponent(identity.customer.id)+"&shop_id=is.null&limit=1");if(otherCustomerEmail.length)return json({error:"Cette adresse e-mail est déjà associée à une autre fiche client."},409);}
   if(phone){const otherPhone=await supabaseSelect<any>(env,"customer_accounts","select=id&phone="+eq(phone)+"&id=neq."+encodeURIComponent(identity.accountId)+"&limit=1");if(otherPhone.length)return json({error:"Ce numéro de téléphone est déjà utilisé."},409);}
   const customerPhoneMatch=phone?await supabaseSelect<any>(env,"customers","select=id&phone="+eq(phone)+"&id=neq."+encodeURIComponent(identity.customer.id)+"&shop_id=is.null&limit=1"):[];
   if(customerPhoneMatch.length)return json({error:"Ce numéro est déjà associé à une autre fiche client."},409);
   await supabaseUpdate(env,"customers","id="+eq(identity.customer.id)+"&shop_id=is.null",{name,phone:phone||null,email:email||null});
   await supabaseUpdate(env,"customer_accounts","id="+eq(identity.accountId),{email:email||null,phone:phone||null,updated_at:new Date().toISOString()});
   return json({success:true,customer:{...identity.customer,name,phone:phone||null,email:email||null}});
  }
  return json({error:"Action client inconnue."},400);
 }catch{return json({error:"Opération du compte client impossible."},500)}
};
