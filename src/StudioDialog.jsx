import {useEffect,useRef} from 'react';

// Native HTML dialog provides top-layer placement, keyboard focus trapping and
// inert background; this is styled in-app rather than a browser JS alert.
export default function StudioDialog({request,onResolve}){
  const dialog=useRef(null),safeButton=useRef(null);
  useEffect(()=>{
    const d=dialog.current, previous=document.activeElement;
    if(!d.open)d.showModal();
    safeButton.current?.focus();
    return()=>{if(d.open)d.close();if(previous?.isConnected)previous.focus();};
  },[]);
  const {title,message,confirmLabel='Continue',cancelLabel='Cancel',kind='info',confirm=false}=request;
  return <dialog ref={dialog} className="studio-dialog" aria-labelledby="studio-dialog-title" aria-describedby="studio-dialog-message" onCancel={e=>{e.preventDefault();onResolve(false)}} onClick={e=>{if(e.target===e.currentTarget)onResolve(false)}}>
    <div className="studio-dialog-inner">
      <div className={'studio-dialog-icon '+kind} aria-hidden="true">{kind==='success'?'✓':kind==='danger'||kind==='error'?'!':kind==='warning'?'!':'i'}</div>
      <div className="studio-dialog-copy"><h2 id="studio-dialog-title">{title}</h2><p id="studio-dialog-message">{message}</p></div>
      <div className="studio-dialog-actions">
        {confirm&&<button ref={safeButton} type="button" onClick={()=>onResolve(false)}>{cancelLabel}</button>}
        <button ref={confirm?undefined:safeButton} type="button" className={kind==='danger'?'danger-action':'primary'} onClick={()=>onResolve(true)}>{confirm?confirmLabel:'OK'}</button>
      </div>
    </div>
  </dialog>;
}
