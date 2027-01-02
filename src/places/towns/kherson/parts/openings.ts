import {markDoor} from '../../../../doorways.ts'
import type {Face,Vertex} from '../../../../masonry.ts'
import {halfDisc} from '../../../../turnedForms.ts'
import type {Lod} from './masses.ts'

export const dark=0x39454d

export interface Finish {
  trim:number
  /** Width of the moulded surround, 0 for none. */
  band?:number
  sill?:boolean
  /** A small cornice over the opening. */
  hood?:boolean
  sash?:number
  pane?:number
}

/** A rectangular window. `y` is its sill. */
export function sash(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,{trim,band=.2,sill=false,hood=false,pane=3}:Finish){
  if(band)f.panel(x,y-band*.6,w+2*band,h+band*1.6,d+.03,trim)
  if(lod===2)return f.panel(x,y,w,h,d+.06,dark)
  f.pane(x,y,w,h,d+.06,pane)
  if(sill)f.box(x,y-.16,w+2*band+.16,.16,d+.2,.2,trim)
  if(hood)f.box(x,y+h+band,w+2*band+.3,.18,d+.28,.28,trim)
}

/** A round-headed window. `h` reaches the springing line. */
export function arched(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,{trim,band=.22,sill=false,sash=0xe9e5da,pane=3}:Finish){
  const r=w/2,n=lod===2?6:lod?8:14,top=y+h
  if(band){
    f.panel(x,y,w+2*band,h,d+.03,trim)
    halfDisc(f,x,top,r+band,d+.03,trim,n,r*.9)
  }
  halfDisc(f,x,top,r,d+.06,dark,n)
  if(lod===2)return f.panel(x,y,w,h,d+.06,dark)
  f.pane(x,y,w,h,d+.06,pane)
  if(sill)f.box(x,y-.16,w+2*band+.2,.16,d+.2,.2,trim)
  if(lod)return
  f.panel(x,top-.05,w,.1,d+.09,sash)
  halfDisc(f,x,top,r,d+.09,sash,n,r-.09)
  halfDisc(f,x,top,r*.45,d+.09,sash,8,r*.45-.07)
  for(const a of [Math.PI/4,Math.PI/2,3*Math.PI/4]){
    const c=Math.cos(a),s=Math.sin(a),t=.035,at=(q:number,k:number):Vertex=>[x+q*c-k*s,top+q*s+k*c,d+.09]
    f.poly(at(r*.45,-t),at(r,-t),at(r,t),at(r*.45,t),sash)
  }
}

/** A leaf or a pair of leaves with sunk panels. Only the near model carries the panels. */
export function door(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,wood:number,open=true){
  f.panel(x,y,w,h,d+.06,wood)
  if(lod)return
  if(open)markDoor(f,'door',x,y)
  f.panel(x,y,.06,h,d+.09,0x2b211b)
  for(const s of [-1,1])for(const [q,k] of [[.07,.34],[.48,.44]])
    f.panel(x+s*w*.25,y+h*q,w*.32,h*k,d+.08,0x3a2a20)
}

/** A clock face on a wall, hands at ten past ten. */
export function dial(f:Face,x:number,y:number,r:number,d:number,lod:Lod,rim:number,plate:number,ink:number){
  const disc=(q:number,k:number,c:number)=>{
    const n=lod===2?8:lod?14:24
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n
      f.poly([x,y,k],[x+q*Math.cos(a),y+q*Math.sin(a),k],[x+q*Math.cos(b),y+q*Math.sin(b),k],[x,y,k],c)
    }
  }
  disc(r,d+.05,rim);disc(r*.84,d+.08,plate)
  if(lod===2)return
  const ray=(a:number,from:number,to:number,t:number)=>{
    const s=Math.sin(a),c=Math.cos(a),at=(q:number,k:number):Vertex=>[x+q*s+k*c,y+q*c-k*s,d+.11]
    f.poly(at(from,t),at(to,t),at(to,-t),at(from,-t),ink)
  }
  ray(-Math.PI/3,0,r*.48,r*.045);ray(Math.PI/3,0,r*.7,r*.03)
  if(!lod)for(let i=0;i<12;i++)ray(i*Math.PI/6,r*.64,r*.77,r*(i%3?.02:.04))
}

/** Rail, plinth and posts on a roof edge. */
export function balustrade(f:Face,x0:number,x1:number,y:number,d:number,lod:Lod,col:number,h=.95,posts=Math.max(1,Math.round((x1-x0)/3))){
  const m=(x0+x1)/2,w=x1-x0
  f.box(m,y,w,.16,d,.3,col,true)
  f.box(m,y+h-.16,w,.16,d,.3,col,true)
  if(lod===2){f.panel(m,y,w,h,d-.15,col);return}
  for(let i=0;i<=posts;i++)f.box(x0+w*i/posts,y,.36,h+.08,d+.03,.36,col,true)
  const n=lod?Math.round(w/.9):Math.round(w/.36)
  for(let i=0;i<n;i++)f.box(x0+w*(i+.5)/n,y+.16,lod?.3:.14,h-.32,d-.08,.14,col,true)
}
