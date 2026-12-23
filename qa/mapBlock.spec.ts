import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {importSource} from './mount.mjs'
import {World} from '../src/geography.ts'
import {size} from '../src/grid.ts'
import type {City} from '../src/types.ts'

const {packBuildings,groundGrid,mapReach,cellVertices,packMapBuildings,packMapGround,positionScale,span}=await importSource(`
  export {packBuildings} from './src/buildingBuffers.ts'
  export {groundGrid} from './src/groundGrid.ts'
  export {mapReach} from './src/sunCascade.ts'
  export * from './src/mapBlock.ts'
`)

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
// The avenue crossing by the default arrival: slabs, shops, hip roofs.
const spots=[[-1,-1],[0,0],[4,-3]] as const
const cellsOf=(bi:number,bj:number)=>[...Array(span*span).keys()].map(n=>world.at(bi*span+n%span,bj*span+Math.floor(n/span)))

test('a map block keeps every large face of its buildings where the street has it',()=>{
  let blocks=0
  for(const [bi,bj] of spots){
    const cells=cellsOf(bi,bj),packed=cells.map(cell=>cell.buildings.length?packBuildings(world,cell,2,[]):undefined)
    const ox=bi*span*size,oz=bj*span*size,block=packMapBuildings(packed,ox,0,oz)
    if(!block)continue
    blocks++
    let low=Infinity,high=-Infinity,left=Infinity,right=-Infinity
    for(const part of packed.flatMap(p=>p?.parts??[])){
      const position=part.attributes.find(([name])=>name==='position')![1]
      for(let v=0;v<position.length;v+=3){
        left=Math.min(left,position[v]);right=Math.max(right,position[v])
        low=Math.min(low,position[v+1]);high=Math.max(high,position[v+1])
      }
    }
    // Packed faces never leave the box of the originals.
    const count=block.position.length/4
    for(let v=0;v<count;v++){
      const x=block.position[v*4]/positionScale+ox,y=block.position[v*4+1]/positionScale
      assert.ok(x>left-.05&&x<right+.05&&y>low-.05&&y<high+.05)
    }
    assert.ok(block.bounds[4]>high-3,'the roofline survives')
    assert.equal(block.index.length%3,0)
    assert.ok(block.major>0&&block.major<=block.index.length)
    for(const v of block.index)assert.ok(v<count)
    // No triangle may collapse: a roof with a bad index shows as a hole.
    for(let t=0;t<block.index.length;t+=3){
      const [a,b,c]=block.index.subarray(t,t+3)
      assert.ok(a!==b&&b!==c&&a!==c)
    }
    // Panes carry the glass finish that the night shader lights.
    let glass=0
    for(let v=0;v<count;v++)if(block.color[v*4+3]!==0)glass++
    assert.ok(glass>0,'windows survive')
  }
  assert.ok(blocks>1)
})

test('a map block carries the street terrain exactly',()=>{
  const grids=cellsOf(0,0).map(cell=>groundGrid(world,cell)),ground=packMapGround(grids)
  assert.equal(ground.height.length,cellVertices*span*span)
  for(const [cell,grid] of grids.entries()){
    const position=grid.attributes.position.array
    for(let v=0;v<cellVertices;v++)assert.equal(ground.height[cell*cellVertices+v],Math.fround(position[v*3+1]))
  }
  assert.ok(ground.low<=ground.high)
})

test('the map shadow grows in steps and always covers the middle of the picture',()=>{
  let last=0
  const steps=new Set<number>()
  for(let height=60;height<=900;height+=5){
    const reach=mapReach(height)
    assert.ok(reach>=last)
    if(height>=90)assert.ok(reach>height*.8,`${height} m`)
    last=reach;steps.add(reach)
  }
  assert.ok(steps.size<=6)
})
