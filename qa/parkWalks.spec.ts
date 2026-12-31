import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest,inArea} from '../src/geography.ts'
import {parkWalks,isParkWalk} from '../src/parkWalks.ts'
import {lifeBasket} from '../src/lifePlan.ts'
import {promenade} from '../src/boulevard.ts'
import {nearStem} from '../src/stemClearance.ts'
import {offset} from '../src/benchPlan.ts'

const {world:w}=packedWorld
test('park walks keep pedestrian and vehicle lanes clear and have one owner per fixture',()=>{
  const seen=new Set<string>()
  const counts=new Map<string,number>()
  for(const c of [...w.cells.values()])for(const {x,z,a,kind} of parkWalks(w,c)){
    assert.equal(c,w.near(x,z))
    if(kind==='tree')assert.ok(!inArea(x,z,{type:'pedestrian',p:promenade}),'tree inside paved fountain apron')
    assert.ok(!seen.has(x+','+z))
    seen.add(x+','+z)
    for(const d of kind==='seat'?[-1,0,1]:[0]){
      const p=offset([x,z],a,d)
      assert.ok(!w.wet(...p)&&!w.wall(...p,.25))
      for(const e of c.edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.26)
    }
    const place=isParkWalk(x,z)?'bulvar':Math.hypot(x-462,z-725)<120?'balka':
      Math.hypot(x-537,z-1824)<180?'rainbow':Math.hypot(x-472,z-472)<230?'labour':'other'
    const k=place+'/'+kind
    counts.set(k,(counts.get(k)??0)+1)
  }
  console.log(Object.fromEntries(counts))
  for(const place of ['bulvar','balka','rainbow','labour','other'])assert.ok(counts.has(place+'/seat'),place)
})

test('paths on peripheral squares and boulevards also get resting places',()=>{
  const seats=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(p=>p.kind==='seat')
  for(const [x,z] of [[5717,6206],[-4093,-2705],[5504,5196],[4336,2861]]){
    assert.ok(seats.some(s=>Math.hypot(s.x-x,s.z-z)<90),String([x,z]))
  }
})

test('sparse civic walks have shade in gaps between mapped trees',()=>{
  const trees=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(p=>p.kind==='tree')
  for(const [x,z] of [[1846,460],[4314,2895],[5511,5211]]){
    const nearby=trees.filter(s=>Math.hypot(s.x-x,s.z-z)<100)
    assert.ok(nearby.length>=3,String(x))
  }
})

test('long pedestrian boulevards allow trees on both banks of the same station',()=>{
  const trees=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(t=>
    t.kind==='tree'&&Math.hypot(t.x+3990,t.z+2563)<180)
  assert.ok(trees.some(t=>trees.some(u=>w.near(u.x,u.z)===w.near(t.x,t.z)&&u.seed===t.seed&&Math.abs(Math.hypot(t.x-u.x,t.z-u.z)-9.8)<.01)))
})

test('seats on civic walks have a landing that faces the footway',()=>{
  const pads=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(t=>t.landing)
  assert.ok(pads.length>0)
  for(const t of pads){
    assert.equal(t.kind,'seat')
    assert.ok(!w.near(t.x,t.z).areas.some(a=>(a.type==='pedestrian'||a.type==='square')&&inArea(t.x,t.z,a)))
    const x=t.x+Math.sin(t.a)*1.03,z=t.z+Math.cos(t.a)*1.03
    assert.ok(!w.wall(x,z,.2)&&!w.wet(x,z))
  }
})

test('the rebuilt Pioneers garden has over forty seats inside its actual perimeter',()=>{
  const garden=w.near(5496,4424).areas.find(a=>a.type==='park'&&inArea(5496,4424,a))!
  const seats=[...w.cells.values()].flatMap(c=>parkWalks(w,c)).filter(f=>f.kind==='seat'&&inArea(f.x,f.z,garden))
  assert.ok(seats.length>=41,String(seats.length))
  for(const a of seats)for(const b of seats)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2.5)
})

test('the diagonal entrance to Festival square stays clear of perimeter seating',()=>{
  const a:[number,number]=[2056,1306],b:[number,number]=[2073,1298.4]
  for(const f of parkWalks(w,w.near(...a)))if(f.row){
    for(const d of [-1,0,1]){
      const q=offset([f.x,f.z],f.a,d)
      assert.ok(distance(q,nearest(...q,a,b))>1)
    }
  }
})

test('both rows of inferred park trees stay off paved squares across the city',()=>{
  const blocked=[]
  for(const c of [...w.cells.values()]){
    const paved=c.areas.filter(o=>o.type==='pedestrian'||o.type==='square')
    if(!paved.length)continue
    for(const {x,z,kind} of parkWalks(w,c)){
      if(kind==='tree'&&paved.some(o=>inArea(x,z,o)))blocked.push([Math.round(x),Math.round(z)])
    }
  }
  assert.equal(blocked.length,0,JSON.stringify(blocked))
})

test('inferred path lamps leave space for surveyed trees on either side of a page boundary',()=>{
  const conflicts=[]
  for(const c of [...w.cells.values()])for(const f of parkWalks(w,c)){
    if(f.kind==='lamp'&&!f.rail&&nearStem(w,f.x,f.z,1.35))conflicts.push(f.seed)
  }
  assert.deepEqual(conflicts,[])
})

test('the lamp on Zaitseva stays on the same path away from the displaced trunk',()=>{
  const fixture=parkWalks(w,w.near(1623,654)).find(t=>t.kind==='lamp'&&t.seed===1300740709)
  assert.ok(fixture)
  assert.ok(Math.hypot(fixture.x-1624.15,fixture.z-654.25)>3.3)
  assert.ok(Math.hypot(fixture.x-1623.44,fixture.z-653.95)<5)
})

test('hanging petunias stay on the inner lamp circuit around the Fountain of Life',()=>{
  const baskets=[...w.cells.values()].flatMap(c=>parkWalks(w,c))
    .filter(p=>p.kind==='lamp'&&lifeBasket(p.x,p.z))
  // Two opposite posts share a walk seed. Match supports by position.
  const posts=[[1382,521],[1384,538],[1413,498],[1419,526]]
  assert.equal(baskets.length,posts.length)
  for(const p of posts){
    assert.equal(baskets.filter(({x,z})=>Math.hypot(x-p[0],z-p[1])<1).length,1)
  }
})

test('each boulevard light beyond the fountains has one physical post and one ground source',async()=>{
  const {alleyStandards}=await import('../src/boulevard.ts')
  for(const [x,z] of alleyStandards){
    const cell=w.near(x,z)
    assert.equal(parkWalks(w,cell).filter(f=>f.kind==='lamp'&&f.x===x&&f.z===z).length,1)
    assert.equal(cell.bulbs?.filter(([u,v])=>u===x&&v===z).length,1)
    assert.ok(Math.hypot(x-19.28,z-454.73)>5.5)
  }
})
