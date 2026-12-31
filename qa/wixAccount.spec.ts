import {deepEqual,equal,ok} from 'node:assert/strict'
import {createServer} from 'node:http'
import {test} from 'node:test'
import {once} from 'node:events'
import {accountPath,createWixAccountHandler} from '../account/wixAccount.mjs'
import {experience,mergeProgress} from '../src/accountProgress.ts'

const alice='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const bob='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'

test('guest progress import keeps discoveries, better times, and the best taxi score',()=>{
  const guest={'zp-album':'["island"]','zp-taxi-best':'30','zp-games':'{"v":1,"best":{"yard-1":{"stars":3,"seconds":30,"pay":50,"plays":4}}}'}
  const cloud={'zp-album':'["bridge"]','zp-taxi-best':'20','zp-games':'{"v":1,"best":{"yard-1":{"stars":1,"seconds":20,"pay":10,"plays":2}}}'}
  const result=mergeProgress(cloud,guest)
  deepEqual(JSON.parse(result['zp-album']!),['bridge','island'])
  equal(result['zp-taxi-best'],'30')
  deepEqual(JSON.parse(result['zp-games']!).best['yard-1'],{stars:3,pay:50,plays:4,seconds:20})
  deepEqual(mergeProgress(result,guest),result)
  equal(experience(result),95)
})

test('Wix sign-in uses existing game preferences and selected photo backups are private and idempotent',async t=>{
  const items=new Map<string,Record<string,unknown>>()
  let uploads=0
  let processed=false
  const fakeFetch:typeof fetch=async(url,init)=>{
    const path=new URL(String(url)).pathname
    const headers=new Headers(init?.headers)
    if(path==='/members/v1/members/my'){
      equal(headers.has('wix-site-id'),false)
      return Response.json({member:{id:headers.get('authorization')}})
    }
    if(path==='/upload'){
      equal(init?.method,'PUT')
      equal(headers.get('content-type'),'image/png')
      uploads++
      return Response.json({file:{id:'private-file-'+uploads,private:true,operationStatus:uploads===1?'READY':'PENDING'}})
    }
    equal(headers.get('authorization'),'server-only')
    equal(headers.get('wix-site-id'),'test-site')
    const body=init?.body?JSON.parse(String(init.body)):undefined
    if(path.endsWith('/items/save')){
      items.set(body.dataItem.id,body.dataItem.data)
      return Response.json({})
    }
    if(path.endsWith('/items/query')){
      const {memberId,kind}=body.query.filter
      return Response.json({dataItems:[...items.values()].filter(data=>data.memberId===memberId&&data.kind===kind).map(data=>({data}))})
    }
    if(path.includes('/items/')){
      const data=items.get(path.split('/').at(-1)!)
      return data?Response.json({dataItem:{data}}):Response.json({}, {status:404})
    }
    if(path.endsWith('/generate-upload-url')){
      equal(body.private,true)
      return Response.json({uploadUrl:'https://uploads.example/upload'})
    }
    if(path.endsWith('/get-file-by-id')){
      return processed?Response.json({file:{private:true,operationStatus:'READY'}}):Response.json({}, {status:404})
    }
    if(path.endsWith('/generate-file-download-url')){
      equal(body.fileId,'private-file-1')
      return Response.json({downloadUrls:[{url:'https://download.example/temporary'}]})
    }
    throw new Error('Unexpected request '+path)
  }
  const fakeClient=()=>({auth:{
    generateOAuthData:()=>({state:'test-state'}),
    getAuthUrl:async()=>({authUrl:'https://wix.example/login'}),
    getMemberTokens:async(code:string)=>({accessToken:{value:code}}),
    setTokens(){},
    logout:async()=>({logoutUrl:'https://wix.example/logout'}),
  }})
  const server=createServer((req,res)=>void handler(req,res))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const address=server.address()
  ok(address&&typeof address==='object')
  const origin='http://127.0.0.1:'+address.port
  const handler=createWixAccountHandler({
    origin,clientId:'test-client',apiKey:'server-only',siteId:'test-site',collectionId:'test-collection',
  },fakeFetch,fakeClient)
  const hit=(path:string,init?:RequestInit)=>fetch(origin+accountPath+path,{...init,redirect:'manual'})
  async function signin(member:string,gameProfile:{nickname:string;car:string}){
    const begin=await hit('/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(gameProfile)})
    equal(begin.status,200)
    const pending=begin.headers.getSetCookie()[0].split(';')[0]
    const callback=await hit('/callback?state=test-state&code='+member,{headers:{cookie:pending}})
    equal(callback.status,303)
    equal(callback.headers.get('location'),'/zp/?account=connected')
    return callback.headers.getSetCookie()[0].split(';')[0]
  }
  deepEqual(await hit('/session').then(res=>res.json()),{member:null})
  equal((await hit('/photos')).status,401)
  equal((await hit('/login',{method:'POST',headers:{origin:'http://other.example'}})).status,403)
  const firstProfile={nickname:'Козак',car:'ЗАЗ-1102 Таврія'}
  const cookie=await signin(alice,firstProfile)
  deepEqual(await hit('/session',{headers:{cookie}}).then(res=>res.json()),{member:alice,profile:firstProfile})
  const headers={origin,cookie,'x-zp-member':alice,'content-type':'image/png'}
  const body=new Uint8Array([137,80,78,71,13,10,26,10,1])
  const path='/photos/current-shot?date=1000'
  const concurrent=await Promise.all([hit(path,{method:'PUT',headers,body}),hit(path,{method:'PUT',headers,body})])
  deepEqual(concurrent.map(res=>res.status),[200,200])
  equal(uploads,1)
  equal((await hit('/photos/current-shot',{headers})).status,200)
  deepEqual(await hit('/photos',{headers}).then(res=>res.json()),{photos:[{id:'current-shot',date:1000}]})
  const pendingPath='/photos/pending-shot?date=2000'
  equal((await hit(pendingPath,{method:'PUT',headers,body})).status,409)
  equal((await hit(pendingPath,{method:'PUT',headers,body})).status,409)
  equal(uploads,2)
  processed=true
  deepEqual(await hit('/photos',{headers}).then(res=>res.json()),{photos:[
    {id:'pending-shot',date:2000},{id:'current-shot',date:1000},
  ]})
  equal(uploads,2)
  const secondCookie=await signin(bob,{nickname:'Інший',car:'ЗАЗ-968М Запорожець'})
  equal((await hit('/photos/current-shot',{headers:{...headers,cookie:secondCookie}})).status,409)
  equal((await hit('/photos/current-shot',{headers:{...headers,cookie:secondCookie,'x-zp-member':bob}})).status,404)
  equal((await hit('/logout',{method:'POST',headers})).status,200)
  equal((await hit('/photos',{headers})).status,401)
})
