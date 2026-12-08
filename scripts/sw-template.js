/* Generated manifest inserted by build-offline.mjs. No user files or OAuth tokens cached. */
const PREFIX='chue-offline-';
const CACHE=PREFIX+BUILD_REVISION;
const urls=PRECACHE_PATHS.map(path=>new URL(path,self.registration.scope).href);
const known=new Set(urls);
const index=new URL('index.html',self.registration.scope).href;
async function fillCache(){
 const cache=await caches.open(CACHE);
 for(const url of urls){
  if(await cache.match(url))continue;
  const response=await fetch(url,{cache:'reload',credentials:'same-origin'});
  if(!response.ok||response.status!==200||response.redirected)throw new Error('Offline download failed: '+url);
  const type=response.headers.get('content-type')||'';
  if(url!==index&&!url.endsWith('.html')&&type.includes('text/html'))throw new Error('Unexpected HTML instead of asset: '+url);
  await cache.put(url,response);
 }
}
self.addEventListener('install',event=>event.waitUntil(fillCache()));
// Do not skipWaiting: never replace the active editor while work is unsaved.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('authorization')||req.headers.has('range'))return;
 const canonical=new URL(url.pathname,url.origin).href;
 const root=new URL(self.registration.scope).href;
 const target=req.mode==='navigate'&&(canonical===root||canonical===index)?index:canonical;
 if(!known.has(target))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),hit=await cache.match(target);
  if(hit)return hit;
  const response=await fetch(req);
  if(response.status===200&&!response.redirected){const type=response.headers.get('content-type')||'';if(target===index||target.endsWith('.html')||!type.includes('text/html'))await cache.put(target,response.clone());}
  return response;
 })());
});
self.addEventListener('message',event=>{
 const port=event.ports[0];if(!port)return;
 if(!['CHUE_CACHE_STATUS','CHUE_REPAIR_CACHE'].includes(event.data?.type))return;
 event.waitUntil((async()=>{
  try{if(event.data.type==='CHUE_REPAIR_CACHE')await fillCache();const cache=await caches.open(CACHE);const keys=new Set((await cache.keys()).map(r=>r.url));port.postMessage({ready:urls.every(url=>keys.has(url)),revision:BUILD_REVISION});}
  catch(error){port.postMessage({ready:false,error:String(error)});}
 })());
});
