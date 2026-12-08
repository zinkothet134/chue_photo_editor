const DB = 'chue-photo-studio';
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('designs', {keyPath:'id'});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Close other Photo Studio tabs and retry.'));
  });
}
async function transaction(mode, action) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('designs', mode);
      const req = action(tx.objectStore('designs'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted.'));
      tx.onerror = () => reject(tx.error || req.error);
    });
  } finally { db.close(); }
}
export const listDesigns = async () => (await transaction('readonly', s => s.getAll())).map(({id,name,kind,updated})=>({id,name,kind,updated})).sort((a,b)=>b.updated-a.updated);
export const saveDesign = record => transaction('readwrite', s => s.put(record));
export const readDesign = id => transaction('readonly', s => s.get(id));
export const deleteDesign = id => transaction('readwrite', s => s.delete(id));
export async function imageBlob(url) {
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not read image for storage.');
  return response.blob();
}
