import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Player} from '../src/motion.ts'
import {frame} from '../src/mapDetail.ts'
import {landingShops,passages,shopSill,shopSpan} from '../src/platforms.ts'
import {headroom,invert,profile,subways,Walkway,stairPace,stairSkip} from '../src/underpass.ts'
import {stallPlan} from '../src/passageStalls.ts'
import type {Point} from '../src/types.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details').world
const mouth=(i:number,sign:number)=>frame(passages[i])(sign*(passages[i].portal!.length/2+1),0)
const centre=(i:number)=>passages[i].p[0]
const between=(a:Point,b:Point):Point=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
function walk(p:Player,[x,z]:Point){
  p.yaw=Math.atan2(x-p.x,p.z-z)
  p.speed=0
  for(let i=0;i<3500;i++){
    if(Math.hypot(p.x-x,p.z-z)<.045)return
    const y=p.y
    p.tick(.01,1,0,false,false,false)
    assert.ok(Math.abs(y-p.y)<.035,'vertical snap '+(p.y-y))
  }
  assert.fail('blocked at '+[p.x,p.z]+' heading to '+[x,z])
}

for(const [name,route] of [
  ['Ukraina west',[mouth(0,-1),centre(0),centre(1),mouth(1,-1)]],
  ['Ukraina east',[mouth(0,1),centre(0),centre(1),mouth(1,1)]],
  ['Stalevariv',[mouth(2,1),centre(2),centre(3),mouth(3,-1)]]
] as [string,Point[]][])for(const reverse of [false,true]){
  test(name+' continuous walking under traffic '+(reverse?'reverse':'forward'),()=>{
    const p=new Player(world)
    const [a,b,c,d]=reverse?[...route].reverse():route
    p.place({...world.city.places[0],p:a,target:b})
    walk(p,b)
    const mid=between(b,c)
    walk(p,mid)
    const surface=world.ground(...mid)
    assert.ok(surface-p.y>3)
    assert.ok(p.belowStreet)
    assert.equal(p.toggle(),false)
    p.obstacle=()=>true
    assert.ok(p.free(...mid))
    assert.ok(!p.free(mid[0]+6,mid[1]+6))
    p.obstacle=()=>false
    walk(p,c)
    walk(p,d)
    assert.equal(p.belowStreet,false)
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<.03)
  })
}

// Online another player's game moves the passers-by, and one of them can stop
// inside this player. It held people in the Stalevariv gallery for good (#882).
test('a passer-by who stops inside the player does not hold them underground',()=>{
  for(const plan of subways){
    const p=new Player(world),[x,z]=plan.point(plan.length/2)
    p.passage=new Walkway(plan,world.height)
    p.x=x;p.z=z;p.y=p.passage.floor
    p.people=(a,b,r)=>Math.hypot(a-x-.2,b-z-.1)<r+.31
    assert.ok(!p.free(p.x,p.z))
    p.yaw=plan.angle+Math.PI/2
    for(let i=0;i<120;i++)p.tick(1/60,1,0,false,false,false)
    assert.ok(Math.hypot(p.x-x,p.z-z)>1.5,'held at '+[p.x,p.z])
    assert.ok(p.belowStreet&&p.y===p.passage!.floor)
  }
})

for(const plan of subways){
  test('ordinary walking keeps a brisk stair cadence through underpass '+plan.id,()=>{
    const passage=new Walkway(plan,world.height)
    for(const flight of passage.stairs)for(const run of [0,1])for(const direction of [-1,1]){
      const p=new Player(world)
      const u=flight.start(run)+flight.span/2
      const [x,z]=flight.point(u)
      const [toX,toZ]=flight.point(u+direction)
      p.x=x;p.z=z;p.y=flight.level(u)
      p.passage=passage
      p.yaw=Math.atan2(toX-x,z-toZ)
      for(let i=0;i<40;i++)p.tick(.01,1,0,false,false,false)
      const cadence=p.speed/flight.tread
      assert.ok(direction*(flight.local(p.x,p.z)[0]-u)>.2,'player travelled along the stairs')
      assert.ok(cadence>4.4&&cadence<5,'stair cadence '+cadence)
      assert.ok(Math.abs(p.y-flight.level(flight.local(p.x,p.z)[0]))<.001)
    }
  })
}

test('running takes both flights of every underpass two treads at a time',()=>{
  for(const plan of subways){
    const passage=new Walkway(plan,world.height)
    for(const flight of passage.stairs)for(const run of [0,1]){
      const p=new Player(world),u=flight.start(run)+flight.span/2
      const [x,z]=flight.point(u),[toX,toZ]=flight.point(u-1)
      p.x=x;p.z=z;p.y=flight.level(u);p.passage=passage
      p.yaw=Math.atan2(toX-x,z-toZ)
      for(let i=0;i<30;i++)p.tick(.01,1,0,true,false,false)
      const cadence=p.speed/flight.tread
      assert.ok(cadence>9&&cadence<10.5,'running cadence '+cadence)
      assert.equal(stairSkip(p.speed,flight.tread),2)
      assert.equal(stairSkip(flight.tread*stairPace.walk,flight.tread),1)
    }
  }
})

test('shops line the galleries without touching the walkway or the stairs',()=>{
  for(const s of subways){
    const sections=Math.round((s.length-(s.straight?0:(s.flights[0].width+s.flights[1].width)/2))/4.18)
    const plan=stallPlan(s.straight,sections)
    assert.ok(plan.length>=4)
    assert.equal(new Set(plan.map(p=>p.side+':'+p.j)).size,plan.length)
    assert.ok(plan.every(p=>p.j>=0&&p.j<sections))
    if(s.straight)assert.ok(plan.every(p=>p.j>0&&p.j<sections-1)&&new Set(plan.map(p=>p.side)).size===2)
    // The walkway keeps its full width next to every shop.
    const passage=new Walkway(s,world.height)
    for(const v of [-1,1])assert.ok(passage.sample(...s.point(s.length/2,v*(s.width/2-.4))))
  }
})

test('ordinary walking recovers its street speed on the level gallery',()=>{
  const p=new Player(world)
  const a=mouth(2,1),b=centre(2)
  p.place({...world.city.places[0],p:a,target:b})
  walk(p,b)
  walk(p,between(centre(2),centre(3)))
  assert.ok(p.speed>1.6)
})

test('Stalevariv shops sit over the low ends and leave full stair headroom',()=>{
  const s=subways[1]
  assert.equal(landingShops.size,2)
  for(const f of s.flights){
    const shop=landingShops.get(f.r.id)!
    assert.equal(shop.sign,f.sign)
    assert.equal(shop.name,f.sign===1?'MOYO':'АЛЛО')
    const stairs=profile(f,world.height,invert(s,world.height))
    assert.ok(stairs.level(shopSpan)+headroom<=world.height(...f.r.p[0])+shopSill)
  }
})
