import * as T from 'three'
import {random} from '../geography.ts'
import type {Kit} from './kit.ts'

export function snowman(kit:Kit,x:number,y:number,z:number,yaw:number,seed:number){
  const s=Math.sin(yaw),c=Math.cos(yaw),white=0xf2f5fa,r=random(seed+90)
  kit.ball(.42,white,x,y+.34,z,.92).ball(.31,white,x,y+.9,z,.94).ball(.21,white,x,y+1.32,z)
  kit.put(new T.ConeGeometry(.035,.26,8),0xe0701c,x+s*.31,y+1.31,z+c*.31,yaw,Math.PI/2)
  for(const q of [-1,1]){
    kit.ball(.024,0x15161a,x+s*.18+c*q*.075,y+1.39,z+c*.18-s*q*.075)
    kit.rod(.012,.02,.6,0x4a3626,x+c*q*.5,y+1.05,z-s*q*.5,yaw,0,-q*1.05,5)
  }
  for(let i=0;i<3;i++)kit.ball(.026,0x15161a,x+s*(.29-.02*i),y+.76+i*.12,z+c*(.29-.02*i))
  const scarf=[0xa3131c,0x1c4fb8,0xd9a21b][Math.floor(r()*3)]
  kit.put(new T.TorusGeometry(.2,.045,8,20),scarf,x,y+1.14,z,0,Math.PI/2)
  kit.box(.09,.32,.05,scarf,x+s*.28+c*.08,y+1,z+c*.28-s*.08,yaw,-.15)
  // A bucket for a hat, as in every yard.
  kit.rod(.13,.17,.24,0x5d7f96,x,y+1.57,z,yaw,.12,.08,14)
}

// Low-detail model for the market and the distant photo spot.
export function figure(kit:Kit,x:number,y:number,z:number,yaw:number){
  const s=Math.sin(yaw),c=Math.cos(yaw),robe=0x89122c,fur=0xf3f5f8,skin=0xe2b295
  // u to the figure's left, v up, w forward.
  const at=(u:number,v:number,w:number)=>[x+(c*u+s*w),y+v,z+(c*w-s*u)] as const
  const rod=(a:number,b:number,h:number,colour:number,u:number,v:number,w:number,pitch=0,roll=0)=>kit.rod(a,b,h,colour,...at(u,v,w),yaw,pitch,roll,16)
  const ball=(r:number,colour:number,u:number,v:number,w:number,flat=1)=>kit.ball(r,colour,...at(u,v,w),flat)
  rod(.27,.43,.86,robe,0,.45,0);rod(.24,.27,.46,robe,0,1.1,0);ball(.245,robe,0,1.33,0,.62)
  rod(.445,.445,.13,fur,0,.07,0);rod(.275,.285,.07,0xd9b04a,0,.9,0);rod(.15,.2,.09,fur,0,1.46,0)
  for(const v of [.25,.5,.75])kit.box(.075,.27,.05,fur,...at(0,v,.42-.17*v),yaw,-.19)
  ball(.135,skin,0,1.62,.01,1.12);ball(.03,0xd68a72,0,1.61,.145)
  for(const q of [-1,1]){
    ball(.017,0x20242c,q*.05,1.655,.125);ball(.034,0xd98f7c,q*.075,1.59,.105,.7)
    rod(.065,.095,.5,robe,q*.33,1.16,.07,-.3,q*.42)
    rod(.09,.09,.08,fur,q*.43,.95,.14,-.3,q*.42);ball(.07,0xf6f8fb,q*.46,.88,.17)
  }
  ball(.13,fur,0,1.5,.085,.8);ball(.11,fur,0,1.37,.12,1.1);ball(.075,fur,0,1.23,.15,1.4)
  for(const q of [-1,1])ball(.045,fur,q*.04,1.565,.14,.55)
  regalia(kit,x,y,z,yaw,true)
}

// Domed episcopal mitre and a shepherd's crook shared by both levels of detail.
export function regalia(k:Kit,x:number,y:number,z:number,yaw:number,small=false){
  const gold=0xf5bd4e,ruby=0x8f1027,ivory=0xffedbe,c=Math.cos(yaw),s=Math.sin(yaw)
  const at=(u:number,v:number,w:number)=>[x+c*u+s*w,y+v,z+c*w-s*u] as const
  const point=(a:number,r:number,h:number)=>new T.Vector3(r*Math.sin(a),h,r*Math.cos(a))
  const tube=(points:T.Vector3[],r:number,colour:number,u:number,v:number,w:number)=>{
    const path=new T.CatmullRomCurve3(points)
    k.put(new T.TubeGeometry(path,points.length*2,r,6),colour,...at(u,v,w),yaw)
  }
  const base=small?1.714:1.703,offset=small?0:.035,scale=small?1.19:1
  const profile=[[.114,0],[.124,.042],[.135,.086],[.133,.116],[.115,.145],[.078,.165],[.039,.177],[0,.18]]
  const lathe=(rings:number[][],colour:number)=>{
    const shape=rings.map(([r,h])=>new T.Vector2(r*scale,h))
    k.put(new T.LatheGeometry(shape,small?20:40),colour,...at(0,base,offset),yaw)
  }
  lathe(profile,ruby)
  lathe([[.116,0],[.121,.008],[.126,.038],[.129,.046]],gold)
  lathe([[.121,.011],[.126,.033]],ruby)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    tube(profile.slice(1).map(([r,h])=>point(a,r*scale,h)),.005,gold,0,base,offset)
    const jewel=point(a,.138*scale,.092)
    k.put(new T.SphereGeometry(.02,10,8).scale(1,1.36,.39),gold,...at(jewel.x,base+jewel.y,offset+jewel.z),yaw+a)
    const inset=point(a,.145*scale,.092)
    k.put(new T.OctahedronGeometry(.014).scale(1,1.35,.48),i%2?ivory:0x165279,...at(inset.x,base+inset.y,offset+inset.z),yaw+a)
    for(let j=0;j<3;j++){
      const p=point(a+j*Math.PI/12,.126*scale,.023)
      k.put(new T.IcosahedronGeometry(.004),ivory,...at(p.x,base+p.y,offset+p.z))
    }
  }
  k.ball(.016,gold,...at(0,base+.183,offset))
  k.box(.012,.08,.011,gold,...at(0,base+.224,offset),yaw)
  k.box(.054,.012,.011,gold,...at(0,base+.238,offset),yaw)
  const u=small?.47:.43,w=small?.22:.32
  k.rod(.014,.016,1.82,0x673416,...at(u,.91,w))
  for(const h of [.04,1.125,1.32,1.74,1.795])k.rod(.021,.022,.032,gold,...at(u,h,w))
  const curl=[[0,0],[0,.076],[.016,.141],[.066,.18],[.131,.176],[.169,.13],[.165,.077],[.126,.052],[.092,.067],[.091,.096]]
  tube(curl.map(([dx,h])=>new T.Vector3(dx,h,0)),.013,gold,u,1.81,w)
  k.ball(.02,gold,...at(u+.091,1.906,w))
}
