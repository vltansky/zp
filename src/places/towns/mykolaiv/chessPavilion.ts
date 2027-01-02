import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {halfDisc,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched} from './parts/classical.ts'
import {hipped} from './parts/roofs.ts'
import {belt,edge,opening,plot,walls} from './parts/walls.ts'

const aqua=0x5fc4c0,white=0xf1f0ea,base=0x7c4a3c,roof=0x9aa0a4,dark=0x4b3a33
const top=4.5

function finial(f:Face,x:number,y:number,d:number,r:number,lod:number){
  turned(f,[x,d],[[r*.9,y],[r*.45,y+r*.5],[r*.45,y+r*.9],[r,y+r*1.8],[r*.75,y+r*2.5],[0,y+r*2.9]],[12,8,5][lod],white)
}

/** Raised gable with curled shoulders and a ball on top. */
function gable(f:Face,x:number,y:number,w:number,h:number,lod:number){
  const seg=[12,8,4][lod],r=w*.24
  for(const d of [.3,-.25]){
    f.panel(x,y,w,h*.3,d,white)
    f.panel(x,y+h*.3,r*2,h*.7-r,d,white)
    halfDisc(f,x,y+h-r,r,d,white,seg)
    for(const s of [-1,1])f.poly([x+s*w/2,y+h*.3,d],[x+s*r,y+h*.3,d],[x+s*r,y+h*.72,d],[x+s*w*.34,y+h*.46,d],white)
  }
  f.box(x,y,w,h*.3,.3,.55,white,true)
  f.box(x,y+h*.3,r*2,h*.7-r,.29,.53,white,true)
  f.box(x,y+h-r*.2,r*1.5,.18,.42,.8,white,true)
  f.box(x,y-.1,w+.5,.22,.5,.9,white,true)
  if(lod<2)f.box(x,y+h*.34,r*1.1,h*.26,.34,.05,aqua)
  finial(f,x,y+h,0,.34,lod)
  for(const s of [-1,1])finial(f,x+s*w*.44,y+h*.3,0,.24,lod)
}

export const place:Place={name:'mykolaivChessPavilion',buildings:[[180391369,{
  shell({building,b,y,bottom,lod}){
    const p=building.p
    if(p.length!==12)return false
    const faces=walls(b,p,bottom,y+top,aqua),h=edge(p,0,b)
    belt(faces,bottom,y+.75-bottom,.1,base)
    belt(faces,y+top-.5,.5,.28,white)
    belt(faces,y+3.6,.14,.1,white)
    for(const g of faces){
      for(const x of [.45,g.length-.45])g.box(x,y+.75,.7,top-.75,.14,.14,white)
      // The courtyard side is not documented: windows and pilasters only.
      if(g.length<5||g.length>19)continue
      const n=Math.max(1,Math.round(g.length/3.4))
      for(let i=0;i<n;i++)opening(g,(i+.5)*g.length/n,y+1.35,1.1,1.9,lod,white,4)
    }
    for(const [a,c,d,e] of [[-.2,9,-19.6,0],[-19.1,-11.5,-19.5,.8]])hipped(h,a,c,d,e,y+top,2.1,lod,roof,{over:.15})
    hipped(h,-13,2,-14,-3.5,y+top,1.9,lod,roof,{over:.15})
    // The long front with the gable looks at the square round the statue.
    const f=edge(p,5,b),w=f.length
    for(const x of [3.1,5.2])f.box(x,y+.75,.65,top-.75,.16,.16,white)
    for(const x of [4.15])opening(f,x,y+1.35,1,1.9,lod,white,4)
    f.box(8.4,y+.75,4.6,top-.75,.2,.2,white)
    for(const s of [-1,1])f.panel(8.4+s*1.72,y+.95,.55,2.9,.22,aqua)
    opening(f,8.4,y+1.35,1.5,2.1,lod,0xcfc59a,5,0xaeb9c0,.2)
    gable(f,8.4,y+top,4.8,3.5,lod)
    for(const x of [11.6,13.6])f.box(x,y+.75,.55,top-.75,.16,.16,white)
    opening(f,12.6,y+1.35,1,1.9,lod,white,4)
    f.box(16,y+.1,3.6,top+.15,.3,.3,white)
    arched(f,16,y+.15,1.7,3.3,lod,aqua,12,dark,.3)
    f.box(16,bottom,2.6,y+.15-bottom,1.1,1.1,0x9b9890)
    gable(f,16,y+top+.1,3.2,1.9,lod)
    if(!lod)markDoor(f,'door',16,y+.15)
    for(const x of [5.2,11.6,13.6,w-.5])finial(f,x,y+top,-.2,.26,lod)
    // A tall corner pier ends in a ball.
    f.box(.7,bottom,1.3,y+7-bottom,.25,1.3,white,true)
    f.box(.7,y+6.1,1.6,.25,.4,1.6,white,true)
    f.box(.7,y+7,1.55,.2,.38,1.55,white,true)
    finial(f,.7,y+7.2,-.4,.42,lod)
    return true
  }
}]]}
