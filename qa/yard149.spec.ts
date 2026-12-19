import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance,nearest,inArea} from '../src/geography.ts'
import {detailBlocked} from '../src/mapDetail.ts'
import type {City} from '../src/types.ts'

const raw:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(raw)
const access=new Set([114432035,114432051,304050940,515668635])
const plot=()=>w.city.details?.find(d=>d.id==='yard/sobornyi149')

test('the yard detail stays within the east opening and does not move service access',()=>{
  const d=plot()
  assert.ok(d?.estimated&&d.play?.length===2)
  const ring={type:'playground',p:d.p}
  for(const unit of d.play){
    assert.ok(inArea(unit.x,unit.z,ring))
    assert.ok(detailBlocked(d,unit.x,unit.z,.35))
    assert.ok(w.wall(unit.x,unit.z,.32))
  }
  for(const r of w.city.roads.filter(r=>access.has(r.id))){
    assert.deepEqual(r.p,raw.roads.find(o=>o.id===r.id)?.p)
    for(const [i,b] of r.p.slice(1).entries()){
      const a=r.p[i]
      for(const p of d.p)assert.ok(distance(p,nearest(...p,a,b))>r.w/2+2)
    }
  }
})

test('the yard footways and seating preserve playable access around the opening',()=>{
  const lanes=w.city.roads.filter(r=>r.id<=-60908477&&r.id>=-60908480)
  assert.equal(lanes.length,4)
  const d=plot()!
  for(const lane of lanes)for(const [i,b] of lane.p.slice(1).entries()){
    const [x,z]=lane.p[i]
    for(let n=0;n<=16;n++){
      const a=x+(b[0]-x)*n/16,c=z+(b[1]-z)*n/16
      assert.ok(!w.wall(a,c,.36)&&!detailBlocked(d,a,c,.36),lane.id+' @ '+[a,c])
    }
  }
})
