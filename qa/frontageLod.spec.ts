import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,size,key} from '../src/geography.ts'
import {closeFacades} from '../src/frontageLod.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)

test('low quality retains the entrance of no. 44 across the page boundary',()=>{
  const [x,z]=[4192.7,3617.1]
  const owner=world.cells.get(key(33,27))!
  assert.ok(owner.buildings.some(b=>b.id===164033381))
  assert.ok(Math.hypot(x-33.5*size,z-27.5*size)>130)
  assert.ok(closeFacades(world,x,z).has(key(33,27)))
  assert.ok(!closeFacades(world,4300,3650).has(key(33,27)))
})

test('on each side of a long block the nearest owner is retained even at a cell corner',()=>{
  let probes=0
  for(const [id,cell] of world.cells){
    for(const b of cell.buildings){
      if(b.type!=='apartments'&&b.type!=='residential')continue
      for(const [i,[x,z]] of b.p.entries()){
        const [u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z)
        if(len<30)continue
        for(const t of [.03,.5,.97])for(const offset of [-23.99,23.99]){
          const px=x+(u-x)*t+(z-v)/len*offset,pz=z+(v-z)*t+(u-x)/len*offset
          if(Math.hypot(px-(cell.i+.5)*size,pz-(cell.j+.5)*size)<130)continue
          assert.ok(closeFacades(world,px,pz).has(id),String(b.id))
          probes++
        }
      }
    }
  }
  assert.ok(probes>25)
})
