import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {roofline} from '../roofline.ts'
import {projection} from './entrances/hlazovoho.ts'
import type {Place} from './place.ts'
import {corner12} from './scenery/pavlokichkaskaPlan.ts'

const white=0xe5e4da,green=0x07845c
const tones=[0x857266,0x57747a,0x857b62,0x6d7770]

// The easternmost shop combines the pharmacy and optician in MTM's
// November 2016 view. Repeat only unsigned glazing around the corner.
function shop(f:Face,x:number,w:number,h:number,j:number,pharmacy:boolean,lod:number){
  const trim=pharmacy?white:0x514944
  f.panel(x,h,w-.08,2.79,.017,trim)
  const door=x-w*.19
  markDoor(f,'shop',door,h,pharmacy?{name:'Народна аптека'}:undefined)
  for(const [left,right] of [[x-w/2+.14,door-.66],[door+.66,x+w/2-.14]]){
    f.pane((left+right)/2,h+.31,right-left,2.17,.039,j%5,0x88a7b0)
    if(lod<2&&right-left>1.4)f.panel((left+right)/2,h+.3,.058,2.2,.057,trim)
  }
  f.box(door,h,1.22,2.46,.063,.065,trim)
  f.pane(door,h+.22,1.03,2.13,.077,4,0x778e94)
  if(!lod)f.box(door+.43,h+.84,.04,.44,.128,.057,0x8e8a80)
  f.box(x,h+2.78,w-.025,.65,.245,.258,pharmacy?green:tones[j%4])
  if(!pharmacy)return
  const optics=x+w*.26
  f.box(optics,h+2.15,w*.44,.61,.109,.11,0xb72d28)
  f.panel(optics,h+2.21,w*.42,.49,.123,white)
  // White pharmacy surround and green strip beside the glazed door.
  f.panel(x-w*.402,h+.31,w*.13,2.14,.067,green)
  f.panel(door,h+2.48,1.36,.29,.073,white)
  if(lod<2){
    f.text('НАРОДНА АПТЕКА',x,h+2.89,.41,.26,white,true)
    f.text('ОПТИКА',optics,h+2.27,.36,.137,0x202c3b)
  }
}

export const place:Place={name:'hlazovoho',buildings:[[corner12,{facade({building,b,bottom,y,top,ring,elevation,lod}){
  const p=building.p
  if(p.length!==6)return false
  roofline(b,building,ring,top,0x826059)
  for(const [k,end] of p.entries()){
    const a=p[(k+1)%p.length],f=new Face(a,end,b),w=f.length
    f.panel(w/2,bottom,w,y+.42-bottom,0,0x726960,b.basement)
    f.panel(w/2,y+.42,w,top-y-.42,0,0xb49a85,b.brick)
    f.box(w/2,top-.19,w+.14,.2,.16,.2,0x5e5149)
    const front=k>=4,side=k===3||k===0
    const n=Math.floor(w/3.35)
    for(let j=0;j<n;j++){
      const x=w*(j+.5)/n
      for(const row of front||side?[1]:[0,1]){
        const sill=y+1.12+row*3.48
        f.roomWindow(x,sill,1.48,1.88,.04,(k+j+3*row)%12,white)
        if(!lod)f.box(x,sill-.062,1.61,.069,.133,.15,white)
      }
    }
    if(!front&&!side)continue
    const d=front?projection:0
    const g=new Face([a[0]-f.v*d,a[1]+f.u*d],[end[0]-f.v*d,end[1]+f.u*d],b)
    const count=k===4?4:k===5?7:2,span=(w-.6)/count
    for(let j=0;j<count;j++){
      const x=.3+span*(j+.5),h=elevation(g.x+x*g.u,g.z+x*g.v)
      if(front)f.box(x,h-.53,span,3.97,d,d+.02,0xb7afa2)
      shop(g,x,span,h,j,k===4&&j===count-1,lod)
    }
  }
  return true
}}]]}
