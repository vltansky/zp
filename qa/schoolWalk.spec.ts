import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {schools} from '../src/schoolSites.ts'
import type {Point} from '../src/types.ts'

test('school approaches lead from a single rendered door to a mapped walk or service lane',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const linked:number[]=[]
  for(const b of w.city.buildings){
    const n=schools.get(b.id)
    if(!n)continue
    const doors=w.doors.get(b)
    if(n===46)assert.deepEqual(b.entrances,[[5738.51,-1374.1]])
    if(!doors?.some(d=>d.source==='school'))continue
    assert.ok(!b.entrances?.length)
    assert.equal(doors.length,1)
    assert.equal(w.walkPlans.get(b),doors)
    const [door]=doors,{p,to}=door
    assert.ok(to)
    const length=distance(p,to)
    assert.ok(length>1&&length<=14)
    assert.ok(w.near(...to).edges.some(e=>e.r.id>0&&!e.r.bridge&&
      ['footway','pedestrian','path','service'].includes(e.r.type)&&distance(to,nearest(...to,e.a,e.b))<.01))
    for(let s=.85;s<=length;s+=.25){
      const q:Point=[p[0]+(to[0]-p[0])*s/length,p[1]+(to[1]-p[1])*s/length]
      assert.ok(w.near(...q).walks.includes(door),'missing tile at school '+n)
      assert.ok(!w.wall(...q,.4)&&!w.wet(...q),'blocked at school '+n)
    }
    linked.push(n)
  }
  // 30 and 83 only face paths across the far side of the yard. Their
  // existing entrances must survive until the actual route is known.
  for(const b of w.city.buildings){
    const n=schools.get(b.id)
    if(n===30||n===83)assert.ok(!w.walkPlans.has(b))
  }
  assert.deepEqual(linked.sort((a,b)=>a-b),[15,23,25,31,44,78,94])
})
