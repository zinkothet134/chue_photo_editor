import {readdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,relative,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=join(root,'dist');
const must=['index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','models/u2netp.onnx','ort/ort-wasm-simd-threaded.mjs','ort/ort-wasm-simd-threaded.wasm'];
for(const f of must){try{if(!(await stat(join(dist,f))).size)throw Error('empty');}catch{throw Error('Missing or empty dist/'+f+' — run Vite build and restore the Phase 6A.1 public assets.');}}
const model=await stat(join(dist,'models/u2netp.onnx'));if(model.size<4000000||model.size>5000000)throw Error('U2NETP model has unexpected size.');
const wasm=await readFile(join(dist,'ort/ort-wasm-simd-threaded.wasm'));if(wasm.subarray(0,4).toString('hex')!=='0061736d')throw Error('Invalid WASM binary.');
let html=await readFile(join(dist,'index.html'),'utf8');
if(!/<\/head>/i.test(html))throw Error('Missing </head> in index.html');
html=html.replace(/<!-- CHUE PWA START -->[\s\S]*?<!-- CHUE PWA END -->/g,'');
html=html.replace(/<title>[^<]*<\/title>/i,'<title>CHUE Photo Studio</title>').replace(/<link\b[^>]*rel=["'](?:shortcut )?icon["'][^>]*>/gi,'');
html=html.replace(/<meta\b[^>]*name=["']viewport["'][^>]*>/gi,'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
html=html.replace(/<\/head>/i,`<!-- CHUE PWA START -->\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="icon" type="image/png" href="/icons/icon-192.png">\n<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">\n<meta name="theme-color" content="#111a17">\n<!-- CHUE PWA END -->\n</head>`);
await writeFile(join(dist,'index.html'),html);
async function walk(dir){let out=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=join(dir,e.name);if(e.isDirectory())out.push(...await walk(path));else if(e.isFile())out.push(relative(dist,path).split('\\').join('/'));}return out;}
const all=(await walk(dist)).sort();
// Restrict to app assets, known public runtime/model and PWA assets.
const paths=all.filter(f=>!f.endsWith('.map')&&(f==='index.html'||f==='manifest.webmanifest'||/^(assets|icons|models|ort)\//.test(f)));
const template=await readFile(join(root,'scripts/sw-template.js'),'utf8');
const hash=createHash('sha256').update(template);let total=0;
for(const path of paths){const bytes=await readFile(join(dist,path));hash.update(path).update(bytes);total+=bytes.length;if(bytes.length>25*1024*1024)console.warn('Cloudflare Pages 25 MiB asset limit exceeded:',path,bytes.length);}
const rev=hash.digest('hex').slice(0,20);
await writeFile(join(dist,'sw.js'),`const BUILD_REVISION=${JSON.stringify(rev)};\nconst PRECACHE_PATHS=${JSON.stringify(paths)};\n${template}`);
console.log(`CHUE offline build ${rev}: ${paths.length} files, ${(total/1048576).toFixed(1)} MiB. Service worker generated.`);
