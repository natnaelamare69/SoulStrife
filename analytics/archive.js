// Endpoints are kept outside the settings payload. History still works without IndexedDB.
const ShotArchive=(()=>{
 let connection
 const memory=new Map()
 function db(){
  if(!connection)connection=new Promise((resolve,reject)=>{
   const request=indexedDB.open('SoulStrife-analytics',1)
   request.onupgradeneeded=()=>request.result.createObjectStore('shots')
   request.onerror=()=>reject(request.error)
   request.onblocked=()=>reject(new Error('Database busy'))
   request.onsuccess=()=>resolve(request.result)
  })
  return connection
 }
 async function save(id,points,expired,persist=true){
  if(expired)memory.delete(expired)
  if(!points.length&&!expired)return
  if(points.length)memory.set(id,points)
  if(!persist){
   if(memory.size>25)memory.delete(memory.keys().next().value)
   return
  }
  try{
   const database=await db()
   await new Promise((resolve,reject)=>{
    const tx=database.transaction('shots','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const store=tx.objectStore('shots')
    if(points.length)store.put(points,id)
    if(expired)store.delete(expired)
   })
   memory.delete(id)
  }catch{
   if(memory.size>25)memory.delete(memory.keys().next().value)
  }
 }
 async function read(rows,direction=-1){
  const points=[]
  let missing=0,temporary=false
  const eligible=rows.filter(r=>r.metrics?.n&&r.key)
  const database=await db().catch(()=>null)
  const count=[0,0,0,0]
  const selected=[0,0,0,0]
  for(let i=0;i<eligible.length;i+=12){
   const page=eligible.slice(i,i+12)
   let tx
   try{tx=database?.transaction('shots','readonly')}catch{connection=null}
   const batch=await Promise.all(page.map(r=>{
    if(memory.has(r.key)){
     temporary=true
     return memory.get(r.key)
    }
    if(!tx)return null
    return new Promise(resolve=>{
     const req=tx.objectStore('shots').get(r.key)
     req.onsuccess=()=>resolve(req.result)
     req.onerror=()=>resolve(null)
    })
   }))
   for(let k=0;k<batch.length;k++){
    if(!batch[k]){missing++;continue}
    for(const p of batch[k]){
     const match=direction!==-1&&p.dir===direction&&selected[p.band]++<100
     if(count[p.band]++<100||match)points.push({...p,run:page[k].key})
    }
   }
   if(count.every(n=>n>=100)&&(direction===-1||selected.every(n=>n>=100)))break
  }
  return {points,missing,temporary}
 }
 return {save,read}
})()
