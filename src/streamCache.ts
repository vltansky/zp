type Bytes=Uint8Array<ArrayBuffer>

// The geographic packs and the eleven GLBs have fixed slots. Rebuilding
// replaces each version in place, even across tabs. Never cache inline URLs.
const address=/^\/zp\/assets\/(city|opening|cover|april|region--?[0-9]+_-?[0-9]+|walk-[a-z-]+|district-(?:north|east|south|west))-([a-f0-9]{16})\.bin$/
const model=/^\/zp\/assets\/(bogdan|lada2107|minibuses|nexia|octavia|sam-pedestrian|samara|tavria|tram|vaz2101|vaz2104)(?:\.mobile)?\.glb-[\w-]{8}\.bin$/
const MiB=1024*1024
const writes=new Map<string,Promise<void>>()

function slotFor(url:string){
  const map=address.exec(url)
  // Shared destinations replace each other in one slot. The URL check
  // below prevents serving another district when switching links.
  if(map)return {slot:'/zp/map-cache/'+(map[1].startsWith('walk-')?'walk':map[1]),limit:map[1]==='city'?8*MiB:MiB,hash:map[2]}
  const origin=globalThis.location?.origin
  const name=model.exec(origin&&url.startsWith(origin)?url.slice(origin.length):url)?.[1]
  if(name)return {slot:'/zp/model-cache/'+name,limit:6*MiB,hash:undefined}
}

async function checksum(bytes:Bytes){
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(digest.subarray(0,8),v=>v.toString(16).padStart(2,'0')).join('')
}

async function read(cache:Cache,url:string,{slot,limit,hash}:NonNullable<ReturnType<typeof slotFor>>){
  const hit=await cache.match(slot)
  if(hit?.headers.get('x-map-url')!==url)return
  const bytes=new Uint8Array(await hit.arrayBuffer())
  // Survey filenames include the SHA prefix. For Vite GLBs the stored
  // checksum detects damaged bytes independently of the opaque build id.
  if(bytes.length<=limit&&await checksum(bytes)===(hash??hit.headers.get('x-checksum')))return bytes
  await cache.delete(slot)
}

async function openCache(){
  if(globalThis.crypto?.subtle&&globalThis.caches)return caches.open('zp-mobile-survey-v1')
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
    // Private browsing or a storage policy may disable CacheStorage.
    return download()
  }
  const bytes=await download()
  // Snapshot compressed bytes before GroundQueue transfers the buffer.
  track(url,store(cache,url,key,bytes))
  return bytes
}

async function store(cache:Cache,url:string,key:NonNullable<ReturnType<typeof slotFor>>,bytes:Bytes){
  if(bytes.length>key.limit)return
  const response=new Response(bytes,{headers:{'x-map-url':url}})
  const sum=await checksum(bytes)
  if(key.hash&&key.hash!==sum)return
  response.headers.set('x-checksum',sum)
  await cache.put(key.slot,response)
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
  if(!key)return fetch(url)
  const cache=await openCache().catch(()=>undefined)
  if(!cache)return fetch(url)
  const hit=await read(cache,url,key).catch(()=>undefined)
  if(hit)return new Response(hit)
  const response=await fetch(url)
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
    const hit=await cache?.match(key.slot)
    if(hit?.headers.get('x-map-url')===url)await cache?.delete(key.slot)
  }catch{/* Storage is optional, keep the original loader error. */}
}
