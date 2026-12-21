import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
function approach(id:number,edge:number,k=.5){
  const b=world.city.buildings.find(b=>b.id===id)!
  const [x,z]=b.p[edge+1],[bx,bz]=b.p[edge],length=Math.hypot(bx-x,bz-z)
  const u=(bx-x)/length,v=(bz-z)/length
  return (offset:number,d:number):Point=>[x+u*(k*length+offset)-v*d,z+v*(k*length+offset)+u*d]
}

test('Alef boulevard has a continuous railing, a level lawn and a clear public walk',()=>{
  const p=approach(47497166,4,0)
  const front=world.approaches.find(a=>a.buildingId===47497166)!
  assert.equal(front.steps,undefined,'the broken fence is not evidence of steps')
  for(let offset=1;offset<66;offset+=.5){
    for(const radius of [.32,.93])assert.ok(world.wall(...p(offset,9),radius),'missing rail at '+offset)
    assert.ok(!world.wall(...p(offset,11),.32),'blocked public path at '+offset)
  }
  const at=approach(47497166,4,.44)
  for(const d of [1,2,3,4,6,8]){
    const pos=at(0,d)
    assert.equal(world.ground(...pos),world.height(...pos))
    assert.equal(world.wall(...pos,.93),false,'phantom entrance collision')
  }
  const player=new Player(world)
  player.place({...city.places[0],p:at(0,14),target:at(0,0)})
  for(let i=0;i<260;i++)player.tick(1/60,1,0,false,false,false)
  const stop=at(0,9)
  const gap=Math.hypot(player.x-stop[0],player.z-stop[1])
  assert.ok(gap>=.31&&gap<.56,'pedestrian should stop at the railing, gap '+gap)
})

test('Pillars stop pedestrians at the college, institute and station',()=>{
  for(const [id,edge,x,d] of [[5674898,9,2.32,2.33],[475839945,4,3.14,1.83],[156580012,19,0,2.14],[156580012,23,0,2.14]]){
    const p=approach(id,edge)
    assert.equal(world.wall(...p(x,d),.32),true,'missing pillar '+id)
  }
})

for(const [id,edge,ratio] of [[5674898,9,.5],[475839945,4,.5],[156580012,21,.5]]){
  test('Walk up to the door and back down without passing through the wall at '+id,()=>{
    const player=new Player(world),p=approach(id,edge,ratio)
    const start=p(0,13),end=p(0,0)
    player.place({...city.places[0],p:start,target:end})
    assert.equal(player.free(...p(0,2),true),false,'vehicle on landing')
    assert.equal(player.free(...p(0,2),false),true,'blocked central approach')
    assert.equal(world.wall(...p(0,2),.93),true,'cars should not climb staircases')
    const base=player.y
    for(let i=0;i<530;i++)player.tick(1/60,1,0,false,false,false)
    const remaining=Math.hypot(player.x-end[0],player.z-end[1])
    assert.ok(remaining<1.85&&remaining>=.319,'must stop at door '+remaining)
    assert.ok(player.y>base+.28,'did not climb steps')
    for(let i=0;i<460;i++)player.tick(1/60,-1,0,false,false,false)
    assert.ok(Math.hypot(player.x-start[0],player.z-start[1])<4.3)
    assert.ok(Math.abs(player.y-world.ground(player.x,player.z))<.04,'not back on terrain')
  })
}

test('The sports lyceum has two clear approaches and protects its canopied porch',()=>{
  const b=world.city.buildings.find(b=>b.id===118587605)!
  const [x,z]=b.p[0],w=Math.hypot(b.p[7][0]-x,b.p[7][1]-z)
  const u=(b.p[7][0]-x)/w,v=(b.p[7][1]-z)/w
  const mean=b.p.reduce((a,p)=>a+world.height(...p),0)/b.p.length
  for(const [center,rise] of [[4.3,1.52],[w-4.3,.38]]){
    const p=(d:number,side=0):Point=>[x+u*(center+side)-v*d,z+v*(center+side)+u*d]
    const player=new Player(world)
    player.place({...city.places[0],p:p(8),target:p(0)})
    assert.equal(world.wall(...p(1.1),.93),true)
    assert.equal(world.wall(...p(1.1),.32),false)
    if(center<10)assert.equal(world.wall(...p(2.35,1.76),.32),true)
    for(let i=0;i<280;i++)player.tick(1/60,1,0,false,false,false)
    assert.ok(Math.abs(player.y-mean-rise)<.02)
    for(let i=0;i<260;i++)player.tick(1/60,-1,0,false,false,false)
    assert.ok(Math.hypot(player.x-p(0)[0],player.z-p(0)[1])>6)
    assert.ok(Math.abs(player.y-world.height(player.x,player.z))<.04)
  }
})

test('Both service centre entrances have walkable red landings that cars cannot cross',()=>{
  const b=world.city.buildings.find(b=>b.id===164433990)!
  const mean=b.p.reduce((a,p)=>a+world.height(...p),0)/b.p.length
  for(const [edge,inset,height] of [[0,10.884,.141],[1,8.027,.523]]){
    const [x,z]=b.p[edge],w=Math.hypot(b.p[edge+1][0]-x,b.p[edge+1][1]-z)
    const p=approach(b.id,edge,edge===0?inset/w:1-inset/w)
    assert.equal(world.wall(...p(0,1.3),.93),true)
    assert.equal(world.wall(...p(0,.43),.32),false)
    assert.ok(Math.abs(world.ground(...p(0,.43))-mean-height)<.01)
  }
})

test('All three courtyard thresholds are walkable at local grade and exclude cars',()=>{
  const entries=world.approaches.filter(a=>a.buildingId===138150860)
  const short=entries.filter(a=>a.steps?.edge===1)
  const long=entries.filter(a=>a.steps?.edge===0)
  assert.equal(short.length,1)
  assert.ok(Math.abs(short[0].steps!.center*22.81-8.4)<.48,'third bay from №4')
  assert.equal(long.length,2)
  assert.ok(Math.abs((long[1].steps!.center-long[0].steps!.center)*36.33-16.08)<.3,'four windows between the portals')
  for(const entrance of entries){
    const {edge,center}=entrance.steps!
    const at=approach(138150860,edge,center)
    const p=new Player(world)
    p.place({...city.places[0],p:at(0,3.5),target:at(0,0)})
    const landing=at(0,.68)
    assert.ok(Math.abs(world.ground(...landing)-world.height(...landing))<.055,'level paving')
    assert.equal(p.free(...landing,false),true)
    assert.equal(p.free(...at(0,1.3),true),false)
    assert.equal(p.free(...at(.99,.88),false),true,'pavement beside doorway')
    for(let i=0;i<160;i++)p.tick(1/60,1,0,false,false,false)
    const d=Math.hypot(p.x-at(0,0)[0],p.z-at(0,0)[1])
    assert.ok(d>.31&&d<.78,'stop at the doorway')
    assert.ok(Math.abs(p.y-world.ground(...landing))<.06)
  }
})

test('The №9 barber door meets a solid landing and a walkable lower tread',()=>{
  const b=world.city.buildings.find(b=>b.id===164372316)!
  const mean=b.p.reduce((a,p)=>a+world.height(...p),0)/b.p.length
  const at=approach(b.id,0,0),bay=2.30452
  assert.ok(Math.abs(world.ground(...at(bay,.7))-mean-.31)<.01,'landing must meet the door')
  assert.ok(Math.abs(world.ground(...at(bay,1.14))-mean-.16)<.01,'lower tread must clear the slope')
  assert.equal(world.wall(...at(bay,1.44),.93),true)
  const p=new Player(world)
  p.place({...city.places[0],p:at(bay,3.4),target:at(bay,0)})
  for(let i=0;i<145;i++)p.tick(1/60,1,0,false,false,false)
  assert.ok(Math.abs(p.y-mean-.31)<.01)
  for(let i=0;i<145;i++)p.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.abs(p.y-world.height(p.x,p.z))<.02)
})

test('Alef has a narrow passage beyond the boulevard fence and around the corner',()=>{
  const b=world.city.buildings.find(b=>b.id===47497166)!
  const length=Math.hypot(b.p[4][0]-b.p[5][0],b.p[4][1]-b.p[5][1])
  const at=approach(b.id,4,1)
  for(const d of [12,9,6,2,-3])assert.equal(world.wall(...at(1.2,d),.32),false,'clear passage '+d)
  assert.equal(world.wall(...at(3.6,9),.32),true,'continued rail')
  assert.equal(world.wall(...at(-1,9),.32),true,'original rail')
  assert.equal(world.wall(...at(1.2,9),.93),true,'vehicles cannot fit')
  const entry=world.approaches.find(a=>a.buildingId===b.id)!
  for(const d of [11,9,6,2,-3])assert.ok(entry.paved(...at(1.2,d)),'paving '+d)
  assert.ok(length>60)
})

test('Alef diagonal crosses the extended railing through its own pedestrian opening',()=>{
  const at=approach(47497166,4,1)
  const front=world.approaches.find(a=>a.buildingId===47497166)!
  for(let u=2;u<34;u+=.25){
    if(Math.abs(u-28.2)>1)assert.ok(world.wall(...at(u,9),.32),'missing railing '+u)
    assert.ok(!world.wall(...at(u,11),.32),'blocked footway '+u)
  }
  for(let i=0;i<=90;i++){
    const t=Math.min(1,i/80)
    const point=at(1.56+26.64*t,-6.8+15.1*t+Math.max(0,i-80)*.32)
    assert.ok(front.paved(...point),'missing paving '+i)
    assert.ok(!world.wall(...point,.32),'blocked diagonal '+i)
  }
  assert.ok(world.wall(...at(28.2,9),.93))
})
