import {packBuildings} from './buildingBuffers.ts'
import {streetPlan} from './streetPlan.ts'
import {World} from './geography.ts'
import {groundGrid,paint} from './groundGrid.ts'
import type {City} from './types.ts'
import type {TypedArray} from 'three'

export type GroundData={
  buildings:ReturnType<typeof packBuildings>
  street:ReturnType<typeof streetPlan>
  mask:ImageBitmap
  index:TypedArray
  position:TypedArray
  normal:TypedArray
  uv:TypedArray
  pool:TypedArray
}
export type GroundJob={i:number;j:number;lod:0|1|2;architecture?:0|1|2;id:number}
let world:World
self.onmessage=async({data}:{data:Uint8Array<ArrayBuffer>|GroundJob})=>{
  try{
    if(data instanceof Uint8Array){
      // Rebuild the same spatial indexes once. Cells contain closures and cannot
      // be cloned, and shopfronts are keyed by the original building objects.
      const input=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
      const city:City&{green2016?:string}=await new Response(input).json()
      // The main thread owns the vegetation texture. Avoid retaining its base64 copy here.
      delete city.green2016
      world=new World(city)
      self.postMessage('ready')
      return
    }
    const {i,j,lod,id}=data,cell=world.at(i,j)
    const canvas=new OffscreenCanvas(1,1)
    paint(world,cell,lod,canvas)
    const geo=groundGrid(world,cell)
    const {position,normal,uv,pool}=geo.attributes
    const transfer:Transferable[]=[]
    const buildings=packBuildings(world,cell,data.architecture??lod,transfer)
    const result:GroundData={buildings,street:streetPlan(world,cell,lod),mask:canvas.transferToImageBitmap(),index:geo.index!.array,
      position:position.array,normal:normal.array,uv:uv.array,pool:pool.array}
    self.postMessage({id,result},{transfer:[...transfer,result.mask,geo.index!.array.buffer,
      position.array.buffer,normal.array.buffer,uv.array.buffer,pool.array.buffer]})
  }catch(error){self.postMessage({error:String(error)})}
}
