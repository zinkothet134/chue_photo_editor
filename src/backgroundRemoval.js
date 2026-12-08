// Phase 6A.1: small U2NETP foreground segmentation, entirely client-side.
// Model attribution: Xuebin Qin et al., U-2-Net (Apache-2.0); ONNX from rembg (MIT).
// Local model and version-matched WASM files are installed using README commands.
const SIZE = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
let worker, nextId=0, activeJob=false;
const aborted=()=>new DOMException('Processing cancelled.','AbortError');
function checkAbort(signal){if(signal?.aborted)throw aborted();}
const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0));
function stopWorker(){worker?.terminate();worker=undefined;}
export async function releaseAIEngine(){
 if(activeJob)throw new Error('AI processing is still running.');
 stopWorker();
 if(compatibilityModule){const m=await compatibilityModule;await m.releaseEngine();}
}
let compatibilityModule;
function workerMask(input,base,progress,signal){
 checkAbort(signal);
 return new Promise((resolve,reject)=>{
  try{if(!worker)worker=new Worker(new URL('./aiWorker.js',import.meta.url),{type:'module'});}catch(e){reject(e);return;}
  const w=worker,id=++nextId;
  const cleanup=()=>{w.removeEventListener('message',onMessage);w.removeEventListener('error',onError);w.removeEventListener('messageerror',onError);signal?.removeEventListener('abort',onAbort);};
  const fail=e=>{cleanup();stopWorker();reject(e);};
  const onAbort=()=>fail(aborted());
  const onError=e=>{e.preventDefault?.();fail(new Error(e.message||'AI worker could not start. Try compatibility mode.'));};
  const onMessage=({data})=>{if(data.id!==id)return;if(data.type==='progress'){progress(data.message);return;}if(data.type==='error'){fail(new Error(data.message));return;}if(data.type==='result'){cleanup();resolve(data.mask);}};
  w.addEventListener('message',onMessage);w.addEventListener('error',onError);w.addEventListener('messageerror',onError);signal?.addEventListener('abort',onAbort,{once:true});
  try{w.postMessage({id,input,base},[input.buffer]);}catch(e){fail(e);}
 });
}
export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Unable to decode photo.'));
    im.src = url;
  });
}
export function canvasFor(w,h) {
  const c = document.createElement('canvas'); c.width=w; c.height=h; return c;
}
export function pngBlob(c) {
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PNG encoding failed.')),'image/png'));
}
export function describeAIError(error) {
  if (error?.message) return String(error.message);
  if (typeof error === 'string' || typeof error === 'number') return String(error);
  try { return JSON.stringify(error) || String(error); } catch { return String(error); }
}
function localAsset(path) {
  return new URL(`${import.meta.env.BASE_URL || '/'}${path}`, window.location.origin).href;
}
export function prepareInput(rgba) {
  const n = SIZE*SIZE;
  if (rgba.length !== n*4) throw new Error('Unexpected preprocessing dimensions.');
  let max = 1;
  for(let i=0;i<n;i++) for(let c=0;c<3;c++) max=Math.max(max,rgba[i*4+c]);
  const tensor=new Float32Array(n*3);
  for(let i=0;i<n;i++) for(let c=0;c<3;c++) tensor[c*n+i]=(rgba[i*4+c]/max-MEAN[c])/STD[c];
  return tensor;
}
export function normalizeMask(values) {
  if(values.length!==SIZE*SIZE) throw new Error(`Unexpected mask length ${values.length}`);
  let min=Infinity,max=-Infinity;
  for(const v of values){if(!Number.isFinite(v)) throw new Error('Model returned a non-finite mask.');min=Math.min(min,v);max=Math.max(max,v);}
  if(max-min<1e-6) throw new Error('Model returned a flat mask; no reliable foreground found.');
  return Uint8ClampedArray.from(values,v=>255*(v-min)/(max-min));
}
export async function removeBackground(url, progress=()=>{}, {signal,mode='worker'}={}) {
 if(activeJob)throw new Error('Another AI operation is running.');
 activeJob=true;
 let stage='AI initialization',small,mask,output;
 try {
    checkAbort(signal);
    stage='Decoding original photo';progress(stage+'…');
    const im=await loadImage(url);checkAbort(signal);
    small=canvasFor(SIZE,SIZE);
    const ctx=small.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(im,0,0,SIZE,SIZE);
    const input=prepareInput(ctx.getImageData(0,0,SIZE,SIZE).data);
    small.width=0;small.height=0;
    const base=localAsset('');
    const report=m=>{stage=m;progress(m);};
    await yieldUI();checkAbort(signal);
    let prediction;
    if(mode==='compatibility'){
      // Release the worker so that two ONNX sessions are not retained unnecessarily.
      stopWorker();
      compatibilityModule ||= import('./aiInference').catch(e=>{compatibilityModule=undefined;throw e;});
      const m=await compatibilityModule;checkAbort(signal);
      prediction=await m.inferMask(input,base,report);
    }else{
      if(compatibilityModule){const m=await compatibilityModule;await m.releaseEngine();compatibilityModule=undefined;}
      checkAbort(signal);prediction=await workerMask(input,base,report,signal);
    }
    checkAbort(signal);
    stage='Building transparent cutout';progress(stage+'…');
    await yieldUI();checkAbort(signal);
    const alpha=normalizeMask(prediction);
    mask=canvasFor(SIZE,SIZE);
    const mc=mask.getContext('2d'); const pixels=mc.createImageData(SIZE,SIZE);
    for(let i=0;i<alpha.length;i++){const j=4*i;pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=255;pixels.data[j+3]=alpha[i];}
    mc.putImageData(pixels,0,0);
    output=canvasFor(im.naturalWidth,im.naturalHeight);
    const oc=output.getContext('2d');oc.drawImage(im,0,0);
    oc.globalCompositeOperation='destination-in';oc.imageSmoothingEnabled=true;oc.imageSmoothingQuality='high';
    oc.drawImage(mask,0,0,output.width,output.height);oc.globalCompositeOperation='source-over';
    stage='Encoding PNG';progress(stage+'…');
    const blob=await pngBlob(output);checkAbort(signal);return blob;
 }catch(error){
    if(signal?.aborted||error?.name==='AbortError')throw aborted();
    console.error('[CHUE AI]',stage,error);throw new Error(`${stage}: ${describeAIError(error)}`,{cause:error});
 }finally{
    for(const c of [small,mask,output])if(c){c.width=0;c.height=0;}
    activeJob=false;
 }
}
