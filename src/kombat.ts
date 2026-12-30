import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Site} from './landmarks.ts'
import {uploadOnce} from './uploadOnce.ts'

const relief=0xeee2d2
const panel=new T.PlaneGeometry()
const oval=new T.SphereGeometry(.5,10,6)
const bevel=new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-1.72,0),new T.Vector2(1.72,0),new T.Vector2(1.72,3.02),
  new T.Vector2(1.52,3.34),new T.Vector2(.91,3.65),new T.Vector2(-1.72,3.65)
]),{depth:.69,bevelEnabled:false})

function lettering(lines:string[],color:string){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1024)
  canvas.width=1024*scale
  canvas.height=256*scale
  const ctx=canvas.getContext('2d')!
  ctx.scale(scale,scale)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font=lines.length===1?'900 229px Arial':'bold 66px Arial'
  ctx.fillStyle=color
  ctx.shadowColor='#191819'
  ctx.shadowOffsetY=(lines.length===1?9:1)*scale
  ctx.shadowBlur=4*scale
  lines.forEach((line,i)=>ctx.fillText(line,512,lines.length===1?139:88+88*i,953))
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,alphaTest:.3,roughness:.78})
}

// The 2023 inscription faces the long lawn. Keep the relief and the two
// wings inside the shared pedestal footprint used for collision.
export function kombat(s:Site,w:number,d:number){
  s.put(0,-.19,0,w,.7,d,0x837a73)
  s.put(0,.31,0,w-.34,.33,d-.3,0x675045)
  s.put(0,.58,0,w-.6,.28,1.12,0x463b39)
  s.put(0,1.38,0,w,1.34,.8,0x39494c)
  s.put(0,1.38,0,3.5,1.35,1.02,0xdeddd9)
  s.put(0,2.05,-.31,1,1,1,relief,bevel)
  s.put(0,1.38,.52,3.36,1,1,0xffffff,panel,lettering(['ПАМ’ЯТІ','ЗАХИСНИКІВ УКРАЇНИ'],'#191b20'))
  for(const sign of [-1,1]){
    s.put(sign*4.29,1.38,.414,4.74,1.12,1,0xffffff,panel,lettering([sign<0?'1939':'1945'],'#fdfdfd'))
    for(let i=0;i<9;i++){
      s.put(sign*(1.12+i*.64),.62+.025*Math.sin(i),.87,.89,.68,.71,i%2?0x525c28:0x495528,oval)
    }
  }
  // Shallow, faceted folds on the stone, with the raised arm in profile.
  const fold=(x:number,y:number,u:number,v:number,r:number)=>s.bar(x,y,.41,u,v,.41,r,0xe3d3be)
  fold(-.3,2.12,-.04,3.24,.42)
  fold(.15,3.22,.22,2.1,.34)
  fold(-.02,3.21,.21,4.11,.73)
  fold(-.13,4.06,-.82,4.65,.28)
  fold(-.82,4.65,-1.06,5.11,.22)
  fold(-1.06,5.11,-.56,5.27,.14)
  fold(.41,4.04,.78,3.63,.32)
  fold(.78,3.63,1.23,3.16,.21)
  s.put(.31,4.62,.46,.52,.67,.44,0xe2d1bc,oval)
  s.put(.32,4.88,.47,.67,.25,.48,0xdbccb6,oval)
  s.put(.14,4.57,.64,.13,.17,.12,relief,oval)
  s.put(.03,3.36,.755,.79,.11,.09,0xbba892,undefined,undefined,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.17))
}
