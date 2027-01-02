import type {Face} from '../../../../masonry.ts'
import {halfDisc} from '../../../../turnedForms.ts'

export type Lod=0|1|2
export const darkGlass=0x2b3338

/** A straight stroke of one width on the wall plane, drawn in any direction. */
export function stroke(f:Face,x0:number,y0:number,x1:number,y1:number,w:number,d:number,c:number){
  const l=Math.hypot(x1-x0,y1-y0),a=-(y1-y0)/l*w/2,b=(x1-x0)/l*w/2
  f.poly([x0-a,y0-b,d],[x1-a,y1-b,d],[x1+a,y1+b,d],[x0+a,y0+b,d],c)
}

interface Arch {frame:number;glass?:number;band?:number;bars?:boolean;pane?:number}

/** Round-headed window, h to the crown, with an optional raised archivolt. */
export function archedWindow(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,
  {frame,glass=darkGlass,band=.22,bars=true,pane=3}:Arch){
  const r=w/2,spring=y+h-r,seg=[12,8,4][lod]
  if(pane<0)f.panel(x,y,w,h-r,d,glass)
  else f.pane(x,y,w,h-r,d,pane)
  halfDisc(f,x,spring,r,d,glass,seg)
  if(lod===2)return
  if(band){
    halfDisc(f,x,spring,r+band,d+.06,frame,seg,r)
    for(const s of [-1,1])f.panel(x+s*(r+band/2),y,band,h-r,d+.06,frame)
  }
  if(!bars||lod)return
  f.panel(x,spring-.05,w,.1,d+.05,frame)
  f.panel(x,y,.08,h-.04,d+.04,frame)
}

/** Square window with a plain surround and sill. */
export function framedWindow(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,frame:number,idx=1){
  if(lod<2)f.panel(x,y-.14,w+.34,h+.34,d,frame)
  f.pane(x,y,w,h,d+.025,idx)
  if(!lod)f.box(x,y-.24,w+.5,.12,d+.16,.16,frame)
}

/** Evenly spaced cornice teeth from x0 to x1, each step rising by slope*dx. */
export function dentils(f:Face,x0:number,x1:number,y:number,size:number,d:number,out:number,c:number,slope=0){
  const n=Math.max(1,Math.round((x1-x0)/(size*2)))
  for(let i=0;i<n;i++){
    const x=x0+(i+.5)*(x1-x0)/n
    f.box(x,y+slope*(x-x0),size,size*1.25,d+out,out,c)
  }
}

/** Centres of n equal bays between x0 and x1. */
export const bays=(x0:number,x1:number,n:number)=>Array.from({length:n},(_,i)=>x0+(i+.5)*(x1-x0)/n)
