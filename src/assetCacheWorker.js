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
  let pauses=[600,1800]
  for(let n=0;;n++){
    let pause=pauses[n]
    try{
      const response=await fetch(request)
      // The host's firewall accepts a refused file again within half a minute (src/retry.ts).
      if(response.status===429||response.headers.has('cf-mitigated'))pauses=[600,1800,4500,8000,8000]
      else if(response.status<500)return response
      if(n>=pauses.length)return response
      pause=Math.max(pauses[n],Math.min(10000,Number(response.headers.get('retry-after'))*1000||0))
      void response.body?.cancel().catch(()=>{})
    }catch(error){
      if(error.name!=='TypeError'||request.signal.aborted||n>=pauses.length)throw error
    }
    await new Promise(resolve=>setTimeout(resolve,pause))
    request.signal.throwIfAborted()
  }
}

function reusable(response){
  const controls=response.headers.get('cache-control')??''
  const type=response.headers.get('content-type')??''
  return response.status===200&&!response.redirected&&fresh(response)&&
    !/\b(?:no-store|private)\b/i.test(controls)&&!/^text\/html/i.test(type)
}

async function serve(event){
  const {request}=event
  let cache,response
  try{
    cache=await caches.open(cacheName)
    const stored=await cache.match(request)
    if(stored){
      if(fresh(stored))return stored
      await cache.delete(request)
    }else if(request.cache==='default'){
      // Entry scripts, CSS and posters can load before the first worker takes
      // control. Reuse only this release's exact hashes without a network probe.
      const local=await fetch(request,{mode:'same-origin',cache:'only-if-cached'})
      if(reusable(local))response=local
    }
  }catch{/* Treat unavailable storage like a cold cache. */}

  response??=await download(request)
  if(cache&&reusable(response)){
    event.waitUntil(cache.put(request,response.clone()).catch(()=>{}))
  }
  return response
}

// Keep navigations network-first. Never cache the HTML across game releases.
// The host sends the short address through two redirects, so ask for the file.
async function launch(request){
  const url=new URL(request.url)
  const address=scope+'index.html'+url.search
  let busy=false
  // A busy host's own error page has no way back, so ask again, then offer one.
  for(const delay of [600,1800,0]){
    let response
    // Ask the network past a page the browser kept from an earlier visit.
    try{response=await fetch(address,{cache:'reload',redirect:'manual'})}
    catch{busy=false;break}
    if(response.status!==429&&response.status<500)return response
    busy=true
    const asked=Number(response.headers.get('retry-after'))*1000||0
    void response.body?.cancel().catch(()=>{})
    if(!delay||asked>10000)break
    await new Promise(resolve=>setTimeout(resolve,Math.max(delay,asked)))
  }
  const en=self.navigator.language.startsWith('en')
  const title=busy?en?'Couldn’t open the city':'Не вдалося відкрити місто':
    en?'Can’t connect to the city':'Не вдалося з’єднатися з містом'
  const hint=busy?en?'Wait a minute and try again.':'Зачекайте хвилину й спробуйте ще раз.':
    en?'Check your internet connection and try again.':'Перевірте підключення до інтернету й спробуйте ще раз.'
  return new Response(`<!doctype html><html lang="${en?'en':'uk'}"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Misto UA</title><style>
    body{background:#11191e;color:white;font:1rem/1.5 system-ui;display:grid;place-items:center;min-height:100vh;margin:0}
    main{padding:24px;max-width:24rem}h1{font-size:1.5rem}
    button{font:inherit;font-weight:bold;padding:14px 24px;border:0;border-radius:12px;background:#ffc14d;color:#11191e}
    </style><main>Misto UA<h1>${title}</h1><p>${hint}</p>
    <button onclick="location.reload()">${en?'Retry':'Спробувати ще'}</button></main></html>`,
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
}

self.addEventListener('fetch',event=>{
  const {request}=event
  if(request.mode==='navigate'){
    const path=request.url.split(/[?#]/)[0]
    if(request.method==='GET'&&(path===scope||path===scope+'index.html'))event.respondWith(launch(request))
    return
  }
  if(request.method!=='GET'||request.cache==='no-store'||
    request.headers.has('Range')||request.headers.has('Authorization')||!owns(request.url))return
  event.respondWith(serve(event))
})
