import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serve} from '../relay/misto.js'
import {gameUrl} from '../src/gameUrl.ts'

const home='https://mistoua.com'
const wix='https://www.vltansky.com'
const noFetch=()=>assert.fail('Unexpected upstream request')

test('MistoUA is the shared address and aliases preserve queries and deep links',async()=>{
  assert.equal(gameUrl,home+'/')
  for(const host of ['play.zp.ua','www.mistoua.com','mistoua.com']){
    for(const path of ['/zp','/zp/','/zp/index.html','/zp/changelog/','//evil.test']){
      const response=await serve(new Request('http://'+host+path+'?city=3&ref=x'),noFetch)
      assert.equal(response.status,308)
      assert.equal(response.headers.get('location'),home+(['/zp','/zp/','/zp/index.html'].includes(path)?'/':path)+'?city=3&ref=x')
    }
  }
})

test('the root uses the existing release without sharing private cookies',async()=>{
  for(const path of ['/','/zp/assets/example.js','/zp/manifest.webmanifest']){
    const reply=await serve(new Request(home+path,{headers:{cookie:'wixSession=example'}}),async(url:string,init:RequestInit)=>{
      assert.equal(url,wix+(path==='/'?'/zp/index.html':path))
      assert.equal(new Headers(init.headers).has('cookie'),false)
      return Response.json({scope:'/zp/'},{headers:{'Set-Cookie':'wixSession=guest'}})
    })
    assert.equal(reply.headers.has('Set-Cookie'),false)
    if(path.endsWith('webmanifest'))assert.equal((await reply.json()).start_url,'/')
  }
  assert.equal((await serve(new Request(home+'/api/private'),noFetch)).status,404)
})

test('only same-origin account writes pass through with the member guard',async()=>{
  const url=home+'/api/zp/account/save'
  for(const origin of ['https://elsewhere.test','null',wix]){
    assert.equal((await serve(new Request(url,{method:'POST',headers:{origin}}),noFetch)).status,403)
  }
  await serve(new Request(url,{method:'POST',headers:{origin:home,'x-zp-member':'id',cookie:'other=1; wixSession=abc'}}),
    async(_:string,init:RequestInit)=>{
      const headers=new Headers(init.headers)
      assert.equal(headers.get('origin'),wix)
      assert.equal(headers.get('cookie'),'wixSession=abc')
      assert.equal(headers.get('x-zp-member'),'id')
      return Response.json({})
    })
})

test('both login paths mark only the Wix callback, and logout clears local credentials',async()=>{
  const state='a'.repeat(43)
  const target=wix+'/_api/oauth2/authorize?'+new URLSearchParams({state,redirectUri:wix+'/api/auth/callback'})
  for(const social of [true,false]){
    const reply=await serve(new Request(home+'/api/auth/login'),()=>social?Response.redirect(target):Response.json({redirectUrl:target}))
    const url=new URL(social?reply.headers.get('location')!:(await reply.json()).redirectUrl)
    assert.equal(url.searchParams.get('state'),'mistoua.'+state)
    assert.equal(url.searchParams.get('redirectUri'),wix+'/api/auth/callback')
  }
  const logout=await serve(new Request(home+'/api/auth/logout?returnToUrl=https://other.test',{method:'POST',headers:{origin:home}}),noFetch)
  assert.equal(logout.headers.get('location'),home+'/')
  assert.match(logout.headers.getSetCookie()[0],/^wixSession=.*Max-Age=0/)
})

test('only the trusted proxy marks one-time transfers and preserves the HttpOnly session',async()=>{
  const url=home+'/api/zp/account/handoff'
  assert.equal((await serve(new Request(url,{method:'POST',headers:{origin:wix}}),noFetch)).status,403)
  const r=await serve(new Request(url,{method:'POST',headers:{origin:home,'x-zp-misto':'0'}}),async(_:string,init:RequestInit)=>{
    assert.equal(new Headers(init.headers).get('x-zp-misto'),'1')
    return Response.json({},{headers:{'set-cookie':'wixSession=temporary; Secure; HttpOnly; Path=/'}})
  })
  assert.match(r.headers.get('set-cookie')!,/HttpOnly/)
})

test('files named by their content reach Wix once, refusals are never kept',async()=>{
  const store=new Map<string,Response>(),work:Promise<unknown>[]=[]
  const options={
    cache:{match:async(r:Request)=>store.get(r.url)?.clone(),put:async(url:string,r:Response)=>{store.set(url,r)}},
    later:(task:Promise<unknown>)=>{work.push(task)}
  }
  const file=home+'/zp/assets/main-DuFhWIXN.js'
  const ask=(url:string,reply:()=>Response,headers={})=>serve(new Request(url,{headers}),async()=>reply(),options)
  const refused=await ask(file,()=>new Response('busy',{status:429}))
  assert.equal(refused.status,429)
  assert.equal(refused.headers.get('cache-control'),null)
  await ask(file,()=>new Response('check',{headers:{'content-type':'text/html'}}))
  assert.equal(store.size,0)

  // A browser that already has the file is told to stop asking.
  const same=await ask(file,()=>new Response(null,{status:304}),{'if-none-match':'"a"'})
  assert.match(same.headers.get('cache-control')!,/immutable/)
  assert.equal(store.size,0)

  const first=await ask(file,()=>new Response('code',{headers:{'content-type':'text/javascript','cache-control':'public,max-age=0','set-cookie':'a=1'}}))
  assert.equal(await first.text(),'code')
  await Promise.all(work)
  const second=await ask(file+'?x=1',()=>assert.fail('Asked Wix twice'))
  assert.equal(await second.text(),'code')
  assert.match(second.headers.get('cache-control')!,/immutable/)
  assert.equal(second.headers.has('set-cookie'),false)

  // Files that keep their name between releases still come from Wix.
  for(const path of ['/','/zp/asset-cache.js','/zp/release-assets.json']){
    const reply=await ask(home+path,()=>new Response('new',{headers:{'cache-control':'public,max-age=0'}}))
    assert.equal(reply.headers.get('cache-control'),'public,max-age=0')
  }
  assert.equal(store.size,1)
})

test('a member stays signed in after the browser closes, guests and transfers do not',async()=>{
  const now=Math.floor(Date.now()/1000)
  const session=(role:string,value='r',expiresAt=now+3600)=>'wixSession='+encodeURIComponent(JSON.stringify({clientId:'x',tokens:{accessToken:{value:'a',expiresAt},refreshToken:{role,value}}}))
  const ask=async(path:string,sent:string,given:string[]=[],status=200)=>(await serve(new Request(home+path,{headers:{cookie:sent}}),async()=>{
    const headers=new Headers()
    for(const line of given)headers.append('Set-Cookie',line)
    return new Response('{}',{status,headers})
  })).headers.getSetCookie()
  const check='/api/zp/account/session',member=session('member'),end='; Max-Age=15552000'
  assert.deepEqual(await ask('/api/auth/callback','',[member+'; Path=/; Secure']),[member+'; Path=/; Secure'+end])
  // A login from before this is kept too, and each visit starts the term anew.
  assert.deepEqual(await ask(check,member),[member+'; Path=/; Secure'+end])
  // A renewed or removed login from Wix always wins over the one the browser sent.
  const next=session('member','s')
  assert.deepEqual(await ask(check,member,[next+'; Path=/; Secure']),[next+'; Path=/; Secure'+end])
  assert.deepEqual(await ask(check,member,['wixSession=deleted; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT']),['wixSession=deleted; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'])
  assert.deepEqual(await ask('/api/auth/callback','',[session('visitor')+'; Path=/']),[session('visitor')+'; Path=/'])
  assert.deepEqual(await ask('/api/zp/account/handoff','',[session('member','')+'; HttpOnly; Max-Age=9000']),[session('member','')+'; HttpOnly; Max-Age=9000'])
  for(const sent of [session('visitor'),session('member',''),session('member','r',now+60),'wixSession=%','other=1'])assert.deepEqual(await ask(check,sent),[])
  assert.deepEqual(await ask(check,member,[],503),[])
  assert.deepEqual(await ask('/api/zp/account/photos',member),[])
})
