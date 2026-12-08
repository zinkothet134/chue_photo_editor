import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasSize,photoGeometry,coversCanvas,pos,unpos,cropEdges} from '../src/canvasGeometry.js';
import {renderExport} from '../src/exportImage.js';
const p={x:540,y:540,scale:1,rotation:0};
for(const key of ['1:1','4:5','4:3','9:16','16:9']) test(`fit, fill and normalized positions: ${key}`,()=>{
 const size=canvasSize(key);
 for(const image of [{width:4032,height:3024},{width:3024,height:4032},{width:2500,height:2500}]){
  const cover=photoGeometry(image,{...p,fitMode:'auto'},size);assert(coversCanvas(cover,size));assert(Math.abs(cover.width/cover.height-image.width/image.height)<1e-8);
  const cutout=photoGeometry(image,{...p,fitMode:'auto'},size,true);assert(cutout.width<=size.width+1e-8&&cutout.height<=size.height+1e-8);
  const cropped=photoGeometry(image,{...p,fitMode:'cover',left:30,right:15,top:12,bottom:19},size);assert(coversCanvas(cropped,size));
  assert.deepEqual(unpos(...Object.values(pos(540,540,size)),size),{x:540,y:540});
 }
});
test('legacy geometry, padding, rotation, and crop constraints',()=>{
 const size=canvasSize('1:1');const image={width:3000,height:4000};
 assert(!coversCanvas(photoGeometry(image,{...p,fitMode:'contain'},size),size));
 assert(!coversCanvas(photoGeometry({width:1000,height:1000},{...p,rotation:45,fitMode:'cover'},size),size));
 assert.equal(cropEdges({left:80,right:80}).right,10);
 const legacy=photoGeometry(image,{...p,left:20},size);assert.equal(legacy.width,648);assert.equal(legacy.height,1080);
});
test('export hides guides/handles, restores visibility, and fits portrait output',async()=>{
 function node(initial){let visible=initial;return {hide(){visible=false},visible(v){if(arguments.length)visible=v;return visible;}}}
 const guide=node(true),tr=node(false),calls=[];
 const stage={width:()=>540,height:()=>675,find:selector=>selector==='Transformer'?[tr]:[guide],draw(){},toCanvas({pixelRatio}){assert(!tr.visible());assert(!guide.visible());assert.equal(pixelRatio,2);return {width:1080,height:1350};}};
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({drawImage(...a){calls.push(a)},fillRect(){}}),toBlob(cb,mime){cb(new Blob(['mock'],{type:mime}));}})};
 try {const blob=await renderExport(stage,{width:1080,height:1350,format:'png',quality:90,fit:'contain',matte:'transparent'});assert.equal(blob.type,'image/png');assert.deepEqual(calls[0].slice(1),[0,0,1080,1350]);assert(guide.visible());assert(!tr.visible());}finally{globalThis.document=previous;}
});
