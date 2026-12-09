import { currentAdminIdentity, Env as AdminEnv, originAllowed } from "./admin/_auth";
import { supabaseConfigured, supabaseSelect, SupabaseEnv } from "./_supabase";
interface Statement { bind(...values: (string | number | null)[]): Statement; first<T = Record<string, unknown>>(): Promise<T | null>; all<T = Record<string, unknown>>(): Promise<{ results: T[] }>; run(): Promise<{ success: boolean; meta?: { changes?: number } }> }
interface DB { prepare(sql: string): Statement; batch<T = unknown>(statements: Statement[]): Promise<T[]> }
interface Env extends SupabaseEnv { AUTH_DB: DB; SUPABASE_COMMERCE_ENABLED?: string }
const json=(data: unknown,status=200,extraHeaders:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...extraHeaders}});
const id=()=>crypto.randomUUID();
const text=(v:unknown,max=250)=>typeof v==="string"?v.trim().slice(0,max):"";
const num=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
async function bodyOf(req:Request){try{return await req.json() as Record<string,unknown>}catch{return null}}
export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(supabaseConfigured(env) && env.SUPABASE_COMMERCE_ENABLED === "true"){
  const identity=await currentAdminIdentity(request,env as unknown as AdminEnv);
  const admin=identity?.email || null;
  try{
   const products=await supabaseSelect<any>(env,"products",admin?"select=*&order=name.asc":"select=id,name,category,sale_price,promo_price,stock,image_url&active=eq.true&order=name.asc");
   if(!admin)return json({products});
   const [invoices,invoiceItems,expenses,movements,customers,live,loyalty,orders,orderItems]=await Promise.all([
    supabaseSelect<any>(env,"invoices","select=*&order=created_at.desc&limit=100"),
    supabaseSelect<any>(env,"invoice_items","select=*&order=created_at.asc"),
    supabaseSelect<any>(env,"expenses","select=*&order=created_at.desc&limit=100"),
    supabaseSelect<any>(env,"stock_movements","select=*&order=created_at.desc&limit=100"),
    supabaseSelect<any>(env,"customers","select=*&order=name.asc"),
    supabaseSelect<any>(env,"live_sessions","select=*&order=created_at.desc&limit=20"),
    supabaseSelect<any>(env,"loyalty_transactions","select=*&order=created_at.desc&limit=100"),
    supabaseSelect<any>(env,"orders","select=*&order=created_at.desc&limit=200"),
    supabaseSelect<any>(env,"order_items","select=*")
   ]);
   const productById=new Map(products.map((p:any)=>[p.id,p]));
   const customerById=new Map(customers.map((c:any)=>[c.id,c]));
   const invoiceRows=invoices.map((invoice:any)=>({...invoice,items:invoiceItems.filter((it:any)=>it.invoice_id===invoice.id)}));
   const orderRows=orders.map((order:any)=>({...order,items:orderItems.filter((it:any)=>it.order_id===order.id)}));
   const movementRows=movements.map((m:any)=>({...m,product_name:productById.get(m.product_id)?.name||""}));
   const loyaltyRows=loyalty.map((t:any)=>({...t,customer_name:customerById.get(t.customer_id)?.name||"",phone:customerById.get(t.customer_id)?.phone||""}));
   const paid=invoices.filter((x:any)=>x.status==="paid");
   const today=new Date().toISOString().slice(0,10);
   const month=today.slice(0,7);
   const sum=(rows:any[],field:string)=>rows.reduce((n,x)=>n+num(x[field]),0);
   const todayInvoices=paid.filter((x:any)=>String(x.created_at||"").slice(0,10)===today);
   const monthInvoices=paid.filter((x:any)=>String(x.created_at||"").slice(0,7)===month);
   const monthExpenses=expenses.filter((x:any)=>String(x.created_at||"").slice(0,7)===month);
   const gross=(rows:any[])=>rows.reduce((n,invoice)=>n+invoiceItems.filter((it:any)=>it.invoice_id===invoice.id).reduce((v,it)=>v+num(it.line_total)-num(it.unit_cost)*num(it.quantity),0),0);
   const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-(6-i));return d.toISOString().slice(0,10)});
   const salesByDay=days.map(day=>({day,total:sum(paid.filter((x:any)=>String(x.created_at||"").slice(0,10)===day),"total")}));
   const paymentMap=new Map<string,number>();paid.forEach((x:any)=>paymentMap.set(x.payment_method||"Autre",(paymentMap.get(x.payment_method||"Autre")||0)+num(x.total)));
   const topMap=new Map<string,{product_name:string;quantity:number;revenue:number}>();
   monthInvoices.forEach((invoice:any)=>invoiceItems.filter((it:any)=>it.invoice_id===invoice.id).forEach((it:any)=>{const k=it.product_name;const v=topMap.get(k)||{product_name:k,quantity:0,revenue:0};v.quantity+=num(it.quantity);v.revenue+=num(it.line_total);topMap.set(k,v)}));
   const employee=identity?.role==="employee";
   const can=(key:string)=>!employee || identity?.permissions?.[key]===true;
   const showProducts=can("products")||can("stock")||can("pos")||can("orders");
   const showInvoices=can("invoices")||can("pos")||can("reports");
   const showCustomers=can("customers")||can("pos")||can("loyalty");
   const showFinance=can("finance")||can("reports");
   return json({
    products:showProducts?products:[],
    invoices:showInvoices?invoiceRows:[],
    orders:can("orders")?orderRows:[],
    expenses:can("finance")?expenses:[],
    movements:can("stock")?movementRows:[],
    customers:showCustomers?customers:[],
    live:can("live")?live:[],
    loyalty_transactions:can("loyalty")?loyaltyRows:[],
    sales_by_day:can("reports")?salesByDay:[],
    payment_summary:can("reports")?Array.from(paymentMap,([name,value])=>({name,value})).sort((a,b)=>b.value-a.value):[],
    top_products:can("reports")?Array.from(topMap.values()).sort((a,b)=>b.revenue-a.revenue).slice(0,10):[],
    month_summary:showFinance?{revenue:sum(monthInvoices,"total"),invoice_count:monthInvoices.length,expenses:sum(monthExpenses,"amount"),gross_profit:gross(monthInvoices)}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0},
    summary:showFinance?{revenue:sum(todayInvoices,"total"),invoice_count:todayInvoices.length,expenses:sum(expenses.filter((x:any)=>String(x.created_at||"").slice(0,10)===today),"amount"),gross_profit:gross(todayInvoices)}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0}
   });
  }catch(e){return json({error:"Lecture Supabase impossible.",detail:String(e)},500)}
 }

 const identity=await currentAdminIdentity(request,env as unknown as AdminEnv);
 const admin=identity?.email || null;
 if(!admin){
  try{const products=await env.AUTH_DB.prepare("SELECT id,name,category,sale_price,promo_price,stock,image_url FROM products WHERE active=1 ORDER BY name").all();return json({products:products.results});}
  catch(e){return json({error:"Catalogue indisponible."},500)}
 }
 try{
  const [products,invoices,expenses,movements,customers,live,items,loyalty,salesByDay,paymentSummary,topProducts,monthSummary,monthExpenses,monthGrossProfit,orders,orderItems]=await Promise.all([
   env.AUTH_DB.prepare("SELECT * FROM products WHERE active=1 ORDER BY name").all(),
   env.AUTH_DB.prepare("SELECT * FROM invoices ORDER BY created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT * FROM expenses ORDER BY created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT m.*,p.name AS product_name FROM stock_movements m JOIN products p ON p.id=m.product_id ORDER BY m.created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT * FROM customers ORDER BY name").all(),
   env.AUTH_DB.prepare("SELECT * FROM live_sessions ORDER BY created_at DESC LIMIT 20").all(),
   env.AUTH_DB.prepare("SELECT * FROM invoice_items ORDER BY rowid").all(),
   env.AUTH_DB.prepare("SELECT t.*,c.name AS customer_name,c.phone FROM loyalty_transactions t JOIN customers c ON c.id=t.customer_id ORDER BY t.created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT date(created_at) AS day,COALESCE(SUM(total),0) AS total FROM invoices WHERE status='paid' AND date(created_at)>=date('now','localtime','-6 days') GROUP BY date(created_at) ORDER BY day").all(),
   env.AUTH_DB.prepare("SELECT payment_method AS name,COALESCE(SUM(total),0) AS value FROM invoices WHERE status='paid' GROUP BY payment_method ORDER BY value DESC").all(),
   env.AUTH_DB.prepare("SELECT ii.product_name,COALESCE(SUM(ii.quantity),0) AS quantity,COALESCE(SUM(ii.line_total),0) AS revenue FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id WHERE i.status='paid' AND date(i.created_at)>=date('now','-29 days') GROUP BY ii.product_name ORDER BY revenue DESC LIMIT 10").all(),
   env.AUTH_DB.prepare("SELECT COALESCE(SUM(total),0) AS revenue,COUNT(*) AS invoice_count FROM invoices WHERE status='paid' AND date(created_at)>=date('now','start of month')").first(),
   env.AUTH_DB.prepare("SELECT COALESCE(SUM(amount),0) AS expenses FROM expenses WHERE date(created_at)>=date('now','start of month')").first(),
   env.AUTH_DB.prepare("SELECT COALESCE(SUM(ii.line_total-(ii.unit_cost*ii.quantity)),0) AS gross_profit FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id WHERE i.status='paid' AND date(i.created_at)>=date('now','start of month')").first(),
   env.AUTH_DB.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200").all(),
   env.AUTH_DB.prepare("SELECT * FROM order_items ORDER BY rowid").all()
  ]);
  const totals=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS invoice_count FROM invoices WHERE status='paid' AND date(created_at)=date('now','localtime')").first();
  const cost=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(amount),0) AS expenses FROM expenses WHERE date(created_at)=date('now','localtime')").first();
  const margin=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(ii.line_total-(ii.unit_cost*ii.quantity)),0) AS gross_profit FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id WHERE i.status='paid' AND date(i.created_at)=date('now','localtime')").first();
  const invoicesWithItems=invoices.results.map((invoice:any)=>({...invoice,items:items.results.filter((item:any)=>item.invoice_id===invoice.id)}));
  const ordersWithItems=orders.results.map((order:any)=>({...order,items:orderItems.results.filter((item:any)=>item.order_id===order.id)}));
  const employee=identity?.role==="employee";
  const can=(key:string)=>!employee || identity?.permissions?.[key]===true;
  const showProducts=can("products")||can("stock")||can("pos")||can("orders");
  const showInvoices=can("invoices")||can("pos")||can("reports");
  const showCustomers=can("customers")||can("pos")||can("loyalty");
  const showFinance=can("finance")||can("reports");
  return json({
   products:showProducts?products.results:[],
   invoices:showInvoices?invoicesWithItems:[],
   orders:can("orders")?ordersWithItems:[],
   expenses:can("finance")?expenses.results:[],
   movements:can("stock")?movements.results:[],
   customers:showCustomers?customers.results:[],
   live:can("live")?live.results:[],
   loyalty_transactions:can("loyalty")?loyalty.results:[],
   sales_by_day:can("reports")?salesByDay.results:[],
   payment_summary:can("reports")?paymentSummary.results:[],
   top_products:can("reports")?topProducts.results:[],
   month_summary:showFinance?{...(monthSummary||{revenue:0,invoice_count:0}),expenses:num(monthExpenses?.expenses),gross_profit:num(monthGrossProfit?.gross_profit)}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0},
   summary:showFinance?{...totals,...cost,...margin}:{revenue:0,invoice_count:0,expenses:0,gross_profit:0}
  });
 }catch(e){return json({error:"Lecture des données impossible.",detail:String(e)},500)}
};
export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 const b=await bodyOf(request); if(!b)return json({error:"Données invalides."},400);
 if(!originAllowed(request))return json({error:"Origine de requête refusée."},403);
 const action=text(b.action,40);
 if(action!=="create_order"){
  const actor=await currentAdminIdentity(request,env as unknown as AdminEnv);
  if(!actor)return json({error:"Authentification administrateur requise."},401);
  const requiredPermission:Record<string,string>={save_product:"products",stock:"stock",invoice:"pos",order_status:"orders",expense:"finance",customer:"customers"};
  const required=requiredPermission[action];
  if(!required)return json({error:"Action non autorisée."},403);
  if(actor.role==="employee" && actor.permissions?.[required]!==true)return json({error:"Cette opération n'est pas autorisée pour ton compte."},403);
 }
 try{
  if(action==="save_product"){
   const name=text(b.name,160); if(!name)return json({error:"Le nom de l'article est obligatoire."},400);
   const productId=text(b.id,80)||id(); const sku=text(b.sku,80)||("SBC-"+productId.slice(0,8).toUpperCase()); const barcode=text(b.barcode,100)||null;
   const exists=await env.AUTH_DB.prepare("SELECT id FROM products WHERE id=?").bind(productId).first<{id:string}>();
   if(exists){
    await env.AUTH_DB.prepare("UPDATE products SET name=?,sku=?,barcode=?,category=?,description=?,purchase_price=?,sale_price=?,promo_price=?,stock_alert=?,size=?,color=?,image_url=?,supplier=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .bind(name,sku,barcode,text(b.category,80),text(b.description,2000),Math.round(num(b.purchase_price)),Math.round(num(b.sale_price)),b.promo_price===""||b.promo_price==null?null:Math.round(num(b.promo_price)),num(b.stock_alert),text(b.size,80),text(b.color,80),text(b.image_url,1000),text(b.supplier,160),productId).run();
   }else{
    await env.AUTH_DB.prepare("INSERT INTO products(id,name,sku,barcode,category,description,purchase_price,sale_price,promo_price,stock,stock_alert,size,color,image_url,supplier) VALUES(?,?,?,?,?,?,?,?,?,0,?,?,?,?,?)")
    .bind(productId,name,sku,barcode,text(b.category,80),text(b.description,2000),Math.round(num(b.purchase_price)),Math.round(num(b.sale_price)),b.promo_price===""||b.promo_price==null?null:Math.round(num(b.promo_price)),num(b.stock_alert),text(b.size,80),text(b.color,80),text(b.image_url,1000),text(b.supplier,160)).run();
   }
   return json({success:true,id:productId});
  }
  if(action==="stock"){
   const productId=text(b.product_id,80), qty=num(b.quantity), type=text(b.movement_type,20);
   if(!productId||!Number.isFinite(qty)||qty<0||((type==="in"||type==="out")&&qty<=0)||!["in","out","adjust"].includes(type))return json({error:"Mouvement de stock invalide."},400);
   const product=await env.AUTH_DB.prepare("SELECT stock FROM products WHERE id=? AND active=1").bind(productId).first<{stock:number}>();
   if(!product)return json({error:"Article introuvable."},404);
   const delta=type==="in"?qty:type==="out"?-qty:qty-num(product.stock);
   if(num(product.stock)+delta<0)return json({error:"Stock insuffisant."},409);
   await env.AUTH_DB.batch([
    env.AUTH_DB.prepare("UPDATE products SET stock=stock+?,purchase_price=CASE WHEN ?>0 THEN ? ELSE purchase_price END,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(delta,Math.round(num(b.unit_cost)),Math.round(num(b.unit_cost)),productId),
    env.AUTH_DB.prepare("INSERT INTO stock_movements(id,product_id,movement_type,quantity,note) VALUES(?,?,?,?,?)").bind(id(),productId,type,qty,text(b.note,300))
   ]);
   return json({success:true});
  }
  if(action==="invoice"){
   const items=Array.isArray(b.items)?b.items as Record<string,unknown>[]:[];
   if(!items.length)return json({error:"La facture est vide."},400);
   const normalized=[]; let subtotal=0;
   for(const item of items){
    const productId=text(item.product_id,80), qty=num(item.quantity);
    const product=productId?await env.AUTH_DB.prepare("SELECT id,name,stock,sale_price,promo_price,purchase_price FROM products WHERE id=? AND active=1").bind(productId).first<Record<string,unknown>>():null;
    const name=product?text(product.name,160):text(item.name,160);
    const price=product?(product.promo_price!=null?num(product.promo_price):num(product.sale_price)):num(item.unit_price);
    const unitCost=product?num(product.purchase_price):0;
    if(!name||qty<=0||price<0)return json({error:"Un article de la facture est invalide."},400);
    if(product&&num(product.stock)<qty)return json({error:"Stock insuffisant pour "+name+"."},409);
    const line=Math.round(price*qty); subtotal+=line; normalized.push({productId:product?text(product.id,80):null,name,qty,price,unitCost,line});
   }
   const phone=text(b.customer_phone,40); const customerName=text(b.customer_name,160);
   let customer=phone?await env.AUTH_DB.prepare("SELECT * FROM customers WHERE phone=? ORDER BY created_at LIMIT 1").bind(phone).first<Record<string,unknown>>():null;
   if(!customer&&phone&&customerName){const customerId=id();await env.AUTH_DB.prepare("INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,'','')").bind(customerId,customerName,phone).run();customer={id:customerId,name:customerName,phone,loyalty_points:0,lifetime_spend:0,loyalty_tier:"Fidèle"};}
   const manualDiscount=Math.max(0,Math.min(subtotal,Math.round(num(b.discount))));
   const requestedPoints=Math.max(0,Math.floor(num(b.loyalty_points_to_redeem)));
   const pointsBalance=customer?Math.max(0,num(customer.loyalty_points)):0;
   const pointsRedeemed=customer?Math.min(requestedPoints,pointsBalance,Math.floor((subtotal-manualDiscount)/10)):0;
   const discount=manualDiscount+(pointsRedeemed*10);
   const total=subtotal-discount; const pointsEarned=customer?Math.floor(total/1000):0;
   const invoiceId=id(); const invoiceNo="SBC-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+invoiceId.slice(0,6).toUpperCase();
   const stmts:Statement[]=[env.AUTH_DB.prepare("INSERT INTO invoices(id,invoice_number,customer_name,customer_phone,subtotal,discount,total,payment_method,status,loyalty_points_earned,loyalty_points_redeemed) VALUES(?,?,?,?,?,?,?,?, 'paid',?,?)").bind(invoiceId,invoiceNo,customerName,phone,subtotal,discount,total,text(b.payment_method,40)||"Espèces",pointsEarned,pointsRedeemed)];
   if(customer){
    const lifetimeSpend=num(customer.lifetime_spend)+total;
    const tier=lifetimeSpend>=500000?"VIP":lifetimeSpend>=250000?"Argent":lifetimeSpend>=100000?"Bronze":"Fidèle";
    stmts.push(env.AUTH_DB.prepare("UPDATE customers SET name=CASE WHEN ?<>'' THEN ? ELSE name END,loyalty_points=loyalty_points-?+?,lifetime_spend=?,loyalty_tier=? WHERE id=?").bind(customerName,customerName,pointsRedeemed,pointsEarned,lifetimeSpend,tier,text(customer.id,80)));
    if(pointsRedeemed)stmts.push(env.AUTH_DB.prepare("INSERT INTO loyalty_transactions(id,customer_id,invoice_id,points_delta,reason) VALUES(?,?,?,?,?)").bind(id(),text(customer.id,80),invoiceId,-pointsRedeemed,"Utilisation de points sur "+invoiceNo));
    if(pointsEarned)stmts.push(env.AUTH_DB.prepare("INSERT INTO loyalty_transactions(id,customer_id,invoice_id,points_delta,reason) VALUES(?,?,?,?,?)").bind(id(),text(customer.id,80),invoiceId,pointsEarned,"Points gagnés sur "+invoiceNo));
   }
   for(const it of normalized){
    stmts.push(env.AUTH_DB.prepare("INSERT INTO invoice_items(id,invoice_id,product_id,product_name,quantity,unit_price,line_total,unit_cost) VALUES(?,?,?,?,?,?,?,?)").bind(id(),invoiceId,it.productId,it.name,it.qty,it.price,it.line,it.unitCost));
    if(it.productId){stmts.push(env.AUTH_DB.prepare("UPDATE products SET stock=stock-?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(it.qty,it.productId));stmts.push(env.AUTH_DB.prepare("INSERT INTO stock_movements(id,product_id,movement_type,quantity,note) VALUES(?,?,?,?,?)").bind(id(),it.productId,"out",it.qty,"Vente "+invoiceNo));}
   }
   await env.AUTH_DB.batch(stmts);
   return json({success:true,invoice:{id:invoiceId,invoice_number:invoiceNo,customer_name:text(b.customer_name,160),customer_phone:text(b.customer_phone,40),subtotal,discount,total,payment_method:text(b.payment_method,40)||"Espèces",items:normalized,loyalty_points_earned:pointsEarned,loyalty_points_redeemed:pointsRedeemed,customer_tier:customer?(num(customer.lifetime_spend)+total>=500000?"VIP":num(customer.lifetime_spend)+total>=250000?"Argent":num(customer.lifetime_spend)+total>=100000?"Bronze":"Fidèle"):null,created_at:new Date().toISOString()}},201);
  }
  if(action==="create_order"){
   const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Origine de commande refusée."},403);
   const ip=request.headers.get("CF-Connecting-IP")||"unknown";const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));const ipHash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");const now=Math.floor(Date.now()/1000);
   await env.AUTH_DB.prepare("CREATE TABLE IF NOT EXISTS public_order_attempts (ip_hash TEXT NOT NULL, attempted_at INTEGER NOT NULL)").run();
   const recent=await env.AUTH_DB.prepare("SELECT COUNT(*) AS total FROM public_order_attempts WHERE ip_hash=? AND attempted_at>?").bind(ipHash,now-3600).first<{total:number}>();if(num(recent?.total)>=8)return json({error:"Trop de demandes depuis cette connexion. Réessayez plus tard."},429,{"Retry-After":"3600"});
   await env.AUTH_DB.prepare("INSERT INTO public_order_attempts(ip_hash,attempted_at) VALUES(?,?)").bind(ipHash,now).run();
   const customerName=text(b.customer_name,160), phone=text(b.customer_phone,40), items=Array.isArray(b.items)?b.items as Record<string,unknown>[]:[];
   if(!customerName||!phone||!items.length)return json({error:"Nom, téléphone et au moins un article sont obligatoires."},400);
   if(items.length>15)return json({error:"Une commande ne peut pas dépasser 15 références différentes."},400);
   const normalized=[] as {productId:string;name:string;sku:string;qty:number;price:number;line:number}[]; let subtotal=0;
   for(const item of items){
    const productId=text(item.product_id,80), qty=num(item.quantity);
    if(!productId||!Number.isInteger(qty)||qty<=0||qty>20)return json({error:"Chaque quantité doit être un nombre entier entre 1 et 20."},400);
    const product=await env.AUTH_DB.prepare("SELECT id,name,sku,stock,sale_price,promo_price FROM products WHERE id=? AND active=1").bind(productId).first<Record<string,unknown>>();
    if(!product)return json({error:"Un article du panier n'existe plus."},404);
    if(num(product.stock)<qty)return json({error:"Stock insuffisant pour "+text(product.name,160)+"."},409);
    const price=product.promo_price!=null?num(product.promo_price):num(product.sale_price), line=Math.round(price*qty);
    subtotal+=line; normalized.push({productId,name:text(product.name,160),sku:text(product.sku,80),qty,price,line});
   }
   const deliveryFee=Math.max(0,Math.round(num(b.delivery_fee))), total=subtotal+deliveryFee, orderId=id();
   const orderNo="SBC-CMD-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+orderId.slice(0,6).toUpperCase();
   const stmts:Statement[]=[env.AUTH_DB.prepare("INSERT INTO orders(id,order_number,customer_name,customer_phone,customer_email,delivery_address,delivery_zone,notes,status,payment_status,subtotal,delivery_fee,total) VALUES(?,?,?,?,?,?,?,?,'pending','unpaid',?,?,?)").bind(orderId,orderNo,customerName,phone,text(b.customer_email,160),text(b.delivery_address,500),text(b.delivery_zone,120),text(b.notes,1000),subtotal,deliveryFee,total)];
   for(const item of normalized)stmts.push(env.AUTH_DB.prepare("INSERT INTO order_items(id,order_id,product_id,product_name,sku,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?)").bind(id(),orderId,item.productId,item.name,item.sku,item.qty,item.price,item.line));
   await env.AUTH_DB.batch(stmts);
   return json({success:true,order:{id:orderId,order_number:orderNo,customer_name:customerName,customer_phone:phone,subtotal,delivery_fee:deliveryFee,total,status:"pending",payment_status:"unpaid",items:normalized}},201);
  }
  if(action==="track_order"){
   const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Origine de requête refusée."},403);
   const orderNo=text(b.order_number,80).toUpperCase(), phone=text(b.customer_phone,40).replace(/[^0-9]/g,"");
   if(!orderNo||phone.length<8)return json({error:"Numéro de commande et téléphone valides obligatoires."},400);
   const ip=request.headers.get("CF-Connecting-IP")||"unknown";const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));const ipHash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");const now=Math.floor(Date.now()/1000);
   await env.AUTH_DB.prepare("CREATE TABLE IF NOT EXISTS public_order_attempts (ip_hash TEXT NOT NULL, attempted_at INTEGER NOT NULL)").run();
   const recent=await env.AUTH_DB.prepare("SELECT COUNT(*) AS total FROM public_order_attempts WHERE ip_hash=? AND attempted_at>?").bind(ipHash,now-3600).first<{total:number}>();if(num(recent?.total)>=12)return json({error:"Trop de vérifications depuis cette connexion. Réessayez plus tard."},429,{"Retry-After":"3600"});
   await env.AUTH_DB.prepare("INSERT INTO public_order_attempts(ip_hash,attempted_at) VALUES(?,?)").bind(ipHash,now).run();
   const order=await env.AUTH_DB.prepare("SELECT id,order_number,customer_phone,status,payment_status,total,created_at FROM orders WHERE order_number=?").bind(orderNo).first<Record<string,unknown>>();
   const savedPhone=String(order?.customer_phone||"").replace(/[^0-9]/g,"");
   if(!order||savedPhone!==phone)return json({error:"Commande introuvable. Vérifiez le numéro de commande et le téléphone utilisés."},404);
   const items=(await env.AUTH_DB.prepare("SELECT product_name,quantity FROM order_items WHERE order_id=?").bind(String(order.id)).all<Record<string,unknown>>()).results;
   return json({success:true,order:{order_number:order.order_number,status:order.status,payment_status:order.payment_status,total:order.total,created_at:order.created_at,items}});
  }
  if(action==="order_status"){
   const orderId=text(b.order_id,80), status=text(b.status,20), paymentStatus=text(b.payment_status,20);
   const order=await env.AUTH_DB.prepare("SELECT * FROM orders WHERE id=?").bind(orderId).first<Record<string,unknown>>();
   if(!order)return json({error:"Commande introuvable."},404);
   const allowed:Record<string,string[]>={pending:["confirmed","cancelled"],confirmed:["preparing","cancelled"],preparing:["ready","cancelled"],ready:["delivered","cancelled"],delivered:[],cancelled:[]};
   const stmts:Statement[]=[];
   if(status){
    if(!allowed[String(order.status)]?.includes(status))return json({error:"Cette transition de statut n'est pas autorisée."},409);
    const lines=(await env.AUTH_DB.prepare("SELECT * FROM order_items WHERE order_id=?").bind(orderId).all<Record<string,unknown>>()).results;
    if(status==="confirmed"&&!Number(order.stock_reserved)){
     for(const line of lines){if(!line.product_id)continue;const product=await env.AUTH_DB.prepare("SELECT name,stock FROM products WHERE id=? AND active=1").bind(String(line.product_id)).first<Record<string,unknown>>();if(!product||num(product.stock)<num(line.quantity))return json({error:"Stock insuffisant pour confirmer "+text(line.product_name,160)+"."},409);}
     for(const line of lines){if(!line.product_id)continue;stmts.push(env.AUTH_DB.prepare("UPDATE products SET stock=stock-?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(num(line.quantity),String(line.product_id)));stmts.push(env.AUTH_DB.prepare("INSERT INTO stock_movements(id,product_id,movement_type,quantity,note) VALUES(?,?,?,?,?)").bind(id(),String(line.product_id),"out",num(line.quantity),"Réservation commande "+String(order.order_number)));}
     stmts.push(env.AUTH_DB.prepare("UPDATE orders SET stock_reserved=1 WHERE id=?").bind(orderId));
    }
    if(status==="cancelled"&&Number(order.stock_reserved)){
     for(const line of lines){if(!line.product_id)continue;stmts.push(env.AUTH_DB.prepare("UPDATE products SET stock=stock+?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(num(line.quantity),String(line.product_id)));stmts.push(env.AUTH_DB.prepare("INSERT INTO stock_movements(id,product_id,movement_type,quantity,note) VALUES(?,?,?,?,?)").bind(id(),String(line.product_id),"in",num(line.quantity),"Libération commande "+String(order.order_number)));}
     stmts.push(env.AUTH_DB.prepare("UPDATE orders SET stock_reserved=0 WHERE id=?").bind(orderId));
    }
    stmts.push(env.AUTH_DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,orderId));
   }
   if(paymentStatus){if(!["unpaid","paid"].includes(paymentStatus))return json({error:"État de paiement invalide."},400);stmts.push(env.AUTH_DB.prepare("UPDATE orders SET payment_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(paymentStatus,orderId));}
   if(!stmts.length)return json({error:"Aucune modification demandée."},400);
   await env.AUTH_DB.batch(stmts);return json({success:true});
  }
  if(action==="expense"){
   const label=text(b.label,160),amount=Math.round(num(b.amount)); if(!label||amount<=0)return json({error:"Libellé et montant positif requis."},400);
   const expenseId=id(); await env.AUTH_DB.prepare("INSERT INTO expenses(id,label,category,amount,note) VALUES(?,?,?,?,?)").bind(expenseId,label,text(b.category,80),amount,text(b.note,500)).run(); return json({success:true,id:expenseId},201);
  }
  if(action==="customer"){
   const name=text(b.name,160); if(!name)return json({error:"Le nom du client est obligatoire."},400);
   const phone=text(b.phone,40); const existing=phone?await env.AUTH_DB.prepare("SELECT id FROM customers WHERE phone=? ORDER BY created_at LIMIT 1").bind(phone).first<{id:string}>():null;
   if(existing){await env.AUTH_DB.prepare("UPDATE customers SET name=?,email=? WHERE id=?").bind(name,text(b.email,160),existing.id).run();return json({success:true,id:existing.id,updated:true});}
   const customerId=id(); await env.AUTH_DB.prepare("INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,?,?)").bind(customerId,name,phone,text(b.email,160),text(b.notes,500)).run(); return json({success:true,id:customerId},201);
  }
  return json({error:"Action inconnue."},400);
 }catch(e){return json({error:"Opération impossible.",detail:String(e)},500)}
};
