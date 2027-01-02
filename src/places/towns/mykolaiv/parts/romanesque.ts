import type {Face,Vertex} from '../../../../masonry.ts'
import {halfDisc} from '../../../../turnedForms.ts'
import {bays} from './walls.ts'

/** A flat upright disc, or a ring when an inner radius is given. */
export function disc(f:Face,x:number,y:number,r:number,d:number,col:number,seg:number,inner=0){
  const at=(k:number,q:number):Vertex=>[x+q*Math.cos(2*Math.PI*k/seg),y+q*Math.sin(2*Math.PI*k/seg),d]
  for(let k=0;k<seg;k++)f.poly(at(k,r),at(k+1,r),at(k+1,inner),at(k,inner),col)
}

/** Rose window: a stepped brick rim, dark glass, and eight petals of stone tracery. */
export function rose(f:Face,x:number,y:number,r:number,lod:number,rim:number,tracery:number,glass:number){
  const seg=[28,16,8][lod]
  disc(f,x,y,r+.45,.06,rim,seg,r)
  disc(f,x,y,r,.03,glass,seg)
  if(lod===2)return
  disc(f,x,y,r*.3,.1,tracery,10,r*.17)
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4+Math.PI/8
    disc(f,x+r*.68*Math.cos(a),y+r*.68*Math.sin(a),r*.27,.08,tracery,lod?6:12,r*.2)
  }
}

/** Blind arcade under an eave: pale corbels carrying little arches. */
export function corbels(f:Face,x0:number,x1:number,y:number,lod:number,stone:number,shade:number){
  if(lod===2||x1-x0<.8)return
  const step=lod?1.1:.72
  bays(x0,x1,Math.max(1,Math.round((x1-x0)/step)),(x,_,s)=>{
    f.box(x,y,s*.42,.42,.2,.2,stone)
    f.panel(x,y+.42,s*.42,.5,.08,shade)
    if(!lod)halfDisc(f,x,y+.92,s*.21,.08,shade,4)
  })
}

/** Arched recess with two or three narrow lights under round heads. */
export function lights(f:Face,x:number,y:number,w:number,h:number,count:number,lod:number,rim:number,sash:number,glass:number){
  const seg=[12,8,4][lod],spring=y+h-w/2
  f.panel(x,y-.1,w+.5,spring-y+.1,.05,rim)
  halfDisc(f,x,spring,w/2+.25,.05,rim,seg)
  f.panel(x,y,w,spring-y,.07,sash)
  halfDisc(f,x,spring,w/2,.07,sash,seg)
  f.box(x,y-.35,w+.7,.25,.28,.28,0xb9a88c)
  const s=w/count
  bays(x-w/2,x+w/2,count,(u,i)=>{
    const middle=count%2===1&&i===(count-1)/2,top=spring+(middle?w*.2:0)
    f.pane(u,y+.15,s*.72,h*.3,.11,4,glass)
    f.pane(u,y+h*.36,s*.72,top-y-h*.36,.11,4,glass)
    halfDisc(f,u,top,s*.36,.11,0x46525b,Math.max(3,seg/2))
  })
}
