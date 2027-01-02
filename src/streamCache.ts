import {patientFetch} from './retry.ts'

type Bytes=Uint8Array<ArrayBuffer>

// The geographic packs and the bundled GLBs have fixed slots. Rebuilding
// replaces each version in place, even across tabs. Never cache inline URLs.
const address=/^\/zp\/assets\/(city|opening|cover|april|region--?[0-9]+_-?[0-9]+|walk-[a-z-]+|district-(?:north|east|south|west))-([a-f0-9]{16})\.bin$/
const model=/^\/zp\/assets\/(audirs6|aveo|bmwm5|bogdan|footballer|lada2107|lanos|minibuses|nexia|octavia|people(?:-winter)?|sam-pedestrian|samara|tavria|tram|vaz2101|vaz2104|zaz965)(?:\.mobile)?\.glb-[\w-]{8}\.bin$/
const MiB=1024*1024
const cacheTimeout=2500
const fetchTimeout=25000
const writes=new Map<string,Promise<void>>()

function withTimeout<T>(task:Promise<T>,ms:number,label:string):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(label)),ms)
    task.then(
      value=>{clearTimeout(timer);resolve(value)},
      error=>{clearTimeout(timer);reject(error)}
    )
  })
}

const fetchModel=(url:string)=>patientFetch(()=>fetchWithTimeout(url))

async function fetchWithTimeout(url:string){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(Error('Fetch timeout')),fetchTimeout)
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok||!response.body){clearTimeout(timer);return response}
    // Keep the abort timer active across body transfer, releasing it once
    // the stream closes, errors, or is cancelled.
    const reader=response.body.getReader()
    const clear=()=>clearTimeout(timer)
    const stream=new ReadableStream<Uint8Array>({
      async pull(ctrl){
        try{
          const {done,value}=await reader.read()
          if(done){clear();ctrl.close()}
          else ctrl.enqueue(value)
        }catch(error){
          clear()
          ctrl.error(error)
        }
      },
      cancel(reason){
        clear()
        return reader.cancel(reason)
      }
    })
    return new Response(stream,{status:response.status,statusText:response.statusText,headers:response.headers})
  }catch(error){
    clearTimeout(timer)
    throw error
  }
}

function slotFor(url:string){
  const map=address.exec(url)
  // Shared destinations replace each other in one slot. The URL check
  // below prevents serving another district when switching links.
  if(map)return {slot:'/zp/map-cache/'+(map[1].startsWith('walk-')?'walk':map[1]),limit:map[1]==='city'?8*MiB:MiB,hash:map[2]}
  const origin=globalThis.location?.origin
  const name=model.exec(origin&&url.startsWith(origin)?url.slice(origin.length):url)?.[1]
  // Only one season is active. The full URL check keeps winter and summer
  // meshes distinct while bounding storage to one pedestrian slot.
  if(name)return {slot:'/zp/model-cache/'+(name==='people-winter'?'people':name),limit:6*MiB,hash:undefined}
}

async function checksum(bytes:Bytes){
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(digest.subarray(0,8),v=>v.toString(16).padStart(2,'0')).join('')
}

async function read(cache:Cache,url:string,{slot,limit,hash}:NonNullable<ReturnType<typeof slotFor>>){
  const hit=await withTimeout(cache.match(slot),cacheTimeout,'Cache match timeout')
  if(hit?.headers.get('x-map-url')!==url)return
  const bytes=new Uint8Array(await withTimeout(hit.arrayBuffer(),cacheTimeout,'Cache read timeout'))
  // Survey filenames include the SHA prefix. For Vite GLBs the stored
  // checksum detects damaged bytes independently of the opaque build id.
  if(bytes.length<=limit&&await checksum(bytes)===(hash??hit.headers.get('x-checksum')))return bytes
  await withTimeout(cache.delete(slot),cacheTimeout,'Cache delete timeout').catch(()=>{})
}

async function openCache(){
  if(globalThis.crypto?.subtle&&globalThis.caches)return withTimeout(caches.open('zp-mobile-survey-v1'),cacheTimeout,'Cache open timeout')
}

export async function cachedMap(url:string,download:()=>Promise<Bytes>):Promise<Bytes>{
  const key=slotFor(url)
  if(!key)return download()
  let cache:Cache|undefined
  try{
    cache=await openCache()
    if(!cache)return download()
    const hit=await read(cache,url,key)
    if(hit)return hit
  }catch{
    // Private browsing, a storage policy, or a wedged CacheStorage may fail or time out.
    return download()
  }
  const bytes=await download()
  // Copy compressed bytes before callers transfer bytes.buffer to a worker.
  if(bytes.length<=key.limit)track(url,store(cache,url,key,bytes.slice()))
  return bytes
}

async function store(cache:Cache,url:string,key:NonNullable<ReturnType<typeof slotFor>>,bytes:Bytes){
  if(bytes.length>key.limit)return
  const response=new Response(bytes,{headers:{'x-map-url':url}})
  const sum=await checksum(bytes)
  if(key.hash&&key.hash!==sum)return
  response.headers.set('x-checksum',sum)
  await withTimeout(cache.put(key.slot,response),cacheTimeout,'Cache put timeout')
}

// The loader owns the original response. Quota failures are nonfatal.
function track(url:string,task:Promise<void>){
  const write=task.catch(()=>{}).finally(()=>{
    if(writes.get(url)===write)writes.delete(url)
  })
  writes.set(url,write)
}

let opening:{url:string;request:Promise<Response>}|undefined

// A preload link would still hit the network for an already cached car.
// The starter consumes this response once, releasing it even on failure.
export function preloadCar(url:string){
  const request=cachedFetch(url)
  opening={url,request}
  void request.catch(()=>{})
}

export function clearPreload(){opening=undefined}

export async function cachedFetch(url:string){
  if(opening?.url===url){
    const {request}=opening
    clearPreload()
    return request
  }
  const key=slotFor(url)
  if(!key)return fetchModel(url)
  const cache=await openCache().catch(()=>undefined)
  if(!cache)return fetchModel(url)
  const hit=await read(cache,url,key).catch(()=>undefined)
  if(hit)return new Response(hit)
  const response=await fetchModel(url)
  // Consume the cache branch concurrently so the loader can decompress
  // the first model chunks before the network finishes the download.
  if(response.ok&&response.body){
    const copy=response.clone()
    track(url,copy.arrayBuffer().then(buffer=>store(cache,url,key,new Uint8Array(buffer))))
  }
  return response
}

export async function dropCached(url:string){
  const key=slotFor(url)
  if(!key)return
  try{
    // Decode can fail while a write is still in flight. Remove that version
    // only, so retry cannot read it and other builds retain their own asset.
    await writes.get(url)
    const cache=await openCache()
    const hit=cache?await withTimeout(cache.match(key.slot),cacheTimeout,'Cache match timeout'):undefined
    if(hit?.headers.get('x-map-url')===url)await withTimeout(cache!.delete(key.slot),cacheTimeout,'Cache delete timeout')
  }catch{/* Storage is optional, keep the original loader error. */}
}
