import * as T from 'three'
import {telemetry} from './telemetry.ts'
import {patientImage} from './retry.ts'

// Three gives up on a texture after one refused request.
export class PatientTextures extends T.TextureLoader{
  override load(url:string,onLoad?:(map:T.Texture<HTMLImageElement>)=>void,_progress?:(event:ProgressEvent)=>void,onError?:(error:unknown)=>void){
    const map=new T.Texture<HTMLImageElement>(),images=new T.ImageLoader(this.manager)
    const request=(from:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{images.load(from,resolve,undefined,reject)})
    void patientImage(url,undefined,request).then(image=>{
      map.image=image
      map.needsUpdate=true
      onLoad?.(map)
    },error=>{
      telemetry?.asset('texture')
      onError?.(error)
    })
    return map
  }
}
