import {column,inward,rake} from '../../../../classicalParts.ts'
import type {Face} from '../../../../masonry.ts'
import {halfDisc} from '../../../../turnedForms.ts'
import {bays} from './walls.ts'

const sides=[14,8,5]

/** Column with a base, a spreading leafy capital and an abacus. */
export function giant(f:Face,x:number,d:number,low:number,high:number,r:number,lod:number,col:number,cap=r*2.3){
  const p=inward(f,x,d),b=f.batches,n=sides[lod]
  column(b,p,low,high-cap*.2,r*.94,n,col)
  f.box(x,high-cap*.2,r*2.7,cap*.2,d+r*1.35,r*2.7,col,true)
  if(lod===2)return
  column(b,p,low,low+r*.7,r*1.22,n,col)
  column(b,p,high-cap,high-cap*.62,r*1.1,n,col)
  column(b,p,high-cap*.62,high-cap*.2,r*1.26,n,col)
  if(lod)return
  f.box(x,low,r*2.8,r*.35,d+r*1.4,r*2.8,col,true)
  for(const k of [.95,.58])for(let i=0;i<4;i++)
    f.box(x+(i-1.5)*r*.62,high-cap*k,r*.34,cap*.26,d+r*1.42,r*.5,col)
}

/** Flat pier with a plain base and capital. */
export function pilaster(f:Face,x:number,low:number,high:number,w:number,out:number,lod:number,col:number,d=0){
  f.box(x,low,w,high-low,d+out,out,col)
  if(lod)return
  f.box(x,low,w+.16,.5,d+out+.08,out+.08,col)
  f.box(x,high-.85,w+.14,.16,d+out+.07,out+.07,col)
  f.box(x,high-.55,w+.22,.55,d+out+.1,out+.1,col)
}

/** Architrave, frieze and a dentilled cornice from x0 to x1. */
export function entablature(f:Face,x0:number,x1:number,y:number,h:number,d:number,out:number,lod:number,col:number,frieze=col){
  const x=(x0+x1)/2,w=x1-x0
  f.box(x,y,w,h*.3,d+.08,d+.08,col)
  f.box(x,y+h*.3,w,h*.42,d+.02,d+.02,frieze)
  f.box(x,y+h*.72,w+out*.6,h*.1,d+out*.45,d+out*.45,col)
  f.box(x,y+h*.82,w+out*2,h*.18,d+out,d+out,col)
  if(lod)return
  const step=Math.max(.42,h*.24)
  bays(x0,x1,Math.round(w/step),(u,_,s)=>f.box(u,y+h*.6,s*.55,h*.12,d+out*.3,out*.3,col))
}

export function balustrade(f:Face,x0:number,x1:number,y:number,h:number,d:number,lod:number,col:number,pier=3.6){
  const x=(x0+x1)/2,w=x1-x0
  if(lod===2)return f.box(x,y,w,h,d,.3,col,true)
  f.box(x,y,w,h*.16,d,.34,col,true)
  f.box(x,y+h*.84,w,h*.16,d,.34,col,true)
  const n=Math.max(1,Math.round(w/pier))
  for(let i=0;i<=n;i++)f.box(x0+w*i/n,y,.5,h*1.04,d+.04,.42,col,true)
  bays(x0,x1,Math.round(w/(lod?1.1:.42)),u=>f.box(u,y+h*.16,lod?.3:.17,h*.68,d-.08,.17,col,true))
}

/** Solid gable on a cornice; the roof behind it runs back by `back`. */
export function pediment(f:Face,x:number,y:number,w:number,rise:number,d:number,back:number,col:number,field:number,roof:number){
  const l=x-w/2,r=x+w/2,t=rise*.16,top=y+rise
  f.poly([l,y,d-.3],[r,y,d-.3],[x,top,d-.3],[x,top,d-.3],field)
  f.poly([r,y,d-back],[l,y,d-back],[x,top,d-back],[x,top,d-back],field)
  rake(f,l-.25,y-.05,x,top,t,d+.12,.5,col)
  rake(f,x,top,r+.25,y-.05,t,d+.12,.5,col)
  f.poly([l-.25,y+t-.05,d],[x,top+t,d],[x,top+t,d-back],[l-.25,y+t-.05,d-back],roof)
  f.poly([x,top+t,d],[r+.25,y+t-.05,d],[r+.25,y+t-.05,d-back],[x,top+t,d-back],roof)
}

/** Round-headed window: the atlas pane below, a fanlight above. */
export function arched(f:Face,x:number,y:number,w:number,h:number,lod:number,frame:number,idx:number,tint:number,d=0){
  const straight=h-w/2,seg=[10,6,4][lod],s=y+straight
  if(lod<2){
    f.panel(x,y-.12,w+.36,straight+.12,d+.05,frame)
    halfDisc(f,x,s,w/2+.18,d+.05,frame,seg)
  }
  f.pane(x,y,w,straight,d+.08,idx,tint)
  halfDisc(f,x,s,w/2,d+.08,0x46525b,seg)
  if(lod)return
  f.box(x,s+w/2,.34,.42,d+.16,.16,frame)
  f.panel(x,s-.05,w,.09,d+.1,0xe6e3da)
  f.panel(x,s,.07,w/2,d+.1,0xe6e3da)
}
