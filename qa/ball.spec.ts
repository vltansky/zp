import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {decode,type Pose} from '../src/cityWire.ts'
import {readRide} from '../src/sharedRide.ts'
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
function facing(b:Ball,back:number,end=0){
  const {court}=b,t=court.goals[end]??court.hoops[end],p=new Player(world)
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
  // Overlapping 90 m receive windows must never share a wire slot.
  const balls=courts.map(c=>new Ball(c,world))
  for(const a of balls)for(const b of balls)if(a.id===b.id&&a!==b)
    assert.ok(Math.hypot(a.court.p[0]-b.court.p[0],a.court.p[1]-b.court.p[1])>=180,a.court.id+' and '+b.court.id)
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
    const pose=decode(JSON.stringify({type:'pose',seq:4,x:p.x,y:p.y,z:p.z,yaw:0,model:-1,jump:false,...mine.fields(p,world.ground(mine.x,mine.z,mine.y),now)}))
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

const arena=()=>courtsNear(world,-979,-1038).find(c=>c.id==='arena')!
const floor=(x:number,z:number,y:number)=>world.ground(x,z,y)
function sendBall(b:Ball,p:Player,now:number){
  const pose=decode(JSON.stringify({type:'pose',seq:now,x:p.x,y:p.y,z:p.z,yaw:p.yaw,model:-1,jump:false,
    ...b.fields(p,floor(b.x,b.z,b.y),now)}))
  assert.ok(pose?.type==='pose'&&ballSeat(pose)===b.id)
  return pose
}

test('Slavutych: both ends score once, the next player can take the restart',()=>{
  const court=arena(),players=[new Ball(court,world),new Ball(court,world)]
  let now=1000
  for(const end of [0,1,1]){
    const mine=players[end],other=players[1-end],name='Гість '+(end+1)
    const p=facing(mine,11,end)
    const expected=mine.score.slice()
    expected[end]++
    mine.kick(p,.4,now)
    let announcements=0,goals=0,first:Pose|undefined
    for(let i=0;i<330;i++){
      now+=20
      mine.step(still,.02,now,what=>{if(what==='goal')goals++})
      if(i%5===0){
        const pose=sendBall(mine,p,now)
        if(mine.secondsLeft(now)){
          first??=pose
          assert.deepEqual(readRide(pose),{type:'pose',seq:now,x:p.x,y:p.y,z:p.z,yaw:p.yaw,model:-1,jump:false},'older clients see a pedestrian')
          assert.ok(pose.seat!<2600,'ignored by the legacy ball decoder')
          assert.ok(!mine.near({x:mine.x,y:mine.y-mine.r,z:mine.z}))
          assert.equal(mine.dribble({x:mine.x-.2,y:mine.y-mine.r,z:mine.z},2,0,now),false)
          mine.kick(p,.5,now)
          assert.ok(mine.resting)
          // A delayed first announcement still carries the remaining time.
          if(i<96)continue
        }
        if(other.receive(name,pose,floor,now))announcements++
      }
      other.step(still,.02,now,()=>{})
    }
    assert.ok(first)
    assert.equal(goals,1)
    assert.equal(announcements,1)
    assert.equal(other.receive(name,first,floor,now),undefined,'stale goal cannot hold up the next kick')
    for(const b of players){
      assert.deepEqual(b.score,expected)
      assert.ok(Math.hypot(b.x-court.p[0],b.z-court.p[1])<.1)
      assert.ok(b.near({x:court.p[0],y:world.ground(...court.p),z:court.p[1]}))
      assert.equal(b.secondsLeft(now),0)
    }
    assert.equal(other.fields(p,0,now),undefined,'a follower never echoes the score')
    assert.ok(sendBall(mine,p,now).seat!>=2600,'ordinary position again')
  }
})

test('entering through the back or side of the net and dropping behind the bar never score',()=>{
  const court=arena()
  for(const g of court.goals)for(const [depth,height,v,forward,across] of [[1,.11,0,-4,0],[.7,.11,4,0,-4],[.6,2.9,0,0,0]]){
    const b=new Ball(court,world),[x,z]=onCourt(court,g.u+depth*g.dir,v)
    b.x=x;b.z=z;b.y=world.ground(x,z)+height
    const [u,w]=onCourt(court,forward*g.dir,across)
    b.push(u-court.p[0],0,w-court.p[1],0)
    assert.ok(!run(b,2).includes('goal'))
    assert.deepEqual(b.score,[0,0])
  }
})

test('goal announcements are local to a football pitch, disjoint from other activities and bounded',()=>{
  const b=new Ball(arena(),world),p=facing(b,11)
  b.kick(p,.4,0)
  assert.ok(run(b,1).includes('goal'))
  const pose=sendBall(b,p,1000)
  for(const seat of [2049,2056,2099,2123,2200,2299,2300,2400,2500,2599,4072,4095])
    assert.equal(ballSeat({...pose,seat}),undefined)
  const other=new Ball(b.court,world)
  assert.equal(other.receive('Гість 1',pose,floor,1000),undefined,'not the keeper')
  const [x,z]=onCourt(b.court,-52.5,0)
  for(const bad of [{x:0,z:0},{x,z,cheer:9},{x,z,sip:0},{x,z,sip:1000},{x,z,model:1}]){
    assert.equal(other.receive('Гість 1',{...pose,...bad},floor,1000),undefined)
  }
  assert.deepEqual(other.score,[0,0])
  assert.equal(other.receive('Гість 1',{...pose,x,z},floor,1000),true)
  assert.equal(b.fields(p,0,7000),undefined,'no repeated goal from a paused game')
  const basket=new Ball(everywhere().find(c=>c.kind==='basket')!,world)
  assert.equal(basket.receive('Гість 1',{...pose,seat:2100+basket.id},floor,1000),undefined)
  assert.deepEqual(basket.score,[0,0])
})
