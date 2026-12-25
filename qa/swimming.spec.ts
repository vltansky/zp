import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {createCraft} from '../src/craft.ts'
import {boatRoutes} from '../src/boatRoutes.ts'
import {afloat,haulReach,swimPace} from '../src/swimming.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const levels=w.city.river!.levels
const wet=(p:Player)=>w.wet(p.x,p.z,p.y)&&!w.pierStep(p.x,p.z)
function walker(x:number,z:number,yaw=0){
  const p=new Player(w)
  p.x=x;p.z=z;p.yaw=yaw;p.y=w.ground(x,z)
  return p
}
function swimmer(x:number,z:number,yaw=0,falling=3){
  const p=walker(x,z,yaw)
  p.y=w.height(x,z);p.enterWater(falling)
  return p
}
const run=(p:Player,seconds:number,f=1,s=0,fast=false,hz=60,until=()=>false)=>{
  for(let i=0;i<seconds*hz&&!until();i++)assert.equal(p.tick(1/hz,f,s,fast,false,false),undefined)
  return p
}

test('a walker wades in from the beach, swims out and walks back',()=>{
  const p=walker(-195,1763,220*Math.PI/180)
  run(p,3)
  assert.ok(p.swim&&p.swim.depth<afloat,'wades first')
  run(p,14)
  assert.ok(p.swim?.floating&&wet(p))
  assert.ok(Math.abs(p.y-(w.height(p.x,p.z)-afloat))<.05,'the chin stays at the surface')
  assert.ok(!p.toggle(),'no car in the river')
  p.yaw+=Math.PI
  run(p,40,1,0,false,60,()=>!p.swim&&!p.vault)
  assert.ok(!p.swim&&!wet(p))
  run(p,1,0)
  assert.equal(p.y,w.ground(p.x,p.z,p.y))
})

test('breaststroke, crawl and rest keep their pace at any frame rate',()=>{
  // Slack water of the reservoir.
  const at=[-875,-5000] as const
  for(const fast of [false,true]){
    const ends=[30,60,144].map(hz=>{const p=swimmer(...at);run(p,20,1,0,fast,hz);return p})
    for(const p of ends)assert.ok(Math.hypot(p.x-ends[2].x,p.z-ends[2].z)<.6)
    const metres=Math.hypot(ends[1].x-at[0],ends[1].z-at[1]),pace=fast?swimPace.fast:swimPace.easy
    assert.ok(metres>17*pace&&metres<22*pace,fast+' '+metres)
  }
  const p=swimmer(...at)
  run(p,20,0)
  assert.ok(Math.hypot(p.x-at[0],p.z-at[1])<2&&p.swim)
})

test('a fall from a bridge ends in a plunge and a float, not on the bank',()=>{
  const p=walker(-700,1900)
  p.y=w.height(p.x,p.z)+20
  let low=Infinity
  for(let i=0;i<600;i++){p.tick(1/60,i<2?1:0,0,false,false,false);low=Math.min(low,p.y)}
  assert.ok(p.swim!.splash>10)
  assert.ok(low<14.5-afloat-.6&&low>14.5-afloat-4,String(low))
  assert.ok(Math.abs(p.y-14.5+afloat)<.1)
})

test('a pier within reach is climbed, a high wall is not, and every pier can be left',()=>{
  let climbed=0,tried=0
  for(const pier of w.city.shore!.piers){
    const cx=pier.p.reduce((a,q)=>a+q[0],0)/pier.p.length,cz=pier.p.reduce((a,q)=>a+q[1],0)/pier.p.length
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,x=cx+Math.sin(a)*14,z=cz-Math.cos(a)*14
      if(!w.wet(x,z,13)||w.pierAt(x,z))continue
      const p=walker(x,z)
      if(!p.free(x,z,false,0,true))continue
      p.y=w.height(x,z);p.enterWater();p.yaw=Math.atan2(cx-x,z-cz)
      run(p,25,1,0,true,50,()=>!p.swim&&!p.vault)
      tried++
      if(!p.swim){
        climbed++
        assert.ok(p.y-w.height(x,z)<=haulReach+.1,'climbed '+(p.y-w.height(x,z)))
        assert.ok(p.free(p.x,p.z),'left standing in something at '+p.x+', '+p.z)
      }
    }
  }
  assert.ok(climbed>tried*.7,climbed+' of '+tried)
})

test('from open water anywhere the bank can be reached by hand, and the button always works',()=>{
  // Seeded points over both pools; swim straight for the nearest bank.
  let n=7,reached=0,tried=0
  const random=()=>(n=(n*48271)%2147483647)/2147483647,[l,t,r,b]=w.city.bounds,lost:string[]=[]
  while(tried<160){
    const x=l+10+random()*(r-l-20),z=t+10+random()*(b-t-20)
    if(!w.near(x,z).water.length||!levels.some(v=>Math.abs(w.height(x,z)-v)<.45)||!w.wet(x,z,w.height(x,z)-1))continue
    const p=walker(x,z)
    p.y=w.height(x,z)
    if(!p.free(x,z,false,0,true))continue
    tried++
    p.enterWater()
    const twin=swimmer(x,z)
    assert.ok(twin.ashore(),'no bank from '+x+', '+z)
    assert.ok(!twin.swim&&twin.free(twin.x,twin.z)&&!w.wet(twin.x,twin.z,twin.y))
    // Jump to within 40 m of it: the rest is only time.
    const far=Math.hypot(twin.x-x,twin.z-z),k=Math.max(0,1-40/far)
    const a=x+(twin.x-x)*k,c=z+(twin.z-z)*k
    if(w.wet(a,c,w.height(a,c)-1)&&p.free(a,c,false,0,true)){p.x=a;p.z=c;p.y=w.height(a,c)}
    p.yaw=Math.atan2(twin.x-p.x,p.z-twin.z)
    run(p,60,1,0,true,50,()=>!p.swim&&!p.vault)
    if(!p.swim)reached++
    else lost.push([x,z,p.x,p.z].map(v=>v.toFixed(0)).join(' '))
  }
  assert.ok(reached>=tried*.95,reached+' of '+tried+': '+lost.join('; '))
})

test('nobody swims over the dam, up it or into a lock',()=>{
  for(const [x,z] of [[-2114,-2426],[-1991,-2183],[-1660,-1420],[-1400,-1950]])for(let k=0;k<16;k++){
    if(!w.wet(x,z,w.height(x,z)-1))continue
    const p=swimmer(x,z,k*Math.PI/8),level=w.height(x,z)
    run(p,120,1,0,true,50,()=>!p.swim)
    if(p.swim)assert.ok(Math.abs(w.height(p.x,p.z)-level)<3.1,[x,z,k,p.x,p.z].join(' '))
  }
})

test('a boat can be left for open water and boarded again from it',()=>{
  const craft=createCraft(w),[route]=boatRoutes(),p=new Player(w)
  p.craft=craft
  const berth=craft.markers().find(m=>m.kind==='boat')!
  assert.ok(craft.board({kind:'boat',index:berth.index},p))
  const [x,z]=route.track.at(route.track.length/2)
  craft.boat.place(x,z,.4)
  p.tick(1/60,0,0,false,false,false)
  assert.equal(craft.leave(p),undefined)
  assert.ok(p.swim&&wet(p))
  run(p,3,0)
  const offer=craft.nearby(p)
  assert.equal(offer?.kind,'boat')
  assert.ok(craft.board(offer,p))
  assert.equal(p.swim,undefined)
})
