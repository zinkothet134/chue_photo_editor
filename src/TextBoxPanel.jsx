export default function TextBoxPanel({boxes,activeId,disabled,onSelect,onAdd,onChange,onDuplicate,onRemove}){
  const box=boxes.find(b=>b.id===activeId)||boxes[0];
  return <div className="editor-section text-box-panel">
    <div className="text-panel-title"><h3>Product text boxes</h3><span className="muted">{boxes.length}</span></div>
    <button className="primary" disabled={disabled} onClick={onAdd}>＋ Add text box</button>
    <p className="muted">{disabled?'Upload a product photo to add text.':'Select a text box here or on the canvas. Drag it to position it.'}</p>
    <div className="text-box-list" role="group" aria-label="Product text boxes">
      {boxes.map((b,i)=><button key={b.id} type="button" disabled={disabled} aria-pressed={box?.id===b.id} className={box?.id===b.id?'text-selected':''} onClick={()=>onSelect(b.id)}><span className="text-box-index">T{i+1}</span><span className="text-box-preview">{b.text.trim()||'Empty text'}</span><span className="muted">{b.visible===false?'Hidden':''}</span></button>)}
    </div>
    {box&&<div className="text-box-controls">
      <label>Text content<textarea rows="3" disabled={disabled} value={box.text} onChange={e=>onChange(box.id,{text:e.target.value})}/></label>
      <label>Font size · {box.size}px<input type="range" min="12" max="160" value={box.size} disabled={disabled} onChange={e=>onChange(box.id,{size:+e.target.value})}/></label>
      <label>Text width · {box.width}px<input type="range" min="80" max="1080" value={box.width} disabled={disabled} onChange={e=>onChange(box.id,{width:+e.target.value})}/></label>
      <label>Text color<input type="color" value={box.color} disabled={disabled} onChange={e=>onChange(box.id,{color:e.target.value})}/></label>
      <label>Alignment<select value={box.align} disabled={disabled} onChange={e=>onChange(box.id,{align:e.target.value})}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
      <label className="check"><input type="checkbox" checked={!!box.bold} disabled={disabled} onChange={e=>onChange(box.id,{bold:e.target.checked})}/> Bold</label>
      <label className="check"><input type="checkbox" checked={box.visible!==false} disabled={disabled} onChange={e=>onChange(box.id,{visible:e.target.checked})}/> Show this text box</label>
      <label>Rotation · {Math.round(box.rotation)}°<input type="range" min="-180" max="180" value={box.rotation} disabled={disabled} onChange={e=>onChange(box.id,{rotation:+e.target.value})}/></label>
      <button disabled={disabled} onClick={()=>onChange(box.id,{x:540,y:540,rotation:0})}>Center text / reset rotation</button>
      <div className="button-pair"><button disabled={disabled} onClick={()=>onDuplicate(box.id)}>Duplicate</button><button className="text-delete" disabled={disabled} onClick={()=>onRemove(box.id)}>Delete</button></div>
      <p className="muted">Text boxes are saved with this photo, included in Undo / Redo and exported with the design.</p>
    </div>}
  </div>;
}
