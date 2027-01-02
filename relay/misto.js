// One Wix release supplies both sites. Keep the Vite asset base and the original
// site intact, but give the game its own first-party origin, cookies and root.
const home='https://mistoua.com'
const wix='https://www.vltansky.com'
const gamePages=new Set(['/zp','/zp/','/zp/index.html','/index.html'])
const aliases=new Set(['www.mistoua.com','play.zp.ua'])
const auth=/^\/api\/auth\/(login|verify-email|callback|logout)$/
const cookie=/^(wixSession|wixEmailVerification|oAuthState|__Host-zp-invite)=/

// Wix owns the registered callback and code exchange. Its middleware removes
// this marker before sending the result to the browser holding the PKCE cookie.
function loginTarget(href){
  const url=new URL(href,wix)
  if(url.origin===wix&&url.pathname==='/_api/oauth2/authorize'&&url.searchParams.get('redirectUri')===wix+'/api/auth/callback'){
    const state=url.searchParams.get('state')
    if(!/^[\w-]{43}$/.test(state??''))throw new Error('Unexpected Wix login state')
    url.searchParams.set('state','mistoua.'+state)
  }
  return url.href
}

function redirectTarget(href,upstream){
  const url=new URL(href,upstream)
  if(url.origin!==wix)return url.href
  if(url.pathname.startsWith('/_api/'))return loginTarget(url.href)
  if(gamePages.has(url.pathname))url.pathname='/'
  return home+url.pathname+url.search+url.hash
}

// Wix limits requests per sender, and every MistoUA player reaches it from here.
// Files named by their content never change, so each one is asked for once per
// Cloudflare site and browsers stop asking whether it is still current.
const hashed=/^\/zp\/assets\/[^?]+-[\w-]{8}\.(?!html)\w+$/
const forever='public, max-age=31536000, immutable'

export async function serve(request,send=fetch,{cache,later}={}){
  const url=new URL(request.url),path=url.pathname,method=request.method
  const read=method==='GET'||method==='HEAD'
  if(url.hostname!=='mistoua.com'&&!aliases.has(url.hostname))return new Response(null,{status:404})
  if(url.origin!==home||gamePages.has(path)){
    if(!read)return new Response(null,{status:405})
    return Response.redirect(home+(gamePages.has(path)?'/':path)+url.search,308)
  }

  const api=auth.test(path)||path.startsWith('/api/zp/account/')
  if(!api&&path!=='/'&&!path.startsWith('/zp/'))return new Response('Not found',{status:404})
  if(!read&&!api)return new Response(null,{status:405})
  // Never turn a cross-site mutation into a trusted same-origin Wix write.
  if(!read&&request.headers.get('Origin')!==home)return new Response(null,{status:403})
  // The Wix logout flow returns to its own domain and cannot clear this host's
  // cookies. End only this browser session and keep the original site independent.
  if(path==='/api/auth/logout'){
    if(method!=='POST')return new Response(null,{status:405})
    const deleted=url.searchParams.get('returnToUrl')==='/zp/?account=deleted'
    const result=new Headers({Location:home+(deleted?'/?account=deleted':'/'),'Cache-Control':'no-store'})
    for(const [name,scope] of [['wixSession','/'],['oAuthState','/'],['wixEmailVerification','/api/auth']]){
      result.append('Set-Cookie',name+'=; Secure; Path='+scope+'; Max-Age=0')
    }
    return new Response(null,{status:303,headers:result})
  }
  const fixed=read&&hashed.test(path)
  const key=home+path
  if(fixed&&method==='GET'&&cache){
    // The cache itself answers ranges and If-None-Match from these headers.
    const asked=new Headers()
    for(const name of ['Range','If-None-Match']){
      const value=request.headers.get(name)
      if(value)asked.set(name,value)
    }
    const kept=await cache.match(new Request(key,{headers:asked})).catch(()=>undefined)
    if(kept)return kept
  }
  const upstream=new URL(wix)
  upstream.pathname=path==='/'?'/zp/index.html':path
  upstream.search=url.search
  const headers=new Headers()
  for(const name of ['Accept','User-Agent','Accept-Language','Content-Type','Range','If-None-Match','If-Modified-Since','X-ZP-Member','X-ZP-Google']){
    const value=request.headers.get(name)
    if(value)headers.set(name,value)
  }
  if(api){
    const cookies=(request.headers.get('Cookie')??'').split(/;\s*/).filter(part=>cookie.test(part))
    if(cookies.length)headers.set('Cookie',cookies.join('; '))
    if(!read){
      headers.set('Origin',wix)
      if(path==='/api/zp/account/handoff')headers.set('X-ZP-Misto','1')
      headers.set('Referer',wix+'/zp/')
    }
  }
  const response=await send(upstream.href,{method,headers,body:request.body,redirect:'manual'})
  const result=new Headers(response.headers)
  result.delete('Set-Cookie')
  if(api){
    result.set('Cache-Control','private, no-store')
    result.set('Referrer-Policy','no-referrer')
    for(const value of response.headers.getSetCookie?.()??response.headers.getAll('Set-Cookie')){
      if(cookie.test(value))result.append('Set-Cookie',value)
    }
  }
  // A refusal or a check page must never be kept under a file's name.
  const genuine=response.status===304||response.status===206||
    response.status===200&&!response.headers.get('content-type')?.includes('text/html')
  if(fixed&&genuine){
    result.set('Cache-Control',forever)
    if(cache&&method==='GET'&&response.status===200){
      const reply=new Response(response.body,{status:200,headers:result})
      later?.(cache.put(key,reply.clone()).catch(()=>{}))
      return reply
    }
  }
  const location=result.get('Location')
  if(location)result.set('Location',redirectTarget(location,upstream))
  let body=response.body
  if(read&&method==='GET'&&response.status===200&&path==='/zp/manifest.webmanifest'){
    const manifest=await response.json()
    body=JSON.stringify({...manifest,id:'/',start_url:'/',scope:'/'})
  }else if(auth.test(path)&&response.headers.get('content-type')?.includes('application/json')&&response.status===200){
    const data=await response.json()
    if(data.redirectUrl)data.redirectUrl=redirectTarget(data.redirectUrl,upstream)
    body=JSON.stringify(data)
  }
  if(typeof body==='string'){
    for(const name of ['content-length','content-encoding','etag'])result.delete(name)
  }
  return new Response(body,{status:response.status,headers:result})
}

export default {fetch:(request,_env,ctx)=>serve(request,fetch,{cache:caches.default,later:work=>ctx.waitUntil(work)})}
