import {bowls,depression,yardMarks} from '../src/yardWear.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {asphaltRepairs,finishFor,looseRoad,wheelOffsets} from '../src/roadFinish.ts'
import type {Road} from '../src/types.ts'

const roads:Road[]=JSON.parse(readFileSync('data/city.json','utf8')).roads
const byId=(id:number)=>roads.find(r=>r.id===id)!

test('mapped surfaces override assumptions based on road hierarchy',()=>{
  assert.equal(finishFor(byId(371204294)),'earth')
  assert.equal(finishFor(byId(973606347)),'gravel')
  assert.equal(finishFor(byId(1451573421)),'asphalt')
  assert.equal(finishFor(byId(1083972676)),'plates')
  assert.equal(finishFor(byId(1083968932)),'pavers')
  assert.equal(finishFor(byId(277248101)),'sand')
  assert.equal(finishFor({...byId(277248101),surface:'concrete'}),'concrete')
  assert.equal(finishFor(byId(1414927942)),'compacted')
})

test('dirt and gravel lack asphalt lane paint and kerbs, while hand-built courts keep their finish',()=>{
  for(const s of ['ground','unpaved','sand','gravel','dirt','compacted']){
    assert.ok(looseRoad({...byId(371204294),surface:s}))
  }
  assert.equal(finishFor(byId(528866314)),'authored')
  assert.equal(finishFor(byId(31960621)),'authored')
  assert.equal(finishFor(byId(36577543)),'authored')
  assert.equal(finishFor(byId(372796971)),'bridge')
  for(const r of roads.filter(r=>r.surface&&!r.bridge)){
    assert.ok(finishFor(r)!=='unknown')
  }
})

test('tyre tracks stay inside mapped lanes on narrow drives and multi-lane streets',()=>{
  assert.deepEqual(wheelOffsets({...byId(371204294),w:2.1}),[])
  assert.equal(wheelOffsets({...byId(371204294),w:3.2}).length,2)
  assert.equal(wheelOffsets({...byId(371204294),w:10.05,lanes:3}).length,6)
  for(const r of roads){
    const offsets=wheelOffsets(r)
    assert.ok(offsets.length<=16)
    for(let i=0;i<offsets.length;i++){
      assert.ok(Math.abs(offsets[i])<r.w/2-.24)
      if(i>0)assert.ok(offsets[i]-offsets[i-1]>.48)
    }
  }
})

test('repairs replay across pages and fit the asphalt even at bends and short segment ends',()=>{
  const counts={edge:0,rut:0,cut:0}
  const plan=(r:Road)=>{
    const result:Parameters<Parameters<typeof asphaltRepairs>[1]>[0][]=[]
    asphaltRepairs(r,p=>result.push(p))
    return result
  }
  for(const r of roads){
    const repairs=plan(r)
    if(!repairs.length)continue
    assert.equal(finishFor(r),'asphalt')
    assert.ok(!r.footway&&!r.bridge&&r.w>=3&&(r.type!=='service'||r.w>=5.4))
    assert.deepEqual(plan(r),repairs)
    for(const {kind,x,z,length,width,angle} of repairs){
      counts[kind]++
      // Include both 1 m gutters when checking the mobile texture budget.
      // A repaired wheel path must cover two samples before view filtering.
      if(kind==='rut')assert.ok(width*256/130>=2,`sub-texel repair on way ${r.id}`)
      const u=Math.cos(angle),v=Math.sin(angle)
      assert.ok(r.p.some(([a,b],i)=>{
        if(!i)return false
        const [c,d]=r.p[i-1]
        if(Math.abs((a-c)*v-(b-d)*u)>1e-6)return false
        const along=(x-c)*u+(z-d)*v,across=(z-d)*u-(x-c)*v
        return along>length/2+.1&&(a-x)*u+(b-z)*v>length/2+.1&&Math.abs(across)+width/2<r.w/2-.2
      }),`repair crossed kerb or end of way ${r.id}`)
    }
  }
  for(const n of Object.values(counts))assert.ok(n>1000)
})

test('yard wear stays on narrow asphalt drives and only broken cores catch a tyre',()=>{
  let small=0,large=0,patched=0
  for(const r of roads){
    const marks=yardMarks(r)
    if(!marks.length)continue
    assert.equal(r.type,'service')
    assert.ok(!r.footway&&r.w>=3&&r.w<5.4&&finishFor(r)==='asphalt')
    for(const {depth,rim,cracks} of marks){
      if(!rim.length){
        assert.equal(depth,0)
        patched++
      }else if(!cracks.length){
        assert.ok(depth>=.012&&depth<=.032)
        assert.ok(rim.every(([x,z])=>Math.abs(x)<=.36&&Math.abs(z)<=.288))
        small++
      }else{
        assert.ok(depth>=.035&&depth<=.10)
        large++
      }
    }
  }
  assert.deepEqual([small,large,patched],[11993,20611,10338])
  const lane={...byId(529213725),p:[[0,0],[200,0]] as Road['p']}
  const profile=bowls(lane)
  for(const {x,z,rim,depth} of yardMarks(lane)){
    assert.equal(depression(profile,x,z),depth)
    for(const [a,b] of rim){
      assert.ok(depression(profile,x+a,z+b)<1e-10)
      assert.ok(depression(profile,x+a/2,z+b/2)>depth*.9)
    }
  }
})
