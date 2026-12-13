import { supabaseConfigured, supabaseSelect } from "./_supabase";
import { Env, sha256 } from "./admin/_auth";

const eq=(value:string)=>"eq."+encodeURIComponent(value);
const COOKIE="sbc_customer_session";

function cookieValue(request:Request,name:string){
 const header=request.headers.get("Cookie")||"";
 const part=header.split(";").map(value=>value.trim()).find(value=>value.startsWith(name+"="));
 return part?decodeURIComponent(part.slice(name.length+1)):"";
}

export async function currentCustomer(request:Request,env:Env){
 if(!supabaseConfigured(env))return null;
 const token=cookieValue(request,COOKIE);
 if(!token||token.length<32)return null;
 const tokenHash=await sha256(token);
 const now=new Date().toISOString();
 const sessions=await supabaseSelect<any>(env,"customer_sessions","select=id,account_id,expires_at&token_hash="+eq(tokenHash)+"&expires_at=gt."+encodeURIComponent(now)+"&limit=1");
 if(!sessions[0])return null;
 const accounts=await supabaseSelect<any>(env,"customer_accounts","select=id,customer_id,email,phone,is_active&id="+eq(sessions[0].account_id)+"&is_active=eq.true&limit=1");
 const account=accounts[0];
 if(!account)return null;
 const customers=await supabaseSelect<any>(env,"customers","select=id,name,phone,email,loyalty_points,lifetime_spend,loyalty_tier,shop_id&id="+eq(account.customer_id)+"&shop_id=is.null&limit=1");
 if(!customers[0])return null;
 return {accountId:account.id,accountEmail:account.email||"",accountPhone:account.phone||"",customer:customers[0]};
}

export function customerSessionCookie(token:string,maxAge=2592000){
 return COOKIE+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;
}

export async function customerTokenHash(request:Request){
 const token=cookieValue(request,COOKIE);
 return token?sha256(token):null;
}
