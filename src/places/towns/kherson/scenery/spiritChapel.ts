import type {Group} from 'three'
import type {World} from '../../../../geography.ts'
import {domeCross,halfDisc,prism,turned} from '../../../../turnedForms.ts'
import {Face,batches} from '../../../../masonry.ts'
import {solidBox,type Scene} from '../../scene.ts'
import {band,block,sides,type Rect} from '../parts/masses.ts'
import {arched,dark} from '../parts/openings.ts'
import {spot,type Plot} from '../parts/paving.ts'

// The small belfry beside the cathedral of the Holy Spirit, from a photograph. It is missing from
// the town map, so its place is estimated from the same picture.
const plot:Plot={x:27736.88,z:-22830.43,u:-.32657,v:-.94517}
const wall=0xcba878,white=0xefece4,tin=0x8a8f8f,onion=0x4c5252,gold=0xd4af37
const at=[30.6,-7] as const

function belfry(w:World,out:Group){
  const layers=batches(),a=spot(plot,at[0]-2.2,at[1]+2.2),c=spot(plot,at[0]+2.2,at[1]+2.2),f=new Face([...a],[...c],layers)
  const y=w.ground(...spot(plot,...at)),axis=[2.2,-2.2] as const,base:Rect=[0,4.4,-4.4,0],turn=Math.PI/8,k=1/Math.cos(turn)
  block(f,base,y-.8,y+3.2,wall)
  band(f,base,y-.8,1.2,.08,0x6b8a70)
  band(f,base,y+3,.25,.25,white)
  for(const s of sides(f,base)){
    for(const x of [.3,4.1])s.box(x,y+.4,.45,2.6,.08,.1,white)
    s.panel(2.2,y+.5,1.5,2.3,.05,white)
    s.panel(2.2,y+.9,.9,1.6,.08,dark)
  }
  prism(f,axis,[[2.6*Math.SQRT2,y+3.25],[2*Math.SQRT2,y+4.1]],4,Math.PI/4,tin)
  const tier=(r:number,low:number,top:number,win:number,h:number)=>{
    prism(f,axis,[[r*k,low],[r*k,top]],8,turn,wall)
    prism(f,axis,[[r*k,top-.25],[(r+.25)*k,top-.1],[(r+.25)*k,top+.1],[r*k,top+.1]],8,turn,white)
    for(let i=0;i<8;i++){
      const q=i*Math.PI/4,half=r*Math.tan(turn),x=axis[0]+r*Math.cos(q),d=axis[1]+r*Math.sin(q)
      const p=(t:number):[number,number]=>{const s=x+t*Math.sin(q),e=d-t*Math.cos(q);return [f.x+s*f.u-e*f.v,f.z+s*f.v+e*f.u]}
      const g=new Face(p(-half),p(half),layers)
      for(const e of [.08,g.length-.08])g.box(e,low,.16,top-low-.2,.05,.08,white)
      arched(g,g.length/2,low+h*.3,win,h*.45,0,0,{trim:white,band:.08})
    }
  }
  tier(1.85,y+3.9,y+6.9,.65,2.6)
  prism(f,axis,[[2.15*k,y+7],[1.5*k,y+7.7],[1.15*k,y+8.3]],8,turn,tin)
  tier(1.1,y+8.2,y+10.9,.42,2.3)
  prism(f,axis,[[1.4*k,y+11],[.75*k,y+11.35]],8,turn,tin)
  turned(f,axis,[[.72,y+11.2],[.95,y+11.55],[1.35,y+12.1],[1.45,y+12.6],[1.3,y+13.15],[.85,y+13.75],[.4,y+14.2],[.2,y+14.7],[.1,y+15]],24,onion)
  domeCross(f,axis,y+14.9,y+17.6,12,gold)
  halfDisc(f,2.2,y+2.5,.45,.09,dark,10)
  for(const layer of Object.values(layers))layer.add(out,true)
}

export const scene:Scene={name:'kherson-spirit-belfry',points:[[...spot(plot,at[0]-2.2,at[1]-2.2)],[...spot(plot,at[0]+2.2,at[1]+2.2)]],margin:3,solids:[
  solidBox('scene/spirit-belfry',[...spot(plot,...at)],4.5,4.5,plot.u,plot.v),
],draw(w,_s,out){belfry(w,out)}}
