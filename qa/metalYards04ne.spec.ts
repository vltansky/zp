import assert from 'node:assert/strict'
import {test} from 'node:test'
import {poolRing,ryabaAt,ryabaFrog,ryabaId,sportyAt,sportyBed} from '../src/lobanovCourtyardPlan.ts'
import type {Point,Road} from '../src/types.ts'
import {player,world} from './passageGeometry.mjs'

test('the kindergarten has two projecting wings and the central recess on the yard side',()=>{
  const house=world.city.buildings.find(b=>b.id===ryabaId)!
  assert.equal(house.levels,2)
  assert.equal(house.p.length,8)
  assert.ok(world.wall(...ryabaAt(10,14),.15))
  assert.ok(!world.wall(...ryabaAt(0,14),.15))
})

test('the frog and dry basin stay out of the kindergarten gate and the side-entry walk',()=>{
  for(const d of [-12.75,-10,-6,-3,-2.7])assert.ok(player.free(...ryabaAt(0,d),false))
  for(const p of [...poolRing,ryabaFrog,...sportyBed])assert.ok(player.obstacle(...p,.12))
  for(const p of [sportyAt(1.35,.6),sportyAt(1.35,2),sportyAt(1.35,3.4),sportyAt(4.7,3.4)]){
    assert.ok(player.free(...p,false),p.join(', '))
  }
})


test('the courtyard loops and side road clear the same obstacles with a car in either direction',()=>{
  for(const id of [162824566,162824585,163951679,520861626,520861627,520861628,520861629,1388779202]){
    const road=world.city.roads.find((r:Road)=>r.id===id)!
    assert.ok(road,String(id))
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i],dx=u-x,dz=v-z
      const count=Math.ceil(Math.hypot(dx,dz)/.5),yaw=Math.atan2(dx,-dz)
      for(let j=0;j<=count;j++){
        const p:Point=[x+dx*j/count,z+dz*j/count]
        assert.ok(player.free(...p,false),`walk ${id} ${p}`)
        for(const heading of [yaw,yaw+Math.PI]){
          assert.ok(player.free(...p,true,heading,true),`drive ${id} ${p}`)
        }
      }
    }
  }
})
