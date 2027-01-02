import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {halfDisc,prism,tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched} from './parts/classical.ts'
import {belt,edge,opening,plot,walls} from './parts/walls.ts'

const wall=0xc9b896,trim=0xe4dccb,sheet=0xb7babd,niche=0xa4786a,step=0xa39c8e,door=0x4d3029
const roof=6.6,centre=16.85

function porch(f:Face,y:number,bottom:number,lod:number){
  const out=4,half=6.6,seg=[16,10,6][lod],floor=y+.75
  for(let k=0;k<4;k++)f.box(centre,bottom,half*2-.4+k*.1,floor-k*.19-bottom,out+k*.36,out+k*.36,step)
  for(let i=0;i<6;i++){
    const x=centre+(i-2.5)*2.42,d=out-.65
    f.box(x,floor,1,.25,d+.5,1,trim,true)
    turned(f,[x,d],[[.45,floor+.25],[.41,floor+.45],[.41,floor+1.8],[.35,y+5.2],[.43,y+5.3],[.47,y+5.45]],seg,wall)
    f.box(x,y+5.45,.98,.2,d+.49,.98,trim,true)
  }
  f.box(centre,y+5.65,half*2,.85,out,out,wall,true)
  f.box(centre,y+6.5,half*2+.7,.3,out+.35,out+.35,trim,true)
  f.box(centre,y+6.8,half*2+.3,.3,out+.15,out+.15,trim,true)
  f.panel(centre,floor,1.5,3,.1,door)
  f.box(centre,floor+3.05,2.1,.25,.2,.2,trim)
  for(const u of [-4.85,-2.42,2.42,4.85])opening(f,centre+u,floor+.9,1.05,2,lod,trim,4,0x6d767d)
  if(!lod)markDoor(f,'door',centre,floor)
}

export const place:Place={name:'mykolaivObservatory',buildings:[[139041846,{
  shell({building,b,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==8)return false
    const f=edge(p,0,b),seg=[40,24,12][lod],faces=walls(b,p,bottom,y+roof,wall)
    belt(faces,bottom,y+.9-bottom,.12,step)
    belt(faces,y+roof-.75,.3,.15,trim)
    belt(faces,y+roof-.35,.35,.45,trim)
    cap(b,p,y+roof-.02,sheet)
    // A low coping hides the sheet roof from the ground.
    for(const g of faces)g.box(g.length/2,y+roof,g.length+.4,.35,.2,.6,trim,true)
    const windows=(g:Face,at:readonly number[])=>{
      for(const x of at){
        opening(g,x,y+2.5,1,1.75,lod,trim,4,0x6d767d)
        if(lod<2)g.box(x,y+4.5,1.7,.22,.3,.3,trim)
      }
    }
    windows(f,[3.1,8.2,centre*2-8.2,centre*2-3.1])
    if(lod<2)for(const s of [-1,1])for(const u of [10.3,12.1]){
      f.panel(centre+s*u,y+2.3,1,2.1,.03,0xbdab88)
      f.box(centre+s*u,y+4.5,1.3,.15,.12,.12,trim)
    }
    for(const g of faces)if(g.length>9&&g.length<20)windows(g,[g.length*.25,g.length*.5,g.length*.75])
    porch(f,y,bottom,lod)
    // The turning observation room: drum, heavy cornice, and a cone inside the ring.
    const c=[centre,-5.7] as const,r=5.15,top=y+12.3
    walls(b,plot(f,centre-5.6,centre+5.6,-11.2,-.3),y+roof-.1,y+roof+.55,trim)
    f.box(centre,y+roof+.5,11.2,.1,-.3,10.9,sheet)
    turned(f,c,[[r+.2,y+roof+.5],[r+.2,y+7.5],[r,y+7.6],[r,top-.9]],seg,wall)
    turned(f,c,[[r+.18,top-.9],[r+.18,top-.45],[r+.75,top-.15],[r+.75,top+.15],[r+.35,top+.3],[r+.35,top+1]],seg,trim)
    turned(f,c,[[r+.35,top+1],[r-.35,top+1],[r-.35,top+.4]],seg,trim)
    turned(f,c,[[r-.3,top+.45],[3.9,top+.45]],seg,0x85888c)
    prism(f,c,[[4,top+.4],[4,top+.75],[0,top+2.2]],16,0,sheet)
    turned(f,c,[[.3,top+2.05],[.3,top+2.3],[0,top+2.4]],8,step)
    for(let i=0;i<14;i++){
      const a=Math.PI*2*(i+.5)/14,g=tangent(f,c,r,a),front=i>1&&i<5
      // Bricked-up arches face the porch, glazed ones the sides.
      if(front){
        g.box(0,y+8.2,1.35,2.1,.16,.16,trim)
        halfDisc(g,0,y+10.3,.675,.16,trim,seg/2)
        g.panel(0,y+8.3,1.05,2,.2,niche)
        halfDisc(g,0,y+10.3,.525,.2,niche,seg/2)
      }else arched(g,0,y+8.3,1.05,2.5,lod,trim,4,0x59636b)
      if(lod<2){
        const q=tangent(f,c,r-.03,a+Math.PI/14)
        q.box(0,y+7.5,.5,3.9,.2,.2,trim)
      }
    }
    return true
  }
}]]}
