import {arcade} from './arcades.ts'
import {platform} from './platforms.ts'
import * as T from 'three'
import {detailFrame,round} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {stopFixtures} from './stopFixtures.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const roof=new T.BoxGeometry()
const trimMetal=new T.MeshStandardMaterial({roughness:.72,metalness:.18})
function shelter(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,rod,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const [x,z]=r.p[0]
  const variant=Math.abs(Math.round(x*23+z*79))%3
  const offWhite=[0xd6d2bd,0xbabdb8,0xe6ddc6][variant],blue=[0x28546b,0x3b6275,0x345965][variant]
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
      const base=ground(u,-.59)
      block([u,base+.05,-.59],.27,.17,.27,0x9a948a)
      block([u,base+.23,-.59],.14,.32,.14,blue)
      rod([u,1.95,-.59],[u,2.38,.18],.052,blue)
      shadow(u,-.59,.81)
      if(!lod){
        for(const h of [.31,1.94,2.26])block([u,h,-.529],.046,.046,.021,0x979184)
      }
    }
  }
  for(const u of [-1.93,1.93]){
    const base=ground(u,-.59)
    block([u,1.225+base/2,-.59],.115,2.67-base,.115,blue)
  }
  if(lod>1)return
  for(let i=0;i<3;i++)block([0,2.07+i*.16,-.61],3.9,.13,.076,0x668484)
}

function seat(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,shadow,ground}=detailFrame(batch,r.p[0],r.angle??0,height)
  const wood=[0x76523a,0x88573c,0x79533a,0x7b5138]
  for(const u of [-1.34,1.34]){
    const base=ground(u,-.39)
    block([u,.2+base/2,-.39],.087,.48-base,.43,0x4e5050)
    block([u,.417,-.39],.08,.055,.61,0x3f4140)
    block([u,.69,-.68],.064,.62,.069,0x414346)
    block([u,base+.025,-.39],.21,.066,.48,0x454440)
    if(lod===0){
      for(let j=0;j<3;j++)block([u,.69+j*.136,-.588],.026,.026,.009,0x938875)
      shadow(u,-.39,.42,.85)
    }
  }
  for(let i=0;i<4;i++)block([0,.47,-.57+i*.12],3.4,.058,.106,wood[i])
  for(let i=0;i<3;i++)block([0,.69+i*.136,-.62],3.4,.11,.057,wood[i+1])
  shadow(0,-.38,5.3,1.52)
}

const faces=new Map<string,T.MeshStandardMaterial>()
const plate=new T.PlaneGeometry()
const up=new T.Vector3(0,1,0)

// Sign faces are shared between directions and visits. The cache is bounded
// by the distinct stop names in the bundled map, independent of tile churn.
function face(label:string,trolley=false){
  const key=label|| (trolley?'#trolley':'#bus')
  const existing=faces.get(key)
  if(existing)return existing
  const canvas=document.createElement('canvas')
  canvas.width=label?512:192;canvas.height=label?80:256
  const g=canvas.getContext('2d')!
  g.fillStyle='#f4f2e8';g.fillRect(0,0,canvas.width,canvas.height)
  g.fillStyle=label?'#154365':'#164c91'
  g.fillRect(4,4,canvas.width-8,canvas.height-8)
  if(label){
    g.fillStyle='#f2f0e5';g.textAlign='center';g.textBaseline='middle'
    g.font='bold 43px Arial';g.fillText(label,256,42,476)
  }else{
    g.fillStyle='#f3f0e8';g.fillRect(16,16,160,153)
    g.fillStyle='#18212a';g.beginPath();g.roundRect(34,74,124,54,7);g.fill()
    for(const u of [58,132]){
      g.beginPath();g.arc(u,129,11,0,Math.PI*2);g.fill()
    }
    if(trolley)for(const u of [103,122]){
      g.strokeStyle='#18212a';g.lineWidth=5
      g.beginPath();g.moveTo(u,75);g.lineTo(u-54,45);g.stroke()
    }
    g.fillStyle='#f3f0e8'
    for(let i=0;i<5;i++)g.fillRect(39+23*i,80,20,22)
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const m=new T.MeshStandardMaterial({map,roughness:.51})
  faces.set(key,m)
  return m
}

export function drawStop(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const registry=r.kind==='shelter'
  const special=r.stop?.shelter&&platform(r.id)
  if(special)arcade(batch,r,height,lod)
  else if(registry||r.stop?.shelter)shelter(batch,r,height,lod)
  if(lod>1)return
  if(registry||r.stop?.bench)seat(batch,r,height,lod)
  if(registry)return
  const {block,shadow,ground}=detailFrame(batch,r.p[0],r.angle??0,height)
  const at=frame(r),y=height(...r.p[0])
  // Stamp only the outward side. The former double-sided plate showed
  // reversed Ukrainian text on platforms across the road.
  const panel=(u:number,h:number,v:number,w:number,b:number,turn:number,m:T.Material)=>{
    const [x,z]=at(u,v),a=turn-(r.angle??0)
    block([u,h,v],w+.014,b+.014,.042,0x737974,turn)
    batch.stamp(plate,m,x+Math.sin(a)*.023,y+h,z+Math.cos(a)*.023,w,b,1,new T.Quaternion().setFromAxisAngle(up,a),0xffffff)
  }
  for(const {kind,u,v} of stopFixtures(r)){
    const dy=ground(u,v)
    if(kind==='bin'){
      block([u,dy+.35,v],.4,.58,.4,0x2b686a,0,round)
      for(const h of [.102,.481])block([u,dy+h,v],.408,.024,.408,0x275554,0,round)
      block([u,dy+.635,v],.43,.05,.43,0x3f5053,0,round)
      block([u,dy+.664,v],.37,.009,.37,0x161c1b,0,round)
      for(const side of [-1,1])block([u+side*.215,dy+.32,v],.032,.7,.046,0x444546)
      shadow(u,v,.9)
    }
    if(kind!=='sign')continue
    block([u,dy+1.68,v],.072,3.46,.072,0x767b77,0,round)
    block([u,dy+.22,v],.135,.48,.135,0x434b4c,0,round)
    for(const offset of [2.81,3.35])block([u+.03,dy+offset,v+.023],.091,.059,.112,0x595d5e,.77)
    panel(u+.06,dy+3.08,v+.061,.63,.84,.77,face('',r.stop?.trolleybus))
    if(r.name&&!special){
      if(!r.stop?.shelter)block([u,dy+2.19,v+.021],.16,.071,.067,0x424645)
      if(r.stop?.shelter)panel(0,2.33,1.083,2.57,.39,0,face(r.name))
      else panel(u,dy+2.19,v+.064,1.58,.25,0,face(r.name))
    }
    shadow(u,v,.54)
  }
}
