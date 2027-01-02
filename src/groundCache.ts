import type {GroundData,GroundJob} from './groundWorker.ts'
import {size} from './grid.ts'

type Page={result:GroundData;transfer:Transferable[]}
type Slots={store:string;addresses:Set<string>;enabled:boolean;writing?:boolean;writeDisabled?:boolean}
const opening='pages',driving='driving'
const MiB=1024*1024
// At most 128 MiB of masks, buffers and estimated record overhead.
const counts=[12,16,24],limits=[7*MiB,2*MiB,MiB/2]

function drivingAddress({i,j,lod,architecture=lod,textureSize=0}:GroundJob){
  const hash=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(architecture,83492791)^Math.imul(textureSize,2654435761)
  return lod+'/'+((hash>>>0)%counts[lod])
}

function weight({transfer}:Page){
  // Reserve space for the street plan and structured-clone overhead.
  let bytes=64*1024
  for(const data of transfer){
    if(data instanceof ArrayBuffer)bytes+=data.byteLength
    else if(data instanceof ImageBitmap)bytes+=4*data.width*data.height
  }
  return bytes
}

// Store the worker's transferable output, never live scene objects. Spawn
// keeps its nine pinned slots. Driving uses separate, fixed replacement
// slots per level of detail so a wide overview cannot evict street pages.
export async function groundCache(bytes:Uint8Array<ArrayBuffer>){
  const path=location.pathname
  if(!/\/(?:townG|g)roundWorker-[\w-]+\.js$/.test(path)||!crypto.subtle||!self.indexedDB)return
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const version=path+':'+Array.from(new Uint8Array(digest)).join('.')
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('zp-opening-ground',2)
    request.onupgradeneeded=()=>{
      const db=request.result
      for(const store of [opening,driving])if(!db.objectStoreNames.contains(store))
        db.createObjectStore(store).createIndex('version','key')
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
  db.onversionchange=()=>db.close()
  // Cold visits can start generating immediately without queuing a
  // read behind each previous multi-megabyte bitmap write.
  const getSlots=(store:string)=>new Promise<Slots>((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store).getAllKeys()
    request.onsuccess=()=>resolve({store,addresses:new Set(request.result.map(String)),enabled:true})
    request.onerror=()=>reject(request.error)
  })
  const pinned=await getSlots(opening)
  let routes:Slots|undefined
  void getSlots(driving).then(slots=>{routes=slots}).catch(()=>{})
  return (job:GroundJob,spawn?:number[])=>{
    const {i,j,lod,architecture=lod,textureSize}=job
    const dx=spawn?i-Math.floor(spawn[0]/size):Infinity,dz=spawn?j-Math.floor(spawn[1]/size):Infinity
    const atSpawn=job.id<=24&&Math.abs(dx)<=1&&Math.abs(dz)<=1
    const slots=atSpawn?pinned:routes
    if(!slots?.enabled||slots.writing)return
    const address=atSpawn?[dx,dz]:drivingAddress(job)
    const key=[version,i,j,lod,architecture,textureSize].join('/')
    const {store}=slots
    return {
      read:()=>new Promise<Page|undefined>(resolve=>{
        if(!slots.addresses.has(String(address)))return resolve(undefined)
        // Storage can stall in a background tab. Never stall streaming.
        let timedOut=false
        const timer=setTimeout(()=>{timedOut=true;resolve(undefined)},atSpawn?250:35)
        try{
          const request=db.transaction(store).objectStore(store).index('version').get(key)
          request.onsuccess=()=>{
            clearTimeout(timer)
            const page=request.result
            const valid=page?.result?.mask instanceof ImageBitmap&&Array.isArray(page.transfer)
            if(timedOut){if(valid){page.result.mask.close();page.result.wear?.close()}return}
            resolve(valid?page:undefined)
          }
          request.onerror=()=>{clearTimeout(timer);slots.enabled=false;resolve(undefined)}
        }catch{clearTimeout(timer);slots.enabled=false;resolve(undefined)}
      }),
      write:(page:Page)=>{
        if(!slots.enabled||slots.writeDisabled||slots.writing||!atSpawn&&(job.id<=24||weight(page)>limits[lod]))return
        const disableWrites=()=>{
          slots.writing=false
          slots.writeDisabled=true
        }
        try{
          // put snapshots the buffers before postMessage detaches them.
          const tx=db.transaction(store,'readwrite')
          tx.oncomplete=()=>{slots.addresses.add(String(address));slots.writing=false}
          tx.onabort=disableWrites
          tx.objectStore(store).put({key,...page},address)
          // Do not queue several large clones behind slow storage as the
          // player drives. Pinned arrival writes keep their original path.
          if(!atSpawn)slots.writing=true
        }catch{disableWrites()} // Some browsers cannot persist ImageBitmaps.
      }
    }
  }
}
