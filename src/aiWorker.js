import {inferMask} from './aiInference';
self.onmessage=async({data})=>{
 const {id,input,base}=data;
 try{
  const mask=await inferMask(input,base,message=>self.postMessage({id,type:'progress',message}));
  self.postMessage({id,type:'result',mask},[mask.buffer]);
 }catch(e){
  let message=e?.message;
  if(!message){try{message=typeof e==='object'?JSON.stringify(e):String(e)}catch{message=String(e)}}
  self.postMessage({id,type:'error',message:message||String(e)});
 }
};
