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

/** Дід Мороз in a long red coat with a staff, or Снігуронька in blue with a plait. */
export function figure(kit:Kit,x:number,y:number,z:number,yaw:number,robe:number,old:boolean){
  const s=Math.sin(yaw),c=Math.cos(yaw),k=old?1:.9,fur=0xf3f5f8,skin=0xe2b295
  // u to the figure's left, v up, w forward.
  const at=(u:number,v:number,w:number)=>[x+(c*u+s*w)*k,y+v*k,z+(c*w-s*u)*k] as const
  const rod=(a:number,b:number,h:number,colour:number,u:number,v:number,w:number,pitch=0,roll=0)=>kit.rod(a*k,b*k,h*k,colour,...at(u,v,w),yaw,pitch,roll,16)
  const ball=(r:number,colour:number,u:number,v:number,w:number,flat=1)=>kit.ball(r*k,colour,...at(u,v,w),flat)
  rod(.27,.43,.86,robe,0,.45,0);rod(.24,.27,.46,robe,0,1.1,0);ball(.245,robe,0,1.33,0,.62)
  rod(.445,.445,.13,fur,0,.07,0);rod(.275,.285,.07,old?0xd9b04a:fur,0,.9,0);rod(.15,.2,.09,fur,0,1.46,0)
  for(const v of [.25,.5,.75])kit.box(.075*k,.27*k,.05*k,fur,...at(0,v,.42-.17*v),yaw,-.19)
  ball(.135,skin,0,1.62,.01,1.12);ball(.03,0xd68a72,0,1.61,.145)
  for(const q of [-1,1]){
    ball(.017,0x20242c,q*.05,1.655,.125);ball(.034,0xd98f7c,q*.075,1.59,.105,.7)
    rod(.065,.095,.5,robe,q*.33,1.16,.07,-.3,q*.42)
    rod(.09,.09,.08,fur,q*.43,.95,.14,-.3,q*.42);ball(.07,old?0xf6f8fb:0xe9edf2,q*.46,.88,.17)
  }
  // Hat with a fur band.
  rod(.09,.155,.2,robe,0,1.83,0);ball(.095,robe,0,1.93,0,.6);rod(.17,.17,.09,fur,0,1.745,0);ball(.05,fur,0,2.0,0)
  if(old){
    ball(.13,0xf6f8fb,0,1.5,.085,.8);ball(.11,0xf6f8fb,0,1.37,.12,1.1);ball(.075,0xf6f8fb,0,1.23,.15,1.4)
    for(const q of [-1,1])ball(.045,0xf6f8fb,q*.04,1.565,.14,.55)
    rod(.02,.02,2,0xd9b04a,.47,1,.22)
  }else for(let i=0;i<6;i++)ball(.045-.004*i,0xc9a45e,.13,1.5-i*.075,.13+.018*i)
}
