import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {decode} from '../src/cityWire.ts'
import {Ball,ballSeat,type Touch} from '../src/pastimes/ball.ts'
import {courtsNear,onCourt,ring,toCourt} from '../src/pastimes/courts.ts'
import {fields} from '../src/footballPlan.ts'

const {world}=packedWorld,still={world,obstacle:()=>false}
const everywhere=()=>courtsNear(world,0,0,9000)
const metalurh=()=>courtsNear(world,fields[0].x,fields[0].z).find(c=>c.id==='metalurh-0')!
function run(b:Ball,seconds:number,hz=60){
  const felt:Touch[]=[]
  for(let i=0;i<seconds*hz;i++)b.step(still,1/hz,i*1000/hz,what=>felt.push(what))
  return felt
}
// Stands `back` metres in front of the first mouth or ring and looks at it.
function facing(b:Ball,back:number){
  const {court}=b,t=court.goals[0]??court.hoops[0],p=new Player(world)
  const [x,z]=onCourt(court,t.u-t.dir*back,0),[a,c]=onCourt(court,t.u,0)
  p.x=x;p.z=z;p.y=world.ground(x,z);p.yaw=Math.atan2(a-x,z-c)
  b.x=x;b.z=z;b.y=p.y+b.r
  return p
}

test('every mapped pitch has its two goals or rings inside the city',()=>{
  const courts=everywhere()
  assert.ok(courts.filter(c=>c.kind==='foot').length>=18)
  assert.ok(courts.filter(c=>c.kind==='basket').length>=5)
  assert.equal(new Set(courts.map(c=>c.id)).size,courts.length)
  for(const c of courts){
    assert.ok(c.goals.length+c.hoops.length>0)
    const [u,v]=toCourt(c,...onCourt(c,7,-3))
    assert.ok(Math.abs(u-7)+Math.abs(v+3)<1e-6)
  }
})

test('a ball lies still until it is touched, rolls and stops',()=>{
  const b=new Ball(metalurh(),world),x=b.x
  run(b,2)
  assert.equal(b.x,x)
  assert.ok(b.dribble({x:b.x-.3,y:b.y-b.r,z:b.z},1.8,0,0))
  assert.ok(!b.dribble({x:b.x-.3,y:b.y-b.r,z:b.z},1.8,0,0),'one nudge until the feet catch up')
  run(b,8)
  assert.ok(b.resting&&b.x-x>1&&b.x-x<6,String(b.x-x))
  assert.ok(Math.abs(b.y-b.r-world.ground(b.x,b.z))<.03)
})

test('a kick from the spot is a goal, a wide one is not, and the net keeps it',()=>{
  const b=new Ball(metalurh(),world),p=facing(b,11)
  b.kick(p,.4,0)
  assert.ok(run(b,5).includes('goal'))
  const [u]=toCourt(b.court,b.x,b.z),g=b.court.goals[0]
  assert.ok((u-g.u)*g.dir>-1&&(u-g.u)*g.dir<g.depth+.6,String((u-g.u)*g.dir))
  b.home(world)
  const q=facing(b,11);q.yaw+=.6
  b.kick(q,.4,0)
  assert.ok(!run(b,5).includes('goal'))
})

test('a fair shot drops through the ring from three distances, a weak one falls short',()=>{
  for(const court of everywhere().filter(c=>c.kind==='basket'))for(const back of [2.6,4.6,6.2]){
    const b=new Ball(court,world)
    let scored=0
    for(let i=0;i<=10;i++){
      b.home(world)
      const p=facing(b,back)
      p.pitch=.1
      b.shoot(p,i/10,0)
      if(run(b,3).includes('basket'))scored++
    }
    assert.ok(scored>=1&&scored<=7,court.id+' '+back+': '+scored)
  }
  assert.ok(ring.height===3.05)
})

test('whoever touched it last rolls it for everyone',()=>{
  const court=metalurh(),mine=new Ball(court,world),yours=new Ball(court,world),p=facing(mine,11)
  mine.kick(p,.3,1000)
  const floor=(x:number,z:number,y:number)=>world.ground(x,z,y)
  let now=1000
  const send=()=>{
    const pose=decode(JSON.stringify({type:'pose',seq:4,x:p.x,y:p.y,z:p.z,yaw:0,model:-1,jump:false,...mine.fields(p,world.ground(mine.x,mine.z,mine.y))}))
    assert.ok(pose?.type==='pose'&&ballSeat(pose)===yours.id)
    if(pose?.type==='pose')yours.receive('Гість 1',pose,floor,now)
  }
  for(let i=0;i<400;i++){
    now+=16
    mine.step(still,.016,now,()=>{})
    if(i%6===0)send()
    yours.step(still,.016,now,()=>{})
  }
  assert.equal(yours.owner,'Гість 1')
  assert.ok(Math.hypot(mine.x-yours.x,mine.z-yours.z)<.25)
  yours.push(3,0,0,now)
  now+=100;send()
  assert.equal(yours.owner,'me','a fresh touch is not undone by the last news')
})
