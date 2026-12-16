import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {bayWidth,platform,supports} from './platforms.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const sheet=new T.BoxGeometry(),panel=new T.PlaneGeometry(),vertical=new T.Vector3(0,1,0)
const metal=new T.MeshStandardMaterial({roughness:.59,metalness:.16})
const boards=new Map<string,T.MeshStandardMaterial>()

// One texture per inscription and palette, shared by both sides of the
// avenue. Draw front-facing lettering separately to avoid mirrored text.
function lettering(line:string,paper:string,ink:string){
  const key=line+paper+ink
  let material=boards.get(key)
  if(material)return material
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=112
  const g=canvas.getContext('2d')!
  g.fillStyle=paper;g.fillRect(0,0,768,112)
  g.strokeStyle=ink;g.strokeRect(4,4,760,104)
  g.textBaseline='middle';g.textAlign='center';g.fillStyle=ink
  g.font='bold 61px Arial';g.fillText(line,384,60,731)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  material=new T.MeshStandardMaterial({map,roughness:.64})
  boards.set(key,material)
  return material
}

export function arcade(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,rod,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const at=frame(r),level=height(...r.p[0]),angle=r.angle??0
  const portal=r.portal,spec=platform(r.id)
  const lemon=spec?.style==='lemon',steel=spec?.style==='steel'
  const bays=spec?.bays??1,length=portal?.length??bays*bayWidth
  const depth=portal?.depth??2.16,rise=portal?.depth?depth*.172:lemon?.24:.36
  const eave=portal?2.51:2.39,frameColor=steel?0x405761:lemon?0x80632f:0xa69875
  const paint=portal?0xe4c252:steel?0x405761:lemon?0xe1b343:0xddd4ae
  const post=portal?Array.from({length:Math.round(length/2.7)+1},(_,i)=>i*(length-.3)/Math.round(length/2.7)-length/2+.15):supports(r)
  const label=(u:number,y:number,v:number,w:number,h:number,line:string,dir:number,paper:string,ink:string)=>{
    block([u,y,v],w+.028,h+.032,.071,frameColor)
    const [x,z]=at(u,v+dir*.041)
    const q=new T.Quaternion().setFromAxisAngle(vertical,(dir<0?Math.PI:0)-angle)
    batch.stamp(panel,lettering(line,paper,ink),x,level+y,z,w,h,1,q,0xffffff)
  }
  // Use a common crown and individually fitted post bases on sloping ground.
  const bands=lod>1?4:10
  for(let i=0;i<bands;i++){
    const a=i/bands*2-1,b=(i+1)/bands*2-1
    const v=(a+b)*depth/4,y=eave+rise*(1-(a*a+b*b)/2)
    const dh=rise*(a*a-b*b),dv=depth/bands
    const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(dh,dv),-angle,0,'YXZ'))
    const stamp=(u:number,w:number,h:number,tint:number)=>{
      const [x,z]=at(u,v)
      batch.stamp(sheet,metal,x,level+y,z,w,h,Math.hypot(dv,dh)+.014,q,tint)
    }
    stamp(0,length,.057,lemon?0xe5be59:steel?0xb9bab2:0xd9d3bb)
    if(lod<2)for(const u of post)stamp(u,.063,.103,frameColor)
  }
  for(const dir of [1,-1]){
    block([0,eave,dir*depth/2],length+.07,.123,.075,paint)
    if(lod<2)block([0,eave-.059,dir*depth/2],length,.028,.084,frameColor)
  }
  for(const u of post){
    const v=portal?depth/2-.13:-.87
    for(const z of portal?[v,-v]:[v]){
      const y=ground(u,z)
      block([u,(y+eave)/2-.04,z],.11,eave-y+.16,.11,paint)
      if(lod<2){
        block([u,y+.125,z],.18,.34,.18,frameColor)
        if(!portal)rod([u,1.85,z],[u,eave,.32],.066,frameColor)
        shadow(u,z,.86)
      }
    }
    block([u,eave,0],.075,.09,depth,frameColor)
  }
  if(lod>1)return
  shadow(0,0,length*1.27,depth*1.52)
  if(!portal){
    const count=bays>2?2:1
    for(let j=0;j<count;j++){
      const u=count===1?0:(j-.5)*length*.52
      const line=r.id==='stop/4126457164'?'пр. МЕТАЛУРГІВ-САМИЙ СМАК':(r.name??'').toUpperCase()
      label(u,2.668,depth/2+.067,3.47,.485,line,1,lemon?'#f3efde':'#184570',lemon?'#175093':'#faf7e9')
      for(const off of [-1.12,1.12])block([u+off,2.56,depth/2],.046,.4,.045,frameColor)
    }
    for(let i=0;i<bays;i++){
      const x=(post[i]+post[i+1])/2
      block([x,2.29,-.87],post[i+1]-post[i],.12,.07,frameColor)
      if(!lod)block([x,2.314,0],1.38,.06,.145,0xcac7b7)
    }
    return
  }
  // Exterior only. Stair cavities remain reserved until the terrain can
  // be cut. Dark lower faces and handrails mark the descending flights.
  const stall=length*.46
  for(const dir of [-1,1]){
    const v=dir*(depth/2-.14)
    block([0,.36,v],length,.99,.28,0x60554a)
    block([0,.879,v],length,.082,.33,0xada398)
    block([0,.976,v],length,.052,.049,frameColor)
    for(const u of post)block([u,.944,v],.039,.146,.039,frameColor)
    block([0,1.53,v],stall,1.78,.2,0x46423c)
    const face=v+dir*.116
    for(let i=0;i<6;i++){
      const u=(i-2.5)*stall/6
      block([u,1.48,face],stall/6-.074,1.28,.041,i%2?0x415154:0x313e45)
      block([u,1.53,face+dir*.029],stall/6-.132,.09,.018,0xc2af87)
      if(!lod)for(let j=0;j<3;j++)block([u+(j-1)*stall/22,1.31,face+dir*.031],stall/28,.28,.02,[0x966346,0xbbac86,0x99604c][(i+j)%3])
    }
    label(0,2.269,face+dir*.074,Math.min(stall,4.46),.46,'ПІДЗЕМНИЙ ПЕРЕХІД',dir,'#174776','#edeade')
    for(const sign of [1,-1]){
      const u=sign*length*.48
      rod([u,.86,v-dir*.31],[sign*length*.33,.015,v-dir*.31],.053,0x9c9888)
    }
  }
  block([0,.04,0],length,.105,depth-.34,0x363530)
  block([0,1.14,0],stall-.12,2.32,depth-.56,0x413e36)
}
