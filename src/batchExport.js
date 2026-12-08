import Konva from 'konva';
import JSZip from 'jszip';
import {renderExport,outputName} from './exportImage';
function load(url){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Unable to decode image'));image.src=url;});}
export async function batchExport({stage,files,settings,initial,options,prefix,onProgress}){
  if(!files.length)throw new Error('Select at least one photo.');
  if(![options.width,options.height].every(n=>Number.isInteger(n)&&n>=64&&n<=4096))throw new Error('Dimensions must be whole numbers from 64 to 4096.');
  await document.fonts?.ready;
  const zip=new JSZip(), names=new Set(), failures=[];
  const host=document.createElement('div');
  // Detached canvas: no changes to the current editor or selected photo.
  const copy=new Konva.Stage({container:host,width:1080,height:1080});
  try{
    for(const layer of stage.getLayers()){
      const cloned=layer.clone();copy.add(cloned);
      for(const group of cloned.getChildren())group.scale({x:1,y:1});
    }
    copy.find('Transformer').forEach(n=>n.destroy());
    const product=copy.findOne('.batch-product');
    if(!product)throw new Error('Select a loaded product photo before exporting.');
    const textGroup=copy.findOne('.batch-text-group');
    textGroup.destroyChildren();
    const caption=new Konva.Text({width:900,offsetX:450,align:'center',fontFamily:'Myanmar Text, Pyidaungsu, Noto Sans Myanmar, sans-serif'});textGroup.add(caption);
    for(let i=0;i<files.length;i++){
      const f=files[i];onProgress(i,files.length,`Processing ${f.name}`);
      try{
        const image=await load(f.url), p={...initial,...settings[f.id]?.present};
        const crop={x:image.width*p.left/100,y:image.height*p.top/100,width:image.width*(100-p.left-p.right)/100,height:image.height*(100-p.top-p.bottom)/100};
        const fit=Math.min(1080/image.width,1080/image.height),w=crop.width*fit,h=crop.height*fit;
        product.clearCache();product.setAttrs({image,crop,width:w,height:h,offsetX:w/2,offsetY:h/2,x:p.x,y:p.y,scaleX:p.scale,scaleY:p.scale,rotation:p.rotation,visible:p.showPhoto,filters:[]});
        if(p.brightness||p.contrast){product.cache({pixelRatio:Math.min(2,Math.max(1,image.width/w))});product.filters([Konva.Filters.Brighten,Konva.Filters.Contrast]);product.brightness(p.brightness/100);product.contrast(p.contrast);}
        caption.setAttrs({text:p.caption,x:p.captionX,y:p.captionY,fontSize:p.captionSize,fill:p.captionColor,visible:!!p.showText&&!!p.caption});
        copy.draw();
        const blob=await renderExport(copy,options);
        const base=[prefix.trim(),f.name.replace(/\.[^.]+$/,'')].filter(Boolean).join('-');let name=outputName(base,options.format),n=2;
        while(names.has(name.toLowerCase()))name=outputName(`${base}-${n++}`,options.format);
        names.add(name.toLowerCase());zip.file(name,await blob.arrayBuffer());
      }catch(e){failures.push(`${f.name}: ${e.message||'Export failed'}`);}
      onProgress(i+1,files.length,`Processed ${i+1} of ${files.length}`);
      await new Promise(r=>setTimeout(r,0));
    }
    if(!names.size)throw new Error(`No images exported. ${failures[0]||''}`);
    if(failures.length)zip.file('export-errors.txt',failures.join('\n'));
    onProgress(files.length,files.length,'Creating ZIP…');
    return {blob:await zip.generateAsync({type:'blob',compression:'STORE'}),success:names.size,failures};
  }finally{copy.destroy();}
}
