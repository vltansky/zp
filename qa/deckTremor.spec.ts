import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
import {deckLoad,deckPitch,deckRing,deckTremor,deckUnder} from '../src/deckTremor.ts'
import {deckHaptics} from '../src/haptics.ts'
import {deckRumble} from '../src/soundScene.ts'
import {followCamera} from '../src/followCamera.ts'
import {isDrive,World} from '../src/geography.ts'
import {damName} from '../src/damba.ts'
import {Player} from '../src/motion.ts'
import {spillwayWay} from '../src/dniproHesPlan.ts'
import type {City,Point,Road} from '../src/types.ts'
import type {Vehicle} from '../src/soundScene.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const length=(r:Road)=>r.p.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-r.p[i][0],p[1]-r.p[i][1]),0)
function middle(r:Road){
  let left=length(r)/2
  for(let i=1;i<r.p.length;i++){
    const [ax,az]=r.p[i-1],[bx,bz]=r.p[i],len=Math.hypot(bx-ax,bz-az)
    if(left<=len)return {x:ax+(bx-ax)*left/len,z:az+(bz-az)*left/len,u:(bx-ax)/len,v:(bz-az)/len}
    left-=len
  }
  throw Error('empty road')
}
const dam=city.roads.find(r=>r.id===spillwayWay)!
const arch=city.roads.find(r=>r.id===31099264)!
const trolley={trolleybus:true,line:{stops:[]}} as unknown as Vehicle['service']
const standing=(r:Road)=>{
  const {x,z}=middle(r),p=new Player(world)
  Object.assign(p,{x,z,y:world.ground(x,z),drive:false,vertical:0})
  return p
}
// Seconds of standing with a vehicle passing at 10 m/s, or none.
function stand(r:Road,seconds:number,vehicle?:Partial<Vehicle>,metres=0,dt=1/60){
  const p=standing(r),m=middle(r),shake=deckTremor(world),levels:number[]=[],ys:number[]=[]
  for(let t=0;t<seconds;t+=dt){
    const at=-60+10*t
    const cars=vehicle?[{x:m.x+m.u*at,z:m.z+m.v*at,u:m.u,v:m.v,speed:10,...vehicle} as Vehicle]:[]
    const out=shake(p,cars,[],metres*dt,dt)
    levels.push(out.level);ys.push(out.y)
  }
  return {peak:Math.max(...levels),last:levels.at(-1)!,levels,ys}
}

test('every long road bridge in the city shakes underfoot and the street below it does not',()=>{
  const bridges=city.roads.filter(r=>r.bridge&&isDrive(r)&&r.name!==damName&&length(r)>=40)
  assert.ok(bridges.length>35,String(bridges.length))
  for(const r of bridges){
    const {x,z}=middle(r),y=world.ground(x,z),deck=deckUnder(world,x,z,y)
    assert.ok(deck?.road.bridge,`${r.id} ${r.name}`)
    assert.equal(deckUnder(world,x,z,y-4),undefined,`below ${r.id}`)
  }
  for(const [x,z] of [[0,0],[965,1031]] as Point[])assert.equal(deckUnder(world,x,z,world.ground(x,z)),undefined)
})

test('both pavements of the dam and the old bridges shake with their road',()=>{
  const runs=[...new Set([...world.damCrossings.values(),...world.riverBridges.values()])]
  assert.equal(runs.length,6)
  for(const run of runs)for(const side of [-1,1])for(const part of [.25,.5,.75]){
    const t=side*(run.profile.curb+run.profile.half)/2,[x,,z]=run.pos(run.length*part,t)
    assert.equal(deckUnder(world,x,z,world.ground(x,z))?.road.id,run.road.id,`${run.road.id} ${side} ${part}`)
  }
})

test('short spans buzz and settle fast, long spans bounce slowly and keep ringing',()=>{
  assert.ok(deckPitch(13)>8&&deckPitch(13)<9)
  assert.ok(Math.abs(deckPitch(40)-3.05)<.1)
  assert.equal(deckPitch(228),2)
  assert.ok(deckRing(deckPitch(13))<1.5&&deckRing(deckPitch(140))>5)
})

test('only the dam hums with no traffic, and a trolleybus is felt far more than a car',()=>{
  const quiet=stand(dam,6).last
  assert.ok(quiet>.1&&quiet<.25,String(quiet))
  assert.equal(stand(arch,6).peak,0)
  for(const r of [dam,arch]){
    const car=stand(r,12,{}).peak,bus=stand(r,12,{service:trolley}).peak
    assert.ok(car>.15&&car<.45&&bus>.75&&bus>car*2,`${r.name} ${car} ${bus}`)
  }
})

test('the arch still rings after the trolleybus has gone, the dam is back to its hum',()=>{
  assert.ok(stand(arch,13,{service:trolley}).last>.15)
  assert.ok(stand(dam,13,{service:trolley}).last<.25)
})

test('steps mask most of the shake',()=>{
  assert.ok(stand(dam,6,undefined,1.35).last<stand(dam,6).last*.5)
})

test('traffic under the deck, parked or on the next street does not count',()=>{
  const m=middle(arch),deck=deckUnder(world,m.x,m.z,world.ground(m.x,m.z))!
  const car=(o:Partial<Vehicle>)=>deckLoad(deck,m.x,m.z,[{x:m.x,z:m.z,u:m.u,v:m.v,speed:12,...o} as Vehicle])
  assert.ok(car({})>.1)
  assert.equal(car({u:-m.v,v:m.u}),0)
  assert.equal(car({speed:0}),0)
  assert.equal(car({x:m.x-m.v*20,z:m.z+m.u*20}),0)
})

test('the eye moves by millimetres on foot, never in a car or for reduced motion',()=>{
  const run=stand(dam,12,{service:trolley}),peak=Math.max(...run.ys.map(Math.abs))
  assert.ok(peak>.002&&peak<=.006,String(peak))
  const p=standing(dam),cam=new PerspectiveCamera()
  p.tremor={level:1,slow:false,y:.005,pitch:.002,roll:.001}
  followCamera(cam)(p,false)
  assert.ok(Math.abs(cam.position.y-p.y-1.645)<1e-6&&cam.rotation.x!==p.pitch)
  followCamera(cam,true)(p,false)
  assert.ok(Math.abs(cam.position.y-p.y-1.64)<1e-6&&cam.rotation.x===p.pitch)
  const shake=deckTremor(world);p.drive=true
  assert.equal(shake(p,[],[],0,.1).level,0)
})

test('the same passage is as strong at 30, 60 and 120 frames a second',()=>{
  const peaks=[1/30,1/60,1/120].map(dt=>stand(arch,12,{service:trolley},0,dt).peak)
  assert.ok(Math.max(...peaks)-Math.min(...peaks)<.03,peaks.join())
})

test('a pad follows the deck, a phone only ticks for heavy vehicles',()=>{
  const pads:number[]=[],phones:number[]=[]
  const pad={vibrationActuator:{playEffect:async(_:string,e:{weakMagnitude:number})=>{pads.push(e.weakMagnitude)}}} as never
  const phone={vibrate:(ms:number)=>{phones.push(ms);return true}}
  const pulse=deckHaptics()
  const second=(level:number)=>{for(let i=0;i<60;i++)pulse({level,slow:false},1/60,pad,phone)}
  second(.2)
  assert.ok(pads.length>=3&&pads.length<=5&&!phones.length)
  second(.9)
  assert.ok(phones.length>=2&&phones.length<=4&&Math.max(...pads)<=.3)
  const n=pads.length;second(0)
  assert.equal(pads.length,n)
})

test('the rumble is heard only on a shaking deck',()=>{
  assert.equal(deckRumble().length,0)
  assert.equal(deckRumble({level:0,slow:false}).length,0)
  assert.equal(deckRumble({level:.5,slow:false}).length,2)
})
