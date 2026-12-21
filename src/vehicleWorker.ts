import {lodReady,reduceSurface,type SurfaceData} from './vehicleReduction.ts'

// Only the reduced indices travel back. The fleet keeps its source vertices
// for the near tier and all instance attributes on the render thread.
self.onmessage=async({data}:{data:SurfaceData&{error:number}})=>{
  try{
    await lodReady
    const lod=reduceSurface(data,data.error)
    self.postMessage(lod,{transfer:[lod.buffer]})
  }catch(error){self.postMessage({error:String(error)})}
}
