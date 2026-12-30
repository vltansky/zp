// Vite prepends the exact immutable filenames in the current game release.
const cacheName='zp-immutable-assets-v1'
const scope=self.registration.scope
const year=365*24*60*60*1000

function owns(address){
  return address.startsWith(scope)&&assets.has(address.slice(scope.length))
}

function fresh(response){
  return Date.now()-Date.parse(response.headers.get('date'))<year
}

async function activate(){
  try{
    const cache=await caches.open(cacheName)
    const previous=await cache.keys()
    await Promise.all(previous.filter(request=>!owns(request.url)).map(request=>cache.delete(request)))
  }catch{/* CacheStorage can be disabled or evicted. */}
  await self.clients.claim()
}

self.addEventListener('activate',event=>event.waitUntil(activate()))

// Module loaders can remember a rejected import for the page lifetime.
// Retry before returning it to the browser. Images and maps retry in the game.
async function download(request){
  if(!/\.(js|css)$/.test(request.url))return fetch(request)
  for(const delay of [600,1800]){
    let pause=delay
    try{
      const response=await fetch(request)
      if(response.status!==429&&response.status<500)return response
      pause=Math.max(delay,Math.min(10000,Number(response.headers.get('retry-after'))*1000||0))
      void response.body?.cancel().catch(()=>{})
    }catch(error){
      if(error.name!=='TypeError'||request.signal.aborted)throw error
    }
    await new Promise(resolve=>setTimeout(resolve,pause))
    request.signal.throwIfAborted()
  }
  return fetch(request)
}

async function serve(event){
  const {request}=event
  let cache
  try{
    cache=await caches.open(cacheName)
    const stored=await cache.match(request)
    if(stored){
      if(fresh(stored))return stored
      await cache.delete(request)
    }
  }catch{/* Treat unavailable storage like a cold cache. */}

  const response=await download(request)
  const controls=response.headers.get('cache-control')??''
  const type=response.headers.get('content-type')??''
  if(cache&&response.status===200&&!response.redirected&&fresh(response)&&
    !/\b(?:no-store|private)\b/i.test(controls)&&!type.startsWith('text/html')){
    event.waitUntil(cache.put(request,response.clone()).catch(()=>{}))
  }
  return response
}

self.addEventListener('fetch',event=>{
  const {request}=event
  if(request.method!=='GET'||request.mode==='navigate'||request.cache==='no-store'||
    request.headers.has('Range')||request.headers.has('Authorization')||!owns(request.url))return
  event.respondWith(serve(event))
})
