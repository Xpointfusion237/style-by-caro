import type * as React from "react";
import { useEffect, useState } from "react";
import { Check, LockKeyhole, Plus, RefreshCw, ShieldCheck, UserRound, UserX } from "lucide-react";

type Role = "developer" | "admin" | "employee";
type Account = { email: string; full_name: string; role: Role; permissions: Record<string, boolean>; is_active: boolean; created_at: string; created_by?: string };
type Audit = { id: number; actor_email: string; action: string; target_email: string | null; details: Record<string, unknown>; created_at: string };
const permissionLabels: Record<string,string> = {
  products: "Catalogue des articles", stock: "Gestion des stocks", pos: "Caisse et facturation",
  orders: "Commandes", invoices: "Factures", finance: "Comptabilité",
  customers: "Clients", loyalty: "Fidélité", reviews: "Avis clients", live: "Style By Caro LIVE", reports: "Rapports et exports",
};
const keys = Object.keys(permissionLabels);
const box: React.CSSProperties = { background:"#fff", border:"1px solid #e8ebf0", borderRadius:10, padding:15, boxShadow:"0 1px 3px #15233b06" };
const input: React.CSSProperties = { width:"100%", padding:"9px 11px", border:"1px solid #e2e6ec", borderRadius:7, background:"#fff", color:"#172033", boxSizing:"border-box", fontSize:13 };
const button = (primary=false): React.CSSProperties => ({ display:"inline-flex", alignItems:"center", justifyContent:"center", gap:7, minHeight:36, padding:"7px 11px", borderRadius:7, border:primary?"1px solid #14294b":"1px solid #e2e6ec", background:primary?"#14294b":"#fff", color:primary?"#fff":"#27364c", fontSize:12, fontWeight:650, cursor:"pointer" });

export default function AdminUsers({ role }: { role: Role }) {
  const [users,setUsers] = useState<Account[]>([]);
  const [logs,setLogs] = useState<Audit[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [form,setForm] = useState({email:"",fullName:"",password:"",role:"employee" as "admin"|"employee"});
  const [permissions,setPermissions] = useState<Record<string,boolean>>({products:true,stock:true,orders:true,customers:true});
  const [resetPasswords,setResetPasswords] = useState<Record<string,string>>({});
  const [permissionDrafts,setPermissionDrafts] = useState<Record<string,Record<string,boolean>>>({});

  const load = async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/users",{cache:"no-store"});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || "Chargement des comptes impossible.");
      setUsers(Array.isArray(data.users)?data.users:[]);
      setPermissionDrafts(Object.fromEntries((Array.isArray(data.users)?data.users:[]).filter((u:Account)=>u.role==="employee").map((u:Account)=>[u.email,{...u.permissions}])));
      setLogs(Array.isArray(data.logs)?data.logs:[]);
    } catch(e) { setError(e instanceof Error?e.message:"Erreur de connexion."); }
    finally { setLoading(false); }
  };
  useEffect(()=>{ void load(); },[]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        email:form.email,fullName:form.fullName,password:form.password,role:role==="developer"?form.role:"employee",
        permissions:role==="developer"&&form.role==="admin"?{}:permissions,
      })});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Création impossible.");
      setForm({email:"",fullName:"",password:"",role:"employee"});
      setNotice("Accès créé pour "+data.email+".");
      await load();
    } catch(e) { setError(e instanceof Error?e.message:"Erreur."); }
    finally { setBusy(false); }
  };
  const update = async (email:string, values:Record<string,unknown>, success:string) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const response=await fetch("/api/admin/users",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,...values})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Modification impossible.");
      setNotice(success); setResetPasswords(old=>({...old,[email]:""})); await load();
    } catch(e) { setError(e instanceof Error?e.message:"Erreur."); }
    finally { setBusy(false); }
  };
  const togglePermission = (key:string) => setPermissions(old=>({...old,[key]:!old[key]}));

  return <div className="access-root" style={{display:"grid",gap:14}}><style>{`.access-root h2,.access-root h3{letter-spacing:-.02em}.access-root input:not([type="checkbox"]),.access-root select{transition:border-color .15s ease,box-shadow .15s ease}.access-root input:focus,.access-root select:focus{outline:2px solid #d8b66f55;border-color:#c6a35d!important}.access-root button{transition:background .15s ease,border-color .15s ease,transform .15s ease}.access-root button:active{transform:translateY(1px)}.access-root input[type="checkbox"]{accent-color:#14294b;width:15px;height:15px;flex:0 0 auto}.access-root .access-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.access-root .access-account{border:1px solid #edf0f4;border-radius:9px;padding:13px;display:grid;gap:10px;background:#fff}.access-root .access-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:15px}@media(max-width:640px){.access-root .access-grid{grid-template-columns:1fr}.access-root .access-metrics{gap:7px}.access-root .access-metrics>div{padding:9px!important}.access-root .access-metrics b{font-size:19px!important}}`}</style>
    <div style={box}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
        <div><h2 style={{fontSize:17,color:"#14294b",margin:"0 0 5px"}}>Équipe et accès</h2><p style={{fontSize:12,color:"#788397",margin:0}}>Un seul site, une seule équipe. Les comptes disposent de droits définis selon leur fonction.</p></div>
        <button style={button()} onClick={()=>void load()}><RefreshCw size={15}/> Actualiser</button>
      </div>
      <div className="access-metrics">
        {[{label:"Compte développeur",value:users.filter(u=>u.role==="developer").length,desc:"Contrôle technique"},{label:"Administrateurs",value:users.filter(u=>u.role==="admin").length,desc:"Gestion complète"},{label:"Employés",value:users.filter(u=>u.role==="employee").length,desc:"Accès personnalisés"}].map(item=><div key={item.label} style={{background:"#f7f8fa",borderRadius:10,padding:12}}><div style={{fontSize:11,color:"#758196"}}>{item.label}</div><b style={{fontSize:22,color:"#14294b"}}>{item.value}</b><div style={{fontSize:10,color:"#8a94a3"}}>{item.desc}</div></div>)}
      </div>
    </div>
    <div style={box}>
      <h3 style={{fontSize:15,margin:"0 0 14px",color:"#172033"}}><Plus size={16} style={{verticalAlign:"middle",marginRight:6}}/>Créer un accès</h3>
      <form onSubmit={create} style={{display:"grid",gap:12}}>
        <div className="access-grid">
          <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Nom complet<input required maxLength={120} style={{...input,display:"block",marginTop:6}} value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})}/></label>
          <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Adresse e-mail<input required type="email" style={{...input,display:"block",marginTop:6}} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
          <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Mot de passe initial (8 caractères minimum)<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" style={{...input,display:"block",marginTop:6}} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
          {role==="developer"&&<label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Niveau d'accès<select style={{...input,display:"block",marginTop:6}} value={form.role} onChange={e=>setForm({...form,role:e.target.value as "admin"|"employee"})}><option value="admin">Administrateur — gestion complète</option><option value="employee">Employé — permissions ciblées</option></select></label>}
        </div>
        {(role!=="developer"||form.role==="employee")&&<div><div style={{fontSize:11,fontWeight:700,color:"#536176",marginBottom:8}}>Permissions de cet employé</div><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{keys.map(key=><label key={key} style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:"#344054"}}><input type="checkbox" checked={permissions[key]===true} onChange={()=>togglePermission(key)}/>{permissionLabels[key]}</label>)}</div></div>}
        <div><button disabled={busy} type="submit" style={button(true)}><UserRound size={15}/>{busy?"Traitement…":role==="developer"&&form.role==="admin"?"Créer l'administrateur":"Créer l'employé"}</button></div>
      </form>
    </div>
    <div style={box}>
      <h3 style={{fontSize:15,margin:"0 0 12px",color:"#172033"}}><ShieldCheck size={16} style={{verticalAlign:"middle",marginRight:6}}/>Comptes existants</h3>
      {loading?<p style={{fontSize:12,color:"#788397"}}>Chargement…</p>:users.length===0?<p style={{fontSize:12,color:"#788397"}}>Aucun compte enregistré.</p>:<div style={{display:"grid",gap:10}}>{users.map(user=><div key={user.email} className="access-account">
        <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"start",flexWrap:"wrap"}}>
          <div><b style={{fontSize:13,color:"#172033"}}>{user.full_name||user.email}</b><div style={{fontSize:11,color:"#788397",marginTop:3}}>{user.email}</div><div style={{fontSize:10,color:"#9a7a3e",marginTop:4}}>{user.role==="developer"?"Compte développeur":user.role==="admin"?"Compte administrateur":"Compte employé"} · {user.is_active?"Actif":"Désactivé"}</div></div>
          {user.role!=="developer"&&<button disabled={busy} style={button()} onClick={()=>void update(user.email,{isActive:!user.is_active},user.is_active?"Compte désactivé.":"Compte réactivé.")}>{user.is_active?<UserX size={14}/>:<Check size={14}/>} {user.is_active?"Désactiver":"Réactiver"}</button>}
        </div>
        {user.role==="employee"&&<div style={{display:"grid",gap:9}}>
          <div style={{fontSize:11,fontWeight:700,color:"#536176"}}>Permissions de cet employé</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{keys.map(key=><label key={key} style={{display:"flex",alignItems:"center",gap:8,fontSize:11,color:"#344054"}}><input type="checkbox" checked={permissionDrafts[user.email]?.[key]===true} onChange={()=>setPermissionDrafts(old=>({...old,[user.email]:{...(old[user.email]||{}),[key]:!(old[user.email]?.[key]===true)}}))}/>{permissionLabels[key]}</label>)}</div>
          <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><button disabled={busy} style={button()} onClick={()=>void update(user.email,{permissions:permissionDrafts[user.email]||{}}, "Permissions de l’employé mises à jour.")}>Enregistrer les permissions</button><span style={{fontSize:10,color:keys.some(key=>permissionDrafts[user.email]?.[key]===true)?"#718096":"#a13b2b"}}>{keys.some(key=>permissionDrafts[user.email]?.[key]===true)?"Accès limité aux modules cochés":"Aucun module autorisé : l’employé ne pourra utiliser aucune fonction métier."}</span></div>
        </div>}
        {user.role!=="developer"&&<div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}><input type="password" minLength={8} maxLength={128} placeholder="Nouveau mot de passe (8 caractères min.)" value={resetPasswords[user.email]||""} onChange={e=>setResetPasswords(old=>({...old,[user.email]:e.target.value}))} style={{...input,flex:"1 1 220px"}}/><button disabled={busy||!(resetPasswords[user.email]||"").trim()} style={button()} onClick={()=>void update(user.email,{password:resetPasswords[user.email]}, "Mot de passe réinitialisé.")}><LockKeyhole size={14}/> Réinitialiser</button></div>}
      </div>)}</div>}
    </div>
    {role==="developer"&&<div style={box}><h3 style={{fontSize:15,margin:"0 0 12px"}}>Journal des actions sensibles</h3>{logs.length?logs.slice(0,20).map(log=><div key={log.id} style={{padding:"9px 0",borderBottom:"1px solid #edf0f4",fontSize:11}}><b>{log.action}</b> · {log.actor_email} {log.target_email&&"→ "+log.target_email}<small style={{display:"block",color:"#8a94a3",marginTop:3}}>{new Date(log.created_at).toLocaleString("fr-FR")}</small></div>):<p style={{fontSize:12,color:"#788397"}}>Les actions apparaîtront ici.</p>}</div>}
    {error&&<p role="alert" style={{fontSize:12,color:"#a13b2b",background:"#fff0ee",padding:11,borderRadius:8}}>{error}</p>}
    {notice&&<p role="status" style={{fontSize:12,color:"#236b43",background:"#edf8f1",padding:11,borderRadius:8}}>{notice}</p>}
  </div>;
}
