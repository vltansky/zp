import type {GroundData,GroundJob} from './groundWorker.ts'
import {size} from './grid.ts'

type Page={result:GroundData;transfer:Transferable[]}
const store='pages'

// Store the worker's transferable output, never live scene objects. Each
// of the nine cells around spawn has one slot across all builds and presets.
export async function groundCache(bytes:Uint8Array<ArrayBuffer>){
  const path=location.pathname
  if(!/\/groundWorker-[\w-]+\.js$/.test(path)||!crypto.subtle||!self.indexedDB)return
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const version=path+':'+Array.from(new Uint8Array(digest)).join('.')
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('zp-opening-ground',1)
    request.onupgradeneeded=()=>request.result.createObjectStore(store).createIndex('version','key')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
  db.onversionchange=()=>db.close()
  // Cold visits can start generating immediately without queuing a
  // read behind each previous multi-megabyte bitmap write.
  const slots=await new Promise<Set<string>>((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store).getAllKeys()
    request.onsuccess=()=>resolve(new Set(request.result.map(String)))
    request.onerror=()=>reject(request.error)
  })
  let enabled=true
  return (job:GroundJob,spawn?:number[])=>{
    if(!enabled||!spawn||job.id>24)return
    const {i,j,lod,architecture=lod,textureSize}=job
    const dx=i-Math.floor(spawn[0]/size),dz=j-Math.floor(spawn[1]/size)
    if(Math.abs(dx)>1||Math.abs(dz)>1)return
    const address=[dx,dz]
    const key=[version,i,j,lod,architecture,textureSize].join('/')
    return {
      read:()=>new Promise<Page|undefined>(resolve=>{
        if(!slots.has(String(address)))return resolve(undefined)
        // Storage can stall in a background tab. Never stall streaming.
        const timer=setTimeout(()=>resolve(undefined),250)
        try{
          const request=db.transaction(store).objectStore(store).index('version').get(key)
          request.onsuccess=()=>{
            clearTimeout(timer)
            const page=request.result
            resolve(page?.result?.mask instanceof ImageBitmap&&Array.isArray(page.transfer)?page:undefined)
          }
          request.onerror=()=>{clearTimeout(timer);enabled=false;resolve(undefined)}
        }catch{clearTimeout(timer);enabled=false;resolve(undefined)}
      }),
      write:(page:Page)=>{
        if(!enabled)return
        try{
          // put snapshots the buffers before postMessage detaches them.
          const tx=db.transaction(store,'readwrite')
          tx.onabort=()=>{enabled=false}
          tx.objectStore(store).put({key,...page},address)
        }catch{enabled=false} // Some browsers cannot persist ImageBitmaps.
      }
    }
  }
}
