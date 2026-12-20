import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildBuildings,world} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'
import type {Mesh} from 'three'

// The upper tread has a 2.19 m front edge, 93 cm outside the wall.
// Measure actual geometry so bypassing the planner cannot hide a false door.
function treadAt(b:Building,x:number,z:number,u:number,v:number,lod:0|1,occupied:(x:number,z:number,r:number)=>boolean){
  const model=buildBuildings([b],world.height,lod,world.doors,[],occupied)
  const y=world.height(x,z)+.13
  const ends=new Set<number>()
  model.traverse(node=>{
    const mesh=node as Mesh
    if(!mesh.isMesh)return
    const pos=mesh.geometry.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      if(Math.abs(pos.getY(i)-y)>.003)continue
      const dx=pos.getX(i)-x,dz=pos.getZ(i)-z
      if(Math.abs(dz*u-dx*v-.93)>.003)continue
      const t=dx*u+dz*v
      if(Math.abs(Math.abs(t)-1.095)<.003)ends.add(Math.sign(t))
    }
    mesh.geometry.dispose()
  })
  return ends.size===2
}

test('an inferred doorway never projects its steps into a shared wall or a courtyard fence',()=>{
  const axes=[
    [60908485,1260.46,791.355,-.631041,.775749],
    [1381090118,1260.46,791.355,.631041,-.775749],
    [113560158,-348.05875,-912.391875,.605556,-.795803],
    [113560158,-332.99125,-932.193125,.605556,-.795803],
    [516781902,-517.19375,-849.2353125,-.635023,.772493]
  ] as const
  const failures:number[]=[]
  for(const [id,x,z,u,v] of axes){
    const b=world.city.buildings.find((b:Building)=>b.id===id)!
    assert.ok(treadAt(b,x,z,u,v,0,()=>false),'missing unobstructed control '+id)
    for(const lod of [0,1] as const){
      if(treadAt(b,x,z,u,v,lod,(a,c,r)=>world.wall(a,c,r)))failures.push(id)
    }
  }
  assert.deepEqual(failures,[])
})

test('a compact house keeps a single free bay when an obstacle clips the end of the approach',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {compactDoor}=await importSource("export {compactDoor} from './src/compactDwelling.ts'")
  const ring=[[0,0],[12,0],[12,-6],[0,-6]]
  assert.deepEqual(compactDoor(ring),[6,0])
  assert.deepEqual(compactDoor(ring,(x:number,z:number,r:number)=>Math.hypot(x-6,z-1.75)<r),[2,0])
  assert.equal(compactDoor(ring,()=>true),undefined)
})
