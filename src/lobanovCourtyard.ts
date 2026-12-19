import {CylinderGeometry,SphereGeometry} from 'three'
import type {World} from './geography.ts'
import type {Batch} from './street.ts'
import {poolRing,ryabaAt,ryabaFence,ryabaFrog,ryabaId,ryabaYaw,sportyAt,sportyBed,sportyId} from './lobanovCourtyardPlan.ts'

const hexagon=new CylinderGeometry(1,1,1,6)
const sculpture=new SphereGeometry(.5,12,8)
const stone=0x8e8b7d

export function drawLobanovCourtyards(batch:Batch,w:World,lod:number,inside:(x:number,z:number)=>boolean){
  const grade=w.height
  const edge=(a:[number,number],b:[number,number],h:number,width:number,color:number)=>batch.rod(
    a[0],grade(...a)+h,a[1],b[0],grade(...b)+h,b[1],width,color,width)
  if(inside(...ryabaFrog)&&w.city.buildings.some(b=>b.id===ryabaId)){
    const [x,z]=ryabaFrog
    const ground=grade(x,z),rim=Math.max(...poolRing.map(p=>grade(...p)))+.30
    batch.block(x,ground+.075,z,2.38,.13,2.38,0x646054,ryabaYaw+Math.PI/6,hexagon)
    for(let i=0;i<poolRing.length;i++){
      const a=poolRing[i],b=poolRing[(i+1)%poolRing.length]
      const h=rim-Math.min(grade(...a),grade(...b))+.08
      const dx=b[0]-a[0],dz=b[1]-a[1],yaw=-Math.atan2(dz,dx)
      const midX=(a[0]+b[0])/2,midZ=(a[1]+b[1])/2,length=Math.hypot(dx,dz)
      batch.block(midX,rim-h/2,midZ,length+.11,h,.19,i%2?0x888476:stone,yaw)
      batch.block(midX,rim,midZ,length+.14,.052,.23,0xa8a28c,yaw)
    }
    const pedestal=rim+1.40
    batch.block(x,(pedestal+ground)/2,z,.82,pedestal-ground,.76,0x928b76,ryabaYaw)
    batch.block(x,pedestal,z,1.14,.14,1.01,0xa8a18b,ryabaYaw)
    const piece=(u:number,d:number,h:number,sx:number,sy:number,sz:number,c:number)=>{
      const p=ryabaAt(.7+u,29.4+d)
      batch.block(p[0],pedestal+h,p[1],sx,sy,sz,c,ryabaYaw,sculpture)
    }
    piece(0,.12,.25,.72,.44,.98,stone)
    piece(0,-.23,.52,.68,.42,.58,stone)
    piece(0,-.49,.43,.61,.13,.28,0x625f52)
    piece(0,-.51,.465,.63,.12,.29,0x939181)
    for(const u of [-.26,.26]){
      piece(u,-.32,.66,.19,.18,.24,stone)
      piece(u,.36,.22,.37,.33,.61,stone)
      piece(u,-.18,.24,.19,.34,.20,stone)
      piece(u,-.29,.11,.23,.10,.26,stone)
      if(lod<2)piece(u*1.12,-.394,.66,.077,.078,.06,0x3c3a32)
    }
  }
  if(inside(...ryabaFence[1])&&w.city.buildings.some(b=>b.id===ryabaId)){
    for(const j of [0,2]){
      const a=ryabaFence[j],b=ryabaFence[j+1]
      edge(a,b,.20,.26,0xa6a28c)
      edge(a,b,.98,.24,0xa6a28c)
      const spans=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.44)
      for(let i=1;i<spans;i++){
        const x=a[0]+(b[0]-a[0])*i/spans,z=a[1]+(b[1]-a[1])*i/spans
        batch.block(x,grade(x,z)+.59,z,.124,.62,.18,0xaca592,ryabaYaw)
      }
    }
    for(const p of ryabaFence)batch.block(p[0],grade(...p)+.64,p[1],.44,1.3,.42,0xa9a58e,ryabaYaw)
  }
  if(inside(...sportyBed[0])&&w.city.buildings.some(b=>b.id===sportyId)){
    for(let i=0;i<sportyBed.length;i++){
      const a=sportyBed[i],b=sportyBed[(i+1)%sportyBed.length]
      edge(a,b,.085,.14,0xb0aa98)
      edge(a,b,.46,.045,0xb2ae95)
      batch.block(a[0],grade(...a)+.28,a[1],.06,.57,.06,0x777160)
    }
    for(const [u,d] of [[.85,5.55],[1.25,6.87],[1.1,8.32],[2.75,8.9],[1.11,10.6],[3.1,11.2]]){
      const p=sportyAt(u,d),y=grade(...p)
      for(const [dx,dz,h] of [[-.13,.06,.39],[.10,-.16,.52],[.08,.18,.46]]){
        batch.lean(p[0]+dx,y+h*.45,p[1]+dz,.09,h,.021,0x677447,Math.atan2(dx,dz),dx*3)
      }
    }
  }
}
