import {prism} from '../../../turnedForms.ts'
import {stateFlag,flyFlag} from '../../../flagCloth.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {axes,band,block,gable,grown,hip,raking,sides,type Lod,type Rect} from './parts/masses.ts'
import {arched,dark,dial,door,sash} from './parts/openings.ts'

// Photographs of 2011-2019: cream plaster, white pilasters, dark red tin.
const wall=0xe6dab2,field=0xe3c987,white=0xf6f3ea,roof=0x4f2f2e,plinth=0x80533f,red=0xc0282d,iron=0x35322f,wood=0x5d4030
const trim={trim:white}

const wings:readonly Rect[]=[[0,21,-8,0],[78.5,98.8,-9.2,0]]
const pavilions:readonly Rect[]=[[21,28.3,-20.8,.1],[71.1,78.5,-21.7,.1]]
const body:Rect=[28,71.3,-19.3,-4.65],centre:Rect=[42.6,56.6,-22.5,-3.3]

function pilaster(f:Face,x:number,y:number,top:number,w:number,lod:Lod){
  f.box(x,y,w,top-y,.16,.2,white)
  if(lod)return
  f.box(x,y,w+.16,.5,.24,.28,white)
  f.box(x,top-.55,w+.2,.3,.26,.3,white)
}

function shellOf(f:Face,r:Rect,bottom:number,g:number,high:number){
  block(f,r,bottom,high,wall)
  band(f,r,bottom,g+.9-bottom,.09,plinth)
  band(f,r,high-.55,.3,.18,white)
  band(f,r,high-.25,.3,.42,white)
}

function wing(f:Face,r:Rect,bottom:number,g:number,lod:Lod){
  const high=g+7.6
  shellOf(f,r,bottom,g,high)
  hip(f,grown(r,.55),high+.05,2.9,roof)
  for(const [i,side] of sides(f,r).entries()){
    const w=side.length,n=i%2?2:5
    for(const x of axes(.6,w-.6,n)){
      sash(side,x,g+1.5,1.5,2.7,0,lod,{...trim,sill:true,hood:true})
      if(lod<2)sash(side,x,g+5.45,1.2,.85,0,lod,{...trim,band:.14})
    }
    for(let k=0;k<=n;k++)pilaster(side,.6+(w-1.2)*k/n,g+.9,high-.5,.6,lod)
  }
  if(lod===2)return
  // Red skylights sit on the forecourt slope.
  const [x0,x1,,front]=r
  for(const x of axes(x0+3,x1-3,3)){
    f.box(x,high+1,1.3,1.15,front-1.1,1.6,roof,true)
    f.panel(x,high+1.2,.9,.7,front-1.07,dark)
  }
}

function pavilion(f:Face,r:Rect,bottom:number,g:number,lod:Lod){
  const high=g+9.2
  shellOf(f,r,bottom,g,high)
  hip(f,grown(r,.55),high+.05,2.6,roof)
  for(const [i,side] of sides(f,r).entries()){
    const w=side.length,n=i%2?5:3
    for(const [k,x] of axes(.5,w-.5,n).entries()){
      const entry=i===0&&k===1
      if(entry){
        door(side,x,g+.45,1.5,2.7,.02,lod,wood)
        side.box(x,g+3.4,2.9,.14,1.7,1.7,iron)
        for(let s=0;s<3;s++)side.box(x,g-.3,2.6,.75-s*.15,1+s*.35,s?.35:1,0x8d857a)
      }else sash(side,x,g+1.5,1.15,3,0,lod,{...trim,sill:true})
      if(lod===2)continue
      dial(side,x,g+6.5,.62,0,2,white,0xc9ab72,white)
    }
    for(const x of [.45,w-.45])pilaster(side,x,g+.9,high-.5,.75,lod)
  }
}

function middle(f:Face,bottom:number,g:number,lod:Lod){
  const high=g+12,[front,,back]=sides(f,body)
  shellOf(f,body,bottom,g,high)
  hip(f,grown(body,.6),high+.05,4,roof)
  for(const side of [front,back]){
    const m=side.length/2
    for(const s of [-1,1]){
      const a=m+s*7,b=m+s*(m-.3),l=Math.min(a,b),r=Math.max(a,b)
      for(const x of axes(l,r,4)){
        arched(side,x,g+1.5,2.1,3.2,0,lod,{...trim,band:.3,sill:true})
        sash(side,x,g+8.4,1.25,1.75,0,lod,{...trim,sill:true})
        if(!lod)side.panel(x,g+6.05,2.4,.12,.05,white)
      }
      for(let k=0;k<=4;k++)pilaster(side,l+(r-l)*k/4,g+.9,high-.5,.55,lod)
      side.box((l+r)/2,g+6.6,r-l,.35,.28,.3,white)
      side.box((l+r)/2,g+6.95,r-l,.2,.42,.45,white)
      // The word stands on its own frame on both halves of the roof edge.
      if(side===front){
        side.text('ВОКЗАЛ',(l+r)/2,high+.45,2.1,.45,red)
        if(lod<2)side.box((l+r)/2,high+.3,7.6,.08,.42,.1,iron)
      }
    }
  }
}

function centralPavilion(f:Face,bottom:number,g:number,lod:Lod){
  const [x0,x1,,frontD]=centre,high=g+12.6,rise=3.6,w=x1-x0,m=w/2,mid=(x0+x1)/2
  shellOf(f,centre,bottom,g,high)
  gable(f,grown(centre,.5),high+.04,rise,roof,field)
  const faces=sides(f,centre)
  for(const side of [faces[0],faces[2]]){
    raking(side,-.55,w+.55,high,rise,.4,.62,1,white)
    raking(side,-.6,w+.6,high+.42,rise,.14,.72,1.1,roof)
    dial(side,m,high+1.55,1.2,.42,lod,white,0x25272b,0xe9e4d5)
    arched(side,m,g+5.7,4.6,3.4,0,lod,{...trim,band:.4,sill:true})
    for(const s of [-1,1]){
      sash(side,m+s*4.9,g+8.4,1.2,1.75,0,lod,{...trim,sill:true})
      arched(side,m+s*4.9,g+1.3,1.35,2.5,0,lod,{...trim,sill:true})
      pilaster(side,m+s*3.2,g+.9,high-.5,.7,lod)
      pilaster(side,m+s*6.55,g+.9,high-.5,.8,lod)
      if(lod<2)door(side,m+s*1.05,g+.2,1.6,2.8,0,lod,wood,s>0)
    }
    side.box(m,g+5.05,w+.3,.35,.3,.35,white)
    side.box(m,g+3.5,5.6,.2,2.4,2.4,iron)
    side.box(m,g-.5,6.4,.65,1.6,1.6,0x8d857a)
  }
  // Stepped attic and the turret that carries the flag.
  const d=frontD-3.1,t=high+rise
  block(f,[mid-2.6,mid+2.6,d-4,frontD-.35],high+1.9,t+.55,wall)
  block(f,[mid-2.8,mid+2.8,d-4.2,frontD-.2],t+.55,t+.8,white)
  block(f,[mid-1.5,mid+1.5,d-2.4,d+.6],t+.8,t+2.5,wall)
  block(f,[mid-1.7,mid+1.7,d-2.6,d+.8],t+2.5,t+2.7,white)
  prism(f,[mid,d-.9],[[2.2,t+2.7],[.14,t+4.1]],4,Math.PI/4,roof)
  f.box(mid,t+4,.1,4.6,d-.85,.1,0xd8d8d4,true)
  flyFlag(f,mid,t+8.5,d-.9,2.2,1.45,stateFlag,lod)
}

export const place:Place={name:'kherson-station',buildings:[[116812347,{shell({building:{p},b,y,bottom,lod}){
  if(p.length!==20)return false
  const f=new Face(p[19],p[14],b)
  for(const r of wings)wing(f,r,bottom,y,lod)
  for(const r of pavilions)pavilion(f,r,bottom,y,lod)
  middle(f,bottom,y,lod)
  centralPavilion(f,bottom,y,lod)
  return true
}}]]}
