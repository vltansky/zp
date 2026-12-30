import {enamel,stopSheet} from './canopySheet.ts'
import {device} from './deviceProfile.ts'
import {board} from './passagePanels.ts'
import {entrance} from './subwayInterior.ts'
import {roofSkin} from './passageFinish.ts'
import {round} from './detailPlay.ts'
import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {bayWidth,landingShops,platform,shopSill,shopSpan,supports} from './platforms.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const panel=new T.PlaneGeometry(),vertical=new T.Vector3(0,1,0)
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
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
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
  const opening=spec?.opening??0,baburka=opening>0
  const roofs=opening?[-1,1].map(side=>({u:side*(length+opening)/4,w:(length-opening)/2})):[{u:0,w:length}]
  const depth=portal?.depth??2.16,rise=portal?.depth?depth*.172:baburka?.44:lemon?.24:.36
  const eave=portal?2.51:2.39,frameColor=portal?0x605c54:steel?0x405761:baburka?0x674f32:lemon?0x80632f:0xa69875
  const paint=portal?0xc9bba6:steel?0x405761:baburka?0xe7c574:lemon?0xe1b343:0xddd4ae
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
      batch.stamp(stopSheet,portal?(w===length?roofSkin:metal):enamel,x,level+y,z,w,h,Math.hypot(dv,dh)+.014,q,tint)
    }
    for(const {u,w} of roofs){
      stamp(u,w,.057,baburka?0xffde8b:lemon?0xe5be59:steel?0xb9bab2:0xd9d3bb)
      if(baburka)for(const side of [-1,1])stamp(u+side*(w/2-.04),.085,.14,paint)
    }
    if(portal&&lod<2)for(const dir of [-1,1])stamp(dir*length*.49,.081,.101,frameColor)
    if(lod<2)for(const u of post)stamp(u,.063,.103,frameColor)
  }
  for(const {u,w} of roofs)for(const dir of [1,-1]){
    block([u,eave,dir*depth/2],w+.07,.123,.075,paint)
    if(lod<2)block([u,eave-.059,dir*depth/2],w,.028,.084,frameColor)
  }
  for(const u of post){
    const v=portal?depth/2-.13:-.87
    for(const z of portal?[v,-v]:[v]){
      const y=ground(u,z)
      if(portal){
        block([u,1.6,z],.201,1.73,.201,paint,0,round)
        block([u,2.25,z],.225,.14,.225,0xb3b1a6,0,round)
      }else block([u,(y+eave)/2-.04,z],.11,eave-y+.16,.11,paint)
      if(lod<2){
        if(!portal)block([u,y+.125,z],.18,.34,.18,frameColor)
        if(!portal)rod([u,1.85,z],[u,eave,.32],.066,frameColor)
        shadow(u,z,.86)
      }
    }
    block([u,eave,0],.075,.09,depth,frameColor)
    if(!portal&&!lod){
      // Stay inside the existing post footprint and keep braces above
      // headroom. The narrow cap and shoe follow each post's own grade.
      const base=ground(u,v)
      block([u,base+.04,v],.278,.096,.29,0x827c6d)
      block([u,base+.25,v],.203,.049,.203,paint)
      block([u,base+.302,v],.153,.028,.153,0x615b50)
      for(const side of [-1,1]){
        block([u+.107*side,base+.105,v+.106],.03,.04,.03,0x524b45)
        block([u,2.39,side*1.12],.152,.134,.021,frameColor)
        block([u,2.394,side*1.136],.032,.032,.016,0x999080)
      }
      block([u,1.86,v],.142,.098,.136,frameColor)
      block([u,1.86,v+.074],.04,.04,.019,0x817d72)
      for(const side of [-1,1]){
        const a=.48*side
        rod([u,2.413,0],[u,eave+rise*(1-a*a),a*depth/2],.034,frameColor)
      }
    }
  }
  // A continuous yellow fascia carries past the marker and over the
  // counters. No extra posts in the boarding lane.
  if(spec?.counterEnd){
    const span=spec.counterEnd-length/2,u=length/2+span/2
    block([u,2.83,-.23],span,.104,2.72,0x928b7b)
    block([span/2,2.61,1.17],length+span,.48,.09,paint)
    block([span/2,2.857,1.17],length+span,.045,.105,frameColor)
  }
  const shop=portal&&landingShops.get(r.id)
  if(shop){
    const u=shop.sign*(shopSpan-length)/2,roof=3.78
    block([u,(shopSill+roof)/2,0],shopSpan,roof-shopSill,depth+.04,0x334451)
    block([u,roof,0],shopSpan+.2,.12,depth+.27,0x777875)
    for(const dir of [-1,1]){
      const v=dir*(depth/2+.065)
      label(u,3.29,v,shopSpan-.08,.72,shop.name,dir,shop.paper,'#ffffff')
      if(lod>1)continue
      for(const i of [-1,0,1]){
        const x=u+i*1.33
        block([x,1.93,v],1.31,1.95,.065,0xd8d6cf)
        block([x,1.93,v+.04*dir],1.2,1.81,.04,0x466375)
      }
    }
  }
  if(portal)entrance(batch,r,height,lod)
  if(lod>1)return
  if(!portal)for(const {u,w} of roofs)shadow(u,0,w*1.27,depth*1.52)
  if(!portal){
    const count=bays>2?2:1
    for(let j=0;j<count;j++){
      const u=count===1?0:(j-.5)*length*(baburka?.74:.52)
      const line=baburka?'пр. МЕТАЛУРГІВ-САМИЙ СМАК':spec?.counterEnd?'УНІВЕРМАГ «УКРАЇНА»':(r.name??'').toUpperCase()
      label(u,baburka?2.895:2.668,depth/2+(spec?.counterEnd?.185:.067),baburka?3.79:3.47,baburka?.75:.485,line,1,baburka?'#fffcf3':lemon?'#f3efde':'#184570',lemon?'#175093':'#faf7e9')
      for(const off of [-1.12,1.12])block([u+off,2.56,depth/2],.046,.4,.045,frameColor)
    }
    // Return each brace into its own span, leaving the pole opening free.
    if(baburka)for(const u of post){
      for(const side of [-1,1]){
        if(Math.abs(u+side*.56)>length/2||Math.abs(u+side*.56)<opening/2)continue
        rod([u,1.99,-.87],[u+side*.56,eave,-.87],.042,frameColor)
        block([u+side*.23,2.34,depth/2],.46,.065,.125,paint)
      }
    }
    // Two empty dark frames above the yellow coach in Mylenko frame 190.
    if(baburka)for(const u of [-2.93,2.93]){
      for(const side of [-1,1]){
        block([u+side*.256,2.827,1.061],.035,.9,.038,0x504e41)
        block([u,2.85+side*.403,1.061],.548,.031,.036,0x514d3f)
      }
    }
    if(!lod)for(const {u,w} of roofs)for(const side of [-1,1]){
      block([u,eave+.065,side*1.09],w+.042,.024,.096,0x968f77)
      block([u,eave-.084,side*1.064],w+.026,.03,.086,0x4a4436)
    }
    for(let i=0;i<post.length-1;i++){
      const x=(post[i]+post[i+1])/2
      if(Math.abs(x)<opening/2)continue
      block([x,2.29,-.87],post[i+1]-post[i],.12,.07,frameColor)
      if(!lod)block([x,2.314,0],1.38,.06,.145,0xcac7b7)
    }
    return
  }
  if(length<20)return
  // Only the long, double-ended canopies carry shops above a landing.
  // The two shorter stairs must remain open all the way down.
  const stall=8.3
  // Leave head clearance where the stair passes below the shop.
  block([0,.97,0],stall,2.76,depth-.48,0x5a5046)
  for(const dir of [-1,1]){
    const face=dir*(depth/2-.085)
    block([0,1.13,face],stall,2.45,.25,0x3c302a)
    for(let i=0;i<3;i++){
      const u=(i-1)*stall/3
      board(batch,at(u,face+dir*.145),level+1.19,angle+(dir<0?Math.PI:0),stall/3-.11,1.42,i===0?'notices':i===1?'kiosk':'films')
      block([u,.451,face+dir*.16],stall/3-.035,.079,.16,0x969184)
      block([u,1.917,face+dir*.16],stall/3-.035,.055,.1,0x827660)
    }
    const end=dir*stall/2
    for(let j=-5;j<=5;j++)block([end,1.06,j*(depth-.86)/11],.072,2.56,(depth-.92)/11,0xa18d71)
    const rotation=angle-dir*Math.PI/2
    board(batch,at(end+dir*.052,0),level+1.14,rotation,depth-.93,1.48,dir>0?'films':'sale')
    for(const y of [.332,1.95])block([end+dir*.06,y,0],.115,.11,depth-.55,0x685948)
    block([end,-.291,0],.095,.18,depth-.59,0xd3cabb)
    label(-stall/3,2.2,face+dir*.18,2.49,.32,'ОГОЛОШЕННЯ',dir,'#624436','#eadfcb')
    label(0,2.2,face+dir*.18,2.49,.32,'ПРЕСА',dir,'#174776','#edeade')
    label(stall/3,2.2,face+dir*.18,2.49,.32,'АФІША',dir,'#784037','#f6eddb')
  }
}
