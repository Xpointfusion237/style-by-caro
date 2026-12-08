import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CircleStop, Copy, ExternalLink, LoaderCircle, Radio, RefreshCw, VideoOff } from "lucide-react";

type Session = { id:string; title:string; status:string; stream_uid?:string|null; whip_url?:string|null; whep_url?:string|null; hls_url?:string|null; created_at?:string; started_at?:string|null };
const panel:React.CSSProperties={background:"#fff",border:"1px solid #e7eaf0",borderRadius:14,padding:18};
const primary:React.CSSProperties={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8,minHeight:42,padding:"10px 14px",border:0,borderRadius:9,background:"#14294b",color:"#fff",fontWeight:750,cursor:"pointer"};
const secondary:React.CSSProperties={...primary,background:"#fff",color:"#27364c",border:"1px solid #dfe4eb"};
const label:React.CSSProperties={display:"block",fontSize:12,fontWeight:700,color:"#536176",marginBottom:6};
const input:React.CSSProperties={width:"100%",padding:11,border:"1px solid #dfe4eb",borderRadius:9,color:"#172033",background:"#fff",boxSizing:"border-box"};
const errorStyle:React.CSSProperties={padding:12,borderRadius:9,background:"#fff1ef",color:"#a52a21",fontSize:13};
const statusLabel=(status:string)=>status==="live"?"En direct":status==="ready"?"Prête à diffuser":status==="ended"?"Terminée":"En préparation";

export function LiveStudio(){
 const [title,setTitle]=useState("Présentation des nouveautés");
 const [sessions,setSessions]=useState<Session[]>([]);
 const [selected,setSelected]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [cameraOn,setCameraOn]=useState(false);
 const [audioEnabled,setAudioEnabled]=useState(true);
 const previewRef=useRef<HTMLVideoElement>(null);
 const mediaRef=useRef<MediaStream|null>(null);
 const peerRef=useRef<RTCPeerConnection|null>(null);
 const whipSessionRef=useRef<string>("");
 const liveSessionIdRef=useRef<string>("");

 const load=useCallback(async()=>{
  setError("");
  try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");setSessions(data.sessions||[]);}
  catch(e){setError(e instanceof Error?e.message:"Service LIVE indisponible");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();return()=>{const id=liveSessionIdRef.current;const sessionUrl=whipSessionRef.current;if(sessionUrl)void fetch(sessionUrl,{method:"DELETE",keepalive:true}).catch(()=>{});if(id)void fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop",id}),keepalive:true}).catch(()=>{});mediaRef.current?.getTracks().forEach(track=>track.stop());peerRef.current?.close();};},[load]);
 useEffect(()=>{if(cameraOn&&previewRef.current&&mediaRef.current){previewRef.current.srcObject=mediaRef.current;void previewRef.current.play().catch(()=>{});}},[cameraOn,selected?.status]);

 const create=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError("");setMessage("");try{const response=await fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"create",title})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Création impossible");setSelected(data.session);setMessage("Session créée. Autorisez la caméra et le microphone pour lancer le direct.");await load();}catch(e){setError(e instanceof Error?e.message:"Création impossible");}finally{setBusy(false);}};
 const stopLocal=async()=>{
  const peer=peerRef.current;const media=mediaRef.current;const id=selected?.id;
  if(whipSessionRef.current){try{await fetch(whipSessionRef.current,{method:"DELETE"});}catch{}}
  peer?.close();peerRef.current=null;whipSessionRef.current="";
  media?.getTracks().forEach(track=>track.stop());mediaRef.current=null;setCameraOn(false);
  if(id){try{await fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop",id})});}catch{}}
  liveSessionIdRef.current="";
  if(selected)setSelected({...selected,status:"ended"});
  await load();
 };
 const start=async()=>{
  if(!selected?.whip_url)return;
  setBusy(true);setError("");setMessage("");
  try{
   const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}},audio:true});
   mediaRef.current=media;if(previewRef.current)previewRef.current.srcObject=media;
   const peer=new RTCPeerConnection();peerRef.current=peer;
   media.getTracks().forEach(track=>peer.addTransceiver(track,{direction:"sendonly"}));
   const offer=await peer.createOffer();await peer.setLocalDescription(offer);
   const response=await fetch(selected.whip_url,{method:"POST",headers:{"Content-Type":"application/sdp"},body:offer.sdp});
   if(!response.ok)throw new Error("Cloudflare a refusé la connexion vidéo (WHIP "+response.status+").");
   const answer=await response.text();await peer.setRemoteDescription({type:"answer",sdp:answer});
   const location=response.headers.get("Location");if(location)whipSessionRef.current=new URL(location,selected.whip_url).toString();
   const update=await fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"start",id:selected.id})});
   const updated=await update.json();if(!update.ok)throw new Error(updated.error||"Impossible de publier la session.");
   liveSessionIdRef.current=selected.id;setCameraOn(true);setSelected({...selected,status:"live"});setMessage("Vous êtes en direct. La vidéo est envoyée à Cloudflare Stream.");await load();
  }catch(e){if(whipSessionRef.current)void fetch(whipSessionRef.current,{method:"DELETE"}).catch(()=>{});whipSessionRef.current="";mediaRef.current?.getTracks().forEach(track=>track.stop());mediaRef.current=null;peerRef.current?.close();peerRef.current=null;setError(e instanceof Error?e.message:"Impossible de démarrer le direct.");}
  finally{setBusy(false);}
 };
 const copy=(value:string)=>{void navigator.clipboard?.writeText(value).then(()=>setMessage("Adresse copiée."));};

 return <div style={{display:"grid",gap:16}}>
  <div style={{...panel,background:"#f7f9fc"}}><div style={{display:"flex",gap:10,alignItems:"center",fontWeight:800,color:"#14294b"}}><Radio size={20}/> STUDIO DE DIFFUSION EN DIRECT</div><p style={{fontSize:13,color:"#647187",lineHeight:1.6,margin:"8px 0 0"}}>Diffusez directement depuis la caméra de cet appareil. Le public regardera le direct depuis la page publique /live. La diffusion et la lecture utilisent WebRTC via Cloudflare Stream.</p></div>
  {error&&<div role="alert" style={errorStyle}>{error}</div>}{message&&<div role="status" style={{padding:12,borderRadius:9,background:"#edf8f1",color:"#236b43",fontSize:13}}>{message}</div>}
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:16,alignItems:"start"}}>
   <form style={panel} onSubmit={create}><h3 style={{fontSize:15,margin:"0 0 14px",color:"#172033"}}>Créer une nouvelle diffusion</h3><label style={label}>Titre du direct</label><input style={input} value={title} onChange={event=>setTitle(event.target.value)} required maxLength={160}/><button style={{...primary,marginTop:14}} disabled={busy}>{busy?<LoaderCircle size={16}/> : <Radio size={16}/>} Créer la session réelle</button><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5,margin:"12px 0 0"}}>Chaque diffusion reçoit ses propres identifiants de publication. La clé de diffusion reste réservée à l'administration.</p></form>
   <div style={panel}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h3 style={{fontSize:15,margin:0,color:"#172033"}}>Sessions récentes</h3><button type="button" style={secondary} onClick={()=>void load()}><RefreshCw size={15}/> Actualiser</button></div>{loading?<p style={{fontSize:13,color:"#7b8797"}}>Chargement…</p>:sessions.length?sessions.map(session=><button key={session.id} type="button" onClick={()=>{setSelected(session);setMessage("");setError("");}} style={{display:"flex",width:"100%",justifyContent:"space-between",gap:10,textAlign:"left",padding:"12px 0",border:0,borderBottom:"1px solid #edf0f4",background:"transparent",cursor:"pointer",color:"#172033"}}><span><b style={{fontSize:13}}>{session.title}</b><small style={{display:"block",color:"#7b8797",marginTop:4}}>{session.created_at?new Date(session.created_at+"Z").toLocaleString("fr-FR"):""}</small></span><span style={{fontSize:11,fontWeight:800,color:session.status==="live"?"#c0392b":"#647187"}}>{statusLabel(session.status)}</span></button>):<p style={{fontSize:13,color:"#8792a1"}}>Aucune session pour le moment.</p>}</div>
  </div>
  {selected&&<div style={panel}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}><div><small style={{fontSize:10,letterSpacing:".12em",fontWeight:800,color:"#9a7a42"}}>SESSION SÉLECTIONNÉE</small><h3 style={{fontSize:18,margin:"5px 0",color:"#172033"}}>{selected.title}</h3><span style={{fontSize:12,color:"#68758a"}}>{statusLabel(selected.status)}</span></div><a href="/live" target="_blank" rel="noreferrer" style={{...secondary,textDecoration:"none"}}><ExternalLink size={15}/> Page publique</a></div>
   {selected.status==="live"&&<div style={{padding:12,background:"#fff4f2",color:"#b42318",borderRadius:9,fontSize:13,marginTop:14,fontWeight:700}}>● DIFFUSION EN COURS</div>}
   {selected.status==="ready"&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:16,marginTop:16,alignItems:"start"}}><div><video ref={previewRef} autoPlay muted playsInline style={{width:"100%",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={primary} disabled={busy||cameraOn} onClick={()=>void start()}>{busy?<LoaderCircle size={16}/>:<Camera size={16}/>} Démarrer ma caméra et diffuser</button><button type="button" style={secondary} onClick={()=>setAudioEnabled(value=>{const track=mediaRef.current?.getAudioTracks()[0];if(track)track.enabled=!value;return !value;})} disabled={!cameraOn}>{audioEnabled?"Couper le son":"Activer le son"}</button></div><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5}}>Utilisez un navigateur récent et autorisez caméra + microphone. Une connexion Internet stable est nécessaire.</p></div><div style={{fontSize:13,color:"#536176",lineHeight:1.7}}><b style={{color:"#172033"}}>État du studio</b><p>Le navigateur envoie directement l'image et le son à Cloudflare via WHIP. Les visiteurs reçoivent le flux via WHEP.</p><p>La session ne devient visible sur la page publique qu'après la connexion réussie de la caméra.</p></div></div>}
   {selected.status==="live"&&<div style={{marginTop:14}}><video ref={previewRef} autoPlay muted playsInline style={{width:"min(100%,720px)",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{marginTop:12}}><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" style={secondary} onClick={()=>setAudioEnabled(value=>{const track=mediaRef.current?.getAudioTracks()[0];if(track)track.enabled=!value;return !value;})}>{audioEnabled?"Couper le son":"Activer le son"}</button><button type="button" style={{...primary,background:"#a52a21"}} onClick={()=>void stopLocal()}><CircleStop size={17}/> Terminer le direct</button></div></div></div>}
   {selected.status==="ready"&&selected.whip_url&&<div style={{marginTop:16,padding:12,background:"#f8fafc",borderRadius:9}}><small style={{display:"block",fontWeight:800,color:"#536176",marginBottom:6}}>POINT DE PUBLICATION WHIP — CONFIDENTIEL</small><div style={{display:"flex",gap:8,alignItems:"center"}}><code style={{fontSize:11,overflowWrap:"anywhere",flex:1}}>{selected.whip_url}</code><button type="button" style={secondary} onClick={()=>copy(selected.whip_url!)}><Copy size={14}/></button></div></div>}
  </div>}
 </div>;
}

export function LivePage(){
 const [live,setLive]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const videoRef=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
  let active=true;let peer:RTCPeerConnection|null=null;let sessionUrl="";let currentId:string|null=null;
  const load=async()=>{
   try{
    const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");
    if(!active)return;currentId=data.live?.id||null;setLive(data.live||null);
    if(!data.live?.whep_url)return;
    peer=new RTCPeerConnection();
    const stream=new MediaStream();
    if(videoRef.current)videoRef.current.srcObject=stream;
    peer.ontrack=event=>{if(event.streams[0])event.streams[0].getTracks().forEach(track=>{if(!stream.getTracks().some(existing=>existing.id===track.id))stream.addTrack(track);});else if(!stream.getTracks().some(existing=>existing.id===event.track.id))stream.addTrack(event.track);if(videoRef.current)void videoRef.current.play().catch(()=>{});};
    peer.addTransceiver("video",{direction:"recvonly"});peer.addTransceiver("audio",{direction:"recvonly"});
    const offer=await peer.createOffer();await peer.setLocalDescription(offer);
    const answer=await fetch(data.live.whep_url,{method:"POST",headers:{"Content-Type":"application/sdp"},body:offer.sdp});
    if(!answer.ok)throw new Error("Le lecteur n'a pas pu se connecter au flux (WHEP "+answer.status+").");
    const sdp=await answer.text();await peer.setRemoteDescription({type:"answer",sdp});
    const location=answer.headers.get("Location");if(location)sessionUrl=new URL(location,data.live.whep_url).toString();
   }catch(e){if(active)setError(e instanceof Error?e.message:"Lecture LIVE impossible");}
   finally{if(active)setLoading(false);}
  };
  void load();
  const poll=window.setInterval(async()=>{if(!active)return;try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();const nextId=data.live?.id||null;if(nextId!==currentId)window.location.reload();}catch{}},15000);
  return()=>{active=false;window.clearInterval(poll);if(sessionUrl)void fetch(sessionUrl,{method:"DELETE"}).catch(()=>{});peer?.close();};
 },[]);
 return <main style={{minHeight:"100vh",background:"#f5f3ef",padding:"clamp(18px,4vw,48px)",fontFamily:"Inter,Arial,sans-serif",color:"#172033"}}><div style={{maxWidth:1080,margin:"0 auto"}}><a href="/" style={{color:"#14294b",fontWeight:700,textDecoration:"none"}}>← Retour à la boutique</a><header style={{margin:"22px 0"}}><div style={{fontSize:11,letterSpacing:".2em",fontWeight:800,color:"#b48635"}}>STYLE BY CARO</div><h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(30px,5vw,48px)",margin:"8px 0",color:"#14294b"}}>Le LIVE de la boutique</h1><p style={{color:"#647187",fontSize:14}}>Présentations, nouveautés et événements en direct.</p></header><section style={{...panel,padding:12}}>{loading?<p style={{padding:24,textAlign:"center"}}>Recherche d'une diffusion en cours…</p>:live?<><div style={{display:"flex",justifyContent:"space-between",gap:10,padding:"8px 8px 14px",alignItems:"center"}}><h2 style={{fontSize:18,margin:0}}>{live.title}</h2><b style={{fontSize:11,color:"#c0392b"}}>● EN DIRECT</b></div><video ref={videoRef} autoPlay playsInline controls style={{width:"100%",aspectRatio:"16/9",background:"#111827",borderRadius:10}}/><p style={{fontSize:12,color:"#7b8797",padding:"0 8px"}}>Si la lecture ne démarre pas automatiquement, appuyez sur Lecture et vérifiez le volume de votre appareil.</p></>:<div style={{textAlign:"center",padding:"50px 18px"}}><VideoOff size={42} color="#9aa4b2"/><h2 style={{fontSize:20,margin:"14px 0 6px"}}>Aucun direct en cours</h2><p style={{fontSize:13,color:"#788396"}}>Revenez pendant les prochaines présentations Style By Caro.</p><button type="button" onClick={()=>window.location.reload()} style={{...primary,marginTop:12}}>Actualiser</button></div>}{error&&<p role="alert" style={{...errorStyle,margin:12}}>{error}</p>}</section></div></main>;
}
