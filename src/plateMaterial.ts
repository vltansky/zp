import * as T from 'three'
import {device} from './deviceProfile.ts'
import {plateDigits} from './personalPlate.ts'
import {district,districtLabel} from './districtBadge.ts'
import type {District} from './publicStyle.ts'
import {drawPlate} from './regPlates.ts'

// Local instanced traffic reuses a material per model. Peer clones own their
// canvases so two identical cars never share digits or repaint each other.
const local=new Map<string,T.MeshStandardMaterial>()
const peers=new WeakMap<T.Object3D,Map<string,T.MeshStandardMaterial>>()
export function releasePlates(owner:T.Object3D){
  peers.get(owner)?.forEach(m=>{m.map?.dispose();m.dispose()})
  peers.delete(owner)
}
export function personalPlate(number:string,owner?:T.Object3D,digits=plateDigits(),area:District|undefined=owner?undefined:district()){
  let copies=owner?peers.get(owner):local
  if(!copies)peers.set(owner!,copies=new Map())
  let m=copies.get(number)
  if(!m){
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=112
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=Math.min(4,device.anisotropy)
    m=new T.MeshStandardMaterial({map,roughness:.44})
    copies.set(number,m)
  }
  if(m.userData.digits!==digits||m.userData.area!==area){
    const map=m.map!,canvas=map.image as HTMLCanvasElement,c=canvas.getContext('2d')!
    const w=area?420:512
    drawPlate(c,digits?number.replace(/\d{4}/,digits):number,'private',w,112)
    if(area){
      const [,letters,color]=districtLabel(area)
      c.fillStyle='#fff';c.fillRect(w,0,92,112)
      c.fillStyle=color;c.fillRect(w+4,4,84,104)
      c.fillStyle='#fff';c.font='bold 52px Arial';c.fillText(letters,w+9,76,74)
    }
    map.needsUpdate=true
    m.userData.digits=digits
    m.userData.area=area
  }
  return m
}
