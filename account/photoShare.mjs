const root='/api/zp/account/shared/'
const missing=()=>new Response(null,{status:404})
const key=(owner,id)=>owner+'-share-'+id

// The owner index is authoritative. A stale token can never become valid again after revocation.
export async function manageShare(store,owner,id,method,view){
  const index=key(owner,id)
  if(method==='POST'){
    const token=crypto.randomUUID()
    await store.insertIfAbsent(index,{kind:'publication',memberId:owner,photoId:id,profile:{token,view}})
  }
  const record=await store.get(index)
  if(record?.kind!=='publication'||record.memberId!==owner)return Response.json({path:null},{headers:{'Cache-Control':'no-store'}})
  const {token}=record.profile
  if(method==='DELETE'){
    await store.remove(index)
    await store.remove('shared-'+token)
    return Response.json({path:null})
  }
  if(method==='POST')await store.insertIfAbsent('shared-'+token,{kind:'share',memberId:owner,photoId:id})
  return Response.json({path:root+token},{headers:{'Cache-Control':'no-store'}})
}

export async function publicShare(store,media,origin,route,transfer=false){
  const match=/^\/shared\/([a-f0-9-]{36})(\/image\.png)?$/.exec(route)
  if(!match)return missing()
  const [,token,image]=match
  const link=await store.get('shared-'+token)
  if(link?.kind!=='share')return missing()
  const {memberId:owner,photoId:id}=link
  const record=await store.get(key(owner,id))
  if(record?.kind!=='publication'||record.profile?.token!==token)return missing()
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; img-src 'self'; script-src 'unsafe-inline'; frame-ancestors 'none'"}
  if(image){
    const photo=await store.get(owner+'-photo-'+id)
    if(photo?.kind!=='photo'||photo.memberId!==owner||!photo.fileId)return missing()
    const response=await fetch(await media.downloadPrivate(photo.fileId))
    if(!response.ok)return missing()
    return new Response(response.body,{headers:{...headers,'Content-Type':'image/png'}})
  }
  const url=origin+root+token
  const destination=new URL('/zp/'+record.profile.view,origin)
  destination.searchParams.set('via',transfer?'transfer':'published')
  const target=destination.pathname+destination.search+destination.hash
  return new Response(`<!doctype html><html lang="uk"><meta charset="utf-8">
<title>Запоріжжя · Zaporizhzhia</title>
<meta property="og:type" content="website">
<meta property="og:title" content="Запоріжжя · Zaporizhzhia">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}/image.png">
<meta name="twitter:card" content="summary_large_image">
<a href="${target}"><img width="100%" src="${url}/image.png" alt="Запоріжжя">Відкрити гру · Open game</a>
<script>location.replace("${target}")</script></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
}
