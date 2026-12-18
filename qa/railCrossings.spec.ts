import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import crossings from '../data/railCrossings.json' with {type:'json'}
import {cityPayload} from '../cityPayload.mjs'
import {distance,nearest,World} from '../src/geography.ts'
import {kerbStones} from '../src/kerbRun.ts'
import {kerbSections} from '../src/kerbDetail.ts'
import {railCrossingCut} from '../src/railCrossings.ts'
import {looseRoad} from '../src/roadFinish.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

test('conventional road and rail crossings lower the kerbs beside both rails at the same LOD boundaries',()=>{
  const visible=new Set<number>()
  for(const {node,p,roads,rails} of crossings){
    const point:Point=[p[0],p[1]],cell=w.near(...point)
    const track=cell.edges.filter(e=>e.r.type==='rail'&&!e.r.bridge&&rails.includes(e.r.id))
    const drives=cell.edges.filter(e=>roads.includes(e.r.id)&&!e.r.bridge)
    assert.ok(track.some(e=>distance(nearest(...point,e.a,e.b),point)<1),String(node))
    assert.ok(drives.some(e=>distance(nearest(...point,e.a,e.b),point)<1),String(node))
    for(const e of drives){
      if(e.r.w<5.4||looseRoad(e.r)||e.r.id===163288101||e.r.id===362227739)continue
      for(const s of kerbStones(e)){
        if(distance([s.x,s.z],point)>e.r.w+5)continue
        if(!track.some(t=>distance(nearest(s.x,s.z,t.a,t.b),[s.x,s.z])<1.05))continue
        const cut=(x:number,z:number)=>railCrossingCut(w.near(x,z),e.r,x,z)
        assert.ok(cut(s.x,s.z),String(node))
        for(const near of [true,false]){
          const sections=kerbSections(s,near,cut)
          assert.ok(sections.some(a=>a.lowA||a.lowB),String(node))
        }
        visible.add(node)
      }
    }
  }
  assert.equal(crossings.length,47)
  assert.ok(visible.size>=34)
  for(const node of [1237327037,3598200077,293221219,429412334])assert.ok(visible.has(node),String(node))
})

test('a crossing node cannot cut an unrelated road, bridge or tram',()=>{
  const site=crossings.find(s=>s.node===1237327037)!
  const [x,z]=site.p,cell=w.near(x,z)
  const road=cell.edges.find(e=>site.roads.includes(e.r.id))!.r
  assert.ok(railCrossingCut(cell,road,x,z))
  assert.equal(railCrossingCut(cell,{...road,id:-1},x,z),false)
  assert.equal(railCrossingCut(cell,{...road,bridge:true},x,z),false)
  const edges=cell.edges.filter(e=>e.r.type==='rail').map(e=>({...e,r:{...e.r,type:'tram'}}))
  assert.equal(railCrossingCut({...cell,edges},road,x,z),false)
})
