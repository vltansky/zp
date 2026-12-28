import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {setTimeout as wait} from 'node:timers/promises'
import {cityPayload} from './sharedPayload.ts'
import {packedWorld} from './packedWorld.ts'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {openingPacks} from '../src/openingPacks.ts'

const survey=Buffer.from(cityPayload(),'base64')
const strips=new Map<string,Buffer>()
const bytes=openingCity(survey,(name:string,data:Buffer)=>{
  const url='/zp/assets/'+name+'.bin'
  strips.set(url,data)
  return url
})
const whole=openingCity(survey)
const decode=(data:Buffer)=>JSON.parse(gunzipSync(data).toString())

test('the first pack keeps the lane and collision surface with less than half the old bytes',()=>{
  assert.equal(strips.size,4)
  assert.ok(bytes.length<whole.length/2)
  const small=new World(decode(bytes)),full=new World(decode(whole))
  function start(w:World){
    const player=new Player(w)
    player.place(w.city.places[0])
    assert.ok(player.toggle('opening'))
    return [player.x,player.y,player.z,player.yaw]
  }
  assert.deepEqual(start(small),start(full))
  const [l,t,r,b]=small.city.bounds
  for(let x=l+5;x<r-2;x+=13)for(let z=t+5;z<b-2;z+=13){
    assert.equal(small.height(x,z),full.height(x,z))
    assert.equal(small.wall(x,z,.93),full.wall(x,z,.93),x+','+z)
    assert.equal(small.wet(x,z),full.wet(x,z))
  }
})

test('forward, reverse and both turns add each strip once and restore the complete district',async t=>{
  const city=decode(bytes),[x,z]=city.places[0].p
  const p={x,z,yaw:0,speed:0}
  const loads:string[]=[]
  t.mock.method(globalThis,'fetch',async (url:string)=>{
    loads.push(url)
    return new Response(strips.get(url))
  })
  const packs=openingPacks(city)
  t.after(packs.stop)
  for(let i=0;i<120;i++)assert.equal(packs.update(p),undefined)
  assert.deepEqual(loads,[])
  const full=new World(decode(whole))
  let current=new World(city)
  const [l,t0,r,b]=city.bounds
  const expected=[...city.bounds]
  for(const [i,px,pz,yaw,speed] of [[2,r-100,z,Math.PI/2,16],[3,x,b-100,0,-16],[0,l+100,z,-Math.PI/2,16],[1,x,t0+100,0,16]]){
    Object.assign(p,{x:px,z:pz,yaw,speed})
    for(let frame=0;frame<60;frame++)assert.equal(packs.update(p),undefined)
    assert.equal(loads.at(-1),city.packs.urls[i])
    assert.deepEqual(current.city.bounds,expected)
    const outside=(d:number)=>i%2?[x+d,city.bounds[i]] as const:[city.bounds[i],z+d] as const
    let hasOpenGround=false
    for(let d=-180;d<=180;d+=5){
      const [u,v]=outside(d)
      assert.ok(current.wall(u,v,.93))
      if(!full.wall(u,v,.93))hasOpenGround=true
    }
    assert.ok(hasOpenGround)
    let next:World|undefined
    for(let n=0;n<500&&!next;n++){
      await wait(5)
      next=packs.update(p)
    }
    assert.ok(next)
    expected[i]=full.city.bounds[i]
    assert.deepEqual(next.city.bounds,expected)
    // Compare a strip on both sides of each old boundary against the
    // unpartitioned district, including solids, wet ground and empty lanes.
    for(let a=-180;a<=180;a+=5)for(let d=-20;d<=20;d+=5){
      const u=i%2?x+a:city.bounds[i]+d,v=i%2?city.bounds[i]+d:z+a
      assert.equal(next.wall(u,v,.93),full.wall(u,v,.93),u+','+v)
      assert.equal(next.wet(u,v),full.wet(u,v))
      assert.equal(next.height(u,v),full.height(u,v))
    }
    // A diagonal needs both adjacent strips. An open east edge must never
    // bypass the closed south edge at their shared corner.
    for(const u of [l-55,r+55])for(const v of [t0-55,b+55]){
      const [left,top,right,bottom]=expected
      const blocked=u<left||u>right||v<top||v>bottom
      assert.equal(next.wall(u,v,.93),blocked||full.wall(u,v,.93))
    }
    current=next
  }
  assert.equal(loads.length,4)
  for(const k of ['roads','buildings','items','areas','trees'] as const)assert.deepEqual(current.city[k],full.city[k])
})

test('missing or cancelled strips never expand the playable bounds or block other directions',async t=>{
  const city=decode(bytes)
  let pending:AbortSignal|undefined
  const request=t.mock.method(globalThis,'fetch',async (_url:string,{signal}:{signal:AbortSignal})=>{
    if(pending)await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))
    else pending=signal
    return new Response('',{status:404})
  })
  t.mock.method(console,'warn',()=>{})
  const packs=openingPacks(city)
  const p={x:city.bounds[0]+12,z:city.places[0].p[1],speed:0,yaw:0}
  packs.update(p)
  await wait(0)
  for(let i=0;i<120;i++)assert.equal(packs.update(p),undefined)
  assert.equal(request.mock.callCount(),1)
  p.x=city.bounds[2]-12
  packs.update(p)
  assert.equal(request.mock.callCount(),2)
  packs.stop()
  assert.equal(pending?.aborted,true)
  await wait(0)
  assert.equal(packs.update(p),undefined)
})

test('the full-detail April pack restores local surveys and omits other districts',()=>{
  const raw=decode(survey),pack=openingCity(survey,undefined,true),area=decode(pack)
  assert.ok(pack.length<survey.length/5)
  assert.ok(area.buildings.length<raw.buildings.length)
  assert.equal(area.places[0].id,'april')
  const [x,z]=area.places[0].p
  const near=([a,b]:number[])=>Math.abs(a-x)<300&&Math.abs(b-z)<300
  for(const key of ['roads','buildings','areas','details','campuses']){
    const local=(o:{p:number[][]})=>o.p.some(near)
    assert.deepEqual(area[key].filter(local),raw[key].filter(local),key)
  }
  assert.deepEqual(area.trees.nodes.filter(near),raw.trees.nodes.filter(near))
  assert.deepEqual(area.signals.filter((o:{p:number[]})=>near(o.p)),raw.signals.filter((o:{p:number[]})=>near(o.p)))
  const w=new World(area),p=new Player(w)
  p.place(w.city.places[0])
  assert.ok(p.toggle('opening')&&p.free(p.x,p.z))
})

test('every named link keeps its destination, terrain and collision in the opening district',async()=>{
  const {sharedDistricts}=await import('../openingCity.mjs')
  const full=packedWorld.world
  const seen=new Set<string>()
  for(const [id,packed] of sharedDistricts(survey)){
    const city=decode(packed),w=new World(city),p=w.city.places[0]
    assert.equal(p.id,id)
    assert.deepEqual(p,full.city.places.find(place=>place.id===id))
    assert.ok(packed.length<survey.length/3,id)
    const [x,z]=p.p
    for(const dx of [-100,0,100])for(const dz of [-100,0,100]){
      assert.ok(Math.abs(w.height(x+dx,z+dz)-full.height(x+dx,z+dz))<1e-8,id)
      assert.equal(new Player(w).free(x+dx,z+dz),new Player(full).free(x+dx,z+dz),id)
    }
    seen.add(id)
  }
  // The oak glade is added past the survey, so its link waits for the full city.
  assert.deepEqual(seen,new Set(full.city.places.map(p=>p.id).filter(id=>id!=='oak')))
})
