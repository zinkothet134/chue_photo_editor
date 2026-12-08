// All saved positions use a stable 1080 x 1080 reference grid. Sizes are
// logical pixels; the short edge of each canvas is 1080 (except 4:5/9:16).
export const BASE=1080;
export const CANVASES={'1:1':[1080,1080],'4:5':[1080,1350],'4:3':[1440,1080],'9:16':[1080,1920],'16:9':[1920,1080]};
export function canvasSize(key){const [width,height]=CANVASES[key]||CANVASES['1:1'];return {width,height};}
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function pos(x,y,size){return {x:x*size.width/BASE,y:y*size.height/BASE};}
export function unpos(x,y,size){return {x:x*BASE/size.width,y:y*BASE/size.height};}
export function cropEdges(p={}){const n=k=>clamp(Number(p[k])||0,0,90);const left=n('left'),top=n('top');return {left,top,right:Math.min(n('right'),90-left),bottom:Math.min(n('bottom'),90-top)};}
export function photoGeometry(image,p,size,cutout=false){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
 const {left,right,top,bottom}=cropEdges(p);
 const crop={x:iw*left/100,y:ih*top/100,width:iw*(100-left-right)/100,height:ih*(100-top-bottom)/100};
 const mode=p.fitMode==='auto'?(cutout?'contain':'cover'):(p.fitMode||'legacy');
 const fit=mode==='cover'?Math.max(size.width/crop.width,size.height/crop.height):mode==='legacy'?Math.min(size.width/iw,size.height/ih):Math.min(size.width/crop.width,size.height/crop.height);
 const w=crop.width*fit,h=crop.height*fit;
 return {crop,width:w,height:h,offsetX:w/2,offsetY:h/2,...pos(p.x??540,p.y??540,size),scaleX:p.scale??1,scaleY:p.scale??1,rotation:p.rotation??0};
}
// Check all four canvas corners against the rotated photo rectangle. This
// detects geometric gaps, not transparent pixels or borders baked into a photo.
export function coversCanvas(g,size){const angle=g.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),w=g.width*g.scaleX/2,h=g.height*g.scaleY/2;return [[0,0],[size.width,0],[0,size.height],[size.width,size.height]].every(([x,y])=>{const dx=x-g.x,dy=y-g.y;return Math.abs(dx*c+dy*s)<=w+.01&&Math.abs(-dx*s+dy*c)<=h+.01;});}
export function photoReset(mode){return {fitMode:mode,x:540,y:540,scale:1,rotation:0};}
