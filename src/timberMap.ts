import * as T from 'three'
import {device} from './deviceProfile.ts'
import timber from '../assets/wood_table_001_diff_1k.jpg'

let shared:T.Texture|undefined
// Street furniture and interior boards share one GPU texture. Geometry
// workers import the module but must never start an image load.
export function timberMap(){
  if(shared)return shared
  const map=new T.TextureLoader().load(timber)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=Math.min(4,device.anisotropy)
  map.colorSpace=T.SRGBColorSpace
  return shared=map
}
