import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {institutions} from '../src/institutionPlan.ts'
import {nurseryPoint,withNurseryYard} from '../src/places/scenery/krakivskaNursery.ts'
import {paved} from '../src/groundGrid.ts'

const {world:w}=packedWorld

test('the nursery has two brick floors and a clear walk through the low fence to its east entrance',()=>{
  const b=w.city.buildings.find(b=>b.id===163207061)!
  const style=buildingStyle(b)
  assert.equal(style.levels,2)
  assert.ok(style.brick)
  const i=institutions.get(b)!
  assert.equal(i.kind,'kindergarten')
  assert.ok(i.front!.normal[0]>.97)
  assert.equal(withNurseryYard(w.city),w.city)
  const low=w.city.details!.find(r=>r.id==='osm/w164681073#0')!
  assert.equal(low.material,'concrete')
  assert.ok(low.height!<1)
  const p=new Player(w)
  for(const s of [17,25,34,39])assert.ok(!p.free(...nurseryPoint(s,0),false))
  const walks=w.campus.walks.filter(t=>Math.hypot(t.a[0]-7115,t.a[1]-2184)<27)
  assert.equal(walks.length,3)
  for(const {a,b} of walks)for(let k=1;k<19;k++){
    const x=a[0]+(b[0]-a[0])*k/20,z=a[1]+(b[1]-a[1])*k/20
    if(Math.hypot(x-i.front!.door[0],z-i.front!.door[1])<.6)continue
    assert.ok(p.free(x,z,false),String([x,z]))
    assert.ok(paved(x,z))
  }
  for(const s of [29,30,31])assert.ok(p.free(...nurseryPoint(s,0),false))
  const equipment=w.city.details!.filter(d=>d.id.startsWith('krakivska/bars/'))
  assert.equal(equipment.length,2)
  for(const d of equipment){
    assert.deepEqual(d.play!.map(p=>p.kind),['horizontal','ladder'])
    for(const item of d.play!){
      assert.ok(w.wall(item.x,item.z,.32))
      for(const side of [-1,1])assert.ok(p.free(item.x,item.z+side*1.5,false))
    }
  }
})
