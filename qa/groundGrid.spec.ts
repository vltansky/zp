import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {BufferAttribute,PlaneGeometry} from 'three'
import {World,size,type Cell} from '../src/geography.ts'
import {compactGroundLighting,groundGrid,terrainMesh} from '../src/groundGrid.ts'
import {poolGrid} from '../src/lampField.ts'
import {terrainStep} from '../src/lawnField.ts'
import {surveyWorld} from './surveyWorld.ts'

// The previous rotated plane is the oracle for triangle winding, mask
// coordinates and the resulting normals at the edges of adjacent cells.
function rotatedPlane(w:World,cell:Cell){
  const s=size/terrainStep,x0=size*cell.i,z0=size*cell.j
  const geo=new PlaneGeometry(size,size,s,s).rotateX(-Math.PI/2)
  const {position:p,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+size/2,z=p.getZ(i)+size/2
    p.setXYZ(i,x+x0,w.height(x+x0,z+z0),z+z0)
    uv.setXY(i,(x+1)/(size+2),1-(z+1)/(size+2))
  }
  geo.setAttribute('pool',new BufferAttribute(poolGrid(cell,s),1))
  geo.computeVertexNormals()
  return geo
}

const world=surveyWorld.world
const cells=world.city.places.flatMap(({p:[x,z]})=>{
  const {i,j}=world.near(x,z)
  return [world.at(i,j),world.at(i+1,j),world.at(i,j+1)]
})

test('terrain matches the original plane at every destination and its east and south seams',()=>{
  for(const cell of cells){
    const before=rotatedPlane(world,cell),after=groundGrid(world,cell)
    assert.deepEqual(after.index!.array,before.index!.array)
    for(const name of ['position','normal','uv','pool']){
      assert.deepEqual(after.attributes[name].array,before.attributes[name].array)
    }
  }
})

test('only static grid arrays survive a transfer and are reused across independent page lifetimes',()=>{
  const a=groundGrid(world,cells[0]),b=groundGrid(world,cells[1])
  const {position,normal,pool}=a.attributes
  const moved=structuredClone([position.array,normal.array,pool.array],{
    transfer:[position.array.buffer,normal.array.buffer,pool.array.buffer]
  })
  a.dispose()
  const c=terrainMesh()
  assert.equal(position.array.byteLength,0)
  assert.ok(moved.every(t=>t.byteLength>0))
  for(const name of ['position','normal','pool'])assert.ok(b.attributes[name].array.byteLength>0)
  for(const [source,copy] of [[b.index!,c.index!],[b.attributes.uv,c.attributes.uv]]){
    assert.notEqual(source,copy)
    assert.equal(source.array,copy.array)
    assert.ok(copy.array.byteLength>0)
  }
})

// Run outside the parallel suite with ZP_GRID_BENCH=1 node --test qa/groundGrid.spec.ts.
if(process.env.ZP_GRID_BENCH)test('alternate warmed terrain builders on the same city route',()=>{
  function time(build:typeof groundGrid){
    const start=performance.now()
    for(let i=0;i<3;i++)for(const cell of cells)build(world,cell)
    return (performance.now()-start)/(3*cells.length)
  }
  const old:number[]=[],current:number[]=[]
  for(let n=0;n<11;n++){
    if(n%2){old.push(time(rotatedPlane));current.push(time(groundGrid))}
    else{current.push(time(groundGrid));old.push(time(rotatedPlane))}
  }
  const median=(ms:number[])=>ms.sort((x,y)=>x-y)[5]
  const g=terrainMesh()
  console.log({pages:cells.length,oldMs:median(old),newMs:median(current),
    bytesReused:g.index!.array.byteLength+g.attributes.uv.array.byteLength})
})

test('the ground mask reaches the GPU with straight alpha',()=>{
  // Its alpha is contact shade. A premultiplied bitmap turned the asphalt and
  // paving round every house into bare soil.
  const worker=readFileSync(new URL('../src/groundWorker.ts',import.meta.url),'utf8')
  assert.match(worker,/createImageBitmap\(image,\{[^}]*premultiplyAlpha:'none'/)
})

test('streamed lighting keeps unit normals and lamp intensities within one signed short step',()=>{
  for(const cell of cells.slice(0,8)){
    const geo=groundGrid(world,cell)
    const {normal,pool}=geo.attributes
    compactGroundLighting(geo)
    for(const [key,source] of [['normal',normal],['pool',pool]] as const){
      const attr=geo.attributes[key]
      assert.equal(attr.array.byteLength,source.array.byteLength/2)
      for(let i=0;i<source.count;i++)for(let c=0;c<source.itemSize;c++)
        assert.ok(Math.abs(attr.getComponent(i,c)-source.getComponent(i,c))<=1/32767)
    }
  }
})
