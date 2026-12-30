import {test} from 'node:test'
import assert from 'node:assert/strict'
import {awake,clock,outdoors} from '../src/bustle.ts'
import {clearFootway,sample} from '../src/footPaths.ts'
import {FootTraffic,type Person} from '../src/footTraffic.ts'
import {handsFree,hasUmbrella} from '../src/handheld.ts'
import {seatBlocks,seatShape} from '../src/benchPlan.ts'
import {elbow,homePath,pastimes,type Spot} from '../src/errands.ts'
import {rainfall} from '../src/wetness.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals','trees')
const spots=[...world.cells.values()].flatMap(c=>pastimes(world,c))
const close=(s:Spot,x:number,z:number,r:number)=>Math.hypot(s.x-x,s.z-z)<r
// The boards of the benches, as the loaded street blocks them.
const boards=(near:Spot[])=>(x:number,z:number,r:number)=>near.some(s=>s.seat&&Math.hypot(s.seat[0]-x,s.seat[1]-z)<r+.285)
function crowd(x:number,z:number){
  const near=spots.filter(s=>close(s,x,z,160)),foot=new FootTraffic(world,boards(near))
  const p={x,z,yaw:0,drive:false,belowStreet:true}
  foot.reset(p)
  return {foot,p,run(seconds:number,each?:(w:Person)=>void){
    for(let i=0;i<seconds*30;i++){foot.frame(p,1/30);if(each)foot.people.forEach(each)}
  }}
}
const calm=()=>{clock.hour=14;rainfall.value=0}

test('spots stand on free ground and queues lead to a hatch',()=>{
  const count=(kind:string)=>spots.filter(s=>s.kind===kind).length
  assert.ok(count('bench')>3000&&count('queue')>300&&count('photo')>40,JSON.stringify(['bench','queue','photo'].map(count)))
  assert.equal(new Set(spots.map(s=>s.seed)).size,spots.length,'a repeated seed hides a person')
  for(const s of spots){
    assert.ok(!world.wall(s.x,s.z,.3)&&!world.wet(s.x,s.z))
    if(s.kind==='bench'||s.kind==='photo')assert.ok(handsFree(s.seed))
    if(s.ahead)assert.ok(close(s.ahead,s.x,s.z,.9)&&!close(s.ahead,s.x,s.z,.83))
  }
  // A person never leaves for a spot across a road or through a wall.
  for(const s of spots.filter((s,i)=>s.kind!=='bench'&&i%5===0)){
    const home=homePath(world,s)
    if(!home)continue
    const [x,z]=sample(home)
    for(let t=.3;t<=1;t+=.1)assert.ok(clearFootway(world,x+(s.x-x)*t,z+(s.z-z)*t))
  }
})

test('a sitter clears the seat boards inside the normal walking radius',()=>{
  const lengths=new Map([...world.cells.values()].flatMap(c=>c.items.filter(o=>o.type==='bench').map(o=>[o.p,seatShape(o.seat).length] as const)))
  let checked=0
  for(const s of spots){
    if(s.kind!=='bench'||!s.seat)continue
    const length=lengths.get(s.seat)
    if(!length)continue
    const blocks=seatBlocks(s.seat,s.heading,length)
    const clearance=Math.min(...blocks.map(([x,z,r])=>Math.hypot(s.x-x,s.z-z)-r))
    assert.equal(elbow(s),.18)
    assert.ok(clearance>=elbow(s)&&clearance<.3,`Seat clearance ${clearance} m`)
    checked++
  }
  assert.ok(checked>0)
})

test('people come, stay, and walk on',()=>{
  calm()
  // The kiosks at the station, and a square with a few.
  for(const [x,z,least] of [[5700,6110,6],[1406,540,1]] as const){
    const c=crowd(x,z),arrived=new Set<number>(),gone=new Set<number>()
    const last=new Map<Person,[number,number]>()
    c.run(75,w=>{
      const was=last.get(w)
      if(was&&w.visit&&!w.reaction)assert.ok(Math.hypot(w.x-was[0],w.z-was[1])<.35,'somebody jumped')
      last.set(w,[w.x,w.z])
      assert.ok(Number.isFinite(w.x+w.z+w.heading+w.phase+w.at+(w.waiting??0)))
      if(w.visit?.there&&!w.visit.done){
        assert.ok(close(w.visit.spot,w.x,w.z,1),'at the spot')
        arrived.add(w.seed)
      }else if(arrived.has(w.seed)&&!w.visit)gone.add(w.seed)
      if(w.seated&&w.visit)assert.ok(w.visit.spot.seat)
    })
    assert.ok(arrived.size>=least,arrived.size+' stopped at '+x)
    assert.ok(gone.size>=Math.min(3,least),gone.size+' walked on at '+x)
  }
})

test('nobody shares a spot, and a queue closes up',()=>{
  calm()
  const c=crowd(5700,6110)
  let longest=0
  for(let i=0;i<60;i++){
    c.run(1)
    const taken=c.foot.people.filter(w=>w.visit&&!w.visit.done).map(w=>w.visit!.spot)
    assert.equal(new Set(taken).size,taken.length)
    longest=Math.max(longest,taken.filter(s=>s.ahead).length)
  }
  assert.ok(longest>0,'nobody waits behind anybody')
})

test('the streets empty at night and full hours change nothing',()=>{
  for(const h of [8,12,14,17,19])assert.equal(outdoors(h),1)
  assert.ok(outdoors(3)<.1&&outdoors(0)>outdoors(3)&&outdoors(23)<outdoors(21))
  assert.ok(Math.abs(outdoors(23.999)-outdoors(0))<.01)
  for(let s=0;s<50;s++)assert.ok(awake(s,1)&&(!awake(s,.2)||awake(s,.5)))
  calm()
  const day=crowd(1490,790).foot.people.length
  clock.hour=3
  const night=crowd(1490,790).foot.people.length
  calm()
  assert.ok(day>30&&night<day*.25,day+' and '+night)
})

test('people go home as the evening goes on, unseen',()=>{
  calm()
  const c=crowd(1490,790),before=c.foot.people.length
  clock.hour=2
  c.run(40)
  calm()
  assert.ok(c.foot.people.length<before*.7,before+' to '+c.foot.people.length)
})

test('umbrellas in the rain only, and never over a bag',()=>{
  calm()
  const c=crowd(1490,790)
  c.run(5,w=>assert.ok(!w.cover))
  rainfall.value=1
  c.run(25)
  const up=c.foot.people.filter(w=>w.cover===1)
  assert.ok(up.length>c.foot.people.length*.2,up.length+' umbrellas')
  for(const w of up)assert.ok(hasUmbrella(w.seed)&&handsFree(w.seed)&&!w.seated)
  assert.ok(!c.foot.people.some(w=>w.doing==='photo'))
  rainfall.value=0
  c.run(20)
  calm()
  assert.ok(c.foot.people.filter(w=>w.cover&&w.speed>0).length<2)
})
