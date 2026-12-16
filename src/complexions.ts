import {SRGBColorSpace,TextureLoader,type Texture} from 'three'
import atlas from '../assets/complexions.webp'

// Every body batch holds the same uniform. Keep Sam's original skin
// through a late decode or a network failure without delaying startup.
export function complexions(){
  const texture={map:{value:null as Texture|null},ready:{value:0}}
  new TextureLoader().load(atlas,map=>{
    map.flipY=false
    map.colorSpace=SRGBColorSpace
    texture.map.value=map
    texture.ready.value=1
  },undefined,()=>console.warn('Using original pedestrian skin'))
  return texture
}
