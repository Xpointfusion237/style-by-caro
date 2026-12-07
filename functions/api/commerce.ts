interface Statement { bind(...values: (string | number | null)[]): Statement; first<T = Record<string, unknown>>(): Promise<T | null>; all<T = Record<string, unknown>>(): Promise<{ results: T[] }>; run(): Promise<{ success: boolean; meta?: { changes?: number } }> }
interface DB { prepare(sql: string): Statement; batch<T = unknown>(statements: Statement[]): Promise<T[]> }
interface Env { AUTH_DB: DB }
const json=(data: unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const id=()=>crypto.randomUUID();
const text=(v:unknown,max=250)=>typeof v==="string"?v.trim().slice(0,max):"";
const num=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
async function bodyOf(req:Request){try{return await req.json() as Record<string,unknown>}catch{return null}}
export const onRequestGet=async({env}:{env:Env})=>{
 try{
  const [products,invoices,expenses,movements,customers,live,items]=await Promise.all([
   env.AUTH_DB.prepare("SELECT * FROM products WHERE active=1 ORDER BY name").all(),
   env.AUTH_DB.prepare("SELECT * FROM invoices ORDER BY created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT * FROM expenses ORDER BY created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT m.*,p.name AS product_name FROM stock_movements m JOIN products p ON p.id=m.product_id ORDER BY m.created_at DESC LIMIT 100").all(),
   env.AUTH_DB.prepare("SELECT * FROM customers ORDER BY name").all(),
   env.AUTH_DB.prepare("SELECT * FROM live_sessions ORDER BY created_at DESC LIMIT 20").all(),
   env.AUTH_DB.prepare("SELECT * FROM invoice_items ORDER BY rowid").all()
  ]);
  const totals=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS invoice_count FROM invoices WHERE status='paid' AND date(created_at)=date('now','localtime')").first();
  const cost=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(amount),0) AS expenses FROM expenses WHERE date(created_at)=date('now','localtime')").first();
  const margin=await env.AUTH_DB.prepare("SELECT COALESCE(SUM(ii.line_total-(ii.unit_cost*ii.quantity)),0) AS gross_profit FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id WHERE i.status='paid' AND date(i.created_at)=date('now','localtime')").first();
  const invoicesWithItems=invoices.results.map((invoice:any)=>({...invoice,items:items.results.filter((item:any)=>item.invoice_id===invoice.id)}));
  return json({products:products.results,invoices:invoicesWithItems,expenses:expenses.results,movements:movements.results,customers:customers.results,live:live.results,summary:{...totals,...cost,...margin}});
 }catch(e){return json({error:"Lecture des données impossible.",detail:String(e)},500)}
};
export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 const b=await bodyOf(request); if(!b)return json({error:"Données invalides."},400);
 const action=text(b.action,40);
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
   if(!productId||qty<=0||!["in","out","adjust"].includes(type))return json({error:"Mouvement de stock invalide."},400);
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
    const product=productId?await env.AUTH_DB.prepare("SELECT id,name,stock,sale_price,promo_price FROM products WHERE id=? AND active=1").bind(productId).first<Record<string,unknown>>():null;
    const name=product?text(product.name,160):text(item.name,160);
    const price=product?(product.promo_price!=null?num(product.promo_price):num(product.sale_price)):num(item.unit_price);
    const unitCost=product?num(product.purchase_price):0;
    if(!name||qty<=0||price<0)return json({error:"Un article de la facture est invalide."},400);
    if(product&&num(product.stock)<qty)return json({error:"Stock insuffisant pour "+name+"."},409);
    const line=Math.round(price*qty); subtotal+=line; normalized.push({productId:product?text(product.id,80):null,name,qty,price,unitCost,line});
   }
   const discount=Math.max(0,Math.min(subtotal,Math.round(num(b.discount))));
   const total=subtotal-discount; const invoiceId=id(); const invoiceNo="SBC-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+invoiceId.slice(0,6).toUpperCase();
   const stmts:Statement[]=[env.AUTH_DB.prepare("INSERT INTO invoices(id,invoice_number,customer_name,customer_phone,subtotal,discount,total,payment_method,status) VALUES(?,?,?,?,?,?,?,?, 'paid')").bind(invoiceId,invoiceNo,text(b.customer_name,160),text(b.customer_phone,40),subtotal,discount,total,text(b.payment_method,40)||"Espèces")];
   for(const it of normalized){
    stmts.push(env.AUTH_DB.prepare("INSERT INTO invoice_items(id,invoice_id,product_id,product_name,quantity,unit_price,line_total,unit_cost) VALUES(?,?,?,?,?,?,?,?)").bind(id(),invoiceId,it.productId,it.name,it.qty,it.price,it.line,it.unitCost));
    if(it.productId){stmts.push(env.AUTH_DB.prepare("UPDATE products SET stock=stock-?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(it.qty,it.productId));stmts.push(env.AUTH_DB.prepare("INSERT INTO stock_movements(id,product_id,movement_type,quantity,note) VALUES(?,?,?,?,?)").bind(id(),it.productId,"out",it.qty,"Vente "+invoiceNo));}
   }
   await env.AUTH_DB.batch(stmts);
   return json({success:true,invoice:{id:invoiceId,invoice_number:invoiceNo,customer_name:text(b.customer_name,160),customer_phone:text(b.customer_phone,40),subtotal,discount,total,payment_method:text(b.payment_method,40)||"Espèces",items:normalized,created_at:new Date().toISOString()}},201);
  }
  if(action==="expense"){
   const label=text(b.label,160),amount=Math.round(num(b.amount)); if(!label||amount<=0)return json({error:"Libellé et montant positif requis."},400);
   const expenseId=id(); await env.AUTH_DB.prepare("INSERT INTO expenses(id,label,category,amount,note) VALUES(?,?,?,?,?)").bind(expenseId,label,text(b.category,80),amount,text(b.note,500)).run(); return json({success:true,id:expenseId},201);
  }
  if(action==="customer"){
   const name=text(b.name,160); if(!name)return json({error:"Le nom du client est obligatoire."},400);
   const customerId=id(); await env.AUTH_DB.prepare("INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,?,?)").bind(customerId,name,text(b.phone,40),text(b.email,160),text(b.notes,500)).run(); return json({success:true,id:customerId},201);
  }
  if(action==="live"){
   const title=text(b.title,160); if(!title)return json({error:"Le titre du direct est obligatoire."},400);
   const liveId=id(); await env.AUTH_DB.prepare("INSERT INTO live_sessions(id,title,status,provider) VALUES(?,?,'planned','not_configured')").bind(liveId,title).run(); return json({success:true,id:liveId,status:"planned",message:"Session enregistrée. La diffusion vidéo nécessite encore la configuration du fournisseur."},201);
  }
  return json({error:"Action inconnue."},400);
 }catch(e){return json({error:"Opération impossible.",detail:String(e)},500)}
};
