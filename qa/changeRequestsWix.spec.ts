import {test} from 'node:test'
import assert from 'node:assert/strict'
import {flush,outbox,payload,requestsDestination,sinkFor,spot,submit} from '../src/changeRequests.ts'
import {wix,wixClient,wixItem} from '../src/wixRequests.ts'

function memory(){
  const data=new Map<string,string>()
  return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}}
}
type Call={url:string,headers:Record<string,string>,body:Record<string,any>}
// Mock Wix: each token answer issues t1, t2...; inserts answer from the queue (0 = network failure), 200 by default.
function wixServer(opts:{tokens?:number[],inserts?:number[],expires?:number}={}){
  const calls:Call[]=[],tokens=[...opts.tokens??[]],inserts=[...opts.inserts??[]]
  let issued=0
  const send=(async(url:string,init:RequestInit)=>{
    calls.push({url,headers:init.headers as Record<string,string>,body:JSON.parse(init.body as string)})
    if(url===wix.token){
      const status=tokens.shift()??200
      if(status===0)throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify(status===200?{access_token:'t'+ ++issued,expires_in:opts.expires??14400}:{message:'no'}),{status})
    }
    assert.equal(url,wix.items)
    const status=inserts.shift()??200
    if(status===0)throw new TypeError('Failed to fetch')
    const auth=(init.headers as Record<string,string>).authorization
    return new Response(JSON.stringify(status===200?{dataItem:{id:'id-'+auth,dataCollectionId:wix.collection}}:{message:'nope'}),{status})
  }) as typeof fetch
  const kinds=()=>calls.map(c=>c.url===wix.token?'token':'insert:'+c.headers.authorization)
  return {calls,send,kinds}
}
const here=spot({x:100.456,z:-200.123,yaw:Math.PI/2,drive:true},'Таврія','вулиця Правди','Правди, 6')
const body=payload('  Додайте зупинку  ','voice',here,'uk-UA',{userAgent:'UA',clientVersion:'v1'})
const sink=()=>sinkFor({kind:'wix'},wixClient())!

test('the request becomes a ZpChangeRequests item with the collection field keys',()=>{
  assert.deepEqual(wixItem(body),{text:'Додайте зупинку',inputMethod:'voice',lang:'uk-UA',x:here.x,z:here.z,lat:here.lat,lng:here.lng,
    heading:90,mode:'car',vehicleModel:'Таврія',placeLabel:'вулиця Правди · Правди, 6',status:'new',userAgent:'UA',clientVersion:'v1'})
  const foot=wixItem(payload('x','text',spot({x:0,z:0,yaw:0,drive:false}),'ru-RU'))
  assert.deepEqual(Object.keys(foot).sort(),['heading','inputMethod','lang','lat','lng','mode','status','text','x','z'],'empty fields are omitted')
})

test('submission fetches an anonymous token, inserts the item and reports its id',async()=>{
  const store=memory(),server=wixServer()
  assert.deepEqual(await submit(sink(),body,store,server.send),{state:'sent',id:'id-t1'})
  assert.deepEqual(server.kinds(),['token','insert:t1'])
  assert.deepEqual(server.calls[0].body,{clientId:wix.clientId,grantType:'anonymous'})
  assert.deepEqual(server.calls[1].body,{dataCollectionId:'ZpChangeRequests',dataItem:{data:wixItem(body)}})
  assert.equal(server.calls[1].headers['content-type'],'application/json')
  assert.deepEqual(outbox(store),[])
})

test('the token is reused until a minute before it expires',async()=>{
  let clock=0
  const client=wixClient(()=>clock),wixSink=sinkFor({kind:'wix'},client)!,server=wixServer({expires:3600})
  await submit(wixSink,body,memory(),server.send)
  clock=3600_000-61_000
  await submit(wixSink,body,memory(),server.send)
  clock=3600_000-59_000
  await submit(wixSink,body,memory(),server.send)
  assert.deepEqual(server.kinds(),['token','insert:t1','insert:t1','token','insert:t2'])
})

test('a 401 renews the token once, a second 401 waits in the outbox',async()=>{
  const once=wixServer({inserts:[401]})
  assert.deepEqual(await submit(sink(),body,memory(),once.send),{state:'sent',id:'id-t2'})
  assert.deepEqual(once.kinds(),['token','insert:t1','token','insert:t2'])
  const store=memory(),twice=wixServer({inserts:[401,401]})
  assert.deepEqual(await submit(sink(),body,store,twice.send),{state:'queued'})
  assert.equal(twice.kinds().length,4,'no third attempt')
  assert.equal(outbox(store).length,1)
})

test('network failures, 5xx and 429 keep the request on this device; other rejections stay in the form',async()=>{
  const store=memory()
  for(const server of [wixServer({tokens:[0]}),wixServer({tokens:[503]}),wixServer({inserts:[0]}),wixServer({inserts:[500]}),wixServer({inserts:[429]})])
    assert.deepEqual(await submit(sink(),body,store,server.send),{state:'queued'})
  assert.equal(outbox(store).length,5)
  const rejected=memory()
  assert.deepEqual(await submit(sink(),body,rejected,wixServer({inserts:[400]}).send),{state:'failed',message:'Сервер не прийняв запит (400)'})
  assert.deepEqual(await submit(sink(),body,rejected,wixServer({inserts:[403]}).send),{state:'failed',message:'Сервер не прийняв запит (403)'})
  assert.deepEqual(outbox(rejected),[])
})

test('queued requests flush to Wix in order with one token',async()=>{
  const store=memory()
  for(const text of ['a','b','c','d'])await submit(sink(),{...body,text},store,wixServer({tokens:[0]}).send)
  // a stored, b rejected for good, c rate limited: c and d wait for the next load or opening of the form.
  const wixSink=sink(),first=wixServer({inserts:[200,400,429]})
  assert.equal(await flush(wixSink,store,first.send),1)
  assert.deepEqual(first.calls.filter(c=>c.url===wix.items).map(c=>c.body.dataItem.data.text),['a','b','c'])
  assert.deepEqual(outbox(store).map(p=>p.text),['c','d'])
  const second=wixServer()
  assert.equal(await flush(wixSink,store,second.send),2)
  assert.deepEqual(second.kinds(),['insert:t1','insert:t1'],'the cached token from the first pass')
  assert.equal(store.data.has('zp-change-outbox'),false)
})

test('a relay override still posts to the relay, and QA modes post nowhere',async()=>{
  const relayCalls:string[]=[]
  const relaySend=(async(url:string)=>{relayCalls.push(url);return new Response('{"ok":true,"id":7}',{status:201})}) as typeof fetch
  const relay=sinkFor(requestsDestination(new URL('https://www.vltansky.com/zp/?requests=https://relay.example'),''))
  assert.deepEqual(await submit(relay,body,memory(),relaySend),{state:'sent',id:7})
  assert.deepEqual(relayCalls,['https://relay.example/api/change-requests'])
  const store=memory(),server=wixServer()
  const qa=sinkFor(requestsDestination(new URL('https://www.vltansky.com/zp/?qa'),''))
  assert.deepEqual(await submit(qa,body,store,server.send),{state:'queued'})
  assert.equal(await flush(qa,store,server.send),0)
  assert.equal(server.calls.length,0)
})

test('a voice note becomes the audio fields of the item; audio alone has empty text',async()=>{
  const audio={dataUrl:'data:audio/mp4;base64,AAAAGGZ0eXBtcDQy',mime:'audio/mp4',durationSec:12.3,sizeBytes:12}
  const item=wixItem(payload('','voice',here,'uk-UA',{audio}))
  assert.deepEqual({text:item.text,audioDataUrl:item.audioDataUrl,audioMime:item.audioMime,audioDurationSec:item.audioDurationSec,audioSizeBytes:item.audioSizeBytes},
    {text:'',audioDataUrl:audio.dataUrl,audioMime:'audio/mp4',audioDurationSec:12.3,audioSizeBytes:12})
  assert.equal(Object.keys(wixItem(body)).some(k=>k.startsWith('audio')),false,'no audio fields without a recording')
  const server=wixServer()
  await submit(sink(),payload('Лавка','mixed',here,'uk-UA',{audio}),memory(),server.send)
  assert.equal(server.calls[1].body.dataItem.data.audioDataUrl,audio.dataUrl)
})

test('the 500 KB document limit reads as a too-large request, not a generic rejection',async()=>{
  const send=(async(url:string)=>url===wix.token?new Response(JSON.stringify({access_token:'t',expires_in:3600})):
    new Response(JSON.stringify({message:'WDE0009: Document is too large.'}),{status:400})) as typeof fetch
  const store=memory()
  assert.deepEqual(await submit(sink(),body,store,send),{state:'failed',message:'Запит завеликий. Скоротіть голосове повідомлення'})
  assert.deepEqual(outbox(store),[])
})
