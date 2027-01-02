import * as T from 'three'
import {device} from '../../deviceProfile.ts'

const n=256,rows=8
/** Metres covered by one repeat of the slab texture: eight slabs of half a metre. */
export const slabTile=4

function pattern(){
  const data=new Uint8Array(n*n*4),cell=n/rows
  let light=0
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x/cell|0,j=y/cell|0,a=x%cell,b=y%cell
    const edge=Math.min(a,b,cell-1-a,cell-1-b)
    // A slab keeps one tone; weather leaves coarse blotches and a fine grain on it.
    const tone=((i*37^j*91)*29%23)-11
    const grain=((x*73^y*151)*7%19)-9
    const stain=7*Math.sin(x*.0491+2*Math.sin(y*.0736))*Math.sin(y*.0982+1.3)
    const v=edge<1?104+grain:edge<2?148+tone+grain:172+tone+grain+stain
    data.set([v,v-1,v-4,255],(y*n+x)*4)
    light+=(v/255)**2.2
  }
  return {data,mean:light/n/n}
}
const {data,mean}=pattern()
const map=new T.DataTexture(data,n,n)
map.colorSpace=T.SRGBColorSpace
map.wrapS=map.wrapT=T.RepeatWrapping
map.magFilter=T.LinearFilter
map.minFilter=T.LinearMipmapLinearFilter
map.generateMipmaps=true
map.anisotropy=Math.min(8,device.anisotropy)
map.needsUpdate=true

/** Concrete slabs tinted by vertex colour. The texture averages to white, so a
 * tint keeps the brightness it was picked for. */
export const slabCoat=(offset:number)=>new T.MeshStandardMaterial({map,vertexColors:true,roughness:.94,
  color:new T.Color().setScalar(1/mean),polygonOffset:offset!==0,polygonOffsetFactor:-offset,polygonOffsetUnits:-2*offset})
