import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildBuildings,world} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'
import {clockwise} from '../src/storefronts.ts'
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

test('a shared entrance has one outward door and clear glass on the adjacent wall',()=>{
  for(const [id,count] of [[98944313,1],[1576983056,1],[164356394,1],[354865177,2],[311086226,2],[449734320,1],[311086604,2]]){
    const b:Building=world.city.buildings.find((b:Building)=>b.id===id)!
    const ring=clockwise(b.p)
    const corners=ring.filter(([x,z])=>b.entrances?.some(([a,c])=>a===x&&c===z))
    assert.equal(corners.length,count,String(id))
    for(const lod of [0,1,2] as const){
      const model=buildBuildings([b],world.height,lod,world.doors)
      for(const point of corners){
        const [x,z]=point,k=ring.indexOf(point),ground=world.height(x,z)
        const [a,c]=ring[(k+ring.length-1)%ring.length],[h,j]=ring[(k+1)%ring.length]
        const before=Math.hypot(x-a,z-c),after=Math.hypot(h-x,j-z)
        const u=(x-a)/before,v=(z-c)/before,nx=(z-j)/after,nz=(h-x)/after
        const label=id+' edge '+k+' LOD '+lod
        let doors=0,nearest=Infinity
        model.traverse(node=>{
          const mesh=node as Mesh
          if(!mesh.isMesh||!mesh.geometry.attributes.aperture)return
          const {position:p}=mesh.geometry.attributes
          for(let i=0;i<p.count;i+=4){
            if(p.getY(i)>ground+2.46||p.getY(i+2)<ground+.12)continue
            const dx=(p.getX(i)+p.getX(i+2))/2-x,dz=(p.getZ(i)+p.getZ(i+2))/2-z
            if(Math.hypot(dx,dz)<.36&&Math.abs(p.getY(i+2)-p.getY(i)-2.23)<.01){
              doors++
              const depth=id===1576983056?.336:.19
              assert.ok(Math.hypot(dx-depth*nx,dz-depth*nz)<.001,label)
              // The left edge of the pane must stay ahead of the plinth.
              assert.ok((dz+.8*nx)*u-(dx-.8*nz)*v>.056,label)
            }
            // A ground-floor pane on the incoming wall must clear the
            // one-metre half width of the door surround on the next wall.
            if(dx*u+dz*v<0&&Math.abs(dz*u-dx*v)<.1){
              const right=(p.getX(i+1)-x)*u+(p.getZ(i+1)-z)*v
              nearest=Math.min(nearest,-right)
              assert.ok(right<=-1,label+' window ends at '+right)
            }
          }
        })
        assert.equal(doors,1,label)
        // The retail row has its own projecting glazing at the two near LODs.
        if(lod<2&&id!==311086604)assert.ok(nearest<1.3,label+' missing neighbouring pane')
      }
      model.traverse(node=>(node as Mesh).geometry?.dispose())
    }
  }
})
