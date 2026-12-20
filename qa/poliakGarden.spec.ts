import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {beds,plantings,pavedAtPoliak} from '../src/aprilPlan.ts'
import {squareSeats,seatBin} from '../src/siteSeats.ts'
import {World,inside,distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City,Point} from '../src/types.ts'

const raw:City=JSON.parse(readFileSync('data/city.json','utf8')),w=new World(raw)
const basins=raw.items.filter(a=>a.type==='fountain')
const square=basins.filter(({p:[x,z]})=>x>0&&x<205&&z> -520&&z< -350)

// A radius in the paving predicate cannot find a missing bed or distinguish
// separate gaps. These are field points registered independently from M2000.
test('both basin fronts retain the walkways between their seven garden plots',()=>{
  assert.equal(square.length,2)
  assert.deepEqual(basins.filter(f=>pavedAtPoliak(...f.p)),square)
  const centres:Point[]=[[74,-415],[85,-411],[95,-407],[122,-395],[146.12,-475.84],[167.12,-446.84],[176.12,-434.84]]
  const paths:Point[]=[[78,-413],[91,-408.5],[98.1,-405],[162.27,-454.64],[172.12,-440.74]]
  const matches=centres.map(p=>beds.find(b=>inside(...p,b)))
  assert.ok(matches.every(Boolean))
  assert.equal(new Set(matches).size,7)
  for(const p of paths){
    assert.ok(pavedAtPoliak(...p),String(p))
    assert.ok(!beds.some(b=>inside(...p,b)),String(p))
  }
})

test('the two photographed rows and seats leave a clear paved ring and door approaches',()=>{
  const hit=buildLandmarkObstacles(w.city)
  const seats=squareSeats.map(([x,z]):Point=>[x,z])
  for(const [x,z,h] of plantings){
    const p:Point=[x,z]
    assert.ok(beds.some(b=>inside(x,z,b)),String(p))
    assert.ok(h>=3.1&&h<=9)
    assert.ok(square.every(f=>distance(f.p,p)>5.83))
    assert.ok(!w.wall(x,z,1.45)&&!w.wet(x,z))
    assert.ok(hit(x,z,.12),'trunk missing at '+p)
    assert.ok(seats.every(q=>distance(p,q)>1.71),String(p))
  }
  for(const p of seats){
    assert.ok(!beds.some(b=>inside(...p,b)),String(p))
    assert.ok(!w.wall(...p,1.2)&&pavedAtPoliak(...p)&&!hit(...p,.5),String(p))
    assert.ok(square.every(f=>distance(f.p,p)>6.38))
  }
  for(const f of square)for(const bed of beds){
    for(const [i,p] of bed.entries()){
      const q=nearest(...f.p,p,bed[(i+1)%bed.length])
      assert.ok(distance(f.p,q)>5.4,'narrow by fountain '+q)
    }
  }
})

test('the square fountains use ballistic jets, with every outlet and full spray inside the basin',async()=>{
  const plan=await import('../src/sprayPlan.ts')
  assert.ok('poliakJets' in plan)
  const jets=plan.poliakJets()
  assert.equal(basins.length,24)
  assert.equal(jets.filter(j=>Math.hypot(j.dx,j.dz)>2).length,32)
  for(const jet of jets){
    const {x,z,height,crest,dx,dz,spread,count}=jet
    assert.ok(crest>height&&height>=0&&crest<3.35)
    assert.ok(Math.hypot(x+dx,z+dz)+spread+.08<4.08)
    assert.ok(Number.isInteger(count)&&count>0)
  }
  const peak=Math.max(...jets.map(j=>j.crest))
  assert.ok(peak>2.68&&peak<3.2)
  assert.ok(jets.reduce((n,j)=>n+j.count,0)<12000)
})

test('granite rows flank the avenue and return along both side streets without blocking a crossing',async()=>{
  const plan=await import('../src/aprilPlan.ts')
  assert.ok('squarePosts' in plan)
  const posts=plan.squarePosts(raw)
  assert.ok(posts.length>72)
  assert.equal(new Set(posts.map(p=>p.road)).size,4)
  const hit=buildLandmarkObstacles(w.city)
  for(const {p,road} of posts){
    assert.ok(hit(...p,.05),String(p))
    assert.ok(!w.wall(...p,1.02)&&!w.wet(...p))
    const carriageway=raw.roads.find(r=>r.id===road)!
    assert.ok(carriageway.p.some((q,i)=>i>0&&Math.abs(distance(p,nearest(...p,q,carriageway.p[i-1]))-carriageway.w/2)<1.38))
    assert.ok(posts.every(q=>p===q.p||distance(p,q.p)>1.41))
    assert.ok(square.every(f=>distance(f.p,p)>5.46))
    assert.ok(raw.items.every(i=>!['crossing','bus_stop'].includes(i.type)||distance(p,i.p)>3.17))
  }
})


test('the sapling by the 173 door leaves the photographed corner sign visible',()=>{
  const end=plantings.filter(([x,z])=>x>125&&z> -400)
  assert.equal(end.length,1)
  const [[x,z,h]]=end
  assert.ok(h<3.6&&x<136&&z< -385)
  assert.ok(!beds.slice(0,3).some(b=>inside(x,z,b)))
})

test('the metal baskets beside the stone seats clear both squares and their through paths',()=>{
  const hit=buildLandmarkObstacles(w.city)
  const bins=squareSeats.map(s=>seatBin(...s))
  assert.equal(bins.length,6)
  for(const [i,p] of bins.entries()){
    const [x,z,a]=squareSeats[i]
    assert.ok(distance([x,z],p)>1.45&&distance([x,z],p)<1.78)
    assert.ok(Math.abs((x-p[0])*Math.sin(a)+(z-p[1])*Math.cos(a))<.3)
    assert.ok(!w.wall(...p,.36)&&!hit(...p,.4),String(p))
    assert.ok(pavedAtPoliak(...p)&&!beds.some(b=>inside(...p,b)),String(p))
    assert.ok(square.every(f=>distance(f.p,p)>6.09),String(p))
    assert.ok(plantings.every(([u,v])=>distance([u,v],p)>1.15))
  }
})

test('all thirty-two feeder streams end in the photographed ring and crest before the impact',async()=>{
  const {poliakJets,waterPath}=await import('../src/sprayPlan.ts')
  const streams=poliakJets().filter(j=>Math.hypot(j.dx,j.dz)>2)
  assert.equal(streams.length,32)
  for(const j of streams){
    assert.deepEqual(waterPath(j,0),[j.x,j.height,j.z])
    const [x,y,z]=waterPath(j,1)
    assert.ok(Math.abs(y)<.0001&&Math.hypot(x,z)>3.54&&Math.hypot(x,z)<3.73)
    const heights=Array.from({length:101},(_,i)=>waterPath(j,i/100)[1])
    const max=Math.max(...heights)
    assert.ok(Math.abs(j.crest-max)<.005)
    assert.ok(heights.indexOf(max)<50)
  }
})
