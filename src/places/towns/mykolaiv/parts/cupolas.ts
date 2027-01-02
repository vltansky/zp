import type {Face} from '../../../../masonry.ts'
import {domeCross,halfDisc,prism,tangent,turned,type Axis} from '../../../../turnedForms.ts'

const tau=2*Math.PI

/** Onion with a cross, r at its foot. Returns nothing: the cross ends near y+r*3.1. */
export function onion(f:Face,a:Axis,y:number,r:number,lod:number,skin:number,gold:number,tip=skin){
  const n=[16,10,6][lod]
  turned(f,a,[[r*.86,y],[r*1.1,y+r*.24],[r*1.17,y+r*.55],[r*1.04,y+r*.9],[r*.62,y+r*1.22]],n,skin)
  turned(f,a,[[r*.62,y+r*1.22],[r*.26,y+r*1.5],[r*.13,y+r*1.75],[0,y+r*1.9]],n,tip)
  domeCross(f,a,y+r*1.8,y+r*1.8+Math.max(1.3,r*1.3),n,gold)
}

/** Drum with narrow lights under an onion. */
export function cupola(f:Face,a:Axis,y:number,drum:number,r:number,lod:number,wall:number,trim:number,skin:number,gold:number,tip=skin){
  const n=[16,10,6][lod],top=y+drum
  turned(f,a,[[r,y],[r,top]],n,wall)
  turned(f,a,[[r,top-.5],[r*1.14,top-.4],[r*1.14,top],[r*.8,top+.1]],n,trim)
  if(lod<2)for(let i=0;i<8;i++){
    const t=tangent(f,a,r,tau*(i+.5)/8),w=r*.34,h=drum*.42
    t.panel(0,y+drum*.22,w,h,.07,0x35393b)
    if(lod)continue
    halfDisc(t,0,y+drum*.22+h,w/2,.07,0x35393b,5)
    halfDisc(t,0,y+drum*.22+h,w*.8,.09,trim,6,w*.5)
  }
  onion(f,a,top,r,lod,skin,gold,tip)
}

/** Row of round gables standing on a cornice. */
export function kokoshniks(f:Face,x0:number,x1:number,y:number,count:number,d:number,lod:number,wall:number,trim:number){
  const step=(x1-x0)/count,r=step*.48,n=[10,6,4][lod]
  for(let i=0;i<count;i++){
    const x=x0+step*(i+.5)
    halfDisc(f,x,y,r,d,wall,n)
    if(lod<2)halfDisc(f,x,y,r,d+.07,trim,n,r*.72)
  }
}

/** Corner turret: octagonal shaft, dark spire, gold onion. */
export function turret(f:Face,a:Axis,y:number,r:number,shaft:number,spire:number,lod:number,wall:number,trim:number,dark:number,gold:number){
  const top=y+shaft
  prism(f,a,[[r,y],[r,top]],8,Math.PI/8,wall)
  prism(f,a,[[r*1.2,top-.35],[r*1.2,top],[r*.95,top+.05]],8,Math.PI/8,trim)
  if(!lod)for(let i=0;i<8;i++)tangent(f,a,r*Math.cos(Math.PI/8),tau*i/8).panel(0,y+shaft*.3,r*.3,shaft*.4,.03,0x34383a)
  prism(f,a,[[r,top],[r*.3,top+spire]],8,Math.PI/8,dark)
  onion(f,a,top+spire,r*.5,Math.max(1,lod),gold,gold)
}
