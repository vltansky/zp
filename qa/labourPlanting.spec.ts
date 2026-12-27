import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,nearest,inArea} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {parkHedges} from '../src/labourPlanting.ts'
import {equipment} from '../src/labourRecreationPlan.ts'
import type {Point} from '../src/types.ts'

const {world:w}=surveyWorld
const cells=[w.at(4,3),w.at(4,4)]
const fixtures=cells.flatMap(c=>parkWalks(w,c))
test('both clipped verges leave entrances to the playground and the courts',()=>{
  const path=w.city.roads.find(r=>r.id===1354158881)!
  assert.ok(parkHedges.length>=8)
  const [a,b]=path.p.slice(-3,-1)
  for(const d of parkHedges){
    assert.equal(cells.flatMap(c=>c.details).filter(f=>f.id===d.id).length,1,d.id)
    for(const [x,z] of d.p){
      assert.ok(distance([x,z],nearest(x,z,a,b))>path.w/2+.6,d.id)
      for(const e of w.near(x,z).edges)
        assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+.51,d.id+' '+e.r.id)
    }
  }
  for(const z of [487,495,539,574]){
    for(const {p} of parkHedges)assert.ok(z<p[0][1]-1||z>p[1][1]+1,String(z))
  }
})

test('street-side trees shade the crossing and workout pad without growing in either walk',()=>{
  const trees=fixtures.filter(t=>t.kind==='tree'&&t.x>=565&&t.x<597&&t.z>478&&t.z<590)
  assert.ok(trees.filter(t=>t.z<502&&t.z>494).length>=3)
  assert.ok(trees.filter(t=>t.z>530&&t.z<560).length>=5)
  for(const f of trees){
    const p:Point=[f.x,f.z]
    const c=w.near(...p)
    assert.ok(!c.areas.some(a=>a.type==='pitch'&&inArea(...p,a)),String(p))
    for(const e of c.edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.4,p+' '+e.r.id)
    for(const [,x,z] of equipment)assert.ok(distance(p,[x,z])>1.8,String(p))
    for(const h of parkHedges)assert.ok(distance(p,nearest(...p,h.p[0],h.p[1]))>.65,String(p))
  }
})

test('each tall park planting clears the same obstacles as the canopy survey',()=>{
  for(const t of fixtures)if(t.kind==='tree'&&t.shade){
    assert.ok(!w.wall(t.x,t.z,.4)&&!w.wet(t.x,t.z),String([t.x,t.z]))
  }
})

test('the 273° crossing keeps three projected trunks to the left of the tractor and dense cover behind it',()=>{
  const trees=fixtures.filter(t=>t.kind==='tree'&&t.shade)
  // Horizontal field is 30.102404° in the street capture. Check fractions
  // rather than pixel offsets so the source can be viewed at any size.
  const projection=(x:number,z:number)=>{
    const a=Math.atan2(x-602.4392,494.30628-z)+87*Math.PI/180
    return .5+Math.tan(a)/(2*Math.tan(15.051202*Math.PI/180))
  }
  const edge=trees.filter(t=>t.z>495&&t.z<498&&t.x>560&&t.x<586)
    .sort((a,b)=>b.x-a.x)
  assert.equal(edge.length,3)
  for(const [i,t] of edge.entries()){
    const u=projection(t.x,t.z)
    assert.ok(Math.abs(u-[.20,.27,.33][i])<.03,String(u))
  }
  assert.ok(trees.filter(t=>t.x>522&&t.x<546&&t.z>477&&t.z<512).length>=9)
  assert.ok(trees.filter(t=>t.x>532&&t.x<551&&t.z>=512&&t.z<530).length>=4)
})

test('the 236 degree view reaches the north tyre through the break in both hedges',()=>{
  const [,x,z]=equipment.find(([kind])=>kind==='tyres')!
  const eye:Point=[601.69,538.89],target:Point=[x,z-3.2]
  for(const {id,p} of parkHedges){
    const t=(eye[0]-p[0][0])/(eye[0]-target[0])
    const depth=eye[1]+t*(target[1]-eye[1])
    assert.ok(depth<p[0][1]-.6||depth>p[1][1]+.6,id)
  }
})
