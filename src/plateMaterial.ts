import * as T from 'three'
import {device} from './deviceProfile.ts'
import {plateDigits} from './personalPlate.ts'
import {drawPlate} from './regPlates.ts'

// One canvas per factory registration. Editing digits redraws it in place, so
// repeated edits cannot fill the shared traffic texture cache with user numbers.
const copies=new Map<string,T.MeshStandardMaterial>()
function repaint(number:string,m:T.MeshStandardMaterial){
  const digits=plateDigits()
  const map=m.map!,canvas=map.image as HTMLCanvasElement
  drawPlate(canvas.getContext('2d')!,number.replace(/\d{4}/,digits),'private',canvas.width,canvas.height)
  map.needsUpdate=true
}
export function personalPlate(number:string){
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
  if(m.userData.digits!==plateDigits()){
    repaint(number,m)
    m.userData.digits=plateDigits()
  }
  return m
}
