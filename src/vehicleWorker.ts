import {lodReady,reduceSurface,type SurfaceData} from './vehicleReduction.ts'

// Only the reduced indices travel back. The fleet keeps its source vertices
// for the near tier and all instance attributes on the render thread.
self.onmessage=async({data}:{data:SurfaceData&{errors:number[]}})=>{
  try{
    await lodReady
    const lod=data.errors.map(error=>reduceSurface(data,error))
    self.postMessage(lod,{transfer:lod.map(indices=>indices.buffer)})
  }catch(error){self.postMessage({error:String(error)})}
}
