import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {shopDoor,type Frontage} from './storefronts.ts'

// ZaBor, 20 August 2016. The circle sits in front of the curved fascia,
// not on the wall behind the two narrow columns.
export function ryno(f:Face,front:Frontage,y:number,index:number,near:boolean){
  const x=shopDoor(front),w=front.width
  const ivory=0xffeac8,plum=0x48294c,gold=0xffcf43,wood=0x573323
  f.box(x,y-.58,w,3.57,.22,.25,0xcba897)
  displayGlass(f,x,y+.24,w-.12,1.94,index)
  for(const side of [-1,1]){
    for(const u of [.59,w/2-.06])f.box(x+side*u,y+.21,.087,2,.32,.08,wood)
    f.box(x+side*(w/4+.31),y+.03,w/2-.61,.47,.34,.15,0xbe9582)
    f.box(x+side*.85,y+.24,.107,2.05,.92,.11,ivory,true)
    const end=x+side*1.11
    f.box(end,y+.86,.146,.065,1.29,.89,ivory,true)
    for(const d of [.52,1.17]){
      f.box(end,y+.12,.075,.75,d,.075,ivory,true)
      if(near)for(const h of [.24,.68])f.box(end,y+h,.13,.102,d+.027,.13,ivory,true)
    }
    if(near){
      f.box(x+side*.85,y+.22,.16,.11,.95,.17,ivory,true)
      f.box(x+side*.85,y+2.16,.18,.13,.96,.19,ivory,true)
      f.box(x+side*.075,y+.97,.026,.26,.383,.09,gold)
    }
  }
  f.box(x,y+.21,.061,1.99,.33,.08,wood)
  for(let i=0;i<3;i++)f.box(x,y-.37+i*.12,2.45-i*.15,.42,1.44-i*.24,1.44-i*.24,0x555564)
  const n=near?12:6
  for(let i=0;i<n;i++){
    const t=i*Math.PI/n,b=(i+1)*Math.PI/n
    const u=x-1.12*Math.cos(t),v=x-1.12*Math.cos(b),a=.35+.73*Math.sin(t),d=.35+.73*Math.sin(b)
    f.poly([u,y+2.25,a],[v,y+2.25,d],[v,y+2.63,d],[u,y+2.63,a],gold)
    f.poly([u,y+2.36,a+.01],[v,y+2.36,d+.01],[v,y+2.56,d+.01],[u,y+2.56,a+.01],plum)
    f.poly([u,y+2.25,.21],[v,y+2.25,.21],[v,y+2.25,d],[u,y+2.25,a],ivory)
    f.poly([u,y+2.63,a],[v,y+2.63,d],[v,y+2.63,.21],[u,y+2.63,.21],plum)
    const rim=(angle:number,r:number,z:number):[number,number,number]=>[x-r*Math.cos(angle),y+2.59+r*Math.sin(angle),z]
    for(const [r,z,col] of [[.61,1.1,gold],[.567,1.11,plum]] as const)
      f.poly(rim(-t,r,z),rim(-b,r,z),rim(b,r,z),rim(t,r,z),col)
  }
  f.text('Ріно',x,y+2.52,.44,1.13,gold,true)
  f.box(x,y+2.25,.96,.228,1.14,.06,plum,true)
  if(near)f.text('АРТ-КАФЕ',x,y+2.3,.135,1.15,ivory,true)
}
