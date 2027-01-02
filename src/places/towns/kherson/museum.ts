import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archway,leafColumn} from './parts/archway.ts'
import {axes,band,block,grown,hip,pediment,sides,type Lod,type Rect} from './parts/masses.ts'
import {arched,balustrade,dial,door,sash} from './parts/openings.ts'

// Photographs of 2008-2019: sand plaster, paler dressings, brown-pink base, dark red tin.
const wall=0xd6c49d,light=0xe9dcba,roof=0x4b2d2d,plinth=0x6f5448,wood=0x4a3527,joint=0xbba983
const trim={trim:light}

/** Wall, plinth and the jointed ground storey of one block. */
function body(f:Face,r:Rect,bottom:number,g:number,high:number,lod:Lod){
  block(f,r,bottom,high,wall)
  band(f,r,bottom,g+1.25-bottom,.12,plinth)
  band(f,r,g+4.6,.3,.16,light)
  band(f,r,high-.9,.25,.14,light)
  band(f,r,high-.4,.4,.5,light)
  if(lod)return
  for(const side of sides(f,r).slice(0,2))for(let y=g+1.7;y<g+4.5;y+=.48)side.panel(side.length/2,y,side.length,.05,.015,joint)
}

function twin(f:Face,x:number,y:number,lod:Lod){
  for(const s of [-1,1])arched(f,x+s*.52,y,.68,1.25,0,lod,{...trim,band:.16,sill:lod===0})
}

function pier(f:Face,x:number,y:number,top:number,w:number,lod:Lod){
  f.box(x,y,w,top-y,.2,.25,light)
  if(lod)return
  f.box(x,top-.4,w+.2,.3,.32,.35,light)
  for(let q=y+.5;q<top-.6;q+=.52)f.panel(x,q,w,.05,.215,joint)
}

/** The long plain side on the western street. */
function wing(f:Face,bottom:number,g:number,lod:Lod){
  const w=f.length,high=g+12.6,r:Rect=[0,w,-17.5,0]
  body(f,r,bottom,g,high,lod)
  hip(f,grown(r,.3),high,2.6,roof)
  const n=14
  for(const [i,side] of sides(f,r).entries()){
    if(i===1)continue
    const l=side.length,count=i===3?4:n
    for(const x of axes(.8,l-.8,count)){
      sash(side,x,g+1.75,1.25,2.1,0,lod,{...trim,sill:true})
      if(i===0)twin(side,x,g+5.6,lod)
      arched(side,x,g+8.9,1.3,1.7,0,lod,{...trim,sill:true})
    }
    if(lod<2)for(let k=0;k<=count;k+=i===3?4:2)pier(side,.8+(l-1.6)*k/count,g+4.9,high-.9,.55,lod)
  }
  for(let k=0;k<=7;k++)f.box(.6+(w-1.2)*k/7,high,.9,1.5,.2,.9,light,true)
  f.box(w/2,high,w,.55,.1,.3,wall,true)
}

/** A low bay with a deep arched portal under a balcony, the storey over it set back. */
function portal(f:Face,x0:number,x1:number,bottom:number,g:number,lod:Lod){
  const x=(x0+x1)/2,w=x1-x0,r=1.25,deck=g+9.3,spring=g+5.6
  block(f,[x0,x1,-6,-2.1],bottom,g+13.6,wall)
  band(f,[x0,x1,-6,-2.1],g+13.2,.4,.3,light)
  block(f,[x0,x1,-2.2,-1.7],bottom,deck,0xbda985)
  for(const s of [-1,1]){
    const a=x+s*r,b=s<0?x0:x1,c=(a+b)/2,q=Math.abs(b-a)
    f.box(c,bottom,q,spring-bottom,0,1.8,wall,true)
    f.box(c,bottom,q+.1,g+1.25-bottom,.1,1.9,plinth,true)
    if(lod<2)leafColumn(f,x+s*(r+.28),.26,g+1.25,spring,.2,lod,light)
  }
  archway(f,{x0,x1,x,r,spring,top:deck,d:0,t:1.8},lod,wall,light)
  f.box(x,g-.4,2*r,.9,-.1,1.7,0x8b8378)
  f.box(x,g-.4,2*r,.6,.3,.5,0x8b8378)
  door(f,x,g+.5,1.7,3.1,-1.7,lod,wood)
  f.box(x,g+3.75,2.1,.25,-1.45,.25,light)
  f.box(x,deck-.35,w+.1,.35,.4,2.5,light,true)
  balustrade(f,x0+.15,x1-.15,deck,.2,lod,light,1,2)
  for(const s of [-1,1])arched(f,x+s*.95,g+10,.95,1.5,-2.1,lod,{...trim,sill:true})
  balustrade(f,x0,x1,g+13.6,-1.9,lod,light,.9,2)
}

/** The tall block with five arches, an attic and a stepped gable. */
function hall(f:Face,x0:number,x1:number,bottom:number,g:number,lod:Lod){
  const high=g+15,r:Rect=[x0,x1,-20,.5],[face,,back]=sides(f,r),w=x1-x0,m=w/2
  body(f,r,bottom,g,high,lod)
  hip(f,[x0,x1,-20,-.5],high,2.2,roof)
  for(const x of axes(2.1,w-2.1,5)){
    sash(face,x,g+1.7,1.2,1.9,0,lod,{...trim,sill:true})
    twin(face,x,g+5.5,lod)
    arched(face,x,g+9,1.35,1.9,0,lod,{...trim,band:.28,sill:true})
    for(const s of [-1,1])sash(face,x+s*.42,g+12.6,.5,.95,0,lod,{...trim,band:.1})
  }
  for(let k=0;k<=5;k++)face.box(2.1+(w-4.2)*k/5,g+8.5,.34,5.3,.22,.28,light)
  face.box(m,g+8.1,w-3.6,.32,.6,.65,light)
  face.box(m,g+12.1,w-3.6,.24,.26,.3,light)
  for(const x of [.75,w-.75])pier(face,x,g+4.9,high-.9,1.25,lod)
  for(const x of axes(1.5,w-1.5,4))sash(back,x,g+9,1.3,2.2,0,lod,{...trim,sill:true})
  // Roof edge: rail, stepped gable and a pinnacle on each corner.
  for(const s of [-1,1]){
    const a=m+s*3.1,b=m+s*(m-1.4)
    balustrade(face,Math.min(a,b),Math.max(a,b),high,.1,lod,light,1,2)
    const x=m+s*(m-.75)
    for(const [q,from,h] of [[1.3,0,1.3],[1,1.3,.35],[.75,1.65,.6],[.95,2.25,.18],[.5,2.43,.55],[.26,2.98,.5]])
      face.box(x,high+from,q,h,.1+q/2-.65,q,light,true)
    face.box(m+s*2.5,high,1.3,1.7,.15,.7,light,true)
  }
  face.box(m,high,4,2.3,.15,.7,wall,true)
  face.panel(m,high+.45,2.3,1.4,.18,light)
  for(const s of [-1,1])face.box(m+s*1.6,high,.4,2.3,.28,.3,light)
  pediment(face,m-2.3,m+2.3,high+2.3,1.15,.4,1,wall,light,.24)
  face.box(m,high+3.4,.35,.5,.1,.35,light,true)
}

function tower(f:Face,g:number,lod:Lod){
  const cx=.1,cd=-4.3,box=(half:number):Rect=>[cx-half,cx+half,cd-half,cd+half]
  const base=g+14.4
  for(const [half,y,h] of [[3.4,0,1],[3.05,1,.9],[2.85,1.9,.35]])block(f,box(half),base+y,base+y+h,y===1.9?light:wall)
  const low=base+2.25,mid=low+4,clock=mid+1.3,top=clock+2.9
  block(f,box(2.35),low,top,wall)
  band(f,box(2.35),mid,.3,.3,light)
  band(f,box(2.35),top-.3,.3,.2,light)
  band(f,box(2.35),top,.3,.45,light)
  for(const side of sides(f,box(2.35))){
    const m=side.length/2
    for(const s of [-1,1]){
      side.box(m+s*2.05,low,.6,mid-low,.28,.35,light)
      side.box(m+s*1.05,low+.3,.28,3,.22,.25,light)
      side.box(m+s*2.1,clock-.2,.5,top-clock,.14,.2,light)
    }
    balustrade(side,m-.9,m+.9,low,.32,lod,light,.7,1)
    sash(side,m,low+.75,1.25,2.1,0,lod,{...trim,band:.14})
    pediment(side,m-1.5,m+1.5,low+3.35,1,.45,.45,wall,light,.2)
    dial(side,m,clock+1.15,.82,.02,lod,light,0xf2eee2,0x26282c)
    if(!lod)for(let k=0;k<9;k++)side.box(.3+(2*m-.6)*k/8,top-.35,.2,.4,.4,.4,light)
  }
  for(const side of sides(f,box(2.6)))balustrade(side,0,side.length,top+.3,0,lod,light,1.15,2)
  f.box(cx-.8,top+.3,.06,4.2,cd,.06,0x75736d,true)
  f.box(cx+.9,top+.3,.06,3.6,cd,.06,0x75736d,true)
}

/** The cut corner that carries the tower, and its short return on the southern street. */
function corner(f:Face,cut:Face,bottom:number,g:number,lod:Lod){
  const high=g+14.4,w=cut.length,ret:Rect=[0,4.1,-8,.15],bay:Rect=[0,w,-6,.15]
  body(f,ret,bottom,g,high,lod)
  body(cut,bay,bottom,g,high,lod)
  for(const side of [sides(cut,bay)[0],sides(f,ret)[0]]){
    const m=side.length/2,wide=side.length>5
    sash(side,m,g+1.7,1.3,2.2,0,lod,{...trim,sill:true})
    twin(side,m,g+5.7,lod)
    arched(side,m,g+9.9,wide?1.6:1.3,1.8,0,lod,{...trim,band:.28,sill:true})
    for(const s of [-1,1])pier(side,m+s*(m-.45),g+4.9,high-.9,.8,lod)
    if(wide)pediment(side,.9,w-.9,high,1.5,.5,.9,wall,light,.3)
    else balustrade(side,.2,side.length-.2,high,.1,lod,light,1,1)
  }
}

export const place:Place={name:'kherson-art-museum',buildings:[[320667761,{shell({building:{p},b,y,bottom,lod}){
  if(p.length!==7)return false
  const f=new Face(p[5],p[4],b)
  wing(new Face(p[0],p[6],b),bottom,y,lod)
  block(f,[3.5,28.1,-24,-5.5],bottom,y+12.8,wall)
  hip(f,[3.5,28.1,-24,-5.5],y+12.8,2,roof)
  corner(f,new Face(p[6],p[5],b),bottom,y,lod)
  portal(f,4.1,8.2,bottom,y,lod)
  hall(f,8.2,24,bottom,y,lod)
  portal(f,24,28.1,bottom,y,lod)
  tower(f,y,lod)
  return true
}}]]}
