import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {inside} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {importSource} from './mount.mjs'

test('the low shop under the flight has one unsigned entrance facing Maiborody',async()=>{
  const {world}=surveyWorld
  const blocks=world.city.buildings.filter(b=>inside(3337,-4475,b.p))
  assert.deepEqual(blocks.map(b=>b.id),[311086772])
  const {levels,rise,brick}=buildingStyle(blocks[0])
  assert.equal(levels,1)
  assert.ok(brick&&rise+.66>=4)
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(building,lod){
      const group=buildBuildings([building],()=>0,lod)
      group.traverse(o=>o.geometry?.dispose())
      return group.userData.doors??[]
    }`)
  for(const lod of [0,1,2]){
    const doors=sample(blocks[0],lod)
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [{x,z,nx,nz,name,kind}]=doors
    assert.equal(kind,'shop')
    assert.equal(name,undefined)
    assert.ok(nz>.9&&x>3343&&x<3347)
    for(const d of [.6,1,2,3])assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
  }
})
