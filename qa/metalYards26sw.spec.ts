import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inArea,isDrive} from '../src/geography.ts'
import type {Area,City,Point,Road} from '../src/types.ts'
import {player,world} from './passageGeometry.mjs'

const original:City=JSON.parse(readFileSync('data/city.json','utf8'))
const road=(id:number):Road=>world.city.roads.find((r:Road)=>r.id===id)!

function sample(r:Road,step:number){
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],[u,v]=r.p[i],dx=u-x,dz=v-z
    const count=Math.ceil(Math.hypot(dx,dz)/step),yaw=Math.atan2(dx,-dz)
    for(let k=0;k<=count;k++){
      const p:Point=[x+dx*k/count,z+dz*k/count]
      assert.ok(player.free(...p,false),`walk ${r.id} ${p}`)
      if(isDrive(r))for(const heading of [yaw,yaw+Math.PI]){
        assert.ok(player.free(...p,true,heading,true),`drive ${r.id} ${p}`)
      }
    }
  }
}

test('the narrow lane between 7 and 41 clears the car body without moving the junction or the buildings',()=>{
  const lane=road(722319558),base=original.roads.find(r=>r.id===lane.id)!
  sample(lane,.15)
  assert.deepEqual(lane.p[0],base.p[0])
  assert.deepEqual(lane.p.at(-1),base.p.at(-1))
  assert.equal(lane.w,base.w)
  assert.ok(lane.p.some(p=>p[0]===1452.74&&p[1]===932.26))
  for(const id of [722316047,722316048]){
    assert.deepEqual(world.city.buildings.find((b:{id:number})=>b.id===id)?.p,original.buildings.find(b=>b.id===id)?.p)
  }
})

test('the paved loading apron and Novytskoho turn reach the existing circulation without paving the gardens',()=>{
  const rows:[number,Point[],Point[]][]=[
    [95949648,[[1555,900],[1562,905],[1562,915],[1554,919],[1543,918]],[[1543,929],[1576,922]]],
    [60908568,[[1657,1037],[1662,1041],[1664,1045],[1671,1049]],[[1699,1036],[1634,1069]]]
  ]
  for(const [id,inside,outside] of rows){
    const surface:Area=world.city.areas.find((a:Area)=>a.id===-id)
    assert.equal(surface?.surface,'asphalt',String(id))
    for(const p of inside){
      assert.ok(inArea(...p,surface),p.join(', '))
      assert.ok(player.free(...p,false),p.join(', '))
    }
    for(const p of outside)assert.ok(!inArea(...p,surface),p.join(', '))
  }
})

test('the three courtyard routes retain their other mapped links',()=>{
  for(const id of [93894141,115537697,115537700,722319559,722319560,740656958,
    170512862,515668636,515668637,515668638,162873954,163458167,163458170]){
    const line=road(id)
    assert.deepEqual(line,original.roads.find(r=>r.id===id))
    sample(line,.5)
  }
})
