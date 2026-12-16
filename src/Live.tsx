import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CircleStop, ExternalLink, LoaderCircle, Radio, RefreshCw, VideoOff } from "lucide-react";

type LiveProduct={id:string;name:string;image_url:string;images?:string[];stock:number;price:number;live_offer?:{id:string;price:number;remaining:number;ends_at:string}};
type Session={id:string;title:string;status:string;provider?:string;created_at?:string;started_at?:string|null;pinned_product_id?:string|null};
type Signal={type:"offer"|"answer"|"candidate";sdp?:string;candidate?:RTCIceCandidateInit};
type QueueEntry={id:string;product_id:string;position:number;status:"queued"|"featured"|"shown";name:string;image_url:string;price:number;stock:number;active:boolean};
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


function LiveChatPanel({sessionId,active=false,moderate=false}:{sessionId:string;active?:boolean;moderate?:boolean}){
 const [messages,setMessages]=useState<Array<{id:number;participant_id:string;display_name:string;message:string;created_at:string}>>([]);
 const [chatError,setChatError]=useState("");
 const [deleting,setDeleting]=useState<number|null>(null);
 const [blocking,setBlocking]=useState<string|null>(null);
 const [blockedIds,setBlockedIds]=useState<string[]>([]);
 const cursor=useRef(0);
 useEffect(()=>{
  if(!sessionId||!active){setMessages([]);cursor.current=0;return;}
  let running=true,busy=false;
  const poll=async()=>{
   if(!running||busy)return;busy=true;
   try{
    const data=await api({action:"chat_poll",id:sessionId,after:cursor.current});
    const rows=(data.messages||[]) as Array<{id:number;participant_id:string;display_name:string;message:string;created_at:string}>;
    if(running){if(rows.length)cursor.current=Math.max(cursor.current,...rows.map(row=>row.id));setMessages(current=>[...current,...rows].slice(-100));setChatError("");}
   }catch(e){if(running)setChatError(e instanceof Error?e.message:"Commentaires indisponibles");}
   finally{busy=false;}
  };
  void poll();const timer=window.setInterval(()=>void poll(),1200);
  return()=>{running=false;window.clearInterval(timer);};
 },[sessionId,active]);
 const removeMessage=async(id:number)=>{
  if(!moderate||deleting!==null)return;
  setDeleting(id);setChatError("");
  try{await api({action:"chat_delete",id:sessionId,message_id:id});setMessages(current=>current.filter(row=>row.id!==id));}
  catch(e){setChatError(e instanceof Error?e.message:"Suppression du commentaire impossible");}
  finally{setDeleting(null);}
 };
 const blockParticipant=async(participantId:string)=>{
  if(!moderate||blocking!==null)return;
  setBlocking(participantId);setChatError("");
  try{await api({action:"chat_block",id:sessionId,participant_id:participantId});setBlockedIds(current=>current.includes(participantId)?current:[...current,participantId]);setMessages(current=>current.filter(row=>row.participant_id!==participantId));}
  catch(e){setChatError(e instanceof Error?e.message:"Blocage du spectateur impossible");}
  finally{setBlocking(null);}
 };
 return <section style={{border:"1px solid #e7eaf0",borderRadius:11,padding:13,marginBottom:14}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><b style={{fontSize:13,color:"#14294b"}}>Commentaires du LIVE</b><small style={{color:"#7b8797"}}>{messages.length} affichés</small></div>
  {chatError&&<p role="alert" style={{fontSize:11,color:"#a52a21"}}>{chatError}</p>}
  <div aria-live="polite" style={{display:"flex",flexDirection:"column",gap:8,maxHeight:220,overflowY:"auto",marginTop:10}}>
   {messages.length?messages.map(row=><div key={row.id} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 9px",background:"#f6f7f9",borderRadius:8,fontSize:12,color:"#27364c",overflowWrap:"anywhere"}}><div style={{flex:1,minWidth:0}}><b style={{color:"#9a753b",marginRight:6}}>{row.display_name}</b>{row.message}</div>{moderate&&<><button type="button" onClick={()=>void removeMessage(row.id)} disabled={deleting!==null||blocking!==null} aria-label="Supprimer ce commentaire" title="Supprimer ce commentaire" style={{border:0,background:"transparent",color:"#a52a21",fontWeight:700,cursor:"pointer",padding:"3px 6px"}}>{deleting===row.id?"…":"Retirer"}</button>{blockedIds.includes(row.participant_id)?<small style={{color:"#a52a21"}}>Bloqué</small>:<button type="button" onClick={()=>void blockParticipant(row.participant_id)} disabled={blocking!==null||!row.participant_id} aria-label="Bloquer ce spectateur" title="Bloquer ce spectateur" style={{border:0,background:"transparent",color:"#8b3c2d",fontWeight:700,cursor:"pointer",padding:"3px 6px"}}>{blocking===row.participant_id?"…":"Bloquer"}</button>}</>}</div>):<p style={{fontSize:12,color:"#8792a1",margin:"4px 0"}}>{active?"En attente des commentaires des spectateurs…":"Les commentaires apparaîtront au démarrage du direct."}</p>}
  </div>
 </section>;
}

const liveMoney=(value:number)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(Number(value)||0)+" F CFA";
type AuctionRow={id:string;session_id:string;product_id:string;status:string;starting_price:number;current_price:number;minimum_increment:number;duration_seconds:number;ends_at:string;winner_display_name?:string|null};
function LiveAuctionManager({sessionId,active,productId,productPrice=0,canManage=true}:{sessionId:string;active:boolean;productId:string;productPrice?:number;canManage?:boolean}){
 const [auction,setAuction]=useState<AuctionRow|null>(null);
 const [bids,setBids]=useState<Array<{id:string;display_name:string;amount:number;created_at:string}>>([]);
 const [startingPrice,setStartingPrice]=useState(String(productPrice||1000));
 const [increment,setIncrement]=useState("500");
 const [duration,setDuration]=useState("120");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{if(productPrice>0&&!auction)setStartingPrice(String(productPrice));},[productPrice,auction]);
 useEffect(()=>{
  if(!sessionId||!active){setAuction(null);setBids([]);return;}
  let running=true,busyPoll=false;
  const poll=async()=>{if(!running||busyPoll)return;busyPoll=true;try{const data=await api({action:"auction_poll",id:sessionId});if(running){const next=data.auction?.product_id===productId?data.auction:null;setAuction(next);setBids(next?(data.bids||[]):[]);setError("");}}catch(e){if(running)setError(e instanceof Error?e.message:"État de l’enchère indisponible");}finally{busyPoll=false;}};
  void poll();const timer=window.setInterval(()=>void poll(),1500);
  return()=>{running=false;window.clearInterval(timer);};
 },[sessionId,active,productId]);
 const start=async()=>{setBusy(true);setError("");try{const data=await api({action:"auction_start",id:sessionId,starting_price:Number(startingPrice),minimum_increment:Number(increment),duration_seconds:Number(duration)});setAuction(data.auction);setBids([]);}catch(e){setError(e instanceof Error?e.message:"Démarrage de l’enchère impossible");}finally{setBusy(false);}};
 const finish=async(cancel=false)=>{if(!auction)return;setBusy(true);setError("");try{const data=await api({action:cancel?"auction_cancel":"auction_end",id:sessionId,auction_id:auction.id});setAuction(data.auction);}catch(e){setError(e instanceof Error?e.message:"Impossible de terminer l’enchère");}finally{setBusy(false);}};
 if(!active)return null;
 const canStart=canManage&&productId&&(!auction||auction.status==="cancelled"||(auction.status==="ended"&&!auction.winner_display_name));
 return <section style={{...panel,marginTop:14}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h3 style={{fontSize:14,color:"#14294b",margin:0}}>Vente aux enchères LIVE</h3><small style={{fontSize:10,color:"#9a753b",fontWeight:800}}>{auction?.status==="active"?"EN COURS":auction?.status==="ended"?"TERMINÉE":auction?.status==="claimed"?"LOT RÉCLAMÉ":auction?.status==="cancelled"?"ANNULÉE":"PRÊTE"}</small></div>
  {auction?.status==="active"?<div style={{marginTop:12}}>
   <div style={{fontSize:11,color:"#788396"}}>Mise actuelle</div><div style={{fontSize:25,fontWeight:850,color:"#14294b"}}>{liveMoney(auction.current_price)}</div>
   <div style={{fontSize:12,color:"#536176",marginTop:4}}>Prochaine mise minimale : <b>{liveMoney(auction.current_price+auction.minimum_increment)}</b></div>
   <div style={{fontSize:11,color:"#788396",marginTop:4}}>Fin prévue : {new Date(auction.ends_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit"})}</div>
   {canManage&&<div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}><button type="button" style={primary} disabled={busy} onClick={()=>void finish(false)}>Clore l’enchère</button><button type="button" style={secondary} disabled={busy} onClick={()=>void finish(true)}>Annuler</button></div>}
  </div>:auction?.status==="ended"?<><p style={{fontSize:12,color:"#536176",margin:"12px 0"}}>{auction.winner_display_name?"Gagnant : "+auction.winner_display_name+" · "+liveMoney(auction.current_price):"Aucune mise enregistrée."}</p>{canManage&&!auction.winner_display_name&&<button type="button" style={primary} disabled={busy||!productId} onClick={()=>void start()}>Relancer l’enchère</button>}{canManage&&auction.winner_display_name&&<button type="button" style={secondary} disabled={busy} onClick={()=>void finish(true)}>Annuler et libérer l’article</button>}</>:auction?.status==="claimed"?<p style={{fontSize:12,color:"#236b43",margin:"12px 0"}}>Le lot a été réclamé. La commande est créée et le stock réservé.</p>:canStart?<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:9,marginTop:12}}>
   <label style={label}>Prix de départ (F CFA)<input style={input} type="number" min="1" step="1" value={startingPrice} onChange={e=>setStartingPrice(e.target.value)}/></label>
   <label style={label}>Incrément minimum<input style={input} type="number" min="1" step="1" value={increment} onChange={e=>setIncrement(e.target.value)}/></label>
   <label style={{...label,gridColumn:"1 / -1"}}>Durée de l’enchère<select style={input} value={duration} onChange={e=>setDuration(e.target.value)}><option value="60">1 minute</option><option value="120">2 minutes</option><option value="180">3 minutes</option><option value="300">5 minutes</option><option value="600">10 minutes</option></select></label>
   <button type="button" style={{...primary,gridColumn:"1 / -1"}} disabled={busy||!productId||Number(startingPrice)<=0||Number(increment)<=0} onClick={()=>void start()}>{busy?"Démarrage…":"Démarrer l’enchère sur l’article épinglé"}</button>
  </div>:<p style={{fontSize:12,color:"#788396",margin:"12px 0"}}>{canManage?"Épingle un article disponible avant de démarrer une enchère.":"Aucune enchère active pour le moment."}</p>}
  {bids.length>0&&<div style={{marginTop:12,borderTop:"1px solid #e8ebf0",paddingTop:10}}><b style={{fontSize:11,color:"#536176"}}>Dernières mises</b>{bids.slice(-5).reverse().map(bid=><div key={bid.id} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,color:"#536176",padding:"5px 0"}}><span>{bid.display_name}</span><b>{liveMoney(bid.amount)}</b></div>)}</div>}
  {error&&<p role="alert" style={{fontSize:11,color:"#a52a21",margin:"10px 0 0"}}>{error}</p>}
 </section>;
}

function LiveAuctionViewer({sessionId,viewerId,productId,active,onLockChange}:{sessionId:string;viewerId:string;productId:string;active:boolean;onLockChange:(locked:boolean)=>void}){
 const [auction,setAuction]=useState<AuctionRow|null>(null);
 const [bids,setBids]=useState<Array<{id:string;display_name:string;amount:number;created_at:string}>>([]);
 const [isWinner,setIsWinner]=useState(false);
 const [amount,setAmount]=useState("");
 const amountTouchedRef=useRef(false);
 const [bidName,setBidName]=useState("");
 const [claimForm,setClaimForm]=useState({customer_name:"",customer_phone:"",customer_email:""});
 const [claimBusy,setClaimBusy]=useState(false);
 const [bidBusy,setBidBusy]=useState(false);
 const [error,setError]=useState("");
 const [orderNumber,setOrderNumber]=useState("");
 const [secondsLeft,setSecondsLeft]=useState(0);
 useEffect(()=>{if(!active||!sessionId||!viewerId){setAuction(null);setBids([]);setIsWinner(false);onLockChange(false);return;}let running=true,busy=false;
  const poll=async()=>{if(!running||busy)return;busy=true;try{const data=await api({action:"auction_poll",id:sessionId,viewer_id:viewerId});if(!running)return;const next=data.auction?.product_id===productId?data.auction:null;setAuction(next);setBids(next?(data.bids||[]):[]);setIsWinner(Boolean(next&&data.is_winner));setOrderNumber(next?(data.winner_order_number||""):"");setError("");if(next?.status==="active"&&!amountTouchedRef.current)setAmount(String(Number(next.current_price)+Number(next.minimum_increment)));}catch(e){if(running)setError(e instanceof Error?e.message:"Enchère indisponible");}finally{busy=false;}};
  void poll();const timer=window.setInterval(()=>void poll(),1500);return()=>{running=false;window.clearInterval(timer);};
 },[active,sessionId,viewerId,productId]);
 useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>setSecondsLeft(auction?.ends_at?Math.max(0,Math.ceil((new Date(auction.ends_at).getTime()-Date.now())/1000)):0),500);return()=>window.clearInterval(timer);},[active,auction?.ends_at]);
 useEffect(()=>{amountTouchedRef.current=false;setAmount("");setOrderNumber("");},[auction?.id]);
 useEffect(()=>{if(auction&&auction.product_id!==productId){setAuction(null);setBids([]);setIsWinner(false);setOrderNumber("");onLockChange(false);}},[productId]);
 useEffect(()=>{const locked=Boolean(auction&&(auction.status==="active"||auction.status==="claimed"||(auction.status==="ended"&&auction.winner_display_name)));onLockChange(locked);},[auction?.id,auction?.status,auction?.winner_display_name]);
 useEffect(()=>{if(!active)return;let running=true;fetch("/api/customer",{cache:"no-store"}).then(response=>response.json()).then(data=>{if(running&&data.authenticated){setClaimForm(current=>({...current,customer_name:data.customer?.name||current.customer_name,customer_phone:data.customer?.phone||current.customer_phone,customer_email:data.customer?.email||current.customer_email}));setBidName(data.customer?.name||"");}}).catch(()=>{});return()=>{running=false;};},[active]);
 const bid=async(event:React.FormEvent)=>{event.preventDefault();if(!auction||!viewerId)return;if(bidName.trim().length<2){setError("Indique ton nom pour participer à l’enchère.");return;}setBidBusy(true);setError("");try{await api({action:"auction_bid",id:sessionId,viewer_id:viewerId,amount:Number(amount),display_name:bidName.trim()});setAmount("");amountTouchedRef.current=false;}catch(e){setError(e instanceof Error?e.message:"Mise refusée");}finally{setBidBusy(false);}};
 const claim=async(event:React.FormEvent)=>{event.preventDefault();if(!auction||!viewerId)return;setClaimBusy(true);setError("");try{const data=await api({action:"auction_claim",id:sessionId,auction_id:auction.id,viewer_id:viewerId,...claimForm});setOrderNumber(data.order?.order_number||"");}catch(e){setError(e instanceof Error?e.message:"Réclamation impossible");}finally{setClaimBusy(false);}};
 if(!active||!auction)return null;
 return <section style={{position:"absolute",zIndex:4,top:84,right:12,width:"min(290px,60%)",maxHeight:"55%",overflowY:"auto",padding:11,border:"1px solid rgba(255,255,255,.25)",borderRadius:13,background:"rgba(12,14,18,.76)",backdropFilter:"blur(10px)",color:"#fff",boxShadow:"0 6px 24px rgba(0,0,0,.18)"}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><b style={{fontSize:11,letterSpacing:".06em"}}>ENCHÈRE EN DIRECT</b><small style={{fontSize:9,color:"#f1d49b"}}>{auction.status==="active"?"ACTIVE":auction.status==="ended"?"TERMINÉE":auction.status==="claimed"?"VENDU":"ANNULÉE"}</small></div>
  {auction.status==="active"?<><div style={{fontSize:10,color:"rgba(255,255,255,.72)",marginTop:9}}>Mise actuelle</div><div style={{fontSize:22,fontWeight:850,color:"#f1d49b"}}>{liveMoney(auction.current_price)}</div><div style={{fontSize:10,marginTop:2}}>Prochaine mise : {liveMoney(auction.current_price+auction.minimum_increment)} · {Math.floor(secondsLeft/60)}:{String(secondsLeft%60).padStart(2,"0")}</div>
   <form onSubmit={bid} style={{display:"grid",gridTemplateColumns:"1fr auto",gap:6,marginTop:9}}><input aria-label="Nom affiché" required minLength={2} maxLength={80} placeholder="Ton nom" value={bidName} onChange={e=>setBidName(e.target.value)} style={{gridColumn:"1 / -1",minWidth:0,width:"100%",padding:"8px 9px",borderRadius:8,border:"1px solid rgba(255,255,255,.35)",background:"rgba(255,255,255,.12)",color:"#fff"}}/><input aria-label="Montant de la mise" type="number" min={auction.current_price+auction.minimum_increment} step="1" value={amount||String(auction.current_price+auction.minimum_increment)} onChange={e=>{amountTouchedRef.current=true;setAmount(e.target.value);}} style={{minWidth:0,width:"100%",padding:"8px 9px",borderRadius:8,border:"1px solid rgba(255,255,255,.35)",background:"rgba(255,255,255,.12)",color:"#fff"}}/><button type="submit" disabled={bidBusy} style={{border:0,borderRadius:8,padding:"0 10px",background:"#f1d49b",color:"#172033",fontWeight:800,fontSize:10}}>{bidBusy?"…":"Miser"}</button></form>
  </>:auction.status==="ended"&&isWinner&&!orderNumber?<><div style={{fontSize:12,color:"#f1d49b",marginTop:8}}>Tu as remporté l’article à {liveMoney(auction.current_price)}.</div><form onSubmit={claim} style={{display:"grid",gap:6,marginTop:8}}><input required minLength={2} placeholder="Nom complet" value={claimForm.customer_name} onChange={e=>setClaimForm({...claimForm,customer_name:e.target.value})} style={{...input,fontSize:11,padding:8}}/><input required type="tel" placeholder="Téléphone" value={claimForm.customer_phone} onChange={e=>setClaimForm({...claimForm,customer_phone:e.target.value})} style={{...input,fontSize:11,padding:8}}/><input type="email" placeholder="E-mail (facultatif)" value={claimForm.customer_email} onChange={e=>setClaimForm({...claimForm,customer_email:e.target.value})} style={{...input,fontSize:11,padding:8}}/><button type="submit" disabled={claimBusy} style={{border:0,borderRadius:8,padding:9,background:"#f1d49b",color:"#172033",fontWeight:800,fontSize:10}}>{claimBusy?"Réservation…":"Réclamer mon article"}</button></form></>:auction.status==="ended"?<div style={{fontSize:11,marginTop:8}}>{auction.winner_display_name?"Gagnant : "+auction.winner_display_name:"Aucune mise retenue"}</div>:auction.status==="claimed"?<div style={{fontSize:11,marginTop:8}}>Le lot a été réservé.</div>:<div style={{fontSize:11,marginTop:8}}>Enchère annulée.</div>}
  {orderNumber&&<div style={{fontSize:11,color:"#c7f0d5",marginTop:8}}>Commande créée : <b>{orderNumber}</b>. La boutique confirmera la suite.</div>}
  {bids.slice(-3).reverse().map(row=><div key={row.id} style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:9,color:"rgba(255,255,255,.78)",marginTop:5}}><span>{row.display_name}</span><b>{liveMoney(row.amount)}</b></div>)}
  {error&&<p role="alert" style={{fontSize:9,color:"#ffc0b8",margin:"7px 0 0"}}>{error}</p>}
 </section>;
}

export function LiveStudio({products=[]}:{products?:LiveProduct[]}){
 const [title,setTitle]=useState("Présentation des nouveautés");
 const [sessions,setSessions]=useState<Session[]>([]);
 const [selected,setSelected]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [cameraOn,setCameraOn]=useState(false);
 const [audioEnabled,setAudioEnabled]=useState(true);
 const [videoEnabled,setVideoEnabled]=useState(true);
 const [productToPin,setProductToPin]=useState("");
 const [pinnedProduct,setPinnedProduct]=useState<LiveProduct|null>(null);
 const [productQueue,setProductQueue]=useState<QueueEntry[]>([]);
 const [queueBusy,setQueueBusy]=useState(false);
 const [liveOffers,setLiveOffers]=useState<any[]>([]);
 const [offerProductId,setOfferProductId]=useState("");
 const [offerPrice,setOfferPrice]=useState("");
 const [offerQuantity,setOfferQuantity]=useState("3");
 const [offerDuration,setOfferDuration]=useState("15");
 const [offerBusy,setOfferBusy]=useState(false);
 const [pollQuestion,setPollQuestion]=useState("");
 const [pollOptionA,setPollOptionA]=useState("");
 const [pollOptionB,setPollOptionB]=useState("");
 const [pollDuration,setPollDuration]=useState("3");
 const [livePoll,setLivePoll]=useState<any>(null);
 const [pollBusy,setPollBusy]=useState(false);
 const [liveMetrics,setLiveMetrics]=useState<any>(null);
 const [pinBusy,setPinBusy]=useState(false);
 const [viewerCount,setViewerCount]=useState(0);
 const [speakerRequests,setSpeakerRequests]=useState<Array<{id:string;participant_id:string;display_name:string;status:string;created_at:string}>>([]);
 const [speakerBusy,setSpeakerBusy]=useState("");
 const previewRef=useRef<HTMLVideoElement>(null);
 const mediaRef=useRef<MediaStream|null>(null);
 const hostPeers=useRef<Map<string,RTCPeerConnection>>(new Map());
 const hostPollBusy=useRef(false);
 const liveSessionId=useRef("");
 const audioContextRef=useRef<AudioContext|null>(null);
 const hostAudioSourceRef=useRef<MediaStreamAudioSourceNode|null>(null);
 const hostMonitorDestinationRef=useRef<MediaStreamAudioDestinationNode|null>(null);
 const mixDestinationsRef=useRef<Map<string,MediaStreamAudioDestinationNode>>(new Map());
 const speakerAudioSourcesRef=useRef<Map<string,MediaStreamAudioSourceNode>>(new Map());
 const speakerAudioTracksRef=useRef<Map<string,MediaStreamTrack>>(new Map());
 const hostAudioMonitorRef=useRef<HTMLAudioElement>(null);

 const load=useCallback(async()=>{
  setError("");
  try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");setSessions(data.sessions||[]);}
  catch(e){setError(e instanceof Error?e.message:"Service LIVE indisponible");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{setPinnedProduct(products.find(product=>product.id===selected?.pinned_product_id)||null);},[selected?.id,selected?.pinned_product_id,products]);
 useEffect(()=>{if(!selected){setLiveOffers([]);return;}let active=true,busy=false;const refresh=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"offer_list",id:selected.id});if(active){const rows=data.offers||[];setLiveOffers(rows);setPinnedProduct(current=>{if(!current)return current;const offer=rows.find((item:any)=>item.product_id===current.id&&item.status==="active"&&new Date(item.ends_at)>new Date());return {...current,live_offer:offer?{id:offer.id,price:Number(offer.live_price),remaining:Number(offer.remaining),ends_at:offer.ends_at}:undefined};});}}catch{}finally{busy=false;}};void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>{active=false;window.clearInterval(timer);};},[selected?.id]);
 useEffect(()=>{if(!selected){setLivePoll(null);return;}let active=true,busy=false;const refresh=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"poll_current",id:selected.id});if(active)setLivePoll(data.poll||null);}catch{}finally{busy=false;}};void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>{active=false;window.clearInterval(timer);};},[selected?.id]);
 useEffect(()=>{if(!selected){setLiveMetrics(null);return;}let active=true,busy=false;const refresh=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"live_metrics",id:selected.id});if(active)setLiveMetrics(data.metrics||null);}catch{}finally{busy=false;}};void refresh();const timer=window.setInterval(()=>void refresh(),10000);return()=>{active=false;window.clearInterval(timer);};},[selected?.id]);
 useEffect(()=>{
  if(!selected){setProductQueue([]);return;}
  let active=true;
  const loadQueue=async()=>{try{const data=await api({action:"queue_list",id:selected.id});if(active)setProductQueue(data.queue||[]);}catch(e){if(active)setError(e instanceof Error?e.message:"File de présentation indisponible");}};
  void loadQueue();return()=>{active=false;};
 },[selected?.id]);
 const addQueueProduct=async()=>{
  if(!selected||!productToPin)return;setQueueBusy(true);setError("");
  try{await api({action:"queue_add",id:selected.id,product_id:productToPin});const data=await api({action:"queue_list",id:selected.id});setProductQueue(data.queue||[]);setMessage("Article ajouté à la file de présentation.");}
  catch(e){setError(e instanceof Error?e.message:"Ajout à la file impossible");}
  finally{setQueueBusy(false);}
 };
 const removeQueueProduct=async(queueId:string)=>{
  if(!selected)return;setQueueBusy(true);setError("");
  try{await api({action:"queue_remove",id:selected.id,queue_id:queueId});const data=await api({action:"queue_list",id:selected.id});setProductQueue(data.queue||[]);}
  catch(e){setError(e instanceof Error?e.message:"Retrait de la file impossible");}
  finally{setQueueBusy(false);}
 };
 const presentNextProduct=async()=>{
  if(!selected)return;setQueueBusy(true);setError("");
  try{const data=await api({action:"queue_next",id:selected.id});setPinnedProduct(data.pinned_product);setSelected({...selected,pinned_product_id:data.pinned_product.id});const queue=await api({action:"queue_list",id:selected.id});setProductQueue(queue.queue||[]);setMessage("Produit suivant présenté aux spectateurs.");}
  catch(e){setError(e instanceof Error?e.message:"Passage au produit suivant impossible");}
  finally{setQueueBusy(false);}
 };

 const createLivePoll=async()=>{
  if(!selected)return;setPollBusy(true);setError("");
  try{const data=await api({action:"poll_create",id:selected.id,question:pollQuestion,options:[pollOptionA,pollOptionB],duration_minutes:Number(pollDuration)});setLivePoll(data.poll);setPollQuestion("");setPollOptionA("");setPollOptionB("");setMessage("Sondage lancé auprès des spectateurs.");}
  catch(e){setError(e instanceof Error?e.message:"Création du sondage impossible");}
  finally{setPollBusy(false);}
 };
 const closeLivePoll=async()=>{
  if(!selected||!livePoll)return;setPollBusy(true);setError("");
  try{const data=await api({action:"poll_close",id:selected.id,poll_id:livePoll.id});setLivePoll(data.poll||null);setMessage("Sondage clôturé.");}
  catch(e){setError(e instanceof Error?e.message:"Clôture du sondage impossible");}
  finally{setPollBusy(false);}
 };
 const createLiveOffer=async()=>{
  if(!selected||!offerProductId)return;setOfferBusy(true);setError("");
  try{const data=await api({action:"offer_create",id:selected.id,product_id:offerProductId,live_price:Number(offerPrice),quantity_limit:Number(offerQuantity),duration_minutes:Number(offerDuration)});const rows=await api({action:"offer_list",id:selected.id});setLiveOffers(rows.offers||[]);setPinnedProduct(current=>current?.id===offerProductId?{...current,live_offer:{id:data.offer.id,price:Number(data.offer.live_price),remaining:Number(data.offer.remaining),ends_at:data.offer.ends_at}}:current);setMessage("Offre flash activée pour les spectateurs.");}
  catch(e){setError(e instanceof Error?e.message:"Création de l’offre impossible");}
  finally{setOfferBusy(false);}
 };
 const endLiveOffer=async(offerId:string)=>{
  if(!selected)return;setOfferBusy(true);setError("");
  try{await api({action:"offer_end",id:selected.id,offer_id:offerId});const rows=await api({action:"offer_list",id:selected.id});setLiveOffers(rows.offers||[]);setMessage("Offre flash terminée.");}
  catch(e){setError(e instanceof Error?e.message:"Arrêt de l’offre impossible");}
  finally{setOfferBusy(false);}
 };


 useEffect(()=>{if(cameraOn&&selected?.status==="live"&&previewRef.current&&mediaRef.current){previewRef.current.srcObject=mediaRef.current;void previewRef.current.play().catch(()=>{});}if(cameraOn&&selected?.status==="live"&&hostAudioMonitorRef.current&&hostMonitorDestinationRef.current){hostAudioMonitorRef.current.srcObject=hostMonitorDestinationRef.current.stream;void hostAudioMonitorRef.current.play().catch(()=>{});}},[cameraOn,selected?.status]);
 const sendHostSignal=useCallback((id:string,to:string,payload:Signal)=>api({action:"host_signal",id,to,payload}),[]);
 const closePeers=useCallback(()=>{
  hostPeers.current.forEach(peer=>peer.close());hostPeers.current.clear();
  mixDestinationsRef.current.forEach(destination=>destination.disconnect());mixDestinationsRef.current.clear();
  hostMonitorDestinationRef.current?.disconnect();hostMonitorDestinationRef.current=null;
  speakerAudioSourcesRef.current.forEach(source=>source.disconnect());speakerAudioSourcesRef.current.clear();
  speakerAudioTracksRef.current.clear();hostAudioSourceRef.current?.disconnect();hostAudioSourceRef.current=null;
  const context=audioContextRef.current;audioContextRef.current=null;if(context)void context.close().catch(()=>{});
 },[]);
 useEffect(()=>{void load();return()=>{const id=liveSessionId.current;if(id)void fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop",id}),keepalive:true}).catch(()=>{});closePeers();mediaRef.current?.getTracks().forEach(track=>track.stop());};},[load,closePeers]);
 useEffect(()=>{
  if(!cameraOn||!selected||selected.status!=="live")return;
  let running=true;
  const pendingCandidates=new Map<string,RTCIceCandidateInit[]>();
  const poll=async()=>{
   if(hostPollBusy.current||!running)return;hostPollBusy.current=true;
   try{
    const data=await api({action:"host_poll",id:selected.id});setViewerCount(Number(data.viewer_count)||0);
    for(const signal of (data.messages||[]) as Array<Signal&{from:string}>){
     if(!running)break;
     const viewerId=signal.from;
     if(signal.type==="offer"&&signal.sdp){
      let peer=hostPeers.current.get(viewerId);
      if(!peer){
       peer=new RTCPeerConnection(ICE);hostPeers.current.set(viewerId,peer);
       const destination=audioContextRef.current?.createMediaStreamDestination()||null;
       if(destination){
        hostAudioSourceRef.current?.connect(destination);
        speakerAudioSourcesRef.current.forEach((source,speakerId)=>{if(speakerId!==viewerId)source.connect(destination);});
        mixDestinationsRef.current.set(viewerId,destination);
       }
       mediaRef.current?.getVideoTracks().forEach(track=>peer!.addTrack(track,mediaRef.current!));
       const mixedAudio=destination?.stream.getAudioTracks()[0];
       if(mixedAudio)peer.addTrack(mixedAudio);
       else mediaRef.current?.getAudioTracks().forEach(track=>peer!.addTrack(track,mediaRef.current!));
       peer.ontrack=event=>{
        if(event.track.kind!=="audio")return;
        speakerAudioTracksRef.current.set(viewerId,event.track);
        const source=audioContextRef.current?.createMediaStreamSource(new MediaStream([event.track]));
        if(source){speakerAudioSourcesRef.current.set(viewerId,source);mixDestinationsRef.current.forEach((target,targetId)=>{if(targetId!==viewerId)source.connect(target);});if(hostMonitorDestinationRef.current)source.connect(hostMonitorDestinationRef.current);}
        event.track.onended=()=>{speakerAudioTracksRef.current.delete(viewerId);const activeSource=speakerAudioSourcesRef.current.get(viewerId);activeSource?.disconnect();speakerAudioSourcesRef.current.delete(viewerId);};
       };
       peer.onicecandidate=event=>{if(event.candidate)void sendHostSignal(selected.id,viewerId,{type:"candidate",candidate:event.candidate.toJSON()}).catch(()=>{});};
       peer.onconnectionstatechange=()=>{if(peer?.connectionState==="failed"||peer?.connectionState==="closed"){const destination=mixDestinationsRef.current.get(viewerId);destination?.disconnect();mixDestinationsRef.current.delete(viewerId);}};
      }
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

 useEffect(()=>{
  if(!selected||selected.status!=="live")return;
  let active=true,busy=false;
  const poll=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"speaker_poll",id:selected.id});if(active){const rows=data.requests||[];setSpeakerRequests(rows);const allowed=new Set(rows.filter((row:any)=>row.status==="approved").map((row:any)=>row.participant_id));speakerAudioTracksRef.current.forEach((track,participantId)=>{track.enabled=allowed.has(participantId);});}}catch(e){if(active)setError(e instanceof Error?e.message:"Chargement des demandes de parole impossible");}finally{busy=false;}};
  void poll();const timer=window.setInterval(()=>void poll(),1800);
  return()=>{active=false;window.clearInterval(timer);};
 },[selected?.id,selected?.status]);
 const decideSpeaker=async(requestId:string,decision:"approved"|"rejected"|"ended")=>{
  if(!selected)return;setSpeakerBusy(requestId);setError("");
  try{await api({action:"speaker_decide",id:selected.id,request_id:requestId,decision});setSpeakerRequests(rows=>rows.map(row=>row.id===requestId?{...row,status:decision}:row));}
  catch(e){setError(e instanceof Error?e.message:"Mise à jour de la demande impossible");}
  finally{setSpeakerBusy("");}
 };
 const create=async(event:React.FormEvent)=>{
  event.preventDefault();setBusy(true);setError("");setMessage("");
  try{const data=await api({action:"create",title});setSelected(data.session);setMessage("Session créée. Active la caméra pour commencer le direct.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Création impossible");}
  finally{setBusy(false);}
 };
 const pinProduct=async()=>{if(!selected||!productToPin)return;setPinBusy(true);setError("");try{const data=await api({action:"pin_product",id:selected.id,product_id:productToPin});setPinnedProduct(data.pinned_product);setSelected({...selected,pinned_product_id:data.pinned_product.id});setMessage("Article épinglé sur le direct.");}catch(e){setError(e instanceof Error?e.message:"Épinglage impossible");}finally{setPinBusy(false);}};
 const unpinProduct=async()=>{if(!selected)return;setPinBusy(true);setError("");try{await api({action:"unpin_product",id:selected.id});setPinnedProduct(null);setSelected({...selected,pinned_product_id:null});setMessage("Article retiré du direct.");}catch(e){setError(e instanceof Error?e.message:"Retrait impossible");}finally{setPinBusy(false);}};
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
   const audioContext=new AudioContext();await audioContext.resume();audioContextRef.current=audioContext;hostMonitorDestinationRef.current=audioContext.createMediaStreamDestination();
   const hostAudioTrack=media.getAudioTracks()[0];if(hostAudioTrack)hostAudioSourceRef.current=audioContext.createMediaStreamSource(new MediaStream([hostAudioTrack]));
   mediaRef.current=media;if(previewRef.current)previewRef.current.srcObject=media;
   await api({action:"start",id:selected.id});liveSessionId.current=selected.id;setCameraOn(true);setSelected({...selected,status:"live"});
   setMessage("Direct actif. Les spectateurs peuvent rejoindre la page publique.");await load();
  }catch(e){mediaRef.current?.getTracks().forEach(track=>track.stop());mediaRef.current=null;closePeers();setError(e instanceof Error?e.message:"Impossible de démarrer la caméra.");}
  finally{setBusy(false);}
 };
 return <div style={{display:"grid",gap:16}}>
  <div style={{...panel,background:"#f7f9fc"}}><div style={{display:"flex",gap:10,alignItems:"center",fontWeight:800,color:"#14294b"}}><Radio size={20}/> STUDIO STYLE BY CARO LIVE</div><p style={{fontSize:13,color:"#647187",lineHeight:1.6,margin:"8px 0 0"}}>Diffusion WebRTC directe depuis la caméra. Cette version de test fonctionne sans abonnement Cloudflare Stream et accepte jusqu'à 4 spectateurs simultanés. Le nombre de spectateurs est limité pour préserver la connexion de l'appareil qui diffuse.</p></div>
  {error&&<div role="alert" style={errorStyle}>{error}</div>}{message&&<div role="status" style={{padding:12,borderRadius:9,background:"#edf8f1",color:"#236b43",fontSize:13}}>{message}</div>}
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:16,alignItems:"start"}}>
   <form style={panel} onSubmit={create}><h3 style={{fontSize:15,margin:"0 0 14px",color:"#172033"}}>Créer une nouvelle diffusion</h3><label style={label}>Titre du direct</label><input style={input} value={title} onChange={event=>setTitle(event.target.value)} required maxLength={160}/><button style={{...primary,marginTop:14}} disabled={busy}><Radio size={16}/> Créer une session</button><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5,margin:"12px 0 0"}}>La diffusion démarre uniquement après autorisation de la caméra et du microphone.</p></form>
   <div style={panel}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h3 style={{fontSize:15,margin:0,color:"#172033"}}>Sessions récentes</h3><button type="button" style={secondary} onClick={()=>void load()}><RefreshCw size={15}/> Actualiser</button></div>{loading?<p style={{fontSize:13,color:"#7b8797"}}>Chargement…</p>:sessions.length?sessions.map(session=><button key={session.id} type="button" onClick={()=>{setSelected(session);setMessage("");setError("");}} style={{display:"flex",width:"100%",justifyContent:"space-between",gap:10,textAlign:"left",padding:"12px 0",border:0,borderBottom:"1px solid #edf0f4",background:"transparent",cursor:"pointer",color:"#172033"}}><span><b style={{fontSize:13}}>{session.title}</b><small style={{display:"block",color:"#7b8797",marginTop:4}}>{session.created_at?new Date(session.created_at+"Z").toLocaleString("fr-FR"):""}</small></span><span style={{fontSize:11,fontWeight:800,color:session.status==="live"?"#c0392b":"#647187"}}>{statusLabel(session.status)}</span></button>):<p style={{fontSize:13,color:"#8792a1"}}>Aucune session pour le moment.</p>}</div>
  </div>
  {selected&&<div style={panel}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}><div><small style={{fontSize:10,letterSpacing:".12em",fontWeight:800,color:"#9a7a42"}}>SESSION SÉLECTIONNÉE</small><h3 style={{fontSize:18,margin:"5px 0",color:"#172033"}}>{selected.title}</h3><span style={{fontSize:12,color:"#68758a"}}>{statusLabel(selected.status)}</span></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><a href="/live/moderation" target="_blank" rel="noreferrer" style={{...secondary,textDecoration:"none"}}>Console modération</a><a href="/live" target="_blank" rel="noreferrer" style={{...secondary,textDecoration:"none"}}><ExternalLink size={15}/> Page publique</a></div></div>
   {selected.status==="ready"&&<div style={{marginTop:16}}><video ref={previewRef} autoPlay muted playsInline style={{width:"min(100%,720px)",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={primary} disabled={busy} onClick={()=>void start()}>{busy?<LoaderCircle size={16}/>:<Camera size={16}/>} Démarrer le direct</button></div><p style={{fontSize:11,color:"#7b8797",lineHeight:1.5}}>Autorise la caméra et le microphone dans le navigateur. Une connexion Internet stable est nécessaire.</p></div>}
   {selected.status==="live"&&<div style={{marginTop:14}}>
    <div style={{margin:"0 0 14px",padding:14,border:"1px solid #e8e2d7",borderRadius:12,background:"#fbfaf7"}}>
     <b style={{display:"block",fontSize:13,color:"#14294b",marginBottom:10}}>Article mis en avant pendant le direct</b>
     <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"end"}}>
      <label style={{flex:"1 1 230px",fontSize:12,color:"#536176",fontWeight:700}}>Choisir dans le catalogue
       <select value={productToPin} onChange={event=>setProductToPin(event.target.value)} style={{...input,display:"block",marginTop:6}}>
        <option value="">Sélectionner un article…</option>{products.map(product=><option key={product.id} value={product.id}>{product.name} — {new Intl.NumberFormat("fr-FR",{style:"currency",currency:"XOF",maximumFractionDigits:0}).format(product.price)}</option>)}
       </select>
      </label>
      <button type="button" style={primary} disabled={pinBusy||!productToPin} onClick={()=>void pinProduct()}>{pinBusy?"En cours…":"Épingler l’article"}</button>
      {pinnedProduct&&<button type="button" style={secondary} disabled={pinBusy} onClick={()=>void unpinProduct()}>Retirer</button>}
     </div>
     {pinnedProduct&&<div style={{display:"flex",gap:12,alignItems:"center",marginTop:12,paddingTop:12,borderTop:"1px solid #ebe6dd"}}>
      {pinnedProduct.image_url&&<img src={pinnedProduct.image_url} alt="" style={{width:58,height:68,objectFit:"cover",borderRadius:8,background:"#eee"}}/>}
      <div><b style={{fontSize:13}}>{pinnedProduct.name}</b><div style={{fontSize:13,color:"#a8792e",fontWeight:800,marginTop:4}}>{new Intl.NumberFormat("fr-FR",{style:"currency",currency:"XOF",maximumFractionDigits:0}).format(pinnedProduct.live_offer&&pinnedProduct.live_offer.remaining>0?pinnedProduct.live_offer.price:pinnedProduct.price)}</div><small style={{color:"#718096"}}>Stock : {pinnedProduct.stock}</small></div>
     </div>}
    </div><div style={{padding:12,background:"#fff4f2",color:"#b42318",borderRadius:9,fontSize:13,marginBottom:12,fontWeight:700}}>● DIFFUSION EN COURS · {viewerCount} spectateur{viewerCount>1?"s":""}</div>
<section style={{...panel,marginBottom:14,borderColor:"#e8e2d7",background:"#fbfaf7"}}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}><b style={{fontSize:13,color:"#14294b"}}>File de présentation des produits</b><small style={{fontSize:11,color:"#7b8797"}}>{productQueue.filter(item=>item.status==="queued").length} à présenter</small></div>
 <p style={{fontSize:11,color:"#68758a",margin:"6px 0 10px"}}>Prépare les articles à l’avance. « Présenter le suivant » remplace automatiquement l’article épinglé chez les spectateurs, sans couper la vidéo.</p>
 <div style={{display:"flex",gap:8,alignItems:"end",flexWrap:"wrap"}}>
  <label style={{flex:"1 1 220px",fontSize:12,color:"#536176",fontWeight:700}}>Ajouter un article
   <select value={productToPin} onChange={event=>setProductToPin(event.target.value)} style={{...input,display:"block",marginTop:6}}><option value="">Choisir dans le catalogue…</option>{products.filter(product=>product.stock>0).map(product=><option key={product.id} value={product.id}>{product.name} · {product.stock} en stock</option>)}</select>
  </label>
  <button type="button" style={secondary} disabled={queueBusy||!productToPin} onClick={()=>void addQueueProduct()}>{queueBusy?"…":"Ajouter à la file"}</button>
  <button type="button" style={primary} disabled={queueBusy||!productQueue.some(item=>item.status==="queued")} onClick={()=>void presentNextProduct()}>Présenter le suivant</button>
 </div>
 <div style={{display:"grid",gap:7,marginTop:12}}>
  {productQueue.length?productQueue.map(item=><div key={item.id} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 9px",background:"#fff",border:"1px solid #e9e5dc",borderRadius:9}}>
   {item.image_url?<img src={item.image_url} alt="" style={{width:42,height:48,objectFit:"contain",borderRadius:6,background:"#f4f4f4"}}/>:null}
   <div style={{flex:1,minWidth:0}}><b style={{display:"block",fontSize:12,color:"#27364c"}}>{item.name}</b><small style={{fontSize:10,color:"#7b8797"}}>{Number(item.price||0).toLocaleString("fr-FR")} F CFA · Stock {item.stock} · {item.status==="featured"?"À l’écran":item.status==="shown"?"Déjà présenté":"En attente"}</small></div>
   {item.status==="queued"&&<button type="button" style={{...secondary,minHeight:30,padding:"5px 8px",fontSize:10}} disabled={queueBusy} onClick={()=>void removeQueueProduct(item.id)}>Retirer</button>}
  </div>):<p style={{fontSize:11,color:"#8792a1",margin:"5px 0"}}>La file est vide. Ajoute les produits à présenter.</p>}
 </div>
</section>
<section style={{...panel,marginBottom:14,borderColor:"#f0d9a6",background:"#fffaf0"}}>
 <b style={{fontSize:13,color:"#14294b"}}>Offres flash exclusives au direct</b>
 <p style={{fontSize:11,color:"#68758a",margin:"6px 0 10px"}}>Le tarif Live ne modifie pas le prix permanent du catalogue. Le quota est réservé pendant 15 minutes au passage de la commande.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:8}}>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Article
   <select value={offerProductId} onChange={event=>setOfferProductId(event.target.value)} style={{...input,display:"block",marginTop:5}}><option value="">Choisir…</option>{products.filter(product=>product.stock>0).map(product=><option key={product.id} value={product.id}>{product.name}</option>)}</select>
  </label>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Prix Live (F CFA)
   <input type="number" min="0" step="1" value={offerPrice} onChange={event=>setOfferPrice(event.target.value)} style={{...input,display:"block",marginTop:5}} placeholder="Ex. 5000"/>
  </label>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Quantité limitée
   <input type="number" min="1" max="1000" step="1" value={offerQuantity} onChange={event=>setOfferQuantity(event.target.value)} style={{...input,display:"block",marginTop:5}}/>
  </label>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Durée (minutes)
   <input type="number" min="1" max="1440" step="1" value={offerDuration} onChange={event=>setOfferDuration(event.target.value)} style={{...input,display:"block",marginTop:5}}/>
  </label>
 </div>
 <button type="button" style={{...primary,marginTop:9}} disabled={offerBusy||!offerProductId||!offerPrice.trim()} onClick={()=>void createLiveOffer()}>{offerBusy?"En cours…":"Lancer l’offre flash"}</button>
 <div style={{display:"grid",gap:6,marginTop:10}}>
  {liveOffers.map(offer=><div key={offer.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:8,borderRadius:8,background:"#fff",border:"1px solid #eee2c8"}}>
   <div style={{minWidth:0}}><b style={{fontSize:11,color:"#27364c"}}>{offer.product_name}</b><div style={{fontSize:10,color:"#8a6b35"}}>{Number(offer.live_price).toLocaleString("fr-FR")} F CFA · {offer.remaining}/{offer.quantity_limit} disponibles · {offer.status==="active"&&new Date(offer.ends_at)>new Date()?"Active":offer.status==="cancelled"?"Annulée":"Terminée"}</div></div>
   {offer.status==="active"&&new Date(offer.ends_at)>new Date()&&<button type="button" style={{...secondary,minHeight:30,padding:"5px 8px",fontSize:10}} disabled={offerBusy} onClick={()=>void endLiveOffer(offer.id)}>Arrêter</button>}
  </div>)}
 </div>
</section>
<section style={{...panel,marginBottom:14,borderColor:"#dce6f2",background:"#f7faff"}}>
 <b style={{fontSize:13,color:"#14294b"}}>Sondage interactif</b>
 <p style={{fontSize:11,color:"#68758a",margin:"6px 0 10px"}}>Pose une question et recueille les votes des spectateurs pendant le direct. Un seul vote est autorisé par spectateur.</p>
 <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Question
  <input value={pollQuestion} onChange={event=>setPollQuestion(event.target.value)} maxLength={240} style={{...input,display:"block",marginTop:5}} placeholder="Ex. Quelle couleur préférez-vous ?"/>
 </label>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:8,marginTop:8}}>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Réponse 1
   <input value={pollOptionA} onChange={event=>setPollOptionA(event.target.value)} maxLength={80} style={{...input,display:"block",marginTop:5}} placeholder="Option A"/>
  </label>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Réponse 2
   <input value={pollOptionB} onChange={event=>setPollOptionB(event.target.value)} maxLength={80} style={{...input,display:"block",marginTop:5}} placeholder="Option B"/>
  </label>
  <label style={{fontSize:11,fontWeight:700,color:"#536176"}}>Durée (minutes)
   <input type="number" min="1" max="30" value={pollDuration} onChange={event=>setPollDuration(event.target.value)} style={{...input,display:"block",marginTop:5}}/>
  </label>
 </div>
 <button type="button" style={{...primary,marginTop:9}} disabled={pollBusy||!pollQuestion.trim()||!pollOptionA.trim()||!pollOptionB.trim()} onClick={()=>void createLivePoll()}>Lancer le sondage</button>
 {livePoll&&<div style={{marginTop:12,padding:10,borderRadius:9,background:"#fff",border:"1px solid #e2e8f0"}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><b style={{fontSize:12,color:"#27364c"}}>{livePoll.question}</b>{livePoll.status==="open"?<button type="button" style={{...secondary,minHeight:30,padding:"5px 8px",fontSize:10}} disabled={pollBusy} onClick={()=>void closeLivePoll()}>Clôturer</button>:<small style={{color:"#7b8797"}}>Clôturé</small>}</div>
  <small style={{fontSize:10,color:"#7b8797"}}>{livePoll.total||0} vote(s)</small>
  {(livePoll.options||[]).map((option:string,index:number)=><div key={index} style={{marginTop:7}}><div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#536176"}}><span>{option}</span><b>{livePoll.counts?.[index]||0}</b></div><div style={{height:6,background:"#e9eef5",borderRadius:9,overflow:"hidden",marginTop:3}}><div style={{height:"100%",width:(livePoll.total?((livePoll.counts?.[index]||0)/livePoll.total)*100:0)+"%",background:"#1a4d8f"}}/></div></div>)}
 </div>}
</section>

<section style={{...panel,marginBottom:14,borderColor:"#dbe6e1",background:"#f8fbf9"}}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}><b style={{fontSize:13,color:"#14294b"}}>Régie commerciale du direct</b><small style={{fontSize:10,color:"#718096"}}>Commandes rattachées à cette émission</small></div>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8,marginTop:10}}>
  <div style={{padding:10,borderRadius:9,background:"#fff",border:"1px solid #e3ebe6"}}><small style={{fontSize:10,color:"#718096"}}>Commandes</small><b style={{display:"block",fontSize:20,color:"#14294b"}}>{liveMetrics?.orders??0}</b></div>
  <div style={{padding:10,borderRadius:9,background:"#fff",border:"1px solid #e3ebe6"}}><small style={{fontSize:10,color:"#718096"}}>Payées</small><b style={{display:"block",fontSize:20,color:"#16734a"}}>{liveMetrics?.paid_orders??0}</b></div>
  <div style={{padding:10,borderRadius:9,background:"#fff",border:"1px solid #e3ebe6"}}><small style={{fontSize:10,color:"#718096"}}>À régler</small><b style={{display:"block",fontSize:20,color:"#a8792e"}}>{liveMetrics?.unpaid_orders??0}</b></div>
  <div style={{padding:10,borderRadius:9,background:"#fff",border:"1px solid #e3ebe6"}}><small style={{fontSize:10,color:"#718096"}}>CA encaissé</small><b style={{display:"block",fontSize:17,color:"#16734a"}}>{Number(liveMetrics?.paid_revenue||0).toLocaleString("fr-FR")} F</b></div>
 </div>
 <div style={{marginTop:8,fontSize:10,color:"#718096"}}>{liveMetrics?.units??0} article(s) commandé(s). Le chiffre encaissé ne compte que les commandes marquées payées dans l’administration.</div>
 {liveMetrics?.top_products?.length>0&&<div style={{display:"grid",gap:5,marginTop:8}}>{liveMetrics.top_products.map((item:any)=><div key={item.name} style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#536176"}}><span>{item.name}</span><b>{item.quantity} vendu(s)</b></div>)}</div>}
</section>
    <LiveChatPanel sessionId={selected.id} active={selected.status==="live"} moderate/>
    <LiveAuctionManager sessionId={selected.id} active={selected.status==="live"} productId={pinnedProduct?.id||""} productPrice={pinnedProduct?.price||0} canManage={false}/>
    <section style={{border:"1px solid #e7eaf0",borderRadius:11,padding:13,marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><b style={{fontSize:13,color:"#14294b"}}>Demandes de prise de parole</b><small style={{color:"#7b8797"}}>{speakerRequests.filter(row=>row.status==="pending").length} en attente</small></div>{speakerRequests.length?speakerRequests.map(row=><div key={row.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:"10px 0",borderBottom:"1px solid #eef1f4"}}><div><b style={{fontSize:12}}>{row.display_name}</b><small style={{display:"block",fontSize:10,color:"#7b8797"}}>{row.status==="pending"?"Demande en attente":row.status==="approved"?"Micro autorisé":"Demande refusée"}</small></div><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{row.status==="pending"&&<><button type="button" style={secondary} disabled={!!speakerBusy} onClick={()=>void decideSpeaker(row.id,"rejected")}>Refuser</button><button type="button" style={primary} disabled={!!speakerBusy} onClick={()=>void decideSpeaker(row.id,"approved")}>{speakerBusy===row.id?"…":"Accepter"}</button></>}{row.status==="approved"&&<button type="button" style={secondary} disabled={!!speakerBusy} onClick={()=>void decideSpeaker(row.id,"ended")}>Couper le micro</button>}</div></div>):<p style={{fontSize:12,color:"#8792a1",margin:"12px 0 2px"}}>Aucune demande pour le moment.</p>}<p style={{fontSize:10,color:"#8a6b35",margin:"10px 0 0",lineHeight:1.5}}>Les microphones invités autorisés sont reçus par le studio et redistribués aux spectateurs et au modérateur. Le retrait de l’autorisation coupe leur contribution audio.</p></section>
    <audio ref={hostAudioMonitorRef} autoPlay style={{display:"none"}}/><video ref={previewRef} autoPlay muted playsInline style={{width:"min(100%,720px)",aspectRatio:"16/9",background:"#111827",borderRadius:12,objectFit:"cover"}}/><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={secondary} onClick={()=>setAudioEnabled(value=>{const track=mediaRef.current?.getAudioTracks()[0];if(track)track.enabled=!value;return !value;})}>{audioEnabled?"Couper le son":"Activer le son"}</button><button type="button" style={secondary} onClick={()=>setVideoEnabled(value=>{mediaRef.current?.getVideoTracks().forEach(track=>track.enabled=!value);return !value;})}>{videoEnabled?"Couper la caméra":"Réactiver la caméra"}</button><button type="button" style={{...primary,background:"#a52a21"}} disabled={busy} onClick={()=>void stopLocal()}><CircleStop size={17}/> Terminer le direct</button></div></div>}
  </div>}
 </div>;
}

export function LivePage(){
 const [live,setLive]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [joined,setJoined]=useState(false);
 const [reconnecting,setReconnecting]=useState(false);
 const [pinnedProduct,setPinnedProduct]=useState<LiveProduct|null>(null);
 const [auctionLocked,setAuctionLocked]=useState(false);
 const [cartFeedback,setCartFeedback]=useState("");
 const [livePoll,setLivePoll]=useState<any>(null);
 const [pollVoteBusy,setPollVoteBusy]=useState(false);
 const [viewerAccess,setViewerAccess]=useState<{sessionId:string;viewerId:string}|null>(null);
 const [chatMessages,setChatMessages]=useState<Array<{id:number;display_name:string;message:string;created_at:string}>>([]);
 const [chatText,setChatText]=useState("");
 const [viewerDisplayName,setViewerDisplayName]=useState("Visiteur");
 const [chatBusy,setChatBusy]=useState(false);
 const [speakerStatus,setSpeakerStatus]=useState("");
 const [speakerPermission,setSpeakerPermission]=useState("none");
 const [micActive,setMicActive]=useState(false);
 const [micError,setMicError]=useState("");
 const viewerPeerRef=useRef<RTCPeerConnection|null>(null);
 const viewerMicRef=useRef<MediaStream|null>(null);
 const [chatError,setChatError]=useState("");
 const [videoStatus,setVideoStatus]=useState("Connexion au flux vidéo…");
 const chatCursor=useRef(0);
 const chatListRef=useRef<HTMLDivElement>(null);
 const videoRef=useRef<HTMLVideoElement>(null);
 useEffect(()=>{let active=true;fetch("/api/customer",{cache:"no-store"}).then(response=>response.json()).then(data=>{if(active&&data.authenticated){const name=String(data.customer?.name||"").trim();if(name&&name!=="Profil à compléter")setViewerDisplayName(name.slice(0,40));}}).catch(()=>{});return()=>{active=false;};},[]);
 useEffect(()=>{
  let active=true,peer:RTCPeerConnection|null=null,viewerId="",sessionId="";
  let pollTimer=0,pollBusy=false,remoteReady=false;
  const pending:RTCIceCandidateInit[]=[];
  const post=(payload:Record<string,unknown>)=>fetch("/api/live",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"Connexion spectateur impossible");return data;});
  const sendSignal=(signal:Signal)=>post({action:"viewer_signal",id:sessionId,viewer_id:viewerId,payload:signal});
  const load=async()=>{
   try{
    const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible");
    if(!active)return;const session=data.live as Session|null;setLive(session);setPinnedProduct(data.pinned_product||null);
    if(!session){setLoading(false);return}
    sessionId=session.id;
    const viewerStorageKey="style-by-caro:live-viewer:"+session.id;
    let savedViewerId="";try{savedViewerId=window.localStorage.getItem(viewerStorageKey)||"";}catch{}
    const joinedData=await post({action:"join",id:session.id,viewer_id:savedViewerId||undefined});viewerId=joinedData.viewer_id;
    try{window.localStorage.setItem(viewerStorageKey,viewerId);}catch{}
    setViewerAccess({sessionId:session.id,viewerId});
    peer=new RTCPeerConnection(ICE);viewerPeerRef.current=peer;
    const stream=new MediaStream();if(videoRef.current)videoRef.current.srcObject=stream;
    peer.ontrack=event=>{const tracks=event.streams[0]?.getTracks()||[event.track];tracks.forEach(track=>{if(!stream.getTracks().some(existing=>existing.id===track.id))stream.addTrack(track);});setVideoStatus("Flux reçu · lecture disponible");if(videoRef.current){videoRef.current.srcObject=stream;void videoRef.current.play().catch(()=>setVideoStatus("Flux reçu · appuie sur Lecture pour démarrer"));}};
    peer.onconnectionstatechange=()=>{if(active){const state=peer?.connectionState;setReconnecting(state==="disconnected"||state==="failed");if(state==="connected")setVideoStatus("Connexion vidéo établie");else if(state==="failed")setVideoStatus("Connexion vidéo impossible · réseau ou pare-feu à vérifier");}};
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
       if(signal.type==="answer"&&signal.sdp&&peer.signalingState==="have-local-offer"){await peer.setRemoteDescription({type:"answer",sdp:signal.sdp});remoteReady=true;for(const candidate of pending.splice(0))await peer.addIceCandidate(candidate).catch(()=>{});}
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
  const refreshPin=window.setInterval(async()=>{try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(active){setPinnedProduct(data.pinned_product||null);if(data.live)setLive(data.live);}}catch{}},4000);
  return()=>{active=false;window.clearInterval(refreshPin);window.clearInterval(pollTimer);peer?.close();viewerPeerRef.current=null;viewerMicRef.current?.getTracks().forEach(track=>track.stop());viewerMicRef.current=null;if(viewerId)void post({action:"leave",id:sessionId,viewer_id:viewerId}).catch(()=>{});};
 },[]);
 const sendChat=async(event:React.FormEvent)=>{event.preventDefault();if(!viewerAccess||!chatText.trim()||chatBusy)return;setChatBusy(true);setError("");setChatError("");try{await api({action:"chat_send",id:viewerAccess.sessionId,participant_id:viewerAccess.viewerId,display_name:viewerDisplayName,message:chatText.trim()});setChatText("");}catch(e){const message=e instanceof Error?e.message:"Envoi du commentaire impossible";setChatError(message);setError(message);}finally{setChatBusy(false);}};
 const requestSpeaker=async()=>{if(!viewerAccess)return;setError("");try{const data=await api({action:"speaker_request",id:viewerAccess.sessionId,participant_id:viewerAccess.viewerId,display_name:viewerDisplayName});setSpeakerPermission(data.status);setSpeakerStatus(data.status==="approved"?"Demande déjà autorisée.":"Demande envoyée au modérateur.");}catch(e){setError(e instanceof Error?e.message:"Demande de parole impossible");}};
 const enableSpeakerMic=async()=>{
  if(!viewerAccess||!viewerPeerRef.current||speakerPermission!=="approved")return;
  setMicError("");
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   const peer=viewerPeerRef.current;const audioTransceiver=peer.getTransceivers().find(item=>item.receiver.track.kind==="audio");
   if(!audioTransceiver)throw new Error("Canal audio du direct indisponible.");
   audioTransceiver.direction="sendrecv";await audioTransceiver.sender.replaceTrack(stream.getAudioTracks()[0]);viewerMicRef.current=stream;
   const offer=await peer.createOffer();await peer.setLocalDescription(offer);
   await api({action:"viewer_signal",id:viewerAccess.sessionId,viewer_id:viewerAccess.viewerId,payload:{type:"offer",sdp:offer.sdp||""}});
   setMicActive(true);setSpeakerStatus("Micro actif : ta voix est transmise au direct.");
  }catch(e){viewerMicRef.current?.getTracks().forEach(track=>track.stop());viewerMicRef.current=null;setMicError(e instanceof Error?e.message:"Activation du microphone impossible.");}
 };
 const disableSpeakerMic=async()=>{
  const peer=viewerPeerRef.current;
  try{
   viewerMicRef.current?.getTracks().forEach(track=>track.stop());viewerMicRef.current=null;
   const audioTransceiver=peer?.getTransceivers().find(item=>item.receiver.track.kind==="audio");
   if(peer&&audioTransceiver){await audioTransceiver.sender.replaceTrack(null);audioTransceiver.direction="recvonly";const offer=await peer.createOffer();await peer.setLocalDescription(offer);if(viewerAccess)await api({action:"viewer_signal",id:viewerAccess.sessionId,viewer_id:viewerAccess.viewerId,payload:{type:"offer",sdp:offer.sdp||""}});}
  }catch(e){setMicError(e instanceof Error?e.message:"Arrêt du microphone impossible.");}
  finally{setMicActive(false);}
 };
 const addPinnedProductToCart=()=>{
  if(!pinnedProduct)return;
  try{
   const stored=JSON.parse(window.localStorage.getItem("style-by-caro:cart")||"[]");
   const cart=Array.isArray(stored)?stored.filter((id):id is string=>typeof id==="string"):[];
   const quantity=cart.filter(id=>id===pinnedProduct.id).length;
   if(pinnedProduct.stock<=quantity){setCartFeedback("Stock disponible insuffisant.");return;}
   cart.push(pinnedProduct.id);
   window.localStorage.setItem("style-by-caro:cart",JSON.stringify(cart));
   if(live?.id)window.localStorage.setItem("style-by-caro:live-source",live.id);
   const offers=JSON.parse(window.localStorage.getItem("style-by-caro:live-offers")||"{}");if(pinnedProduct.live_offer&&pinnedProduct.live_offer.remaining>0)offers[pinnedProduct.id]={offer_id:pinnedProduct.live_offer.id,quantity:1};else delete offers[pinnedProduct.id];window.localStorage.setItem("style-by-caro:live-offers",JSON.stringify(offers));
   setCartFeedback(pinnedProduct.live_offer&&pinnedProduct.live_offer.remaining>0?"Article ajouté avec le tarif flash Live. Finalisez la commande dans le panier.":"Article ajouté au panier. Vous pourrez finaliser votre commande depuis le panier de la boutique.");
  }catch{setCartFeedback("Impossible d’enregistrer l’article dans le panier. Réessaie.");}
 };
 useEffect(()=>{if(!joined)return;let active=true,busy=false;const refresh=async()=>{if(busy||!active)return;busy=true;try{const response=await fetch("/api/live",{cache:"no-store"});if(response.ok){const data=await response.json();if(active&&data.live?.id===live?.id)setPinnedProduct(data.pinned_product||null);}}catch{}finally{busy=false;}};void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>{active=false;window.clearInterval(timer);};},[joined,live?.id]);
 useEffect(()=>{if(!live||!joined)return;let active=true,busy=false;const refresh=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"poll_current",id:live.id,viewer_id:viewerAccess?.viewerId||""});if(active)setLivePoll(data.poll||null);}catch{}finally{busy=false;}};void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>{active=false;window.clearInterval(timer);};},[live?.id,joined,viewerAccess?.viewerId]);
 const voteLivePoll=async(optionIndex:number)=>{
  if(!live||!viewerAccess||!livePoll||pollVoteBusy)return;setPollVoteBusy(true);setChatError("");
  try{const data=await api({action:"poll_vote",id:live.id,poll_id:livePoll.id,viewer_id:viewerAccess.viewerId,option_index:optionIndex});setLivePoll(data.poll||null);}
  catch(e){setChatError(e instanceof Error?e.message:"Vote impossible");}
  finally{setPollVoteBusy(false);}
 };
 useEffect(()=>{if(!viewerAccess)return;let active=true,busy=false;const poll=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"chat_poll",id:viewerAccess.sessionId,after:chatCursor.current});const rows=data.messages||[];if(rows.length)chatCursor.current=Math.max(chatCursor.current,...rows.map((row:any)=>Number(row.id)||0));setChatMessages(current=>[...current,...rows].slice(-60));setChatError("");}catch(e){if(active)setChatError(e instanceof Error?e.message:"Chargement des commentaires impossible");}finally{busy=false;}};void poll();const timer=window.setInterval(()=>void poll(),1400);return()=>{active=false;window.clearInterval(timer);};},[viewerAccess?.sessionId,viewerAccess?.viewerId]);
 useEffect(()=>{if(!viewerAccess)return;let active=true,busy=false;const poll=async()=>{if(busy||!active)return;busy=true;try{const data=await api({action:"speaker_status",id:viewerAccess.sessionId,participant_id:viewerAccess.viewerId});if(active)setSpeakerPermission(data.status||"none");}catch(e){if(active)setMicError(e instanceof Error?e.message:"État du microphone indisponible");}finally{busy=false;}};void poll();const timer=window.setInterval(()=>void poll(),1400);return()=>{active=false;window.clearInterval(timer);};},[viewerAccess?.sessionId,viewerAccess?.viewerId]);
 useEffect(()=>{if(speakerPermission!=="approved"&&micActive)void disableSpeakerMic();},[speakerPermission,micActive]);
 useEffect(()=>{const node=chatListRef.current;if(node)node.scrollTo({top:node.scrollHeight,behavior:"smooth"});},[chatMessages]);
 return <main style={{minHeight:"100vh",background:"#101216",padding:"clamp(8px,2vw,22px)",fontFamily:"Inter,Arial,sans-serif",color:"#fff"}}>
  <style>{`
   .caro-live-stage{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#050608;border-radius:14px;isolation:isolate}
   .caro-live-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#050608}
   .caro-live-top{position:absolute;z-index:3;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;pointer-events:none}
   .caro-live-product{pointer-events:auto;display:flex;align-items:center;gap:9px;max-width:min(390px,75%);padding:8px 10px;border:1px solid rgba(255,255,255,.22);border-radius:12px;background:rgba(12,14,18,.42);backdrop-filter:blur(8px);color:#fff}
   .caro-live-product img{width:54px;height:62px;object-fit:contain;border-radius:7px;background:rgba(255,255,255,.12)}
   .caro-live-comments{position:absolute;z-index:2;left:12px;bottom:68px;width:min(56%,520px);max-height:45%;display:flex;flex-direction:column;justify-content:flex-end;gap:7px;overflow-y:auto;mask-image:linear-gradient(to bottom,transparent 0%,black 12%,black 100%);padding-top:12px;pointer-events:auto;scrollbar-width:none}
   .caro-live-comment{font-size:clamp(12px,1.4vw,14px);line-height:1.4;color:#fff;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.75);overflow-wrap:anywhere}
   .caro-live-comment b{color:#f3d69b;margin-right:5px}
   .caro-live-compose{position:absolute;z-index:4;left:12px;right:12px;bottom:12px;display:flex;gap:8px;align-items:center}
   .caro-live-compose input{min-width:0;flex:1;height:42px;border:1px solid rgba(255,255,255,.28);border-radius:24px;padding:0 16px;background:rgba(12,14,18,.42);backdrop-filter:blur(8px);color:#fff;outline:none}
   .caro-live-compose input::placeholder{color:rgba(255,255,255,.78)}
   .caro-live-compose button,.caro-live-float-button{height:40px;padding:0 14px;border:1px solid rgba(255,255,255,.28);border-radius:22px;background:rgba(12,14,18,.5);color:#fff;font-weight:700;cursor:pointer;backdrop-filter:blur(8px)}
   .caro-live-status{position:absolute;z-index:3;right:12px;bottom:66px;font-size:10px;color:rgba(255,255,255,.75);text-shadow:0 1px 4px #000}
   @media(max-width:640px){.caro-live-stage{aspect-ratio:9/16;border-radius:10px}.caro-live-top{top:9px;left:9px;right:9px}.caro-live-product{max-width:78%;padding:6px 8px}.caro-live-product img{width:44px;height:52px}.caro-live-comments{left:10px;bottom:66px;width:78%;max-height:38%}.caro-live-compose{left:9px;right:9px;bottom:9px}.caro-live-compose input{height:40px}.caro-live-status{right:10px;bottom:56px}}
  `}</style>
  <div style={{maxWidth:1180,margin:"0 auto"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,margin:"2px 2px 12px"}}>
    <a href="/" style={{color:"#f1d49b",fontWeight:700,textDecoration:"none",fontSize:13}}>← Boutique</a>
    <b style={{fontSize:11,letterSpacing:".12em",color:"#f1d49b"}}>STYLE BY CARO · LIVE</b>
    {live&&<span style={{fontSize:11,fontWeight:800,color:"#ff7777"}}>● EN DIRECT</span>}
   </div>
   {loading?<div style={{padding:50,textAlign:"center",color:"#fff"}}>Recherche d'une diffusion en cours…</div>:live?<div className="caro-live-stage">
    <video ref={videoRef} autoPlay playsInline controls className="caro-live-video" onLoadedMetadata={()=>setVideoStatus("Vidéo prête")} onClick={()=>{if(videoRef.current)void videoRef.current.play().catch(()=>{});}}/>
    <div className="caro-live-top">
     {pinnedProduct&&<article className="caro-live-product">
      {pinnedProduct.images?.[0]?<img src={pinnedProduct.images[0]} alt={pinnedProduct.name}/>:pinnedProduct.image_url?<img src={pinnedProduct.image_url} alt={pinnedProduct.name}/>:<div style={{width:44,height:52,display:"grid",placeItems:"center",fontSize:9,color:"#fff"}}>Photo</div>}
      <div style={{minWidth:0}}><small style={{fontSize:9,fontWeight:800,letterSpacing:".12em",color:"#f3d69b"}}>ARTICLE ÉPINGLÉ</small><div style={{fontSize:13,fontWeight:750,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{pinnedProduct.name}</div>{auctionLocked?<div style={{fontSize:11,color:"#f3d69b",marginTop:3}}>Prix déterminé par les enchères</div>:<div style={{fontSize:12,color:"#f3d69b",marginTop:3}}>{new Intl.NumberFormat("fr-FR",{style:"currency",currency:"XOF",maximumFractionDigits:0}).format(pinnedProduct.live_offer&&pinnedProduct.live_offer.remaining>0?pinnedProduct.live_offer.price:pinnedProduct.price)}</div>}<div style={{fontSize:10,color:"rgba(255,255,255,.8)"}}>{pinnedProduct.stock>0?"En stock · "+pinnedProduct.stock:"Épuisé"}</div>{pinnedProduct.live_offer&&pinnedProduct.live_offer.remaining>0&&<div style={{fontSize:10,color:"#ffd98a",fontWeight:900}}>OFFRE FLASH · {pinnedProduct.live_offer.remaining} restantes</div>}
       {auctionLocked?<div style={{marginTop:5,fontSize:10,fontWeight:800,color:"#f1d49b"}}>Article proposé aux enchères</div>:<button type="button" disabled={pinnedProduct.stock<=0} onClick={addPinnedProductToCart} style={{marginTop:5,border:0,borderRadius:15,padding:"5px 10px",background:"#f1d49b",color:"#172033",fontSize:10,fontWeight:800,opacity:pinnedProduct.stock<=0?.5:1,cursor:"pointer"}}>{pinnedProduct.stock>0?"Ajouter au panier":"Épuisé"}</button>}
      </div>
     </article>}
     {livePoll&&<section style={{position:"absolute",zIndex:4,left:10,right:10,bottom:74,maxWidth:360,margin:"0 auto",padding:10,borderRadius:12,background:"rgba(255,255,255,.97)",color:"#172033",boxShadow:"0 3px 18px rgba(0,0,0,.22)"}}>
      <div style={{fontSize:11,fontWeight:850,marginBottom:7}}>{livePoll.question}</div>
      {(livePoll.options||[]).map((option:string,index:number)=>{const count=Number(livePoll.counts?.[index]||0),percent=livePoll.total?Math.round(count/livePoll.total*100):0;return <button key={index} type="button" disabled={livePoll.status!=="open"||livePoll.my_vote!==null||pollVoteBusy} onClick={()=>void voteLivePoll(index)} style={{display:"block",width:"100%",textAlign:"left",padding:"7px 9px",marginTop:5,borderRadius:8,border:"1px solid #dce3ec",background:livePoll.my_vote===index?"#e8f0fb":"#fff",color:"#172033",fontSize:11,cursor:"pointer"}}><span style={{display:"flex",justifyContent:"space-between",gap:6}}><b>{option}</b><span>{count} · {percent}%</span></span><span style={{display:"block",height:4,background:"#edf1f6",borderRadius:8,marginTop:5,overflow:"hidden"}}><span style={{display:"block",height:"100%",width:percent+"%",background:"#1a4d8f"}}/></span></button>;})}
      <div style={{fontSize:9,color:"#667085",marginTop:6}}>{livePoll.status==="open"?(livePoll.my_vote!==null?"Votre vote est enregistré.":pollVoteBusy?"Enregistrement…":"Votez une seule fois."):"Sondage terminé."} · {livePoll.total||0} vote(s)</div>
     </section>}
     <button type="button" className="caro-live-float-button" disabled={!joined||speakerPermission==="pending"} onClick={()=>{if(speakerPermission==="approved"){if(micActive)void disableSpeakerMic();else void enableSpeakerMic();}else void requestSpeaker();}} style={{pointerEvents:"auto",fontSize:10}}>{micActive?"Couper mon micro":speakerPermission==="approved"?"Activer mon micro":speakerPermission==="pending"?"Demande envoyée":"Demander la parole"}</button>
    </div>
    <LiveAuctionViewer sessionId={viewerAccess?.sessionId||live.id} viewerId={viewerAccess?.viewerId||""} productId={pinnedProduct?.id||""} active={joined&&!!viewerAccess} onLockChange={setAuctionLocked}/>
    <div ref={chatListRef} aria-live="polite" className="caro-live-comments">
     {chatMessages.map(row=><div key={row.id} className="caro-live-comment"><b>{row.display_name}</b>{row.message}</div>)}
     {chatMessages.length===0&&!chatError&&<div className="caro-live-comment" style={{opacity:.8}}>Les commentaires apparaîtront ici…</div>}
    </div>
    <div className="caro-live-status">{reconnecting?"Reconnexion…":joined?videoStatus:"Connexion au direct…"}</div>
    <form onSubmit={sendChat} className="caro-live-compose">
     <input value={chatText} onChange={event=>setChatText(event.target.value)} maxLength={500} placeholder={chatError||"Ajouter un commentaire…"} aria-label="Ajouter un commentaire"/>
     <button type="submit" disabled={chatBusy||!chatText.trim()}>{chatBusy?"…":"Envoyer"}</button>
    </form>
    {cartFeedback&&<div role="status" style={{position:"absolute",zIndex:5,left:12,right:12,bottom:62,textAlign:"center",fontSize:11,color:"#fff",textShadow:"0 1px 4px #000"}}>{cartFeedback}</div>}
    {chatError&&<div role="alert" style={{position:"absolute",zIndex:5,left:12,right:12,top:78,fontSize:11,color:"#fff",textShadow:"0 1px 4px #000"}}>{chatError}</div>}
    {error&&<div role="alert" style={{position:"absolute",zIndex:6,left:12,right:12,top:12,padding:8,borderRadius:8,background:"rgba(120,20,20,.72)",fontSize:11,color:"#fff"}}>{error}</div>}
   </div>:<div style={{textAlign:"center",padding:"60px 18px",color:"#fff"}}><VideoOff size={42} color="#9aa4b2"/><h2 style={{fontSize:20,margin:"14px 0 6px"}}>Aucun direct en cours</h2><p style={{fontSize:13,color:"#b5bdc9"}}>Revenez pendant les prochaines présentations Style By Caro.</p><button type="button" onClick={()=>window.location.reload()} style={{...primary,marginTop:12}}>Actualiser</button></div>}
   {speakerStatus&&<p role="status" style={{fontSize:11,color:"#f1d49b",margin:"8px 2px"}}>{speakerStatus}</p>}
   {micError&&<p role="alert" style={{fontSize:11,color:"#ffb0a8",margin:"6px 2px"}}>{micError}</p>}
   {error&&!live&&<p role="alert" style={{fontSize:12,color:"#ff9b9b",marginTop:12}}>{error}</p>}
   {chatError&&<p style={{fontSize:10,color:"#ffb0a8",marginTop:5}}>État des commentaires : {chatError}</p>}
  </div>
 </main>;
}

export function LiveModeratorPage(){
 const [sessions,setSessions]=useState<Session[]>([]);
 const [moderatorVideoStatus,setModeratorVideoStatus]=useState("Connexion au direct vidéo…");
 const moderatorVideoRef=useRef<HTMLVideoElement>(null);
 const moderatorStreamRef=useRef<MediaStream|null>(null);
 const [selectedId,setSelectedId]=useState("");
 const [requests,setRequests]=useState<Array<{id:string;participant_id:string;display_name:string;status:string;created_at:string}>>([]);
 const [products,setProducts]=useState<LiveProduct[]>([]);
 const [productToPin,setProductToPin]=useState("");
 const [pinnedProductId,setPinnedProductId]=useState<string|null>(null);
 const [productBusy,setProductBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const selected=sessions.find(session=>session.id===selectedId)||null;
 const loadSessions=useCallback(async()=>{
  setError("");
  try{const response=await fetch("/api/live",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Accès refusé");const rows=(data.sessions||[]) as Session[];setSessions(rows);setSelectedId(current=>current&&rows.some(row=>row.id===current)?current:(rows.find(row=>row.status==="live")?.id||rows[0]?.id||""));}
  catch(e){setError(e instanceof Error?e.message:"Console de modération indisponible");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void loadSessions();},[loadSessions]);
 useEffect(()=>{
  if(!selected||selected.status!=="live")return;
  let active=true,busy=false,participantId="",peer:RTCPeerConnection|null=null;
  const stream=new MediaStream();moderatorStreamRef.current=stream;
  if(moderatorVideoRef.current)moderatorVideoRef.current.srcObject=stream;
  const pending:RTCIceCandidateInit[]=[];
  const send=async(payload:Signal)=>api({action:"viewer_signal",id:selected.id,viewer_id:participantId,payload});
  const connect=async()=>{
   try{
    const joined=await api({action:"moderator_join",id:selected.id});if(!active)return;
    participantId=joined.viewer_id;
    peer=new RTCPeerConnection(ICE);
    peer.ontrack=event=>{const tracks=event.streams[0]?.getTracks()||[event.track];tracks.forEach(track=>{if(!stream.getTracks().some(existing=>existing.id===track.id))stream.addTrack(track);});setModeratorVideoStatus("Vidéo du direct reçue");if(moderatorVideoRef.current){moderatorVideoRef.current.srcObject=stream;void moderatorVideoRef.current.play().catch(()=>setModeratorVideoStatus("Vidéo reçue · appuie sur Lecture"));}};
    peer.onconnectionstatechange=()=>{if(active){const state=peer?.connectionState;setModeratorVideoStatus(state==="connected"?"Direct vidéo connecté":state==="failed"?"Connexion vidéo interrompue":state==="disconnected"?"Reconnexion vidéo…":"Connexion au direct vidéo…");}};
    peer.onicecandidate=event=>{if(event.candidate)void send({type:"candidate",candidate:event.candidate.toJSON()}).catch(()=>{});};
    peer.addTransceiver("video",{direction:"recvonly"});peer.addTransceiver("audio",{direction:"recvonly"});
    const offer=await peer.createOffer();await peer.setLocalDescription(offer);await send({type:"offer",sdp:offer.sdp||""});
   }catch(e){if(active)setError(e instanceof Error?e.message:"Impossible de rejoindre la vidéo du direct.");}
  };
  const poll=async()=>{
   if(!active||busy||!participantId)return;busy=true;
   try{
    const data=await api({action:"viewer_poll",id:selected.id,viewer_id:participantId});
    for(const signal of (data.messages||[]) as Signal[]){
     if(!active||!peer)break;
     if(signal.type==="answer"&&signal.sdp&&!peer.remoteDescription){await peer.setRemoteDescription({type:"answer",sdp:signal.sdp});for(const candidate of pending)await peer.addIceCandidate(candidate).catch(()=>{});pending.length=0;}
     else if(signal.type==="candidate"&&signal.candidate){if(peer.remoteDescription)await peer.addIceCandidate(signal.candidate).catch(()=>{});else pending.push(signal.candidate);}
    }
   }catch(e){if(active)setError(e instanceof Error?e.message:"Signal vidéo du modérateur interrompu");}
   finally{busy=false;}
  };
  void connect();
  const timer=window.setInterval(()=>void poll(),700);
  return()=>{active=false;window.clearInterval(timer);peer?.close();stream.getTracks().forEach(track=>track.stop());moderatorStreamRef.current=null;if(participantId)void api({action:"leave",id:selected.id,viewer_id:participantId}).catch(()=>{});};
 },[selected?.id,selected?.status]);
 useEffect(()=>{
  if(!selected){setProducts([]);setPinnedProductId(null);return;}
  let active=true;
  const loadProducts=async()=>{try{const data=await api({action:"product_list",id:selected.id});if(!active)return;setProducts(data.products||[]);setPinnedProductId(data.pinned_product_id||null);setProductToPin(current=>current||(data.products||[])[0]?.id||"");}catch(e){if(active)setError(e instanceof Error?e.message:"Chargement des articles impossible");}};
  void loadProducts();return()=>{active=false;};
 },[selected?.id]);
 useEffect(()=>{
  if(!selected||selected.status!=="live"){setRequests([]);return;}
  let active=true,working=false;
  const poll=async()=>{if(!active||working)return;working=true;try{const data=await api({action:"speaker_poll",id:selected.id});if(active)setRequests(data.requests||[]);}catch(e){if(active)setError(e instanceof Error?e.message:"Chargement des demandes impossible");}finally{working=false;}};
  void poll();const timer=window.setInterval(()=>void poll(),1800);
  return()=>{active=false;window.clearInterval(timer);};
 },[selected?.id,selected?.status]);
 const changePinnedProduct=async(action:"pin_product"|"unpin_product")=>{
  if(!selected)return;setProductBusy(true);setError("");setNotice("");
  try{await api(action==="pin_product"?{action,id:selected.id,product_id:productToPin}:{action,id:selected.id});setPinnedProductId(action==="pin_product"?productToPin:null);setNotice(action==="pin_product"?"Produit épinglé dans le direct.":"Produit retiré de l’écran LIVE.");}
  catch(e){setError(e instanceof Error?e.message:"Modification du produit impossible");}
  finally{setProductBusy(false);}
 };
 const decide=async(requestId:string,decision:"approved"|"rejected"|"ended")=>{
  if(!selected)return;setBusy(requestId);setError("");setNotice("");
  try{await api({action:"speaker_decide",id:selected.id,request_id:requestId,decision});setRequests(rows=>rows.map(row=>row.id===requestId?{...row,status:decision}:row));setNotice(decision==="approved"?"Autorisation accordée. Le spectateur peut maintenant activer son micro.":decision==="rejected"?"Demande refusée.":"Intervention clôturée.");}
  catch(e){setError(e instanceof Error?e.message:"Décision impossible");}
  finally{setBusy("");}
 };
 return <main style={{minHeight:"100vh",background:"#f5f3ef",padding:"clamp(18px,4vw,48px)",fontFamily:"Inter,Arial,sans-serif",color:"#172033"}}><div style={{maxWidth:920,margin:"0 auto"}}><a href="/admin" style={{color:"#14294b",fontWeight:700,textDecoration:"none"}}>← Retour à l’administration</a><header style={{margin:"22px 0"}}><div style={{fontSize:11,letterSpacing:".2em",fontWeight:800,color:"#b48635"}}>STYLE BY CARO</div><h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(28px,5vw,42px)",margin:"8px 0",color:"#14294b"}}>Console de modération LIVE</h1><p style={{color:"#647187",fontSize:14}}>Gérer les demandes de prise de parole sans intervenir dans la boutique.</p></header>{error&&<div role="alert" style={errorStyle}>{error}</div>}{notice&&<div role="status" style={{padding:12,borderRadius:9,background:"#edf8f1",color:"#236b43",fontSize:13,marginBottom:12}}>{notice}</div>}<section style={panel}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><b style={{fontSize:14,color:"#14294b"}}>Diffusion à modérer</b><button type="button" style={secondary} onClick={()=>void loadSessions()}><RefreshCw size={15}/> Actualiser</button></div>{loading?<p style={{fontSize:13,color:"#7b8797"}}>Chargement…</p>:<select value={selectedId} onChange={event=>setSelectedId(event.target.value)} style={{...input,marginTop:12}}><option value="">Choisir une diffusion…</option>{sessions.map(row=><option key={row.id} value={row.id}>{row.title} — {statusLabel(row.status)}</option>)}</select>}{selected&&<p style={{fontSize:12,color:selected.status==="live"?"#b42318":"#7b8797",marginBottom:0}}>{statusLabel(selected.status)} · {selected.id}</p>}</section><section style={{...panel,marginTop:14}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}><h2 style={{fontSize:16,margin:"0 0 12px",color:"#14294b"}}>Vidéo en direct · contrôle modérateur</h2><span style={{fontSize:11,color:selected?.status==="live"?"#b42318":"#7b8797",fontWeight:800}}>{selected?.status==="live"?"● EN DIRECT":"HORS LIGNE"}</span></div>{selected?.status==="live"?<><video ref={moderatorVideoRef} autoPlay playsInline controls style={{display:"block",width:"100%",maxHeight:560,aspectRatio:"16/9",objectFit:"contain",background:"#080a0e",borderRadius:10}}/><p style={{fontSize:11,color:"#7b8797",margin:"8px 0 0"}}>{moderatorVideoStatus}</p></>:<p style={{fontSize:13,color:"#7b8797"}}>La vidéo apparaîtra automatiquement dès le démarrage de la diffusion.</p>}</section><section style={{...panel,marginTop:14}}><h2 style={{fontSize:16,margin:"0 0 12px",color:"#14294b"}}>Produit affiché pendant le direct</h2>{!selected?<p style={{fontSize:13,color:"#7b8797"}}>Choisis une diffusion.</p>:<><label style={label}>Article du catalogue</label><select value={productToPin} onChange={event=>setProductToPin(event.target.value)} style={input} disabled={productBusy||products.length===0}><option value="">Choisir un article…</option>{products.map(product=><option key={product.id} value={product.id}>{product.name} — {product.price.toLocaleString("fr-FR")} F CFA · Stock {product.stock}</option>)}</select><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}><button type="button" style={primary} disabled={!productToPin||productBusy||selected.status!=="live"} onClick={()=>void changePinnedProduct("pin_product")}>{productBusy?"Mise à jour…":"Épingler cet article"}</button><button type="button" style={secondary} disabled={!pinnedProductId||productBusy} onClick={()=>void changePinnedProduct("unpin_product")}>Retirer l’article</button></div><p style={{fontSize:12,color:"#7b8797",marginBottom:0}}>{pinnedProductId?"Un article est actuellement épinglé.":"Aucun article épinglé."} Les changements sont transmis à l’écran des spectateurs.</p>{products.length===0&&<p style={{fontSize:12,color:"#9a6b2d"}}>Aucun article actif disponible pour cette boutique.</p>}</>}</section><div style={{marginTop:14}}><LiveChatPanel sessionId={selected?.id||""} active={selected?.status==="live"} moderate/></div><LiveAuctionManager sessionId={selected?.id||""} active={selected?.status==="live"} productId={pinnedProductId||""} productPrice={products.find(product=>product.id===pinnedProductId)?.price||0} canManage/><section style={{...panel,marginTop:14}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h2 style={{fontSize:16,margin:0,color:"#14294b"}}>Demandes de parole</h2><span style={{fontSize:12,color:"#7b8797"}}>{requests.filter(row=>row.status==="pending").length} en attente</span></div>{!selected||selected.status!=="live"?<p style={{fontSize:13,color:"#7b8797"}}>Sélectionne une diffusion active pour afficher les demandes.</p>:requests.length?requests.map(row=><div key={row.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:"14px 0",borderBottom:"1px solid #edf0f4",flexWrap:"wrap"}}><div><b style={{fontSize:13}}>{row.display_name}</b><small style={{display:"block",fontSize:11,color:"#7b8797",marginTop:4}}>{row.status==="pending"?"En attente":row.status==="approved"?"Acceptée":"Refusée"} · {new Date(row.created_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</small></div><div style={{display:"flex",gap:7,flexWrap:"wrap"}}>{row.status==="pending"&&<><button type="button" style={secondary} disabled={!!busy} onClick={()=>void decide(row.id,"rejected")}>Refuser</button><button type="button" style={primary} disabled={!!busy} onClick={()=>void decide(row.id,"approved")}>{busy===row.id?"…":"Accepter"}</button></>}{row.status==="approved"&&<button type="button" style={secondary} disabled={!!busy} onClick={()=>void decide(row.id,"ended")}>Couper le micro</button>}</div></div>):<p style={{fontSize:13,color:"#7b8797"}}>Aucune demande pour le moment. Les nouvelles demandes apparaîtront automatiquement.</p>}<p style={{fontSize:11,color:"#8a6b35",lineHeight:1.5,margin:"14px 0 0"}}>Le modérateur peut autoriser ou couper les microphones invités. Les voix autorisées sont relayées dans le direct.</p></section></div></main>;
}
