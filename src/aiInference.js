// U2NETP model and normalization unchanged from Phase 6A.1.
import * as ort from 'onnxruntime-web/wasm';
export const SIZE=320;
let engine;
async function getEngine(base,progress){
 if(!engine) engine=(async()=>{
  progress('Loading ONNX WebAssembly runtime…');
  ort.env.wasm.numThreads=1; ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths=new URL('ort/',base).href;
  progress('Reading local U2NETP model…');
  const response=await fetch(new URL('models/u2netp.onnx',base));
  if(!response.ok) throw new Error(`Model file HTTP ${response.status}. Check public/models/u2netp.onnx.`);
  const data=await response.arrayBuffer();
  if(data.byteLength<4000000||data.byteLength>5000000) throw new Error(`Unexpected model size (${data.byteLength} bytes). Check local model file.`);
  progress('Initializing U2NETP session…');
  return ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 })().catch(e=>{engine=undefined;throw e});
 return engine;
}
export async function inferMask(inputData,base,progress){
 let input,result;
 try{
  const session=await getEngine(base,progress);
  input=new ort.Tensor('float32',inputData,[1,3,SIZE,SIZE]);
  progress('Estimating foreground…');
  const name=session.outputNames[0];
  result=await session.run({[session.inputNames[0]]:input},[name]);
  const pred=result[name];
  if(!pred||pred.dims.join(',')!=='1,1,320,320')throw new Error(`Unexpected output shape: ${pred?.dims}`);
  return Float32Array.from(pred.data);
 }finally{input?.dispose?.();for(const v of Object.values(result||{}))v?.dispose?.();}
}
export async function releaseEngine(){const pending=engine;engine=undefined;if(pending){const session=await pending;await session.release();}}
