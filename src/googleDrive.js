// Browser-only OAuth. Never store access tokens in browser storage.
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
const scope = 'https://www.googleapis.com/auth/drive.file';
const api = 'https://www.googleapis.com/drive/v3/files';
const uploadApi = 'https://www.googleapis.com/upload/drive/v3/files';
let loading, token = '', expiresAt = 0, pending = false, folderId = '';
export const driveConfigured = Boolean(clientId && clientId.endsWith('.apps.googleusercontent.com'));
export function driveConnected(){return Boolean(token && Date.now() < expiresAt - 30000);}
export function prepareDrive(){
  if(!driveConfigured)return Promise.reject(new Error('Set VITE_GOOGLE_CLIENT_ID in .env.local and restart Vite.'));
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
    const timer=setTimeout(()=>fail('Google sign-in library timed out. Check your internet connection.'),20000);
    function fail(message){clearTimeout(timer);script.remove();reject(new Error(message));}
    script.onload=()=>{clearTimeout(timer);window.google?.accounts?.oauth2?resolve():fail('Google sign-in library unavailable.');};
    script.onerror=()=>fail('Could not load Google sign-in. Check your internet connection.');
    document.head.appendChild(script);
  }).catch(e=>{loading=null;throw e;});
  return loading;
}
// Call directly in a click handler after prepareDrive resolves; avoids popup blockers.
export function connectDrive(){
  if(!driveConfigured || !window.google?.accounts?.oauth2)return Promise.reject(new Error('Google sign-in is not ready.'));
  if(pending)return Promise.reject(new Error('Google sign-in is already open.'));
  pending=true;
  return new Promise((resolve,reject)=>{
    function fail(message){pending=false;reject(new Error(message));}
    try{
      const oauth=window.google.accounts.oauth2;
      const client=oauth.initTokenClient({client_id:clientId,scope,include_granted_scopes:false,
        callback:r=>{if(r.error||!r.access_token)return fail(r.error_description||r.error||'No access token returned.');if(!oauth.hasGrantedAllScopes(r,scope))return fail('Drive file access was not granted.');token=r.access_token;expiresAt=Date.now()+Number(r.expires_in||3600)*1000;folderId='';pending=false;resolve();},
        error_callback:e=>fail(e.message||e.type||'Google sign-in was cancelled.')});
      client.requestAccessToken({prompt:'select_account'});
    }catch(e){fail(e.message||'Unable to open Google sign-in.');}
  });
}
export function disconnectDrive(){const old=token;token='';expiresAt=0;folderId='';if(old)window.google?.accounts?.oauth2?.revoke(old,()=>{});}
async function authorized(url,init={}){
  if(!driveConnected())throw new Error('Google Drive session expired or disconnected. Reconnect and try again.');
  const response=await fetch(url,{...init,headers:{...init.headers,Authorization:`Bearer ${token}`}});
  if(!response.ok){if(response.status===401){token='';expiresAt=0;folderId='';}let detail='';try{const body=await response.json();detail=body.error?.message||'';}catch{}throw new Error(`Google Drive HTTP ${response.status}${detail?`: ${detail}`:''}`);}
  return response;
}
export async function getOutputFolder(){
  if(folderId && driveConnected())return folderId;
  const params=new URLSearchParams({q:"trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='chueOutput' and value='v1' } and 'root' in parents",fields:'files(id,name),nextPageToken',spaces:'drive',pageSize:'100',orderBy:'createdTime'});
  const result=await (await authorized(`${api}?${params}`)).json();
  folderId=result.files?.[0]?.id||'';
  if(!folderId){const folder=await (await authorized(`${api}?fields=id`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'CHUE Photo Studio',mimeType:'application/vnd.google-apps.folder',appProperties:{chueOutput:'v1'}})})).json();folderId=folder.id;}
  if(!folderId)throw new Error('Google Drive did not return a folder ID.');
  return folderId;
}
export async function uploadOutput(blob,name,parent){
  const mime=blob.type||(/\.zip$/i.test(name)?'application/zip':'application/octet-stream');
  const metadata={name,parents:[parent],mimeType:mime};
  const fields='id,name,webViewLink';
  // Multipart for small files, resumable initiation + full PUT for larger outputs.
  if(blob.size<=5*1024*1024){
    const boundary=`chue_${crypto.randomUUID()}`;
    const body=new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,JSON.stringify(metadata),`\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`,blob,`\r\n--${boundary}--\r\n`]);
    return (await authorized(`${uploadApi}?uploadType=multipart&fields=${fields}`,{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body})).json();
  }
  const session=await authorized(`${uploadApi}?uploadType=resumable&fields=${fields}`,{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(blob.size)},body:JSON.stringify(metadata)});
  const location=session.headers.get('Location');
  if(!location)throw new Error('Google did not expose the resumable upload URL. Try smaller files or individual images.');
  // Browser supplies Content-Length. A session URL is sensitive and never persisted.
  return (await authorized(location,{method:'PUT',headers:{'Content-Type':mime,'Content-Range':`bytes 0-${blob.size-1}/${blob.size}`},body:blob})).json();
}
export function folderLink(id){return `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;}
