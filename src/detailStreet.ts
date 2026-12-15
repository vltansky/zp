import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {drawProp,propBlocks} from './detailProps.ts'
import {frame,kioskSize,type MapDetail} from './mapDetail.ts'
import type {Batch,Blocker} from './street.ts'
import type {Cell,World} from './geography.ts'
import type {Elevation} from './types.ts'

const enamel=[0x506e70,0x72493e,0x425b73,0x47614f,0x697775]
const paper=[0xb9b89f,0xb39368,0x9e664e,0x848a74,0xa99b83]
const pane=new T.PlaneGeometry()
const glass=new T.MeshStandardMaterial({metalness:.38,roughness:.24,transparent:true,opacity:.39,depthWrite:false})
const coat=new T.MeshStandardMaterial({roughness:.78,metalness:.1})
// One shared paint map for all street booths. A separate seed keeps surface
// ageing independent of the order in which pages are requested.
function weathering(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const g=canvas.getContext('2d')!
  let seed=17321
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const wash=g.createLinearGradient(0,0,0,256)
  wash.addColorStop(0,'#adaba6');wash.addColorStop(.15,'#fafaf4');wash.addColorStop(.75,'#edede7');wash.addColorStop(1,'#a8a499')
  g.fillStyle=wash;g.fillRect(0,0,256,256)
  for(let i=0;i<11000;i++){
    g.fillStyle=i%2?'#61503c18':'#fffaf52a'
    g.fillRect(next()*256,next()*256,.4+next()*1.2,i%32===0?next()*45:1.5)
  }
  for(let i=0;i<256;i+=16){
    g.fillStyle='#4d433947';g.fillRect(i,0,1,256)
    g.fillStyle='#ffffff78';g.fillRect(i+1,0,1,256)
  }
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}

function booth(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {width:w,depth:d}=kioskSize(r),a=r.angle??0
  const {block,shadow,rod}=detailFrame(batch,r.p[0],a,height)
  const [x,z]=r.p[0],y=height(x,z)
  const tint=Math.abs(Math.floor(x*31+z*53))%enamel.length
  const trim=enamel[tint],ivory=0xc5c6bd,steel=0x575c5b,v=d/2
  const face=(u:number,h:number,offset:number,width:number,ht:number,mat:T.Material,color:number,rot=0)=>{
    const [px,pz]=frame(r)(u,offset)
    batch.stamp(pane,mat,px,y+h,pz,width,ht,1,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rot-a),color)
  }
  block([0,1.06,0],w,2.35,d,ivory)
  block([0,.055,0],w+.17,.43,d+.17,steel)
  block([0,2.35,0],w+.18,.32,d+.2,trim)
  block([0,2.546,0],w+.31,.095,d+.32,0x424847)
  block([-.14*w,1.43,v+.017],.53*w,1.08,.064,0x283336)
  if(lod>1)return
  shadow(0,0,w*1.6,d*1.6)
  coat.map??=weathering()
  face(0,1.23,v+.004,w,1.91,coat,ivory)
  face(0,1.23,-v-.004,w,1.91,coat,ivory,Math.PI)
  for(const s of [-1,1]){
    face(s*(w/2+.004),1.23,0,d,1.91,coat,ivory,s*Math.PI/2)
    for(const side of [-1,1])block([s*(w/2-.022),1.22,side*v],.071,2.02,.069,trim)
  }
  block([.307*w,1.23,v+.035],.281*w,1.91,.05,steel)
  block([.307*w,1.23,v+.067],.25*w,1.83,.028,0xa6b0a9)
  block([-.14*w,.89,v+.145],.56*w,.063,.37,0x797c75)
  block([-.14*w,2.062,v+.18],.61*w,.075,.57,trim)
  if(lod)return
  for(const s of [-1,1]){
    const u=(-.14+s*.23)*w
    rod([u,1.79,v+.052],[u,2.04,v+.43],.027,steel)
  }
  block([.216*w,1.06,v+.115],.12,.035,.07,0x3f4846)
  for(let j=0;j<2;j++)for(let i=0;i<9;i++){
    const u=w*(-.356+i*.054),ht=1.416+j*.225
    block([u,ht+.071,v+.056],w*.043,.146,.026,paper[(i+j+tint)%paper.length])
    block([u,ht+.103,v+.074],w*.037,.03,.01,0xd2bc8e)
  }
  block([-.14*w,1.619,v+.084],w*.51,.028,.031,steel)
  block([.307*w,1.68,v+.091],w*.21,.49,.021,0x4b5d5a)
  for(const u of [-.405,-.14,.125])block([u*w,1.43,v+.095],.042,1.085,.069,ivory)
  for(const ht of [.964,1.36,1.93])block([-.14*w,ht,v+.085],.527*w,.039,.068,ivory)
  for(let i=0;i<12;i++){
    const h=.122+.055*((i*11+tint)%3),u=w*(-.375+i*.0425)
    block([u,.989+h*.5,v+.061],w*.037,h,.022,paper[(i*3+tint)%paper.length])
    block([u,1.05,v+.076],w*.03,.032,.009,0xddd6c1)
  }
  face(-.14*w,1.44,v+.092,.514*w,.972,glass,0x97b8c1)
  for(let i=0;i<6;i++)block([.302*w,.49+i*.053,v+.089],.174*w,.019,.025,0x818984)
}

const roof=new T.BoxGeometry()
const trimMetal=new T.MeshStandardMaterial({roughness:.72,metalness:.18})
function shelter(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const offWhite=0xd6d2bd,blue=0x345965
  if(lod>1)block([0,2.57,0],4.3,.14,1.78,offWhite)
  else{
    // Segment the curved sheet across its depth. The longitudinal ribs
    // follow the same profile and remain flush with the canopy.
    const at=(i:number)=>[.08+1.69*Math.sin(i*.12),1.035+1.69*Math.cos(i*.12)]
    for(let i=-5;i<5;i++){
      const [v,y]=at(i),[v2,y2]=at(i+1)
      const [x,z]=frame(r)(0,(v+v2)/2)
      const q=new T.Quaternion().setFromEuler(new T.Euler((i+.5)*.12,-(r.angle??0),0,'YXZ'))
      batch.stamp(roof,trimMetal,x,height(...r.p[0])+(y+y2)/2,z,4.42,.063,.21,q,offWhite)
      for(const u of [-2.18,-.74,.74,2.18]){
        const [px,pz]=frame(r)(u,(v+v2)/2)
        batch.stamp(roof,trimMetal,px,height(...r.p[0])+(y+y2)/2,pz,.054,.085,.215,q,blue)
      }
    }
    block([0,2.4,1.025],4.46,.13,.065,blue)
    block([0,2.4,-.87],4.46,.13,.065,blue)
    for(const u of [-1.93,1.93]){
      block([u,2.377,0],.08,.085,1.82,blue)
      block([u,.05,-.59],.24,.13,.24,0x9a948a)
    }
  }
  for(const u of [-1.93,1.93])block([u,1.225,-.59],.115,2.67,.115,0x515c5c)
  if(lod>1)return
  for(const u of [-1.34,1.34])block([u,.2,-.39],.078,.48,.43,0x4e5050)
  for(let i=0;i<4;i++)block([0,.47,-.57+i*.12],3.4,.058,.106,0x856247)
  for(let i=0;i<3;i++)block([0,.69+i*.136,-.62],3.4,.11,.057,0x876449)
  for(let i=0;i<3;i++)block([0,2.07+i*.16,-.61],3.9,.13,.076,0x668484)
  shadow(0,-.38,5.3,1.52)
}

function barrier(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  if(lod>1)return
  const [[x,z],[u,v]]=r.p,dx=u-x,dz=v-z
  const length=Math.hypot(dx,dz),n=Math.ceil(length/2.65)
  const wall=r.kind==='wall',steel=0x54605b
  for(let i=0;i<n;i++){
    const ax=x+i*dx/n,az=z+i*dz/n,bx=x+(i+1)*dx/n,bz=z+(i+1)*dz/n
    const y=height(ax,az),h=height(bx,bz)
    if(wall){
      const angle=-Math.atan2(dz,dx),low=Math.min(y,h),high=Math.max(y,h)
      const span=length/n+.018,cx=(ax+bx)/2,cz=(az+bz)/2
      batch.block(cx,low+.72,cz,span,1.8, .265,i%3===0?0x999784:0x9e9c8e,angle)
      batch.block(cx,low+1.656,cz,span,.108,.33,0x787870,angle)
      batch.block(ax,low+.72,az,.34,1.94+high-low,.34,0x868479,angle)
      if(!lod)for(const dy of [.22,.67,1.12])
        batch.block(cx,low+dy,cz,span,.026,.28,0x77776b,angle)
    }else{
      batch.block(ax,y+.77,az,.087,1.69,.087,steel)
      for(const dh of [.28,1.4])batch.rod(ax,y+dh,az,bx,h+dh,bz,.046,steel)
      if(lod===0){
        const count=Math.ceil(length/n/.197)
        for(let k=1;k<count;k++){
          const f=k/count
          batch.block(ax+dx*f/n,y+.84+(h-y)*f,az+dz*f/n,.021,1.31,.021,0x59655f)
        }
      }
    }
  }
}

export function drawDetails(batch:Batch,c:Cell,w:World,lod:number,blocks:Blocker[]){
  for(const r of c.details){
    if(r.kind==='kiosk')booth(batch,r,w.height,lod)
    else if(r.kind==='shelter')shelter(batch,r,w.height,lod)
    else if(r.kind==='wall'||r.kind==='fence')barrier(batch,r,w.height,lod)
    else if(lod<2){
      drawProp(batch,r,w.height,lod)
      blocks.push(...propBlocks(r))
    }
  }
}
