import {useEffect,useState} from 'react';

export default function OfflineStatus(){
 const [online,setOnline]=useState(navigator.onLine);
 const [status,setStatus]=useState('Checking offline files…');
 const [ready,setReady]=useState(false);
 const [waiting,setWaiting]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const update=()=>setOnline(navigator.onLine);
  window.addEventListener('online',update);window.addEventListener('offline',update);
  return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)};
 },[]);
 useEffect(()=>{
  if(!import.meta.env.PROD){setStatus('Offline mode: use the production build.');return;}
  if(!('serviceWorker' in navigator)){setStatus('Offline mode is unavailable in this browser.');return;}
  let live=true,reg,timer,statusPort;const clean=[];
  const sw=navigator.serviceWorker;
  function verify(){
   if(!live)return;
   clearTimeout(timer);statusPort?.close();
   setWaiting(Boolean(reg?.waiting && sw.controller));
   const active=sw.controller;
   if(!active){setReady(false);setStatus('Preparing offline files. Keep this page open online.');return;}
   const channel=new MessageChannel();statusPort=channel.port1;
   channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();if(live){setReady(Boolean(data.ready));setStatus(data.ready?'Offline files ready — editor and local AI.':'Offline cache incomplete. Reconnect and retry.');}};
   timer=setTimeout(()=>{channel.port1.close();if(live){setReady(false);setStatus('Could not verify offline files. Retry online.');}},8000);
   try{active.postMessage({type:'CHUE_CACHE_STATUS'},[channel.port2]);}catch{clearTimeout(timer);channel.port1.close();setReady(false);setStatus('Offline status unavailable. Retry online.');}
  }
  function watch(worker){if(!worker)return;const change=()=>{if(!live)return;if(worker.state==='redundant'&&!sw.controller){setReady(false);setStatus('Offline setup failed. Check network, storage and AI assets; retry.');}else verify();};worker.addEventListener('statechange',change);clean.push(()=>worker.removeEventListener('statechange',change));}
  sw.addEventListener('controllerchange',verify);
  window.addEventListener('online',verify);
  (async()=>{try{
    if(!navigator.onLine&&sw.controller){reg=await sw.getRegistration();verify();return;}
    reg=await sw.register(new URL('sw.js',new URL(import.meta.env.BASE_URL,location.origin)),{updateViaCache:'none'});
    if(!live)return;
    const found=()=>{watch(reg.installing);verify()};reg.addEventListener('updatefound',found);clean.push(()=>reg.removeEventListener('updatefound',found));watch(reg.installing);verify();
    // Repair a partially evicted cache without deleting projects or forcing an app reload.
    if(attempt&&sw.controller){const channel=new MessageChannel();channel.port1.onmessage=()=>{channel.port1.close();verify()};sw.controller.postMessage({type:'CHUE_REPAIR_CACHE'},[channel.port2]);clean.push(()=>channel.port1.close());setStatus('Repairing offline files…');}
    if(navigator.onLine)reg.update().catch(()=>{});
  }catch(e){if(live){if(sw.controller)verify();else{setReady(false);setStatus('Offline setup failed: '+(e.message||String(e)));}}}})();
  return()=>{live=false;clearTimeout(timer);statusPort?.close();sw.removeEventListener('controllerchange',verify);window.removeEventListener('online',verify);clean.forEach(fn=>fn())};
 },[attempt]);
 return <div className="offline-panel"><strong>{online?'Online':'Offline'}</strong><p role="status" data-ready={ready}>{status}</p>{waiting&&<p>Update ready. Save your work, close all app tabs/windows, then reopen.</p>}{import.meta.env.PROD&&online&&!ready&&<button onClick={()=>setAttempt(v=>v+1)}>Retry offline setup</button>}<p>Google Drive requires internet. Saved projects stay on this device.</p></div>;
}
