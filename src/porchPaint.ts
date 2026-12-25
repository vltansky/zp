import {claddingShader} from './claddingShader.ts'
import {device} from './deviceProfile.ts'
import * as T from 'three'
import {hash} from './masonry.ts'

let shared:T.CanvasTexture|undefined
// Porches and pole bases use the same paint grain but different shaders.
// Keep one texture alive for both, independent of streamed page lifetimes.
function steelMap(){
  if(shared)return shared
  const tile=document.createElement('canvas')
  tile.width=tile.height=512
  const g=tile.getContext('2d')!
  const pixels=g.createImageData(512,512)
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const n=512*j+i
    const drip=hash(i+58)*hash((i>>2)+24)
    const fade=(Math.sin(i*.08+Math.sin(j*.05)*.3)+Math.cos(i*.013+j*.009))*.5
    const v=221+28*(hash(n)-.5)+12*fade-16*drip
    pixels.data.set([v,v*.984,v*.969,255],n*4)
  }
  g.putImageData(pixels,0,0)
  for(let j=0;j<2850;j++){
    g.fillStyle=j%4?'#391c1326':'#ece7e045'
    g.fillRect(512*hash(80+j),512*hash(j+865),.6+hash(j)*1.2,1+hash(j+6)**8*11)
  }
  const map=new T.CanvasTexture(tile)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  shared=map
  return map
}

export function paintedSteel(){
  const map=steelMap()
  const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.63,metalness:.13,bumpMap:map,bumpScale:.005})
  material.customProgramCacheKey=()=>'cladding'
  material.onBeforeCompile=claddingShader
  return material
}
