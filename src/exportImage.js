export function outputName(name, format) {
  const base = name.trim().replace(/\.(png|jpe?g|webp)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'CHUE-product';
  return `${base}.${format === 'jpeg' ? 'jpg' : format}`;
}
export async function renderExport(stage, options) {
  const {width, height, format, quality, fit, matte} = options;
  if (![width,height].every(n => Number.isInteger(n) && n >= 64 && n <= 4096)) throw new Error('Dimensions must be whole numbers from 64 to 4096.');
  // Hide editor-only layers/handles while synchronously capturing the stage.
  const excluded=[...stage.find('Transformer'),...stage.find('.editor-guides')];
  const visibility=excluded.map(n=>n.visible());
  const pixelRatio=(fit==='cover'?Math.max:Math.min)(width/stage.width(),height/stage.height());
  let source;
  try {excluded.forEach(n=>n.hide());stage.draw();source=stage.toCanvas({pixelRatio});}
  finally {excluded.forEach((n,i)=>n.visible(visibility[i]));stage.draw();}
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  if (format === 'jpeg' || matte !== 'transparent') {ctx.fillStyle = matte === 'transparent' ? '#ffffff' : matte; ctx.fillRect(0,0,width,height);}
  const factor = (fit === 'cover' ? Math.max : Math.min)(width/source.width,height/source.height);
  const w = source.width*factor, h = source.height*factor;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source,(width-w)/2,(height-h)/2,w,h);
  const mime = `image/${format}`;
  const blob = await new Promise((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image encoding failed.')),mime,quality/100));
  if (blob.type !== mime) throw new Error(`${format.toUpperCase()} export is not supported by this browser. Choose PNG instead.`);
  return blob;
}
export function downloadBlob(blob,name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
