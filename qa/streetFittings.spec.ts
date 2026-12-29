import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest} from '../src/geography.ts'
import {seatBlocks} from '../src/benchPlan.ts'
import {poolSeats} from '../src/siteSeats.ts'
import {crossesIron} from '../src/cabinSound.ts'
import {streetFittings} from '../src/streetFittings.ts'

const {world:w}=packedWorld
test('fittings stay on their own page and off crossing and entrance axes',()=>{
  const seen=new Set<string>(),counts=new Map<string,number>()
  for(const c of [...w.cells.values()])for(const f of streetFittings(w,c)){
    const {x,z,kind}=f
    assert.equal(w.near(x,z),c)
    const id=x+','+z
    assert.ok(!seen.has(id),id)
    seen.add(id)
    counts.set(kind,(counts.get(kind)??0)+1)
    assert.ok(!w.wet(x,z)&&!w.wall(x,z,.24))
    if(kind==='seat'){
      assert.ok(!c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.9))
    }else if(kind!=='block'){
      const {edge,d}=w.street(x,z,false,true)
      // Both directions, including wheel paths spanning an adjacent cell.
      for(const side of [-1,1]){
        const u=Math.cos(f.angle)*side,v=Math.sin(f.angle)*side
        const a=x-.74*v,b=z+.74*u
        assert.ok(crossesIron(w,a-u,b-v,a+u,b+v),id)
      }
      assert.ok(edge&&!edge.r.bridge&&d<edge.r.w/2-.29,id)
    }
  }
  console.log(Object.fromEntries(counts))
  assert.equal(counts.get('block'),3)
  for(const kind of ['grate','lid','seat'])assert.ok((counts.get(kind)??0)>50,kind)
})

test('residential benches follow whole walks and keep the short links passable',()=>{
  const lengths=new Map(w.city.roads.map(r=>[r.id,r.p.slice(1).reduce((sum,p,i)=>sum+distance(p,r.p[i]),0)]))
  const short=new Set<number>(),gardens=new Set<number>()
  for(const c of [...w.cells.values()])for(const f of streetFittings(w,c)){
    if(f.kind!=='seat')continue
    assert.ok(f.seed>=0,'bench palette index')
    const {yardWalk:id,x,z,angle}=f
    if(id===undefined)continue
    const len=lengths.get(id)
    assert.ok(len!==undefined&&len>=24)
    if(f.seed%5<3)gardens.add(id)
    if(len>=35)continue
    assert.ok(!short.has(id),'one seat per short walk '+id)
    short.add(id)
    const edge=c.edges.find(e=>e.r.id===id&&e.start<=len/2&&e.start+e.len>len/2)!
    const t=(len/2-edge.start)/edge.len
    const px=edge.a[0]+t*(edge.b[0]-edge.a[0]),pz=edge.a[1]+t*(edge.b[1]-edge.a[1])
    assert.ok(Math.hypot(px-x+Math.sin(angle)*(edge.r.w/2+1.15),pz-z-Math.cos(angle)*(edge.r.w/2+1.15))<.001)
    for(const u of [-1,0,1]){
      const a=x+u*Math.cos(angle),b=z+u*Math.sin(angle)
      assert.ok(!c.edges.some(e=>distance([a,b],nearest(a,b,e.a,e.b))<e.r.w/2+.55),String(id))
    }
  }
  // The former examples, -1643627282 and -210604, only had seats staring at
  // a house, which #194 removed.
  assert.ok(short.has(1436222591)&&short.size>2)
  assert.ok(gardens.has(1436222591)&&gardens.size>50)
})

test('the full bench leaves a walking line around bends and across the boulevard',()=>{
  const blocked=new Set<number>()
  function check(x:number,z:number,yaw:number,length:number){
    for(const [u,v,radius] of seatBlocks([x,z],yaw,length)){
      for(const e of w.near(u,v).edges){
        if(e.r.bridge||!['footway','pedestrian','path','steps'].includes(e.r.type))continue
        if(distance([u,v],nearest(u,v,e.a,e.b))<radius+.32)blocked.add(e.r.id)
      }
    }
  }
  for(const c of w.cells.values())for(const f of streetFittings(w,c)){
    if(f.kind==='seat')check(f.x,f.z,-f.angle,2)
  }
  assert.equal(poolSeats.length,6)
  for(const [x,z,yaw] of poolSeats)check(x,z,yaw,1.98)
  assert.deepEqual([...blocked],[])
  // Keep the original bench at each affected bend, within one path width
  // plus the two setbacks, even if its safe side has changed.
  for(const [seed,x,z] of [
    [797316761,-1126.92,-1426.48],[502444643,-2883.4,-1220.33],[674897659,4350.82,3756.19],
    [213139417,-4447.22,-2036.96],[1551796963,8856.3,-3142.34],[112049912,-6254.26,2260.06],
    [230640109,5078.57,7651.02]
  ])assert.ok(streetFittings(w,w.near(x,z)).some(f=>f.kind==='seat'&&f.seed===seed&&Math.hypot(x-f.x,z-f.z)<4.2),String(seed))
})
