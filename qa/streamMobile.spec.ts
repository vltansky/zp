import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync,gzipSync} from 'node:zlib'
import {setTimeout as wait} from 'node:timers/promises'
import {cityPayload} from './sharedPayload.ts'
import {openingCity} from '../openingCity.mjs'
import {openingPacks} from '../src/openingPacks.ts'
import {prepareSurvey,takeSurvey} from '../src/streamSurvey.ts'
import {cachedMap,cachedFetch,dropCached,preloadCar} from '../src/streamCache.ts'

const url=(name:string,bytes:Uint8Array)=>'/zp/assets/'+name+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.bin'
test('both devices cache only immutable maps, replace old versions, reject corrupt bytes and tolerate storage denial',async t=>{
  const slots=new Map<string,Response>()
  const cache={
    match:async(key:string)=>slots.get(key)?.clone(),
    put:async(key:string,value:Response)=>slots.set(key,value),
    delete:async(key:string)=>slots.delete(key)
  }
  const original=Object.getOwnPropertyDescriptor(globalThis,'caches')
  Object.defineProperty(globalThis,'caches',{configurable:true,value:{open:async()=>cache}})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'caches',original);else Reflect.deleteProperty(globalThis,'caches')})
  let downloads=0
  const load=(name:string,v:number)=>{
    const data=new Uint8Array(gzipSync(String(v)))
    return cachedMap(url(name,data),async()=>{downloads++;return data})
  }
  const first=await load('city',0)
  structuredClone(first,{transfer:[first.buffer]})
  async function stored(key:string,v:number){
    for(let i=0;i<100;i++){
      if(slots.get(key)?.headers.get('x-map-url')===url(key.split('/').at(-1)!,gzipSync(String(v))))return
      await wait(5)
    }
    assert.fail('cache write missing')
  }
  const key='/zp/map-cache/city'
  await stored(key,0)
  assert.equal(gunzipSync(await load('city',0)).toString(),'0')
  assert.equal(downloads,1)
  slots.set(key,new Response('corrupt',{headers:slots.get(key)!.headers}))
  await load('city',0)
  assert.equal(downloads,2)
  await stored(key,0)
  for(let i=1;i<4;i++){
    await load('city',i)
    await stored(key,i)
  }
  assert.equal(slots.size,1)
  await load('unrelated',0)
  await cachedMap('/zp/assets/city.bin',async()=>{downloads++;return new Uint8Array()})
  assert.equal(downloads,7)
  assert.equal(slots.size,1)
  const car='/zp/assets/tavria.mobile.glb-DNsFv_qs.bin'
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response('car'))
  preloadCar(car)
  assert.equal(await (await cachedFetch(car)).text(),'car')
  assert.equal(fetch.mock.callCount(),1)
  await dropCached(car)
  assert.equal(slots.size,1)
  assert.equal(await (await cachedFetch(car)).text(),'car')
  assert.equal(fetch.mock.callCount(),2)
  await dropCached(car)
  const desktop='/zp/assets/tavria.glb-CxZWH_lc.bin'
  preloadCar(desktop)
  assert.equal(await (await cachedFetch(desktop)).text(),'car')
  const slot='/zp/model-cache/tavria'
  for(let i=0;i<100&&!slots.has(slot);i++)await wait(5)
  assert.equal(slots.get(slot)?.headers.get('x-map-url'),desktop)
  preloadCar(desktop)
  assert.equal(await (await cachedFetch(desktop)).text(),'car')
  assert.equal(fetch.mock.callCount(),3,'desktop preload reads the saved model')
  assert.equal(await (await cachedFetch(car)).text(),'car')
  assert.equal(fetch.mock.callCount(),4,'the mobile variant requires its own bytes')
  await dropCached(car)
  const region='region--1_2'
  await load(region,1)
  await stored('/zp/map-cache/'+region,1)
  await load(region,1)
  assert.equal(downloads,8,'negative district coordinates share a versioned slot')
  for(const variant of ['', '.mobile','-winter','-winter.mobile']){
    const people='/zp/assets/people'+variant+'.glb-abcdefgh.bin'
    const before=fetch.mock.callCount()
    await (await cachedFetch(people)).arrayBuffer()
    const key='/zp/model-cache/people'
    for(let i=0;i<100&&slots.get(key)?.headers.get('x-map-url')!==people;i++)await wait(5)
    assert.equal(slots.get(key)?.headers.get('x-map-url'),people)
    await (await cachedFetch(people)).arrayBuffer()
    assert.equal(fetch.mock.callCount(),before+1,'reuse the matching pedestrian mesh')
  }
  t.mock.method(cache,'match',async()=>{throw Error('storage disabled')})
  assert.equal(gunzipSync(await load('city',3)).toString(),'3')
  assert.equal(downloads,9)
})

test('linked survey decoded once across worker transfer, ordinary startup can still decode inline data',async t=>{
  const shape={green2016:'image',places:[{id:'home',p:[1,2]}]}
  const bytes=new Uint8Array(gzipSync(JSON.stringify(shape)))
  const count=t.mock.method(Response.prototype,'json')
  prepareSurvey(bytes)
  const promise=takeSurvey(bytes)
  const copy=structuredClone(bytes,{transfer:[bytes.buffer]})
  assert.deepEqual(await promise,shape)
  assert.equal(count.mock.callCount(),1)
  assert.deepEqual(await takeSurvey(copy),shape)
})

test('mobile predicts two strips in reverse without publishing bounds early, retries failed prediction on demand',async t=>{
  const strips=new Map<string,Buffer>()
  const bytes=openingCity(Buffer.from(cityPayload(),'base64'),(name:string,data:Buffer)=>{
    const key=url(name,data)
    strips.set(key,data)
    return key
  })
  const city=JSON.parse(gunzipSync(bytes).toString())
  const loads:string[]=[]
  t.mock.method(globalThis,'fetch',async(key:string)=>{
    loads.push(key)
    return loads.length===1?new Response('',{status:503}):new Response(strips.get(key))
  })
  const [l,top,r,b]=city.bounds
  const p={x:l+130,z:b-130,speed:-15,yaw:Math.PI/4}
  const packs=openingPacks(city,true)
  t.after(packs.stop)
  for(let i=0;i<50;i++)assert.equal(packs.update(p),undefined)
  await wait(10)
  assert.deepEqual(loads,[city.packs.urls[0],city.packs.urls[3]])
  assert.deepEqual(city.bounds,[l,top,r,b])
  p.x=l+75
  p.z=b-80
  for(const i of [0,3]){
    let next
    for(let j=0;j<500&&!next;j++){
      next=packs.update(p)
      if(!next)await wait(5)
    }
    assert.ok(next)
    assert.equal(next.city.bounds[i],city.packs.bounds[i])
  }
  assert.deepEqual(loads,[city.packs.urls[0],city.packs.urls[3],city.packs.urls[0]])
})
