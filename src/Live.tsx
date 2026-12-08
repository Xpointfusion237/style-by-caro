import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CircleStop, ExternalLink, LoaderCircle, Radio, RefreshCw, VideoOff } from "lucide-react";

type Session={id:string;title:string;status:string;provider?:string;created_at?:string;started_at?:string|null};
type Signal={type:"offer"|"answer"|"candidate";sdp?:string;candidate?:RTCIceCandidateInit};
const ICE: RTCConfiguration={iceServers:[{urls:"stun:stun.l.google.com:19302"}]};
const panel:React.CSSProperties={background:"#fff",border:"1px solid #e7eaf0",borderRadius:14,padding:18};
const primary:React.CSSProperties={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8,minHeight:42,padding:"10px 14px",border:0,borderRadius:9,background:"#14294b",color:"#fff",fontWeight:750,cursor:"pointer"};
const secondary:React.CSSProperties={...primary,background:"#fff",color:"#27364c",border:"1px solid #dfe4eb"};
const label:React.CSSProperties={display:"block",fontSize:12,fontWeight:700,color:"#536176",marginBottom:6};
const input:React.CSSProperties={width:"100%",padding:11,border:"1px solid #dfe4eb",borderRadius:9,color:"#172033",background:"#fff",boxSizing:"border-box"};
const errorStyle:React.CSSProperties={padding:12,borderRadius:9,background:"#fff1ef",color:"#a52a21",fontSize:13};
const statusLabel=(status:string)=>status==="live"?"En direct":status==="ready"?"Prête à diffuser":status==="ended"?"Terminée":"En préparation";
async function api(payload:Record<string,unknown>){
 const response=await fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await response.json();if(!response.ok)throw new Error(data.error||"Opération LIVE impossible");return data;
}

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
 const hostPeers=useRef<Map<string,RTCPeerConnection>>(new Map());
 const hostPollBusy=useRef(false);
 const liveSessionId=useRef("");

 const load=useCallback(async()=>{
  setError("");
  try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");setSessions(data.sessions||[]);}
  catch(e){setError(e instanceof Error?e.message:"Service LIVE indisponible");}
  finally{setLoading(false);}
 },[]);
 const sendHostSignal=useCallback((id:string,to:string,payload:Signal)=>api({action:"host_signal",id,to,payload}),[]);
 const closePeers=useCallback(()=>{hostPeers.current.forEach(peer=>peer.close());hostPeers.current.clear();},[]);
 useEffect(()=>{void load();return()=>{const id=liveSessionId.current;if(id)void fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop",id}),keepalive:true}).catch(()=>{});closePeers();mediaRef.current?.getTracks().forEach(track=>track.stop());};},[load,closePeers]);
 useEffect(()=>{
  if(!cameraOn||!selected||selected.status!=="live")return;
  let running=true;
  const pendingCandidates=new Map<string,RTCIceCandidateInit[]>();
  const poll=async()=>{
   if(hostPollBusy.current||!running)return;hostPollBusy.current=true;
   try{
    const data=await api({action:"host_poll",id:selected.id});
    for(const signal of (data.messages||[]) as Array<Signal&{from:string}>){
     if(!running)break;
     const viewerId=signal.from;
     if(signal.type==="offer"&&signal.sdp){
      hostPeers.current.get(viewerId)?.close();
      const peer=new RTCPeerConnection(ICE);hostPeers.current.set(viewerId,peer);
      mediaRef.current?.getTracks().forEach(track=>peer.addTrack(track,mediaRef.current!));
      peer.onicecandidate=event=>{if(event.candidate)void sendHostSignal(selected.id,viewerId,{type:"candidate",candidate:event.candidate.toJSON()}).catch(()=>{});};
      await peer.setRemoteDescription({type:"offer",sdp:signal.sdp});
      for(const candidate of pendingCandidates.get(viewerId)||[])await peer.addIceCandidate(candidate).catch(()=>{});
      pendingCandidates.delete(viewerId);
      const answer=await peer.createAnswer();await peer.setLocalDescription(answer);
      await sendHostSignal(selected.id,viewerId,{type:"answer",sdp:answer.sdp||""});
     }else{
      const peer=hostPeers.current.get(viewerId);
      if(signal.type==="candidate"&&signal.candidate){if(peer?.remoteDescription)await peer.addIceCandidate(signal.candidate).catch(()=>{});else pendingCandidates.set(viewerId,[...(pendingCandidates.get(viewerId)||[]),signal.candidate]);}
     }
    }
   }catch(e){if(running)setError(e instanceof Error?e.message:"Signalisation du direct interrompue");}
   finally{hostPollBusy.current=false;}
  };
  void poll();const timer=window.setInterval(()=>void poll(),700);
  return()=>{running=false;window.clearInterval(timer);};
 },[cameraOn,selected,sendHostSignal]);

 const create=async(event:React.FormEvent)=>{
  event.preventDefault();setBusy(true);setError("");setMessage("");
  try{const data=await api({action:"create",title});setSelected(data.session);setMessage("Session créée. Active la caméra pour commencer le direct.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Création impossible");}
  finally{setBusy(false);}
 };
 const stopLocal=async()=>{
  const id=selected?.id;if(!id)return;
  setBusy(true);liveSessionId.current="";closePeers();mediaRef.current?.getTracks().forEach(track=>track.stop());mediaRef.current=null;setCameraOn(false);
  try{await api({action:"stop",id});setSelected({...selected,status:"ended"});setMessage("Le direct est terminé.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Arrêt du direct impossible");}
  finally{setBusy(false);}
 };
 const start=async()=>{
  if(!selected)return;setBusy(true);setError("");setMessage("");
  try{
   const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}},audio:true});
   mediaRef.current=media;if(previewRef.current)previewRef.current.srcObject=media;
   await api({action:"start",id:selected.id});liveSessionId.current=selected.id;setCameraOn(true);setSelected({...selected,status:"live"});
   setMessage("Direct actif. Les spectateurs peuvent rejoindre la page publique.");await load();
  }catch(e){mediaRef.current?.getTracks().forEach(track=>track.stop());mediaRef.current=null;setError(e instanceof Error?e.message:"Impossible de démarrer la caméra.");}
  finally{setBusy(false);}
 };
 return <div style={{display:"grid",gap:16}}>
  <div style={{...panel,background:"#f7f9fc"}}><div style={{display:"flex",gap:10,alignItems:"center",fontWeight:800,color:"#14294b"}}><Radio size={20}/> STUDIO STYLE BY CARO LIVE</div><p style={{fontSize:13,color:"#647187",lineHeight:1.6,margin:"8px 0 0"}}>Diffusion WebRTC directe depuis la caméra. Cette version de test fonctionne sans abonnement Cloudflare Stream et accepte jusqu'à 4 spectateurs simultanés. Le nombre de spectateurs est limité pour préserver la connexion de l'appareil qui diffuse.</p></div>
  {error&&<div role="alert" style={errorStyle}>{error}</div>}{message&&<div role="status" style={{padding:12,borderRadius:9,background:"#edf8f1",color:"#236b43",fontSize:13}}>{message}</div>}
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:16,alignItems:"start"}}>
   <form style={panel} onSubmit={create}><h3 style={{fontSize:15,margin:"0 0 14px",color:"#172033"}}>Créer une nouvelle diffusion</h3><label style={label}>Titre du direct</label><input style={input} value={title} onChange={event=>setTitle(event.target.value)} required maxLength={160}/><button style={{...primary,marginTop:14}} disabled={busy}><Radio size={16}/> Créer une session</button><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5,margin:"12px 0 0"}}>La diffusion démarre uniquement après autorisation de la caméra et du microphone.</p></form>
   <div style={panel}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h3 style={{fontSize:15,margin:0,color:"#172033"}}>Sessions récentes</h3><button type="button" style={secondary} onClick={()=>void load()}><RefreshCw size={15}/> Actualiser</button></div>{loading?<p style={{fontSize:13,color:"#7b8797"}}>Chargement…</p>:sessions.length?sessions.map(session=><button key={session.id} type="button" onClick={()=>{setSelected(session);setMessage("");setError("");}} style={{display:"flex",width:"100%",justifyContent:"space-between",gap:10,textAlign:"left",padding:"12px 0",border:0,borderBottom:"1px solid #edf0f4",background:"transparent",cursor:"pointer",color:"#172033"}}><span><b style={{fontSize:13}}>{session.title}</b><small style={{display:"block",color:"#7b8797",marginTop:4}}>{session.created_at?new Date(session.created_at+"Z").toLocaleString("fr-FR"):""}</small></span><span style={{fontSize:11,fontWeight:800,color:session.status==="live"?"#c0392b":"#647187"}}>{statusLabel(session.status)}</span></button>):<p style={{fontSize:13,color:"#8792a1"}}>Aucune session pour le moment.</p>}</div>
  </div>
  {selected&&<div style={panel}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}><div><small style={{fontSize:10,letterSpacing:".12em",fontWeight:800,color:"#9a7a42"}}>SESSION SÉLECTIONNÉE</small><h3 style={{fontSize:18,margin:"5px 0",color:"#172033"}}>{selected.title}</h3><span style={{fontSize:12,color:"#68758a"}}>{statusLabel(selected.status)}</span></div><a href="/live" target="_blank" rel="noreferrer" style={{...secondary,textDecoration:"none"}}><ExternalLink size={15}/> Page publique</a></div>
   {selected.status==="ready"&&<div style={{marginTop:16}}><video ref={previewRef} autoPlay muted playsInline style={{width:"min(100%,720px)",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={primary} disabled={busy} onClick={()=>void start()}>{busy?<LoaderCircle size={16}/>:<Camera size={16}/>} Démarrer le direct</button></div><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5}}>Autorise la caméra et le microphone dans le navigateur. Une connexion Internet stable est nécessaire.</p></div>}
   {selected.status==="live"&&<div style={{marginTop:14}}><div style={{padding:12,background:"#fff4f2",color:"#b42318",borderRadius:9,fontSize:13,marginBottom:12,fontWeight:700}}>● DIFFUSION EN COURS</div><video ref={previewRef} autoPlay muted playsInline style={{width:"min(100%,720px)",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={secondary} onClick={()=>setAudioEnabled(value=>{const track=mediaRef.current?.getAudioTracks()[0];if(track)track.enabled=!value;return !value;})}>{audioEnabled?"Couper le son":"Activer le son"}</button><button type="button" style={{...primary,background:"#a52a21"}} disabled={busy} onClick={()=>void stopLocal()}><CircleStop size={17}/> Terminer le direct</button></div></div>}
  </div>}
 </div>;
}

export function LivePage(){
 const [live,setLive]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [joined,setJoined]=useState(false);
 const [reconnecting,setReconnecting]=useState(false);
 const videoRef=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
  let active=true,peer:RTCPeerConnection|null=null,viewerId="",sessionId="";
  let pollTimer=0,pollBusy=false,remoteReady=false;
  const pending:RTCIceCandidateInit[]=[];
  const post=(payload:Record<string,unknown>)=>fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"Connexion spectateur impossible");return data;});
  const sendSignal=(signal:Signal)=>post({action:"viewer_signal",id:sessionId,viewer_id:viewerId,payload:signal});
  const load=async()=>{
   try{
    const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");
    if(!active)return;const session=data.live as Session|null;setLive(session);
    if(!session){setLoading(false);return}
    sessionId=session.id;
    const joinedData=await post({action:"join",id:session.id});viewerId=joinedData.viewer_id;
    peer=new RTCPeerConnection(ICE);
    const stream=new MediaStream();if(videoRef.current)videoRef.current.srcObject=stream;
    peer.ontrack=event=>{const tracks=event.streams[0]?.getTracks()||[event.track];tracks.forEach(track=>{if(!stream.getTracks().some(existing=>existing.id===track.id))stream.addTrack(track);});if(videoRef.current)void videoRef.current.play().catch(()=>{});};
    peer.onconnectionstatechange=()=>{if(active)setReconnecting(peer?.connectionState==="disconnected"||peer?.connectionState==="failed");};
    peer.onicecandidate=event=>{if(event.candidate)void sendSignal({type:"candidate",candidate:event.candidate.toJSON()}).catch(()=>{});};
    peer.addTransceiver("video",{direction:"recvonly"});peer.addTransceiver("audio",{direction:"recvonly"});
    const offer=await peer.createOffer();await peer.setLocalDescription(offer);await sendSignal({type:"offer",sdp:offer.sdp||""});
    setJoined(true);
    const poll=async()=>{
     if(!active||pollBusy)return;pollBusy=true;
     try{
      const messages=await post({action:"viewer_poll",id:sessionId,viewer_id:viewerId});
      for(const signal of (messages.messages||[]) as Signal[]){
       if(!peer||!active)break;
       if(signal.type==="answer"&&signal.sdp&&!remoteReady){await peer.setRemoteDescription({type:"answer",sdp:signal.sdp});remoteReady=true;for(const candidate of pending.splice(0))await peer.addIceCandidate(candidate).catch(()=>{});}
       else if(signal.type==="candidate"&&signal.candidate){if(remoteReady)await peer.addIceCandidate(signal.candidate).catch(()=>{});else pending.push(signal.candidate);}
      }
     }catch(e){if(active)setError(e instanceof Error?e.message:"Connexion au direct interrompue");}
     finally{pollBusy=false;}
    };
    void poll();pollTimer=window.setInterval(()=>void poll(),700);
   }catch(e){if(active)setError(e instanceof Error?e.message:"Impossible de rejoindre le direct");}
   finally{if(active)setLoading(false);}
  };
  void load();
  return()=>{active=false;window.clearInterval(pollTimer);peer?.close();if(viewerId)void post({action:"leave",id:sessionId,viewer_id:viewerId}).catch(()=>{});};
 },[]);
 return <main style={{minHeight:"100vh",background:"#f5f3ef",padding:"clamp(18px,4vw,48px)",fontFamily:"Inter,Arial,sans-serif",color:"#172033"}}><div style={{maxWidth:1080,margin:"0 auto"}}><a href="/" style={{color:"#14294b",fontWeight:700,textDecoration:"none"}}>← Retour à la boutique</a><header style={{margin:"22px 0"}}><div style={{fontSize:11,letterSpacing:".2em",fontWeight:800,color:"#b48635"}}>STYLE BY CARO</div><h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(30px,5vw,48px)",margin:"8px 0",color:"#14294b"}}>Le LIVE de la boutique</h1><p style={{color:"#647187",fontSize:14}}>Présentations, nouveautés et événements en direct.</p></header><section style={{...panel,padding:12}}>{loading?<p style={{padding:24,textAlign:"center"}}>Recherche d'une diffusion en cours…</p>:live?<><div style={{display:"flex",justifyContent:"space-between",gap:10,padding:"8px 8px 14px",alignItems:"center"}}><h2 style={{fontSize:18,margin:0}}>{live.title}</h2><b style={{fontSize:11,color:"#c0392b"}}>● EN DIRECT</b></div><video ref={videoRef} autoPlay playsInline controls style={{width:"100%",aspectRatio:"16/9",background:"#111827",borderRadius:10}}/><p style={{fontSize:12,color:"#7b8797",padding:"0 8px"}}>{reconnecting?"Reconnexion au direct…":joined?"Connecté au direct. Si la lecture ne démarre pas, appuyez sur Lecture.":"Connexion au direct…"}</p></>:<div style={{textAlign:"center",padding:"50px 18px"}}><VideoOff size={42} color="#9aa4b2"/><h2 style={{fontSize:20,margin:"14px 0 6px"}}>Aucun direct en cours</h2><p style={{fontSize:13,color:"#788396"}}>Revenez pendant les prochaines présentations Style By Caro.</p><button type="button" onClick={()=>window.location.reload()} style={{...primary,marginTop:12}}>Actualiser</button></div>}{error&&<p role="alert" style={{...errorStyle,margin:12}}>{error}</p>}</section><p style={{fontSize:11,color:"#7b8797",marginTop:14}}>Version de test : maximum 4 spectateurs simultanés. La qualité dépend de la connexion Internet de la personne qui diffuse.</p></div></main>;
}
