import {packBuildings} from './buildingBuffers.ts'
import type {World} from './geography.ts'
import {size} from './grid.ts'
import {groundGrid,paint} from './groundGrid.ts'
import {packMapBuildings,packMapGround,span,type MapBuildings,type MapGround} from './mapBlock.ts'
import {streetPlan} from './streetPlan.ts'

// Pixels per metre of the two mask levels, and the paint level that owns each.
const maskScale={1:3,2:1} as const
export type MapBlockJob={block:readonly [number,number];lod:1|2;id:number;maskOnly:boolean}
export type MapBlockData={
  mask:ImageBitmap
  ground?:MapGround
  buildings?:MapBuildings
  streets?:ReturnType<typeof streetPlan>[]
}

// Cells keep their own one metre border, so only the outer edge of the block
// needs one. Inner borders are cut away before the four pictures join.
function blockMask(world:World,bi:number,bj:number,lod:1|2){
  const scale=maskScale[lod],inner=size*scale,side=inner*span+2*scale
  const canvas=new OffscreenCanvas(side,side),g=canvas.getContext('2d')!
  const tile=new OffscreenCanvas(1,1)
  for(let j=0;j<span;j++)for(let i=0;i<span;i++){
    paint(world,world.at(bi*span+i,bj*span+j),lod,tile)
    const left=i?scale:0,top=j?scale:0
    const right=i<span-1?scale+inner:inner+2*scale,bottom=j<span-1?scale+inner:inner+2*scale
    g.drawImage(tile,left,top,right-left,bottom-top,i*inner+left,j*inner+top,right-left,bottom-top)
  }
  return canvas.transferToImageBitmap()
}

// Build one overhead block. The street plans travel as plain rows, because
// their models exist only on the main thread.
export function buildMapBlock(world:World,{block:[bi,bj],lod,maskOnly}:MapBlockJob){
  const mask=blockMask(world,bi,bj,lod),transfer:Transferable[]=[mask]
  const result:MapBlockData={mask}
  if(maskOnly)return {result,transfer}
  const cells=[...Array(span*span).keys()].map(n=>world.at(bi*span+n%span,bj*span+Math.floor(n/span)))
  const ground=result.ground=packMapGround(cells.map(cell=>groundGrid(world,cell)))
  transfer.push(ground.height.buffer,ground.slope.buffer)
  const buildings=packMapBuildings(cells.map(cell=>cell.buildings.length?packBuildings(world,cell,2,[]):undefined),
    bi*span*size,ground.low,bj*span*size)
  if(buildings){
    result.buildings=buildings
    transfer.push(buildings.position.buffer,buildings.normal.buffer,buildings.color.buffer,buildings.windows.buffer,buildings.index.buffer)
  }
  result.streets=cells.map(cell=>streetPlan(world,cell,2))
  return {result,transfer}
}
