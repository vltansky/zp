import {bowls,yardMarks} from '../src/yardWear.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {RoadContact} from '../src/roadContact.ts'
import {Player} from '../src/motion.ts'
import type {Cell,Edge,World} from '../src/geography.ts'

const plates:Edge={r:{id:-1,type:'residential',w:6,surface:'concrete:plates',p:[[0,0],[30,0]]},
  a:[0,0],b:[30,0],start:0,len:30,total:30}

test('slab joints use distance along the mapped road in either direction',()=>{
  const c=new RoadContact()
  c.update(plates,true,undefined,1,0,4,0)
  assert.equal(c.surface,'plates')
  assert.equal(c.joints,2)
  c.update(plates,true,undefined,5,0,0,2)
  assert.equal(c.joints,2)
  c.update(plates,true,undefined,5,2,-4,0)
  assert.equal(c.joints,4)
  assert.equal(c.distance,10)
  c.update(undefined,false,undefined,400,0,0,0)
  assert.equal(c.surface,'grass')
  assert.equal(c.distance,10)
  c.update(undefined,true,undefined,400,0,0,0)
  assert.equal(c.surface,'asphalt')
})

test('one impulse per tram crossing, excluding parallel travel and elevated decks',()=>{
  const track={...plates,r:{...plates.r,type:'tram'}}
  const c=new RoadContact()
  const cell={edges:[track]} as Cell
  c.update(undefined,false,cell,4,1,0,-1)
  c.update(undefined,false,cell,4,0,0,-1)
  c.update(undefined,false,cell,4,-1,1,0)
  c.update(undefined,false,cell,40,-1,0,2)
  c.update({...plates,r:{...plates.r,bridge:true}},true,cell,4,-1,0,2)
  assert.equal(c.joints,1)
  c.update(undefined,false,cell,4,-1,0,2)
  assert.equal(c.joints,2)
})

test('the player reports only resolved travel and stays silent against a wall',()=>{
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:plates,d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.drive=true;p.x=2.3;p.yaw=Math.PI/2;p.speed=11
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.roadContact.joints,1)
  assert.equal(p.roadContact.distance,p.x-2.3)
  p.obstacle=()=>true
  const d=p.roadContact.distance
  for(let n=0;n<100;n++)p.tick(.01,1,0,false,false,false)
  assert.equal(p.roadContact.distance,d)
  assert.equal(p.roadContact.joints,1)
})

const lane:Edge={...plates,len:200,total:200,b:[200,0],
  r:{...plates.r,p:[[0,0],[200,0]],id:529213725,type:'service',surface:'asphalt',w:3.8}}
const marks=yardMarks(lane.r)
const small=marks.find(m=>m.depth&&m.depth<.032)!
const large=marks.find(m=>m.depth>.08)!

function traverse(m:typeof large,speed:number,hz:number,offset=.69,model=2){
  const c=new RoadContact(),ride=c.suspension
  let heave=0,roll=0,pitch=0,hub=0
  const dx=speed/hz
  for(let i=0;i<6/Math.abs(dx);i++){
    c.update(lane,true,undefined,m.x-3*Math.sign(dx)+i*dx,m.z+offset,dx,0,{yaw:Math.PI/2,dt:1/hz,model,turn:0})
    heave=Math.max(heave,Math.abs(ride.height))
    roll=Math.max(roll,Math.abs(ride.roll))
    pitch=Math.max(pitch,Math.abs(ride.pitch))
    hub=Math.max(hub,Math.abs(ride.hub(-.69,-1.17)))
  }
  return {c,heave,roll,pitch,hub}
}

test('both axles respond to a single-wheel strike and settle at rest',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const speed of [8,-8]){
    const {c,heave,roll,pitch,hub}=traverse(large,speed,60,.69,model)
    assert.equal(c.joints,2)
    assert.ok(c.kick<0)
    assert.ok(heave>.005&&roll>.005&&pitch>.005&&hub>.01&&hub<=.095)
    for(let i=0;i<150;i++)c.update(undefined,true,undefined,0,0,0,0,{yaw:0,dt:1/60,model,turn:0})
    assert.equal(c.suspension.height,0)
    assert.equal(c.joints,2)
    c.update(plates,true,undefined,2,0,1,0)
    assert.equal(c.joints,3)
    assert.equal(c.kick,1)
  }
})

test('depth, speed and tyre path change travel without skipping short holes',()=>{
  const shallow=traverse(small,8,120),deep=traverse(large,8,120)
  assert.ok(deep.c.kick<shallow.c.kick&&shallow.c.kick<0)
  assert.ok(shallow.heave>0&&deep.heave>shallow.heave*2)
  assert.ok(traverse(large,2,120).heave>deep.heave)
  assert.equal(traverse(small,8,60,0).c.joints,0)
  assert.equal(traverse(marks[0],8,60).c.joints,0)
  for(const hz of [30,60,120]){
    assert.equal(traverse(small,36,hz).c.joints,2)
    assert.ok(Math.abs(traverse(large,8,hz).heave-deep.heave)<.002)
  }
})

test('same outline with greater depth deflects the wheel further, stopping leaves a static lean',()=>{
  const {x,z}=large
  function settle(scale:number){
    const r={...lane.r}
    const m=bowls(r).find(h=>h.x===x)!
    m.depth*=scale
    const c=new RoadContact()
    for(let i=0;i<180;i++){
      c.update({...lane,r},true,undefined,x-1.17,z+.69,0,0,{yaw:Math.PI/2,dt:1/60,model:2,turn:0})
    }
    assert.equal(c.joints,0)
    const s=c.suspension
    assert.ok(s.roll>0&&s.pitch<0)
    const offset=s.height+s.pitch*1.17-s.roll*.69+s.hub(-.69,-1.17)
    assert.ok(Math.abs(offset+m.depth)<.001)
    s.reset()
    assert.equal(s.hub(-.69,-1.17),0)
    return offset
  }
  assert.ok(settle(1)<settle(.5))
})

test('side-street suspension follows the transverse repairs drawn on asphalt',async()=>{
  const {asphaltRepairs}=await import('../src/roadFinish.ts')
  const r={...lane.r,w:6,type:'residential'}
  let cut:number|undefined
  asphaltRepairs(r,m=>{if(m.kind==='cut')cut=m.x})
  assert.ok(cut!==undefined)
  const c=new RoadContact()
  let pitch=0
  for(let i=0;i<36;i++){
    c.update({...lane,r},true,undefined,cut-3+i*.2,0,.2,0,{yaw:Math.PI/2,dt:1/60,model:2,turn:0})
    pitch=Math.max(pitch,Math.abs(c.suspension.pitch))
  }
  assert.equal(c.joints,4)
  assert.ok(pitch>.0005)
})
