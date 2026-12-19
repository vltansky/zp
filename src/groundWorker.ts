import {packBuildings} from './buildingBuffers.ts'
import {streetPlan} from './streetPlan.ts'
import {World} from './geography.ts'
import {groundGrid,paint} from './groundGrid.ts'
import {plantingMask} from './lawnField.ts'
import {paintWear,wearKind} from './wear.ts'
import type {City} from './types.ts'
import type {TypedArray} from 'three'

export type GroundData={
  buildings:ReturnType<typeof packBuildings>
  street:ReturnType<typeof streetPlan>
  mask:ImageBitmap
  // Downsampled grass mask for near pages so lawns never read back from a GPU 2D canvas.
  lawn?:Uint8Array
  // Wheel wear and finish map for near pages with roads, painted here too.
  wear?:ImageBitmap
  index:TypedArray
  position:TypedArray
  normal:TypedArray
  uv:TypedArray
  pool:TypedArray
}
export type GroundJob={i:number;j:number;lod:0|1|2;architecture?:0|1|2;id:number}
let world:World
let lawnScratch:OffscreenCanvas|undefined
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
    const transfer:Transferable[]=[]
    // Transfer the GPU-backed ImageBitmap BEFORE any getImageData readback so
    // the texture stays hardware-accelerated on upload; read back on a separate
    // software scratch canvas inside this worker.
    const width=canvas.width,height=canvas.height
    const mask=canvas.transferToImageBitmap()
    let lawn:Uint8Array|undefined
    if(lod===0){
      if(!lawnScratch||lawnScratch.width!==width||lawnScratch.height!==height){
        lawnScratch=new OffscreenCanvas(width,height)
      }
      const ctx=lawnScratch.getContext('2d',{willReadFrequently:true})!
      ctx.clearRect(0,0,width,height)
      ctx.drawImage(mask,0,0)
      const raw=ctx.getImageData(0,0,width,height)
      lawn=plantingMask(raw.data,width)
      transfer.push(lawn.buffer)
    }
    const geo=groundGrid(world,cell)
    const {position,normal,uv,pool}=geo.attributes
    const buildings=packBuildings(world,cell,data.architecture??lod,transfer)
    const street=streetPlan(world,cell,lod)
    let wear:ImageBitmap|undefined
    if(wearKind(cell,lod)==='paint'){
      const surface=new OffscreenCanvas(1,1)
      paintWear(world,cell,lod,surface,street.walks)
      transfer.push(wear=surface.transferToImageBitmap())
    }
    const result:GroundData={buildings,street,mask,lawn,wear,index:geo.index!.array,
      position:position.array,normal:normal.array,uv:uv.array,pool:pool.array}
    self.postMessage({id,result},{transfer:[...transfer,result.mask,geo.index!.array.buffer,
      position.array.buffer,normal.array.buffer,uv.array.buffer,pool.array.buffer]})
  }catch(error){self.postMessage({error:String(error)})}
}
