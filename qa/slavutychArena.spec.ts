import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {aisle,aisles,arenaCampus,arenaFence,arenaLevel,arenaPoint,flightLength,rowsEnd,seatTop,sectorPlates,stands,standWorld,tread} from '../src/arenaPlan.ts'
import type {Point} from '../src/types.ts'
import {surveyWith} from './surveyWith.ts'

const read=(file:string)=>JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'))
const {city,world}=surveyWith('details'),obstacle=buildLandmarkObstacles(city)
const shut=(x:number,z:number)=>world.wall(x,z,.32)||obstacle(x,z,.32)

// Walks a line in 10 cm steps the way a pedestrian does, keeping the last height.
function walk(points:Point[],y=world.ground(...points[0],arenaLevel)){
  for(let i=1;i<points.length;i++){
    const [[a,b],[c,d]]=[points[i-1],points[i]],n=Math.ceil(Math.hypot(c-a,d-b)/.1)
    for(let k=1;k<=n;k++){
      const x=a+(c-a)*k/n,z=b+(d-b)*k/n,next=world.ground(x,z,y)
      assert.ok(!shut(x,z),`blocked on leg ${i} at ${x.toFixed(1)}, ${z.toFixed(1)}`)
      assert.ok(Math.abs(next-y)<.3,`step of ${(next-y).toFixed(2)} m on leg ${i}`)
      y=next
    }
  }
  return y
}

test('the pitch and the plaza around the stands are level',()=>{
  for(const u of [-34,0,34])for(const v of [-52,0,52])
    assert.ok(Math.abs(world.ground(...arenaPoint(u,v),arenaLevel)-arenaLevel)<.02)
  for(const s of stands)assert.ok(Math.abs(world.height(...standWorld(s,0,s.back+1))-arenaLevel)<.02,s.name)
})

test('a visitor walks from each street gate to the pitch',()=>{
  // West plaza, then the open corner under the north-west gallery.
  walk([[-1085,-1063],[-1076,-1063],arenaPoint(-84,-14),arenaPoint(-71,-36),arenaPoint(-65.5,-48.5),arenaPoint(-57,-55),arenaPoint(-43,-54),arenaPoint(-20,-40)])
  walk([[-1041,-1132],[-1036,-1128],arenaPoint(-47,-58),arenaPoint(-43,-54),arenaPoint(-20,-40)])
  walk([[-971,-946],[-968,-956],arenaPoint(44,80),arenaPoint(43,64),arenaPoint(36,57)])
})

test('every stand has two flights from the track to its top row, and its seats are solid',()=>{
  for(const s of stands)for(const k of s.stairs){
    const a=aisles(s)[k],foot=a+.8+flightLength(s)
    const at=(u:number,d:number)=>standWorld(s,u,d)
    const y=walk([at(foot+1,-.75),at(a,-.75),at(a,.7),at(a,rowsEnd(s)-.6)],arenaLevel)
    assert.ok(y-arenaLevel>seatTop(s)-.6,s.name)
    assert.equal(shut(...at(a+aisle/2+1,rowsEnd(s)/2)),s.name!=='north',s.name)
    // From below, a stand is a wall and never lifts anybody.
    assert.equal(world.ground(...at(a,6*tread),arenaLevel),world.height(...at(a,6*tread)))
  }
})

test('nothing else stands on the arena ground and the street fence keeps clear of the roads',()=>{
  const ring=city.campuses!.find(c=>c.id===arenaCampus)!.p
  const [l,r]=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0]))]
  const [t,b]=[Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))]
  const roofs=read('homeSurvey').filter((q:number[])=>q[2]/10>l&&q[2]/10<r+20&&q[3]/10>t&&q[3]/10<b)
  assert.deepEqual(roofs,[])
  for(const line of arenaFence)for(let i=1;i<line.length;i++)for(let k=0;k<=20;k++){
    const [a,c]=[line[i-1],line[i]],x=a[0]+(c[0]-a[0])*k/20,z=a[1]+(c[1]-a[1])*k/20
    const {edge,d}=world.street(x,z)
    assert.ok(!edge||d>edge.r.w/2+1.5,`${edge?.r.name} ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})

test('sector numbers run left to right from the pitch and close the circle at 16',()=>{
  const seen=(name:keyof typeof sectorPlates)=>sectorPlates[name].filter(Boolean).reverse()
  assert.deepEqual(seen('west'),[1,2,3,4,5])
  // The south stand repeats 1-3 next to the west corner.
  const ring=[...seen('west'),...seen('north'),...seen('east'),...seen('south').filter(n=>n>3)]
  assert.deepEqual(ring,Array.from({length:16},(_,i)=>i+1))
})
