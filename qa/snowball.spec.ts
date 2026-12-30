import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {decode} from '../src/cityWire.ts'
import {solid} from '../src/pastimes/solid.ts'
import {Snowball,Snowballs,hitBody,packed,unpacked,type Hit} from '../src/pastimes/snowball.ts'

const {world}=packedWorld
const still={world,obstacle:()=>false}
function thrower(){
  const p=new Player(world)
  p.x=-6;p.z=-194;p.y=world.ground(p.x,p.z);p.yaw=2.84;p.pitch=.05
  return p
}
function fly(b:Snowball,hz:number,touch:(b:Snowball)=>Hit['what']|undefined=()=>undefined){
  for(let i=0;i<7*hz;i++){const hit=b.step(still,1/hz,touch);if(hit)return hit}
}

test('the same throw lands at one spot at any frame rate, and harder goes farther',()=>{
  const p=thrower(),aim={yaw:p.yaw,pitch:.3,power:0}
  const [slow,quick,hard]=[[20,0],[144,0],[60,1]].map(([hz,power])=>fly(new Snowball(p,{...aim,power},true),hz)!)
  assert.ok(Math.hypot(slow.x-quick.x,slow.z-quick.z)<.4)
  assert.equal(slow.what,'ground')
  assert.ok(Math.hypot(hard.x-p.x,hard.z-p.z)>Math.hypot(slow.x-p.x,slow.z-p.z)+3||hard.what==='wall')
})

test('a wall stops the ball, faces the thrower and ends at the roof',()=>{
  const b=world.city.buildings.find(b=>b.type==='apartments'&&(b.levels??0)===5&&b.p.length===4)!
  const [[ax,az],[bx,bz]]=b.p,mx=(ax+bx)/2,mz=(az+bz)/2,len=Math.hypot(bx-ax,bz-az)
  let u=(bz-az)/len,v=-(bx-ax)/len
  if(solid(still,mx+u,world.ground(mx+u,mz+v)+4,mz+v)){u=-u;v=-v}
  const x=mx+u*4,z=mz+v*4,y=world.ground(x,z)
  const hit=fly(new Snowball({x,y,z},{yaw:Math.atan2(-u,v),pitch:.2,power:1},true),60)!
  assert.equal(hit.what,'wall')
  assert.ok(hit.nx*u+hit.nz*v>.9)
  assert.ok(!solid(still,mx-u,y+60,mz-v))
})

test('a throw reaches others as the same flight, once',()=>{
  const me=new Snowballs(),you=new Snowballs(),p=thrower()
  assert.ok(me.ready(p))
  assert.ok(me.throw(p,.6,1000))
  assert.ok(!me.throw(p,.6,1010),'the arm needs a moment')
  const pose=decode(JSON.stringify({type:'pose',seq:4,x:p.x,y:p.y,z:p.z,yaw:0,model:-1,jump:false,...me.fields(1100)}))
  assert.equal(pose?.type,'pose')
  if(pose?.type!=='pose')return
  you.receive('Гість 2',pose,p);you.receive('Гість 2',pose,p)
  assert.equal(you.flying.length,1)
  const a=fly(me.flying[0],60)!,b=fly(you.flying[0],60)!
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01)
  assert.equal(me.fields(1700),undefined)
  p.drive=true
  assert.ok(!me.ready(p))
})

test('aim survives the wire and a body is hit from feet to hat',()=>{
  for(const a of [{yaw:-3,pitch:-.8,power:0},{yaw:6,pitch:1,power:1},{yaw:.4,pitch:0,power:.5}]){
    const b=unpacked(packed(a))
    assert.ok(Math.abs(Math.sin(a.yaw-b.yaw))<.004&&Math.abs(a.pitch-b.pitch)<.011&&Math.abs(a.power-b.power)<.06)
  }
  const w={x:3,y:10,z:4,scale:1}
  assert.equal(hitBody({x:3.1,y:11.7,z:4},[w]),w)
  assert.equal(hitBody({x:3.1,y:12,z:4},[w]),undefined)
})
