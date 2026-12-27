import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,nearest,inArea} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {parkHedges} from '../src/labourPlanting.ts'
import {equipment} from '../src/labourRecreationPlan.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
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
