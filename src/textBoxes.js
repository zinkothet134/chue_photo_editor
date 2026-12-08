// The explicit array takes precedence, including an empty array after deletion.
// Older saved projects and undo snapshots retain their original caption fields.
export const TEXT_FONT = 'Myanmar Text, Pyidaungsu, Noto Sans Myanmar, sans-serif';
export function getTextBoxes(p = {}) {
  if (Array.isArray(p.textBoxes)) return p.textBoxes;
  if (!p.caption) return [];
  return [{id:'legacy-caption',text:p.caption,x:p.captionX??540,y:p.captionY??960,
    width:900,size:p.captionSize??42,color:p.captionColor??'#ffffff',align:'center',rotation:0,bold:false,visible:true}];
}
export function newTextBox(id,index=0){
  return {id,text:'New text',x:540,y:Math.min(950,120+index*80),width:520,size:42,color:'#ffffff',align:'center',rotation:0,bold:false,visible:true};
}
export function textAttrs(box,showText=true){
  return {text:box.text,x:box.x,y:box.y,width:box.width,offsetX:box.width/2,
    fontSize:box.size,fill:box.color,align:box.align,rotation:box.rotation,
    fontStyle:box.bold?'bold':'normal',fontFamily:TEXT_FONT,visible:!!showText&&box.visible!==false&&!!box.text};
}
