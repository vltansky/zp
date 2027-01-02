// Workers here cannot load code on demand, and a second worker for the towns would
// repeat the whole engine (3 MB). So this one carries the landmarks of every town.
import './places/towns/all.ts'
import {activeStudy,setFacadeStudy} from './places/scenery/facadeVersion.ts'
import {WallCache} from './wallCache.ts'
import {quietGrid} from './yardFluff.ts'
import {applyDistrict,type DistrictRows} from './districtPacks.ts'
import {groundCache} from './groundCache.ts'
import {uploadSize} from './plantingPixels.ts'
import {pageSky} from './skyTransfer.ts'
import {packBuildings} from './buildingBuffers.ts'
import {bounceWindow,type BounceJob} from './bounceField.ts'
import {streetPlan} from './streetPlan.ts'
import {World} from './geography.ts'
import {groundGrid,paint} from './groundGrid.ts'
import {buildMapBlock,type MapBlockJob} from './mapBlockBuild.ts'
import {paintWear,wearKind} from './wear.ts'
import type {City} from './types.ts'
import type {TypedArray} from 'three'

export type GroundData={
  buildings:ReturnType<typeof packBuildings>
  street:ReturnType<typeof streetPlan>
  cover?:Uint8Array
  planting?:Uint8Array
  mask:ImageBitmap
  // Wheel wear and finish map for near pages with roads, painted here too.
  wear?:ImageBitmap
  position:TypedArray
  normal:TypedArray
  pool:TypedArray
  // How little traffic sweeps each vertex, for the fluff on the ground.
  quiet?:Uint8Array<ArrayBuffer>
  skyLoss?:TypedArray
}
export type GroundJob={i:number;j:number;lod:0|1|2;architecture?:0|1|2;id:number;textureSize?:number}
// A single desktop worker owns the raster cache. Phones and recovery
// profiles keep their original memory budget. Complete page hits bypass it.
const walls=new WallCache(32*1024*1024)
let world:World
let cache:Awaited<ReturnType<typeof groundCache>>
let spawn:number[]|undefined
// Only for a town. May arrive before or after the map itself.
let plant:(trees:City['trees'])=>void
const trees=new Promise<City['trees']>(resolve=>{plant=resolve})
self.onmessage=async({data}:{data:Uint8Array<ArrayBuffer>|GroundJob|MapBlockJob|BounceJob|{district:DistrictRows}|{trees:City['trees']}|{facadeStudy:typeof activeStudy}})=>{
  try{
    if('facadeStudy' in data){setFacadeStudy(data.facadeStudy);return}
    if('trees' in data){plant(data.trees);return}
    if(data instanceof Uint8Array){
      // Optional comparison views must neither read nor overwrite the historical tiles.
      if(!activeStudy)void groundCache(data).then(value=>{cache=value}).catch(()=>{})
      // Rebuild the same spatial indexes once. Cells contain closures and cannot
      // be cloned, and shopfronts are keyed by the original building objects.
      const input=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
      const city:City&{green2016?:string}=await new Response(input).json()
      // The main thread owns the vegetation texture. Avoid retaining its base64 copy here.
      delete city.green2016
      spawn=city.places.find(p=>p.id==='april')?.p
      if(city.town)city.trees=await trees
      world=new World(city)
      self.postMessage('ready')
      return
    }
    if('district' in data){applyDistrict(world,data.district);return}
    if('light' in data){
      // Without a trace the street keeps its plain ambient light.
      try{
        const light=bounceWindow(world,data)
        self.postMessage({id:data.id,light},{transfer:[light.texels.buffer]})
      }catch(error){
        console.warn('Bounce light failed',error)
        self.postMessage({id:data.id,light:null})
      }
      return
    }
    if('block' in data){
      // A failed map block leaves its coarse relief. It must not stop streaming.
      try{
        const {result,transfer}=buildMapBlock(world,data)
        self.postMessage({id:data.id,block:result},{transfer})
      }catch(error){
        console.warn('Map block failed',error)
        self.postMessage({id:data.id,block:null})
      }
      return
    }
    const {i,j,lod,id}=data,cell=world.at(i,j)
    const slot=cache?.(data,spawn)
    if(slot){
      const hit=await slot.read()
      if(hit){
        self.postMessage({id,result:hit.result,cached:true},{transfer:hit.transfer})
        return
      }
    }
    const canvas=new OffscreenCanvas(1,1)
    paint(world,cell,lod,canvas)
    const {image,planting,cover}=uploadSize(canvas,lod,data.textureSize??Infinity)
    const geo=groundGrid(world,cell)
    const {position,normal,pool}=geo.attributes
    const transfer:Transferable[]=[]
    if(cover)transfer.push(cover.buffer)
    if(planting)transfer.push(planting.buffer)
    const light=lod<2?pageSky(world,i,j,geo):undefined
    const skyLoss=geo.attributes.skyLoss?.array
    if(skyLoss)transfer.push(skyLoss.buffer)
    const hits=walls.hits
    const buildings=packBuildings(world,cell,data.architecture??lod,transfer,light,data.textureSize,
      data.textureSize===Infinity?walls:undefined)
    const wallHit=walls.hits!==hits
    const street=streetPlan(world,cell,lod)
    let wear:ImageBitmap|undefined
    if(wearKind(cell,lod)==='paint'){
      const surface=new OffscreenCanvas(1,1)
      paintWear(world,cell,lod,surface,street.walks)
      transfer.push(wear=surface.transferToImageBitmap())
    }
    // Pre-flip on the worker so WebGL uploads the ImageBitmap directly with
    // the same V-axis orientation as CanvasTexture (which uses UNPACK_FLIP_Y_WEBGL).
    // The alpha channel holds contact shade, not coverage. A premultiplied bitmap
    // would reach the GPU with every surface weight cut by it: bare soil round
    // each house instead of asphalt, paving and grass.
    const mask=await createImageBitmap(image,{imageOrientation:'flipY',premultiplyAlpha:'none'})
    image.width=image.height=0
    const quiet=quietGrid(world,i,j)
    const result:GroundData={buildings,street,planting,cover,mask,wear,
      position:position.array,normal:normal.array,pool:pool.array,skyLoss,quiet}
    transfer.push(result.mask,quiet.buffer,position.array.buffer,normal.array.buffer,pool.array.buffer)
    slot?.write({result,transfer})
    self.postMessage({id,result,wallHit},{transfer})
  }catch(error){self.postMessage({error:String(error)})}
}
