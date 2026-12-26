import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance} from '../src/geography.ts'
import {route} from '../src/games/route.ts'
import {along,gps,metres,navigation} from '../src/navigation.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const heading=(a:Point,b:Point)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const start:Point=[69,-478]
// Counts searches over the real streets, or over a fixed line.
function rig(line?:Point[]){
  const calls:Point[]=[]
  const nav=navigation(world,(w,from,to)=>{calls.push(from);return line??route(w,from,to)})
  return {nav,calls}
}

test('a pin on every listed place gives a road route, and driving it ends at the pin with one search',()=>{
  for(const place of world.city.places){
    // The oak stands off the map and is reached from the list, not by road.
    if(place.id==='april'||place.id==='oak')continue
    const {nav,calls}=rig()
    let now=0,way=nav.frame(start,0,place.p,now)
    assert.ok(way,place.id)
    const path=way.guide.path
    assert.equal(way.arrived,false,place.id)
    assert.ok(way.guide.metres>=distance(start,place.p)-30,place.id+' follows the streets')
    let s=0,length=0
    for(let i=1;i<path.length;i++)length+=distance(path[i-1],path[i])
    let left=way.guide.metres
    while(!way!.arrived&&s<length){
      s+=5;now+=300
      const pos=along(path,s)
      way=nav.frame(pos,heading(pos,along(path,s+3)),place.p,now)
      assert.ok(way)
      assert.ok(way.guide.metres<left+1e-6,place.id+' counts down')
      left=way.guide.metres
    }
    assert.ok(way!.arrived,place.id+' is reached')
    assert.equal(calls.length,1,place.id+' needs no new search on the line')
  }
})

test('the route is searched again only off the line and at most every two seconds',()=>{
  const goal:Point=[0,-1000]
  const {nav,calls}=rig([[0,0],[0,-1000]])
  nav.frame([0,0],0,goal,0)
  for(let t=100;t<9000;t+=100)nav.frame([12,-t/50],0,goal,t)
  assert.equal(calls.length,1,'a wide street is not a detour')
  const from=9000
  for(let t=from;t<=from+10000;t+=100)nav.frame([60+(t-from)/20,-180],0,goal,t)
  assert.ok(calls.length>=5&&calls.length<=7,String(calls.length))
})

test('a start away from the road is not a detour, and an unreachable pin is not searched every tick',()=>{
  const goal:Point=[0,-1000],yard=rig([[0,0],[0,-1000]])
  for(let t=0;t<20000;t+=100)yard.nav.frame([80,0],0,goal,t)
  assert.equal(yard.calls.length,1)
  let calls=0
  const lost=navigation(world,()=>{calls++;return undefined})
  for(let t=0;t<20000;t+=100)assert.equal(lost.frame([5,5],0,goal,t),undefined)
  assert.equal(calls,1)
  lost.frame([5,5+gps.retry+1],0,goal,20000)
  assert.equal(calls,2)
})

test('a new pin or a reset plans at once',()=>{
  const {nav,calls}=rig()
  const [a,b]=world.city.places.filter(p=>p.id==='dk'||p.id==='festival')
  nav.frame(start,0,a.p,0);nav.frame(start,0,b.p,10)
  assert.equal(calls.length,2)
  nav.reset();nav.frame(start,0,b.p,20)
  assert.equal(calls.length,3)
})

test('turns name the side, their distance and a wrong direction',()=>{
  const goal:Point=[300,-300]
  const {nav}=rig([[0,0],[0,-200],[200,-200],[200,-300],goal])
  const right=nav.frame([0,-50],0,goal,0)!
  assert.deepEqual([right.turn,Math.round(right.ahead!)],['right',150])
  const left=nav.frame([100,-200],Math.PI/2,goal,100)!
  assert.deepEqual([left.turn,Math.round(left.ahead!)],['left',100])
  assert.equal(nav.frame([100,-200],-Math.PI/2,goal,200)!.turn,'back')
  const last=nav.frame([200,-250],0,goal,300)!
  assert.deepEqual([last.turn,last.ahead],['ahead',undefined])
})

test('a pin right on the carriageway keeps the turn before it',()=>{
  const nav=navigation(world),way=nav.frame([436.09,-176.59],2.27,[463.96,-123.18],0)!
  assert.equal(way.turn,'right')
  assert.ok(Math.abs(way.ahead!-55.6)<1,String(way.ahead))
})

test('a gentle bend is no turn and a rounded kerb is one',()=>{
  const goal:Point=[500,-500]
  const arc=(r:number,steps:number):Point[]=>Array.from({length:steps+1},(_,i)=>{
    const a=i/steps*Math.PI/2
    return [r-r*Math.cos(a),-100-r*Math.sin(a)]
  })
  const count=(line:Point[])=>{
    const {nav}=rig(line),seen=new Set<number>()
    let length=0
    for(let i=1;i<line.length-1;i++)length+=distance(line[i-1],line[i])
    for(let s=0,t=0;s<length;s+=4,t+=100){
      const way=nav.frame(along(line,s),heading(along(line,s),along(line,s+2)),goal,t)!
      if(way.ahead!==undefined)seen.add(Math.round((s+way.ahead)/10))
    }
    return seen.size
  }
  assert.equal(count([[0,0],...arc(200,30),[400,-300],goal]),0)
  assert.equal(count([[0,0],...arc(8,6),[300,-108],goal]),1)
  assert.equal(count([[0,0],...arc(28,12),[300,-128],goal]),1,'a slip road')
})

test('arrival waits for the car: a pin across the yard from a parked car stays',()=>{
  const goal:Point=[60,-200],line:Point[]=[[0,0],[0,-200],goal]
  const parked=rig(line).nav.frame([0,-198],0,goal,0)!
  assert.equal(parked.arrived,false)
  const {nav}=rig(line)
  assert.equal(nav.frame([0,0],0,goal,0)!.arrived,false)
  assert.equal(nav.frame([0,-120],0,goal,100)!.arrived,false)
  const there=nav.frame([0,-192],0,goal,200)!
  assert.ok(there.arrived)
  assert.equal(there.walk,60)
  // Beyond a short walk the pin outlives the drive.
  const far:Point=[400,-200],{nav:park}=rig([[0,0],[0,-200],far])
  park.frame([0,0],0,far,0)
  assert.equal(park.frame([0,-120],0,far,100)!.arrived,false)
  assert.equal(park.frame([0,-199],0,far,200)!.arrived,false)
})

test('distances read as metres, then as kilometres with a comma',()=>{
  assert.deepEqual([7.4,99.6,123,994,996,1240,12380].map(metres),['7 м','100 м','120 м','990 м','1,0 км','1,2 км','12,4 км'])
})
