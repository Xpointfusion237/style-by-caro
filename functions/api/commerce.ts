import { currentAdminIdentity, Env, originAllowed } from "./admin/_auth";
import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, supabaseSelectAll, supabaseUpdate, supabaseRpc } from "./_supabase";
import { currentCustomer } from "./_customer";

const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});
const id=()=>crypto.randomUUID();
const text=(v:unknown,max=250)=>typeof v==="string"?v.trim().slice(0,max):"";
const num=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
async function bodyOf(req:Request){try{return await req.json() as Record<string,unknown>}catch{return null}}
const eq=(value:string)=>"eq."+encodeURIComponent(value);

async function publicRateLimit(env:Env,request:Request,limit:number){
 const ip=request.headers.get("CF-Connecting-IP")||"unknown";
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));
 const ipHash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");
 const now=Math.floor(Date.now()/1000);
 const rows=await supabaseSelect<any>(env,"public_order_attempts","select=id&ip_hash="+eq(ipHash)+"&attempted_at=gt."+(now-3600));
 if(rows.length>=limit)return false;
 await supabaseInsert(env,"public_order_attempts",{ip_hash:ipHash,attempted_at:now});
 return true;
}

export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Connexion Supabase indisponible."},503);
 try{
  const identity=await currentAdminIdentity(request,env),admin=identity?.email||null;
  const shopParam=identity?.shop_id?"&shop_id="+eq(identity.shop_id):"&shop_id=is.null";
  const products=await supabaseSelectAll<any>(env,"products",admin?"select=*&order=name.asc,id.asc"+shopParam:"select=id,name,category,sale_price,promo_price,stock,image_url,color,size&active=eq.true&shop_id=is.null&order=name.asc,id.asc");
  const galleryRows=await supabaseSelectAll<any>(env,"product_images","select=product_id,image_url,is_primary,sort_order&order=sort_order.asc,product_id.asc");
  const galleryByProduct=new Map<string,string[]>();galleryRows.forEach((row:any)=>galleryByProduct.set(row.product_id,[...(galleryByProduct.get(row.product_id)||[]),row.image_url]));
  const productsWithImages=products.map((product:any)=>({...product,images:[...new Set([product.image_url,...(galleryByProduct.get(product.id)||[])].filter(Boolean))]}));
  if(!admin)return json({products:productsWithImages});
  const [invoices,invoiceItems,expenses,movements,customers,live,loyalty,orders,orderItems,payments]=await Promise.all([
   supabaseSelectAll<any>(env,"invoices","select=*&order=created_at.desc,id.asc"+shopParam),
   supabaseSelectAll<any>(env,"invoice_items","select=*&order=id.asc"+shopParam),
   supabaseSelectAll<any>(env,"expenses","select=*&order=created_at.desc,id.asc"+shopParam),
   supabaseSelectAll<any>(env,"stock_movements","select=*&order=created_at.desc,id.asc"+shopParam),
   supabaseSelectAll<any>(env,"customers","select=*&order=name.asc,id.asc"+shopParam),
   supabaseSelect<any>(env,"live_sessions","select=*&order=created_at.desc&limit=20"+shopParam),
   supabaseSelectAll<any>(env,"loyalty_transactions","select=*&order=created_at.desc,id.asc"+shopParam),
   supabaseSelectAll<any>(env,"orders","select=*&order=created_at.desc,id.asc"+shopParam),
   supabaseSelectAll<any>(env,"order_items","select=*&order=id.asc"+shopParam),
   supabaseSelectAll<any>(env,"payment_transactions","select=*&order=received_at.desc,id.asc"+shopParam)
  ]);
  const productById=new Map(products.map((p:any)=>[p.id,p]));
  const customerById=new Map(customers.map((c:any)=>[c.id,c]));
  const invoiceRows=invoices.map((x:any)=>({...x,items:invoiceItems.filter((it:any)=>it.invoice_id===x.id)}));
  const orderRows=orders.map((x:any)=>({...x,items:orderItems.filter((it:any)=>it.order_id===x.id)}));
  const movementRows=movements.map((x:any)=>({...x,product_name:productById.get(x.product_id)?.name||""}));
  const loyaltyRows=loyalty.map((x:any)=>({...x,customer_name:customerById.get(x.customer_id)?.name||"",phone:customerById.get(x.customer_id)?.phone||""}));
  const paid=invoices.filter((x:any)=>x.status==="paid"),today=new Date().toISOString().slice(0,10),month=today.slice(0,7);
  const stockWindowStart=new Date();stockWindowStart.setUTCDate(stockWindowStart.getUTCDate()-30);
  const soldUnitsByProduct=new Map<string,number>();
  const paidInvoiceIds=new Set(paid.filter((x:any)=>{const created=Date.parse(x.created_at||"");return Number.isFinite(created)&&created>=stockWindowStart.getTime()&&created<=Date.now()}).map((x:any)=>x.id));
  invoiceItems.filter((it:any)=>paidInvoiceIds.has(it.invoice_id)&&it.product_id).forEach((it:any)=>soldUnitsByProduct.set(it.product_id,(soldUnitsByProduct.get(it.product_id)||0)+num(it.quantity)));
  const stockInsights=products.map((p:any)=>{const sold30d=soldUnitsByProduct.get(p.id)||0,dailyAverage=sold30d/30,stock=num(p.stock);return {product_id:p.id,product_name:p.name,stock,stock_alert:num(p.stock_alert),sold_30d:sold30d,daily_average:dailyAverage,days_cover:dailyAverage>0?stock/dailyAverage:null,suggested_reorder:dailyAverage>0?Math.max(0,Math.ceil(sold30d-stock)):0}});
  const sum=(rows:any[],field:string)=>rows.reduce((n,x)=>n+num(x[field]),0);
  const todayInvoices=paid.filter((x:any)=>String(x.created_at||"").slice(0,10)===today);
  const monthInvoices=paid.filter((x:any)=>String(x.created_at||"").slice(0,7)===month);
  const monthSalesByDay=Array.from({length:Number(today.slice(8,10))},(_,i)=>{const day=month+"-"+String(i+1).padStart(2,"0");return {day,total:sum(monthInvoices.filter((x:any)=>String(x.created_at||"").slice(0,10)===day),"total")};});
  const monthExpenses=expenses.filter((x:any)=>String(x.created_at||"").slice(0,7)===month);
  const gross=(rows:any[])=>rows.reduce((n,invoice)=>n+invoiceItems.filter((it:any)=>it.invoice_id===invoice.id).reduce((v,it)=>v+num(it.line_total)-num(it.unit_cost)*num(it.quantity),0),0);
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-(6-i));return d.toISOString().slice(0,10)});
  const salesByDay=days.map(day=>({day,total:sum(paid.filter((x:any)=>String(x.created_at||"").slice(0,10)===day),"total")}));
  const paymentMap=new Map<string,number>();paid.forEach((x:any)=>paymentMap.set(x.payment_method||"Autre",(paymentMap.get(x.payment_method||"Autre")||0)+num(x.total)));
  const topMap=new Map<string,{product_name:string;quantity:number;revenue:number}>();
  monthInvoices.forEach((invoice:any)=>invoiceItems.filter((it:any)=>it.invoice_id===invoice.id).forEach((it:any)=>{const k=it.product_name,v=topMap.get(k)||{product_name:k,quantity:0,revenue:0};v.quantity+=num(it.quantity);v.revenue+=num(it.line_total);topMap.set(k,v)}));
  const employee=identity?.role==="employee",can=(key:string)=>!employee||identity?.permissions?.[key]===true;
  const showProducts=can("products")||can("stock")||can("pos")||can("orders");
  const showInvoices=can("invoices")||can("pos")||can("finance");
  const showCustomers=can("customers")||can("pos")||can("loyalty");
  const showFinance=can("finance");
  // Les employés sans droit de gestion du catalogue ne reçoivent pas les coûts ni les fournisseurs.
  const visibleProducts=employee&&!can("finance")?productsWithImages.map(({purchase_price,supplier,...product}:any)=>product):productsWithImages;
  // Les coûts unitaires des factures restent réservés aux comptes ayant accès aux rapports.
  const visibleInvoices=employee&&!can("finance")?invoiceRows.map((invoice:any)=>({...invoice,items:invoice.items.map(({unit_cost,...item}:any)=>item)})):invoiceRows;
  return json({
   products:showProducts?visibleProducts:[],stock_insights:can("stock")?stockInsights:[],invoices:showInvoices?visibleInvoices:[],orders:can("orders")?orderRows:[],
   expenses:can("finance")?expenses:[],movements:can("stock")?movementRows:[],customers:showCustomers?customers:[],
   live:can("live")?live:[],loyalty_transactions:can("loyalty")?loyaltyRows:[],
   payments:showFinance?payments:[],
   sales_by_day:(showFinance||can("reports"))?salesByDay:[],
   payment_summary:can("reports")?Array.from(paymentMap,([name,value])=>({name,value})).sort((a,b)=>b.value-a.value):[],
   top_products:can("reports")?Array.from(topMap.values()).sort((a,b)=>b.revenue-a.revenue).slice(0,10):[],
   month_summary:showFinance?{revenue:sum(monthInvoices,"total"),invoice_count:monthInvoices.length,expenses:sum(monthExpenses,"amount"),gross_profit:gross(monthInvoices)}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0},
   month_sales_by_day:showFinance?monthSalesByDay:[],
   summary:showFinance?{revenue:sum(todayInvoices,"total"),invoice_count:todayInvoices.length,expenses:sum(expenses.filter((x:any)=>String(x.created_at||"").slice(0,10)===today),"amount"),gross_profit:gross(todayInvoices)}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0}
  });
 }catch(e){return json({error:"Lecture Supabase impossible.",detail:String(e)},500)}
};

export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!supabaseConfigured(env))return json({error:"Connexion Supabase indisponible."},503);
 if(!originAllowed(request))return json({error:"Origine de requête refusée."},403);
 const b=await bodyOf(request);if(!b)return json({error:"Données invalides."},400);
 const action=text(b.action,40);
 try{
  if(action!=="create_order"&&action!=="track_order"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const requiredPermission:Record<string,string>={save_product:"products",stock:"stock",invoice:"pos",order_status:"orders",order_eta:"orders",order_delivery_fee:"orders",expense:"finance",customer:"customers",refund_payment:"finance"};
   const required=requiredPermission[action];if(!required)return json({error:"Action non autorisée."},403);
   if(actor.role==="employee"&&actor.permissions?.[required]!==true)return json({error:"Cette opération n'est pas autorisée pour ton compte."},403);
  }

  if(action==="save_product"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const shopParam=actor.shop_id?"&shop_id="+eq(actor.shop_id):"&shop_id=is.null";
   const name=text(b.name,160);if(!name)return json({error:"Le nom de l'article est obligatoire."},400);
   const productId=text(b.id,80)||id(),sku=text(b.sku,80)||("SBC-"+productId.slice(0,8).toUpperCase());
   const purchasePrice=num(b.purchase_price),salePrice=num(b.sale_price),promoPrice=b.promo_price===""||b.promo_price==null?null:num(b.promo_price),stockAlert=num(b.stock_alert);
   if(!Number.isSafeInteger(purchasePrice)||purchasePrice<0||purchasePrice>1000000000||!Number.isSafeInteger(salePrice)||salePrice<0||salePrice>1000000000||(promoPrice!==null&&(!Number.isSafeInteger(promoPrice)||promoPrice<0||promoPrice>1000000000)))return json({error:"Les prix d’achat, de vente et de promotion doivent être des montants entiers compris entre 0 et 1 000 000 000 F CFA."},400);
   if(!Number.isFinite(stockAlert)||stockAlert<0||stockAlert>1000000)return json({error:"Le seuil d’alerte du stock doit être compris entre 0 et 1 000 000."},400);
   const values={name,sku,barcode:text(b.barcode,100)||null,category:text(b.category,80)||"Autres",description:text(b.description,2000),
    purchase_price:purchasePrice,sale_price:salePrice,promo_price:promoPrice,
    stock_alert:stockAlert,size:text(b.size,80),color:text(b.color,80),image_url:text(b.image_url,1000),supplier:text(b.supplier,160),shop_id:actor.shop_id,updated_at:new Date().toISOString()};
   const exists=await supabaseSelect<any>(env,"products","select=id&id="+eq(productId)+shopParam+"&limit=1");
   if(exists.length)await supabaseUpdate(env,"products","id="+eq(productId),values);
   else await supabaseInsert(env,"products",{id:productId,...values,stock:0,active:true});
   const galleryUrls=Array.isArray(b.gallery_images)?(b.gallery_images as unknown[]).filter((value):value is string=>typeof value==="string").map(value=>value.trim()).filter(Boolean).filter((value,index,all)=>all.indexOf(value)===index).slice(0,8):[];
   const finalGallery=[values.image_url,...galleryUrls].filter((value,index,all)=>Boolean(value)&&all.indexOf(value)===index).slice(0,8);
   await supabaseDelete(env,"product_images","product_id="+eq(productId));
   if(finalGallery.length)await supabaseInsert(env,"product_images",finalGallery.map((image_url,index)=>({id:id(),product_id:productId,image_url,is_primary:index===0,sort_order:index})));
   return json({success:true,id:productId,images:finalGallery.length});
  }

  if(action==="stock"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const productId=text(b.product_id,80),qty=num(b.quantity),type=text(b.movement_type,20),unitCost=num(b.unit_cost);
   if(!productId||!Number.isSafeInteger(qty)||qty<0||qty>1000000||((type==="in"||type==="out")&&qty<=0)||!["in","out","adjust"].includes(type))return json({error:"La quantité doit être un nombre entier compris entre 0 et 1 000 000 (strictement supérieur à zéro pour une entrée ou une sortie)."},400);
   if(!Number.isSafeInteger(unitCost)||unitCost<0||unitCost>100000000)return json({error:"Le coût d’achat unitaire doit être un montant entier compris entre 0 et 100 000 000 F CFA."},400);
   try{
    const result=await supabaseRpc<any>(env,"apply_stock_movement_atomic",{
     p_product_id:productId,p_quantity:qty,p_movement_type:type,p_note:text(b.note,300),
     p_unit_cost:unitCost,p_shop_id:actor.shop_id
    });
    return json({success:true,stock:num(result?.stock)});
   }catch(error){
    const message=String(error);
    if(message.includes("Stock insuffisant"))return json({error:"Stock insuffisant."},409);
    if(message.includes("Article introuvable"))return json({error:"Article introuvable ou inaccessible."},404);
    return json({error:"Le mouvement de stock n'a pas été enregistré.",detail:message.slice(0,300)},500);
   }
  }

  if(action==="invoice"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const rawItems=Array.isArray(b.items)?b.items as Record<string,unknown>[]:[];
   if(!rawItems.length)return json({error:"La facture est vide."},400);
   const groupedItems=new Map<string,Record<string,unknown>>();
   rawItems.forEach((item)=>{const key=text(item.product_id,80)||("custom:"+id());const previous=groupedItems.get(key);groupedItems.set(key,previous?{...previous,quantity:num(previous.quantity)+num(item.quantity)}:item);});
   const items=Array.from(groupedItems.values());
   const normalized:any[]=[];let subtotal=0;
   for(const item of items){
    const productId=text(item.product_id,80);
    const shopFilter=actor.shop_id?("&shop_id="+eq(actor.shop_id)):"&shop_id=is.null";
    const product=productId?(await supabaseSelect<any>(env,"products","select=id,name,stock,sale_price,promo_price,purchase_price&id="+eq(productId)+"&active=eq.true"+shopFilter+"&limit=1"))[0]:null;
    if(productId&&!product)return json({error:"Un article de la facture est introuvable ou inaccessible."},404);
    const name=product?text(product.name,160):text(item.name,160),qty=num(item.quantity);
    const price=product?(product.promo_price!=null?num(product.promo_price):num(product.sale_price)):num(item.unit_price),unitCost=product?num(product.purchase_price):0;
    if(!name||!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<0)return json({error:"Un article de la facture est invalide."},400);
    const line=Math.round(price*qty);subtotal+=line;normalized.push({id:id(),product_id:product?text(product.id,80):null,product_name:name,quantity:qty,unit_price:price,line_total:line,unit_cost:unitCost});
   }
   const phone=text(b.customer_phone,40),customerName=text(b.customer_name,160);
   const customerShopFilter=actor.shop_id?("&shop_id="+eq(actor.shop_id)):"&shop_id=is.null";
   let customer=phone?(await supabaseSelect<any>(env,"customers","select=*&phone="+eq(phone)+customerShopFilter+"&limit=1"))[0]||null:null;
   const manualDiscount=Math.max(0,Math.min(subtotal,Math.round(num(b.discount)))),requestedPoints=Math.max(0,Math.floor(num(b.loyalty_points_to_redeem)));
   const pointsRedeemed=customer?Math.min(requestedPoints,Math.max(0,num(customer.loyalty_points)),Math.floor((subtotal-manualDiscount)/10)):0;
   const discount=manualDiscount+pointsRedeemed*10,total=subtotal-discount,pointsEarned=(customer||(phone&&customerName))?Math.floor(total/1000):0;
   const invoiceId=id(),invoiceNo="SBC-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+invoiceId.slice(0,6).toUpperCase();
   const idempotencyKey=text(b.idempotency_key,100);if(!idempotencyKey)return json({error:"Clé de sécurité de facture absente. Réessaie la vente."},400);
   const invoicePayload={id:invoiceId,invoice_number:invoiceNo,idempotency_key:idempotencyKey,customer_name:customerName,customer_phone:phone,subtotal,discount,total,payment_method:text(b.payment_method,40)||"Espèces",loyalty_points_earned:pointsEarned,loyalty_points_redeemed:pointsRedeemed};
   let invoice:any;
   try{
    invoice=await supabaseRpc<any>(env,"create_invoice_atomic",{p_invoice:invoicePayload,p_items:normalized,p_shop_id:actor.shop_id});
   }catch(error){
    const message=String(error);
    if(message.includes("Stock insuffisant"))return json({error:message.match(/Stock insuffisant[^"]*/)?.[0]||"Stock insuffisant. Actualisez la caisse."},409);
    if(message.includes("introuvable ou inaccessible"))return json({error:"Un article de la facture est introuvable ou inaccessible."},404);
    return json({error:"La vente n'a pas été enregistrée. Aucune facture ni sortie de stock n'a été conservée.",detail:message.slice(0,300)},500);
   }
   if(invoice?._idempotent_replay===true){
    const replayItems=await supabaseSelect<any>(env,"invoice_items","select=*&invoice_id="+eq(invoice.id)+"&order=created_at.asc");
    return json({success:true,idempotent_replay:true,invoice:{...invoice,items:replayItems}},200);
   }
   return json({success:true,invoice:{...invoice,items:normalized,customer_tier:invoice.customer_tier||null}},201);
  }

  if(action==="create_order"){
   const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Origine de commande refusée."},403);
   if(!await publicRateLimit(env,request,8))return json({error:"Trop de demandes depuis cette connexion. Réessayez plus tard."},429,{"Retry-After":"3600"});
   const customerName=text(b.customer_name,160),phone=text(b.customer_phone,40),phoneDigits=phone.replace(/\D/g,""),customerEmail=text(b.customer_email,160).toLowerCase(),items=Array.isArray(b.items)?b.items as Record<string,unknown>[]:[];
   if(customerName.length<2||phoneDigits.length<8||phoneDigits.length>15||!items.length)return json({error:"Indiquez un nom valide, un téléphone valide et au moins un article."},400);
   if(customerEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))return json({error:"L’adresse e-mail indiquée n’est pas valide."},400);
   if(items.length>15)return json({error:"Une commande ne peut pas dépasser 15 références différentes."},400);
   const groupedOrderItems=new Map<string,{quantity:number;offerId:string;offerQuantity:number}>();
   for(const item of items){const productId=text(item.product_id,80),qty=num(item.quantity),offerId=text(item.live_offer_id,80),offerQuantity=offerId?num(item.live_offer_quantity):0;if(!productId||!Number.isInteger(qty)||qty<=0||!Number.isInteger(offerQuantity)||offerQuantity<0||offerQuantity>qty||(!offerId&&offerQuantity>0))return json({error:"Chaque quantité doit être un nombre entier positif."},400);const previous=groupedOrderItems.get(productId);if(previous&&previous.offerId!==offerId)return json({error:"Un article ne peut pas mélanger plusieurs offres Live dans une même ligne de commande."},400);groupedOrderItems.set(productId,{quantity:(previous?.quantity||0)+qty,offerId:offerId||previous?.offerId||"",offerQuantity:(previous?.offerQuantity||0)+offerQuantity});}
   if(Array.from(groupedOrderItems.values()).some(item=>item.quantity>20))return json({error:"La quantité totale d’un même article ne peut pas dépasser 20."},400);
   const orderCreator=await currentAdminIdentity(request,env),shopId=orderCreator?.shop_id||null;
   const sourceLiveSessionId=text(b.source_live_session_id,80);
   if(sourceLiveSessionId){if(!/^[0-9a-f-]{36}$/i.test(sourceLiveSessionId))return json({error:"Référence du direct invalide."},400);const liveSession=(await supabaseSelect<any>(env,"live_sessions","select=id,status,shop_id&id=eq."+sourceLiveSessionId+"&status=eq.live&limit=1"))[0];if(!liveSession||liveSession.shop_id!==shopId)return json({error:"Le direct associé à cette commande est terminé ou inaccessible."},409);}
   const shopFilter=shopId?eq(shopId):"is.null";
   const normalized:any[]=[];let subtotal=0;let liveOfferId:string|null=null;
   for(const [productId,entry] of groupedOrderItems){
    const qty=entry.quantity;
    const product=(await supabaseSelect<any>(env,"products","select=id,name,sku,stock,sale_price,promo_price&id="+eq(productId)+"&active=eq.true&shop_id="+shopFilter+"&limit=1"))[0];
    if(!product)return json({error:"Un article du panier n'existe plus ou n'appartient pas à cette boutique."},404);
    if(num(product.stock)<qty)return json({error:"Stock insuffisant pour "+text(product.name,160)+"."},409);
    const rawPrice=product.promo_price!=null?num(product.promo_price):num(product.sale_price);
    if(!Number.isFinite(rawPrice)||rawPrice<0)return json({error:"Le prix de cet article est invalide. Contactez la boutique."},409);
    const regularPrice=Math.round(rawPrice);
    const addLine=(lineQty:number,price:number,offerId:string|null)=>{if(lineQty<=0)return;const line=price*lineQty,nextSubtotal=subtotal+line;if(!Number.isSafeInteger(line)||!Number.isSafeInteger(nextSubtotal))throw new Error("Le montant de la commande dépasse la limite autorisée.");subtotal=nextSubtotal;normalized.push({productId,name:text(product.name,160),sku:text(product.sku,80),qty:lineQty,price,line,offerId});};
    if(entry.offerId){
     if(liveOfferId&&liveOfferId!==entry.offerId)return json({error:"Une commande ne peut utiliser qu’une seule offre flash à la fois."},400);
     const offer=(await supabaseSelect<any>(env,"live_offers","select=id,session_id,product_id,live_price,quantity_limit,starts_at,ends_at,status,shop_id&id=eq."+eq(entry.offerId)+"&status=eq.active&starts_at=lte."+encodeURIComponent(new Date().toISOString())+"&ends_at=gt."+encodeURIComponent(new Date().toISOString())+"&shop_id="+shopFilter+"&limit=1"))[0];
     if(!offer||offer.product_id!==productId||offer.shop_id!==shopId||!sourceLiveSessionId||offer.session_id!==sourceLiveSessionId)return json({error:"Cette offre Live est expirée ou indisponible."},409);
     const session=(await supabaseSelect<any>(env,"live_sessions","select=id,status&id=eq."+encodeURIComponent(offer.session_id)+"&status=eq.live&limit=1"))[0];
     if(!session)return json({error:"Le direct associé à cette offre est terminé."},409);
     if(entry.offerQuantity<1||entry.offerQuantity>qty)return json({error:"Quantité de l’offre Live invalide."},400);
     const offerPrice=Number(offer.live_price);if(!Number.isSafeInteger(offerPrice)||offerPrice<0||offerPrice>=regularPrice)return json({error:"Prix de l’offre Live invalide."},409);
     addLine(entry.offerQuantity,offerPrice,entry.offerId);addLine(qty-entry.offerQuantity,regularPrice,null);liveOfferId=entry.offerId;
    }else addLine(qty,regularPrice,null);
   }
   const rawDeliveryFee=orderCreator?num(b.delivery_fee):0;if(!Number.isSafeInteger(rawDeliveryFee)||rawDeliveryFee<0||rawDeliveryFee>10000000)return json({error:"Les frais de livraison doivent être un montant entier compris entre 0 et 10 000 000 F CFA."},400);const deliveryFee=orderCreator?rawDeliveryFee:0,total=subtotal+deliveryFee;if(!Number.isSafeInteger(total))return json({error:"Le total de la commande dépasse la limite autorisée."},400);const orderId=id();
   const orderNo="SBC-CMD-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+orderId.slice(0,6).toUpperCase();
   const orderPayload={id:orderId,order_number:orderNo,customer_name:customerName,customer_phone:phone,customer_email:customerEmail,delivery_address:text(b.delivery_address,500),delivery_zone:text(b.delivery_zone,120),notes:text(b.notes,1000),subtotal,delivery_fee:deliveryFee,total,delivery_fee_confirmed:Boolean(orderCreator),source_live_session_id:sourceLiveSessionId||null};
   const itemPayload=normalized.map(it=>({id:id(),product_id:it.productId,product_name:it.name,sku:it.sku,quantity:it.qty,unit_price:it.price,line_total:it.line,live_offer_id:it.offerId}));
   let order:any;
   try{
    order=(liveOfferId||sourceLiveSessionId)
     ?await supabaseRpc<any>(env,"create_order_with_live_offer_atomic",{p_order:orderPayload,p_items:itemPayload,p_shop_id:shopId,p_live_offer_id:liveOfferId})
     :await supabaseRpc<any>(env,"create_order_atomic",{p_order:orderPayload,p_items:itemPayload,p_shop_id:shopId});
   }catch(error){
    const message=String(error).toLowerCase();
    if(liveOfferId&&(message.includes("quota")||message.includes("offre live")||message.includes("terminée")))return json({error:"Le quota de l’offre flash est épuisé ou l’offre vient de se terminer. Actualisez le direct."},409);
    throw error;
   }
   try{
    const customerIdentity=await currentCustomer(request,env);
    if(customerIdentity){
     const accountCustomer=customerIdentity.customer;
     const normalizedPhone=(value:string)=>value.replace(/\D/g,"");
     const orderEmail=text(b.customer_email,160).toLowerCase();
     if((orderEmail&&orderEmail===String(accountCustomer.email||"").toLowerCase())||normalizedPhone(phone)===normalizedPhone(String(accountCustomer.phone||""))){
      await supabaseUpdate(env,"orders","id="+eq(orderId)+"&shop_id=is.null",{customer_id:accountCustomer.id});
     }
    }
   }catch{ /* La commande confirmée reste valide même si le rattachement du compte échoue. */ }
   return json({success:true,order:{...order,items:normalized}},201);
  }

  if(action==="track_order"){
   const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Origine de requête refusée."},403);
   if(!await publicRateLimit(env,request,12))return json({error:"Trop de vérifications depuis cette connexion. Réessayez plus tard."},429,{"Retry-After":"3600"});
   const orderNo=text(b.order_number,80).toUpperCase(),phone=text(b.customer_phone,40).replace(/[^0-9]/g,"");
   if(!orderNo||phone.length<8)return json({error:"Numéro de commande et téléphone valides obligatoires."},400);
   const order=(await supabaseSelect<any>(env,"orders","select=id,order_number,customer_phone,status,payment_status,subtotal,delivery_fee,delivery_fee_confirmed,total,created_at,estimated_delivery_at,delivered_at&order_number="+eq(orderNo)+"&limit=1"))[0];
   if(!order||String(order.customer_phone||"").replace(/[^0-9]/g,"")!==phone)return json({error:"Commande introuvable. Vérifiez le numéro de commande et le téléphone utilisés."},404);
   const [items,timeline]=await Promise.all([
    supabaseSelect<any>(env,"order_items","select=product_name,quantity&order_id="+eq(order.id)),
    supabaseSelect<any>(env,"order_status_history","select=event_type,status,payment_status,changed_at&order_id="+eq(order.id)+"&order=changed_at.asc,id.asc")
   ]);
   return json({success:true,order:{...order,items,timeline}});
  }

  if(action==="order_eta"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const orderId=text(b.order_id,80),raw=text(b.estimated_delivery_at,80);
   if(!orderId)return json({error:"Référence de commande absente."},400);
   let estimatedDeliveryAt:string|null=null;
   if(raw){
    const parsed=new Date(raw);
    if(!Number.isFinite(parsed.getTime()))return json({error:"Date de livraison invalide."},400);
    estimatedDeliveryAt=parsed.toISOString();
   }
   const shopFilter=actor.shop_id?eq(actor.shop_id):"is.null";
   const order=(await supabaseSelect<any>(env,"orders","select=id,order_number,shop_id,customer_id&id="+eq(orderId)+"&shop_id="+shopFilter+"&limit=1"))[0];
   if(!order)return json({error:"Commande introuvable ou inaccessible."},404);
   await supabaseUpdate(env,"orders","id="+eq(orderId)+"&shop_id="+shopFilter,{estimated_delivery_at:estimatedDeliveryAt,updated_at:new Date().toISOString()});
   let customerNotified=false;
   try{
    const linkedCustomerId=text(order.customer_id,100);
    if(linkedCustomerId){
     await supabaseInsert(env,"customer_notifications",{
      id:id(),customer_id:linkedCustomerId,order_id:orderId,shop_id:actor.shop_id||null,
      notification_type:"delivery_estimate",
      title:estimatedDeliveryAt?"Date de livraison mise à jour":"Date de livraison retirée",
      message:estimatedDeliveryAt?"La livraison de votre commande "+text(order.order_number,80)+" est prévue le "+new Date(estimatedDeliveryAt).toLocaleString("fr-FR")+".":"La date prévisionnelle de livraison de votre commande "+text(order.order_number,80)+" a été retirée.",
      created_at:new Date().toISOString()
     });
     customerNotified=true;
    }
   }catch{ /* La date de livraison reste enregistrée si la notification échoue. */ }
   let auditLogged=false;
   try{
    await supabaseInsert(env,"admin_audit_logs",{actor_email:actor.email,action:"order_delivery_estimate_update",shop_id:actor.shop_id||null,details:{order_id:orderId,order_number:order.order_number,estimated_delivery_at:estimatedDeliveryAt}});
    auditLogged=true;
   }catch{}
   return json({success:true,audit_logged:auditLogged,audit_warning:auditLogged?undefined:"La date est enregistrée, mais sa trace d'audit n'a pas pu être sauvegardée."});
  }

  if(action==="order_delivery_fee"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const orderId=text(b.order_id,80),deliveryFee=num(b.delivery_fee);
   if(!orderId||!Number.isSafeInteger(deliveryFee)||deliveryFee<0||deliveryFee>10000000)return json({error:"Montant des frais de livraison invalide."},400);
   const result=await supabaseRpc<any>(env,"update_order_delivery_fee_atomic",{
    p_order_id:orderId,p_shop_id:actor.shop_id||null,p_delivery_fee:deliveryFee
   });
   if(!result?.success)return json({error:result?.error||"Impossible de confirmer les frais de livraison."},409);
   let customerNotified=false;
   try{
    const linkedCustomerId=text(result.order?.customer_id,100);
    if(linkedCustomerId){
     await supabaseInsert(env,"customer_notifications",{
      id:id(),customer_id:linkedCustomerId,order_id:orderId,shop_id:actor.shop_id||null,
      notification_type:"delivery_fee_confirmed",
      title:"Frais de livraison confirmés",
      message:"Les frais de livraison de la commande "+text(result.order?.order_number,80)+" sont de "+deliveryFee.toLocaleString("fr-FR")+" F CFA. Total à régler : "+num(result.order?.total).toLocaleString("fr-FR")+" F CFA.",
      created_at:new Date().toISOString()
     });
     customerNotified=true;
    }
   }catch{ /* La confirmation des frais reste valide si la notification échoue. */ }
   let auditLogged=false;
   try{
    await supabaseInsert(env,"admin_audit_logs",{actor_email:actor.email,action:"order_delivery_fee_update",shop_id:actor.shop_id||null,details:{order_id:orderId,delivery_fee:deliveryFee,total:result.order?.total}});
    auditLogged=true;
   }catch{}
   return json({success:true,order:result.order,audit_logged:auditLogged,audit_warning:auditLogged?undefined:"Les frais sont enregistrés, mais leur trace d'audit n'a pas pu être sauvegardée."});
  }

  if(action==="order_status"){
   const orderId=text(b.order_id,80),status=text(b.status,20),paymentStatus=text(b.payment_status,20),paymentMethod=text(b.payment_method,40)||"Non précisé";
   const actor=await currentAdminIdentity(request,env);
   if(paymentStatus&&actor?.role==="employee"&&actor.permissions?.finance!==true)return json({error:"La modification du statut de paiement nécessite la permission Comptabilité."},403);
   if(paymentStatus&& !["unpaid","paid"].includes(paymentStatus))return json({error:"État de paiement invalide."},400);
   if(paymentStatus==="paid"&&!["Orange Money","MTN Money","Moov Money","Wave","Visa","Espèces","Virement bancaire"].includes(paymentMethod))return json({error:"Choisis un mode de paiement valide."},400);
   if(!status&&!paymentStatus)return json({error:"Aucune modification demandée."},400);
   const order=(await supabaseSelect<any>(env,"orders","select=*&id="+eq(orderId)+"&shop_id="+(actor?.shop_id?eq(actor.shop_id):"is.null")+"&limit=1"))[0];
   if(!order)return json({error:"Commande introuvable."},404);
   const allowed:Record<string,string[]>={pending:["confirmed","cancelled"],confirmed:["preparing","cancelled"],preparing:["ready","cancelled"],ready:["delivered","cancelled"],delivered:[],cancelled:[]};
   if(status&&!allowed[String(order.status)]?.includes(status))return json({error:"Cette transition de statut n'est pas autorisée."},409);
   if(paymentStatus==="paid"&&(status==="cancelled"||(!status&&order.status==="cancelled")))return json({error:"Une commande annulée ne peut pas être marquée comme payée."},409);
   if(paymentStatus==="paid"&&order.delivery_fee_confirmed!==true)return json({error:"Confirme d’abord les frais de livraison, même si la livraison est gratuite, avant d’enregistrer le paiement."},409);
   const result=await supabaseRpc<any>(env,"update_order_status_atomic",{
    p_order_id:orderId,p_shop_id:actor?.shop_id||null,p_status:status||null,p_payment_status:paymentStatus||null,p_payment_method:paymentMethod
   });
   if(!result?.success)return json({error:result?.error||"Modification de la commande impossible."},409);
   let customerNotified=false;
   try{
    const linkedCustomerId=text(order.customer_id,100);
    if(linkedCustomerId){
     const statusLabels:Record<string,string>={confirmed:"confirmée",preparing:"en préparation",ready:"prête",delivered:"livrée",cancelled:"annulée"};
     const title=status?("Commande "+(statusLabels[status]||status)):"Paiement mis à jour";
     const detail=status?("Le statut de votre commande "+text(order.order_number,80)+" est maintenant : "+(statusLabels[status]||status)+"."):"Le paiement de votre commande "+text(order.order_number,80)+" est maintenant "+(paymentStatus==="paid"?"enregistré":"en attente")+".";
     await supabaseInsert(env,"customer_notifications",{
      id:id(),customer_id:linkedCustomerId,order_id:orderId,shop_id:actor?.shop_id||null,
      notification_type:status?"order_status":"payment_status",title,message:detail,created_at:new Date().toISOString()
     });
     customerNotified=true;
    }
   }catch{ /* La mise à jour de commande reste valide si la notification échoue. */ }
   let auditLogged=false;
   try{
    await supabaseInsert(env,"admin_audit_logs",{actor_email:actor?.email||"unknown",action:"order_status_update",shop_id:actor?.shop_id||null,details:{order_id:orderId,order_number:order.order_number,status_before:order.status,status_after:status||order.status,payment_before:order.payment_status,payment_after:paymentStatus||order.payment_status}});
    auditLogged=true;
   }catch{}
   return json({success:true,audit_logged:auditLogged,audit_warning:auditLogged?undefined:"La modification est enregistrée, mais sa trace d'audit n'a pas pu être sauvegardée."});
  }

  if(action==="refund_payment"){
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const paymentId=text(b.payment_id,100);
   if(!paymentId)return json({error:"Référence du paiement absente."},400);
   try{
    const result=await supabaseRpc<any>(env,"record_payment_refund_atomic",{
     p_payment_id:paymentId,p_shop_id:actor.shop_id||null,p_refund_id:id()
    });
    if(!result?.success)return json({error:"Le remboursement n'a pas été enregistré."},409);
    let auditLogged=false;
    try{
     await supabaseInsert(env,"admin_audit_logs",{actor_email:actor.email,action:"payment_refund_recorded",shop_id:actor.shop_id||null,details:{payment_id:paymentId,refund_id:result.refund_id,idempotent_replay:result.idempotent_replay===true}});
     auditLogged=true;
    }catch{}
    return json({success:true,idempotent_replay:result.idempotent_replay===true,refund_id:result.refund_id,audit_warning:auditLogged?undefined:"Le remboursement est enregistré, mais sa trace d'audit n'a pas pu être sauvegardée."},201);
   }catch(error){
    const message=String(error);
    if(message.includes("introuvable ou inaccessible"))return json({error:"Paiement introuvable ou inaccessible."},404);
    if(message.includes("Seul un paiement encaissé"))return json({error:"Ce paiement ne peut pas être remboursé dans son état actuel."},409);
    return json({error:"L'enregistrement du remboursement a échoué.",detail:message.slice(0,250)},500);
   }
  }

  if(action==="expense"){
   const label=text(b.label,160),amount=num(b.amount);
   if(!label||!Number.isSafeInteger(amount)||amount<=0||amount>1000000000)return json({error:"Le libellé est obligatoire et le montant doit être un entier compris entre 1 et 1 000 000 000 F CFA."},400);
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const row=(await supabaseInsert<any>(env,"expenses",{id:id(),label,category:text(b.category,80)||"Autres",amount,payment_method:text(b.payment_method,40),notes:text(b.note,500),shop_id:actor.shop_id}))[0];
   return json({success:true,id:row?.id},201);
  }

  if(action==="customer"){
   const name=text(b.name,160);if(!name)return json({error:"Le nom du client est obligatoire."},400);
   const actor=await currentAdminIdentity(request,env);
   if(!actor)return json({error:"Authentification administrateur requise."},401);
   const shopParam=actor.shop_id?"&shop_id="+eq(actor.shop_id):"&shop_id=is.null";
   const phone=text(b.phone,40),email=text(b.email,160);
   const existing=phone?(await supabaseSelect<any>(env,"customers","select=id&phone="+eq(phone)+shopParam+"&limit=1"))[0]:null;
   if(existing){await supabaseUpdate(env,"customers","id="+eq(existing.id)+shopParam,{name,email});return json({success:true,id:existing.id,updated:true});}
   const row=(await supabaseInsert<any>(env,"customers",{id:id(),name,phone,email,notes:text(b.notes,500),loyalty_points:0,lifetime_spend:0,loyalty_tier:"Fidèle",shop_id:actor.shop_id}))[0];
   return json({success:true,id:row?.id},201);
  }
  return json({error:"Action inconnue."},400);
 }catch(e){return json({error:"Opération Supabase impossible.",detail:String(e)},500)}
};
