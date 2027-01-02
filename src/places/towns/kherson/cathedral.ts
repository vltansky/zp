import {domeCross,domeProfile,turned,tangent,halfDisc} from '../../../turnedForms.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {leafColumn} from './parts/archway.ts'
import {band,block,gable,hip,pediment,sides,type Lod,type Rect} from './parts/masses.ts'
import {dark,door,sash} from './parts/openings.ts'

// Photographs of 2012-2019: limestone walls, dark red tin, a grey dome on a white drum.
const stone=0xcbbb94,light=0xdcd1b2,plinth=0xa89871,roof=0x4b2d2d,white=0xf1efe6,lead=0x5d625f,gold=0xd9ae3c,wood=0x5b3a26
const eave=8.4,trim={trim:light}
const body:Rect=[-6.8,15.9,-32.3,-6.3],porch:Rect=[0,11.5,-9,0],apse:Rect=[-1.6,14.3,-38.9,-32]
const arms:readonly Rect[]=[[-13.6,-6.5,-22.2,-11.2],[15.5,23.6,-24.4,-13]]

function oculus(f:Face,x:number,c:number,r:number,lod:Lod){
  const n=lod===2?6:12
  for(const [q,d,col] of [[r,.04,light],[r-.2,.06,dark]] as const){
    halfDisc(f,x,c,q,d,col,n)
    const at=(i:number)=>[x+q*Math.cos(Math.PI*i/n),c-q*Math.sin(Math.PI*i/n),d] as [number,number,number]
    for(let k=0;k<n;k++)f.poly([x,c,d],[x,c,d],at(k+1),at(k),col)
  }
}

function bay(f:Face,x:number,y:number,lod:Lod){
  sash(f,x,y+1.7,1.35,2.5,0,lod,{...trim,sill:true})
  oculus(f,x,y+6,.82,lod)
}

function wall(f:Face,y:number,lod:Lod,bays:readonly number[]){
  for(const x of [.55,f.length-.55]){
    f.box(x,y+.9,.9,eave-1.7,.16,.2,light)
    if(!lod)f.box(x,y+eave-1.15,1.1,.35,.24,.3,light)
  }
  for(const x of bays)bay(f,x,y,lod)
}

/** A Doric column: the capital is a plain slab. */
function column(f:Face,x:number,d:number,y:number,top:number,lod:Lod){
  if(lod===2)return leafColumn(f,x,d,y,top,.45,lod,light)
  turned(f,[x,d],[[.55,y],[.52,y+(top-y)*.35],[.43,top-.5],[.47,top-.45],[.62,top-.24]],lod?10:20,light)
  f.box(x,top-.25,1.3,.25,d+.65,1.3,light,true)
}

function portico(f:Face,y:number,lod:Lod){
  const [x0,x1]=porch,m=(x0+x1)/2
  block(f,[x0,x1,-9,-3.1],y-.5,y+eave,stone)
  for(let k=0;k<4;k++)block(f,[x0-.2-k*.32,x1+.2+k*.32,-3.2,.2+k*.32],y-.7,y+.62-k*.16,0xb5aa8c)
  for(const x of [1,4.05,7.45,10.5])column(f,x,-.85,y+.62,y+eave-1.5,lod)
  block(f,[x0,x1,-3.2,0],y+eave-1.5,y+eave-.45,light)
  if(!lod)for(let x=.5;x<11.4;x+=.7)f.box(x,y+eave-.95,.28,.45,.07,.1,stone)
  door(f,m,y+.62,1.9,3.5,-3.1,lod,wood)
  f.box(m,y+4.15,2.6,.3,-2.85,.3,light)
  for(const x of [1.6,9.9])f.panel(x,y+1.6,1.2,2.6,-3.07,light)
  block(f,[x0-.3,x1+.3,-9,.35],y+eave-.45,y+eave,light)
  pediment(f,x0-.3,x1+.3,y+eave,2.75,.35,.6,stone,light)
  gable(f,[x0-.35,x1+.35,-17,-.1],y+eave+.25,2.75,roof,stone)
}

function dome(f:Face,y:number,lod:Lod){
  const axis=[4.9,-17.6] as const,r=4.5,seg=lod===2?10:lod?18:32
  block(f,[axis[0]-5.4,axis[0]+5.4,axis[1]-5.4,axis[1]+5.4],y+eave,y+11.9,stone)
  turned(f,axis,[[r,y+11.5],[r,y+16.8]],seg,white)
  turned(f,axis,[[r+.3,y+11.9],[r+.3,y+12.35],[r,y+12.45]],seg,white)
  turned(f,axis,[[r,y+16.5],[r+.45,y+16.8],[r+.45,y+17.15],[r,y+17.2]],seg,white)
  for(let k=0;k<8;k++)oculus(tangent(f,axis,r+.03,k*Math.PI/4),0,y+14.4,.8,lod)
  turned(f,axis,domeProfile(r+.15,y+17.15,4.4,lod===2?5:10,.5),seg,lead)
  turned(f,axis,[[.62,y+21.4],[.62,y+22.6],[.85,y+22.7],[.1,y+23.5]],lod?8:14,lead)
  domeCross(f,axis,y+23.4,y+26.2,12,gold)
}

export const place:Place={name:'kherson-st-catherine',buildings:[[401093980,{
  shell({building:{p},b,y,bottom,lod}){
    if(p.length<20)return false
    const f=new Face(p[14],p[13],b)
    for(const r of [body,...arms,apse]){
      block(f,r,bottom,y+eave,stone)
      band(f,r,bottom,y+.8-bottom,.12,plinth)
      band(f,r,y+eave-.75,.35,.1,light)
      band(f,r,y+eave-.35,.4,.42,light)
    }
    const [west,south,east,north]=sides(f,body)
    wall(west,y,lod,[3.4,20.5])
    wall(south,y,lod,[3.3,22])
    wall(north,y,lod,[4,21.5])
    wall(east,y,lod,[2.6,20.1])
    for(const [i,r] of arms.entries()){
      const ring=sides(f,r),end=ring[i?1:3]
      for(const s of [ring[0],ring[2]])wall(s,y,lod,[s.length/2])
      wall(end,y,lod,[2.4,end.length-2.4])
      sash(end,end.length/2,y+.9,1.7,3.4,0,lod,trim)
      pediment(end,-.4,end.length+.4,y+eave,2.5,.42,.6,stone,light)
      gable(end,[-.4,end.length+.4,-14,0],y+eave+.25,2.5,roof,stone)
    }
    const ring=sides(f,apse)
    wall(ring[2],y,lod,[3.5,8,12.4])
    for(const s of [ring[1],ring[3]])wall(s,y,lod,[3.5])
    hip(f,[body[0]-.4,body[1]+.4,body[2]-.4,body[3]+.4],y+eave,3,roof)
    hip(f,[apse[0]-.4,apse[1]+.4,apse[2]-.4,apse[3]+4],y+eave,2.4,roof)
    portico(f,y,lod)
    dome(f,y,lod)
    return true
  }
}]]}
