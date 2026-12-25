import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {boardFeet,trailBoards} from './khortytsiaTrailPlan.ts'

const plane=new T.PlaneGeometry()
function label(title:string,marker:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=marker?120:210
  const g=canvas.getContext('2d')!
  g.fillStyle=marker?'#796447':'#e2d8bd';g.fillRect(0,0,512,canvas.height)
  g.strokeStyle=marker?'#b8a387':'#5a634c';g.lineWidth=5;g.strokeRect(12,12,488,canvas.height-24)
  g.fillStyle=marker?'#f8ead4':'#29392b';g.textAlign='center'
  g.font='bold 37px Georgia';g.fillText(title,256,marker?72:80,465)
  if(!marker){
    g.font='26px Georgia';g.fillText('Національний заповідник «Хортиця»',256,137,450)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.96})
}

export function khortytsiaTrail(w:World,s:Site){
  for(const board of trailBoards){
    const {p:[x,z],yaw,width,title,marker}=board
    const y=w.height(x,z),height=marker?.28:.61,center=marker?1.54:1.37
    for(const [u,v] of boardFeet(board)){
      const foot=w.height(u,v)
      s.at(u,foot,v,yaw)
      const top=y-foot+center-height*.35
      s.put(0,top/2,0,.104,top,.105,0x655643)
    }
    s.at(x,y,z,yaw)
    s.put(0,center,0,width,height,.072,0x6a5740)
    s.put(0,center,.055,width*.96,height*.93,1,0xffffff,plane,label(title,marker))
  }
}
