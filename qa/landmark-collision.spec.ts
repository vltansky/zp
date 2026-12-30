import {isDrive} from '../src/geography.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {City} from '../src/types.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity
const blocked=buildLandmarkObstacles(city)

test('the sign, tower and freestanding fountain bowls obstruct the player',()=>{
  assert.ok(blocked(474.32,-111.44,.32))
  assert.ok(blocked(472.04,-108.65,.32))
  assert.ok(!blocked(471.15,-107.56,.32))
  assert.ok(!blocked(376.65,922.11,.32))
  assert.ok(blocked(460.75,724.27,.32))
  for(const i of city.items)if(i.type==='fountain')assert.ok(blocked(...i.p,.32))
})

test('spawn clearance and Damba barriers leave room to drive down the avenue',()=>{
  for(const p of city.places)assert.ok(!blocked(...p.p,.32),p.id)
  const stretch=city.roads.filter(r=>r.name==='Вознесенівський узвіз'&&!r.bridge)
  assert.ok(stretch.length>2)
  for(const r of stretch){
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[u,v]=r.p[i],len=Math.hypot(u-x,v-z)
      if(len<1)continue
      const a=(x+u)*.5,b=(z+v)*.5
      assert.ok(!blocked(a,b,.93),String(r.id))
      assert.ok(blocked(a-6.55*(v-z)/len,b+6.55*(u-x)/len,.32),String(r.id))
    }
  }
})

test('Damba bridge decks keep rail collisions across changes in elevation',()=>{
  const bridges=city.roads.filter(r=>r.name==='Вознесенівський узвіз'&&r.bridge)
  assert.ok(bridges.length>=2)
  for(const r of bridges){
    const [x,z]=r.p[0],[u,v]=r.p[1],len=Math.hypot(u-x,v-z)
    const a=(x+u)/2,b=(z+v)/2,edge=r.w*.5+1.59
    assert.ok(!blocked(a,b,.93))
    assert.ok(blocked(a-edge*(v-z)/len,b+edge*(u-x)/len,.32))
  }
})

test('all drivable centrelines stay clear of added landmark obstacles',()=>{
  for(const road of city.roads){
    if(!isDrive(road))continue
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i]
      const steps=Math.ceil(Math.hypot(u-x,v-z)/.75)
      for(let j=0;j<=steps;j++){
        const a=x+(u-x)*j/steps,b=z+(v-z)*j/steps
        if(blocked(a,b,.93))assert.fail('Car blocked on '+road.id+' at '+[a,b])
      }
    }
  }
})

test('the median blocks deck traffic without closing the road below',async()=>{
  const {axis,midline,roadLevel}=await import('../src/damba.ts')
  const p=axis(258,midline(258))
  assert.ok(blocked(...p,.32,roadLevel(258)))
  assert.ok(!blocked(...p,.32,roadLevel(258)-8))
})

// Reference values recorded from the allocating version of the same check. On
// 25.12.2026 only the Sich changed: its huts, carts and palisade became solid.
// Slavutych Arena then added its own probes. Without them the old values held:
// 53849, 1036014163. Planters on the beach square added 151 hits.
// The town portals on Poliak square added 78.
// The third ring, on 30.12.2026, added 58.
// Moved to the station on 31.12.2026: those 136 are gone, 184 came in there.
// Metalurhiv added 324 hits, all inside the new median fixtures.
test('barriers answer the same at every probed point of the city',()=>{
  let hits=0,hash=0
  const probe=(x:number,z:number,r:number,height?:number)=>{
    const hit=blocked(x,z,r,height)
    if(hit)hits++
    hash=Math.imul(hash,31)+(hit?1:2)|0
  }
  const fountains=city.items.filter(i=>i.type==='fountain').map(i=>i.p)
  const spots=[...city.places.map(p=>p.p),...fountains.filter(([x])=>x>=-4714),
    [14.23,-336.79],[191,-430],[3227,2024],[474,-111]] as [number,number][]
  const sample=([px,pz]:[number,number])=>{
    for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
      const x=px+i*.83,z=pz+j*.79
      probe(x,z,.32);probe(x,z,1.1,0);probe(x,z,.9,40)
    }
  }
  spots.forEach(sample)
  assert.deepEqual([hits,hash],[56414,-1093466818])
  // The two new bowls west of the old map edge must not change any older probe.
  fountains.filter(([x])=>x< -4714).forEach(sample)
  assert.deepEqual([hits,hash],[59447,-1590949673])
})
