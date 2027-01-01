import assert from 'node:assert/strict'
import {test} from 'node:test'
import {doorAhead} from '../src/doorways.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

test('the second City Mall entrance faces Pryberezhna and is reachable across the walk',async()=>{
  const {world}=packedWorld
  const mall=world.city.buildings.find(b=>b.id===199519495)!
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(building,lod){
      const group=buildBuildings([building],()=>0,lod)
      group.traverse(o=>o.geometry?.dispose())
      return group.userData.doors??[]
    }`)
  const doors=sample(mall,0).filter(d=>d.name==='City Mall')
  assert.equal(doors.length,1)
  const [door]=doors,{x,z,nx,nz,y}=door
  assert.ok(Math.hypot(x-3587.2,z-3528)<.5&&nx>.58&&nz<-.8)
  for(let i=.5;i<15;i+=.25)assert.ok(!world.wall(x+nx*i,z+nz*i,.32))
  assert.equal(doorAhead([doors],{x:x+nx,y,z:z+nz,yaw:Math.atan2(-nx,nz)}),door)
  for(const lod of [1,2])assert.equal(sample(mall,lod).length,0)
})
