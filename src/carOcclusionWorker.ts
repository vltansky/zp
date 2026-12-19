import {bakeOcclusion,type BakePart} from './carBake.ts'

self.onmessage=({data}:{data:{id:number;parts:BakePart[]}})=>{
  const {bytes,roof}=bakeOcclusion(data.parts)
  ;(self as unknown as Worker).postMessage({id:data.id,out:bytes,roof},bytes.map(o=>o.buffer))
}
