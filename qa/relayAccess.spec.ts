import {test} from 'node:test'
import assert from 'node:assert/strict'
import worker from '../relay/public.js'
import {closeReason} from '../src/cityWire.ts'

const origin='https://www.vltansky.com'
function request(path:string,country:string|null,upgrade=false){
  const headers={Origin:origin,'CF-IPCountry':country==='RU'?'UA':'RU','Accept-Language':'ru','X-Forwarded-For':'192.0.2.1',
    ...upgrade&&{Upgrade:'websocket'}}
  return Object.assign(new Request('https://relay'+path,{headers}),{cf:{country}})
}
function setup(){
  const points:unknown[]=[]
  let visits=0
  const env={ORIGINS:origin,ZP_EVENTS:{writeDataPoint:(p:unknown)=>points.push(p)},
    CITY:{idFromName:(name:string)=>name,get:()=>({fetch:()=>{visits++;return new Response('room')}})}}
  return {env,points,visits:()=>visits}
}

test('the RU edge decision blocks every public route before city, owner and telemetry handlers',async()=>{
  const {env,visits}=setup()
  for(const path of ['/','/cities','/spawn?city=2','/chat-history','/mod/online','/t']){
    const response=await worker.fetch(request(path,'RU'),env)
    assert.equal(response.status,403,path)
    assert.equal(response.headers.get('cache-control'),'no-store')
  }
  assert.equal(visits(),0)
})

test('RU sockets cannot resume or join and stop reconnecting without a city or a player ban',async()=>{
  const {env,visits,points}=setup()
  const closed:unknown[]=[]
  const original=globalThis.Response
  const socket={accept(){},close(code:number,reason:string){closed.push(closeReason(code,reason))}}
  Object.assign(globalThis,{WebSocketPair:class{0={};1=socket},Response:class{}})
  try{
    await worker.fetch(request('/?resume=2-secret&city=2','RU',true),env)
  }finally{globalThis.Response=original;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  assert.equal(visits(),0)
  assert.deepEqual(closed,['banned'])
  assert.deepEqual(points,[{indexes:['zp_relay_access'],blobs:['socket','denied_ru']}])
})

test('the edge country alone controls entry, including when metadata is unavailable',async()=>{
  const {env,visits}=setup()
  for(const country of ['UA','PL','XX',null,undefined]){
    const req=request('/',country??null,true)
    if(country===undefined)Reflect.deleteProperty(req,'cf')
    assert.equal(await (await worker.fetch(req,env)).text(),'room')
  }
  assert.equal(visits(),5)
})

test('access counters cannot change the decision',async()=>{
  const {env}=setup()
  env.ZP_EVENTS.writeDataPoint=()=>{throw Error('offline')}
  assert.equal((await worker.fetch(request('/spawn','RU'),env)).status,403)
  assert.equal(await (await worker.fetch(request('/','UA',true),env)).text(),'room')
})

test('bulk crawlers cannot use the game endpoints and robots cannot index the relay',async()=>{
  const {env,visits}=setup()
  for(const path of ['/','/cities','/spawn','/t']){
    const req=request(path,'UA',path==='/')
    req.headers.set('User-Agent','Mozilla/5.0 (compatible; GPTBot/1.0)')
    assert.equal((await worker.fetch(req,env)).status,403)
  }
  assert.match(await (await worker.fetch(request('/robots.txt','UA'),env)).text(),/Disallow: \//)
  assert.equal(visits(),0)
})

test('excessive listing and spawn requests are stopped before the city',async()=>{
  const {env,visits}=setup()
  const limited={...env,ZP_READ_RATE:{limit:async()=>({success:false})}}
  for(const path of ['/cities','/spawn'])assert.equal((await worker.fetch(request(path,'UA'),limited)).status,429)
  assert.equal(visits(),0)
})
