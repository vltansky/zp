import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import {halfDisc,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched,balustrade,pediment} from './parts/classical.ts'
import {hipped} from './parts/roofs.ts'
import {bays,belt,edge,opening,plot,walls} from './parts/walls.ts'

const brick=0x84715a,cream=0xe8dcb4,groove=0xc9bb92,white=0xefece2,plinth=0x8b99a6,sheet=0x7a6e66,blue=0x8fa3b5,letters=0x7f93a8
const eave=12.9,terrace=4.9,head=11.9

/** Three rows of white-framed windows in weathered yard brick. */
function rows(faces:readonly Face[],y:number,bottom:number,lod:number){
  belt(faces,bottom,y+.7-bottom,.08,0x77716a)
  belt(faces,y+eave-.45,.45,.3,0x9a8a74)
  if(lod<2)belt(faces,y+4.45,.16,.07,0x86714f)
  for(const f of faces){
    if(f.length<2.4)continue
    bays(.5,f.length-.5,Math.max(1,Math.round((f.length-1)/3.5)),(x,i)=>{
      for(const [k,v] of [1.5,5.5,9.3].entries()){
        opening(f,x,y+v,1.3,k===2?1.9:2.2,lod,white,4+(i+k)%2)
        if(!lod)f.box(x,y+v+(k===2?2.1:2.4),1.9,.28,.1,.1,0x85704f)
      }
    })
  }
}

function portico(f:Face,y:number,bottom:number,lod:number){
  const w=f.length,mid=w/2,seg=[16,10,6][lod],depth=5.6
  const base=walls(f.batches,plot(f,0,w,-depth,0),bottom,y+terrace,cream)
  belt(base,bottom,y+.8-bottom,.1,plinth)
  belt(base,y+terrace-.35,.35,.28,white)
  f.box(mid,y+terrace-.05,w+.3,.15,.15,depth+.1,0xb9b2a0)
  if(lod<2)for(const g of base)for(let v=1.35;v<4.4;v+=.55)g.panel(g.length/2,y+v,g.length,.05,.02,groove)
  for(const s of [-1,1])for(const u of [3.1,6.2]){
    arched(f,mid+s*u,y+1.35,1.25,2.5,lod,white,4,0xaeb9c0)
  }
  f.box(mid,y+.5,2.5,2.8,.16,.16,blue)
  halfDisc(f,mid,y+3.3,1.25,.16,blue,seg)
  f.panel(mid,y+.5,1.6,2.5,.2,0xf3f3f0)
  halfDisc(f,mid,y+3,.8,.2,0x8fa0ac,seg)
  f.box(mid,bottom,3.2,y+.5-bottom,1.2,1.2,0xa9a59b)
  f.box(mid,bottom,3.8,y+.25-bottom,1.6,1.6,0xa9a59b)
  if(!lod){
    markDoor(f,'door',mid,y+.5)
    for(const s of [-1,1]){f.panel(mid+s*.4,y+1.2,.55,1.6,.22,0x8fa0ac);f.box(mid+s*1.75,y+2.9,.3,.6,.5,.3,0x2f3033,true)}
  }
  // Six plain Tuscan columns stand on the terrace edge.
  for(let i=0;i<6;i++){
    const x=.75+i*(w-1.5)/5,d=-.7,low=y+terrace
    f.box(x,low,1.15,.35,d+.58,1.15,white,true)
    turned(f,[x,d],[[.54,low+.35],[.5,low+.55],[.47,low+.6],[.47,low+2.6],[.39,head+y-.6],[.46,head+y-.5],[.52,head+y-.3]],seg,white)
    f.box(x,y+head-.3,1.1,.3,d+.55,1.1,white,true)
    if(i)balustrade(f,x-(w-1.5)/5+.5,x-.5,low+.1,.95,d,lod,white)
  }
  const top=y+head
  f.box(mid,top,w+.2,1.1,.1,1.5,cream,true)
  for(const x of [.65,w-.65])f.box(x,top,1.5,1.1,0,depth,cream,true)
  f.box(mid,top+.1,w,.15,0,depth,0xd8cfb4,true)
  f.box(mid,top+1.05,w+1.1,.3,.55,depth+.5,white,true)
  pediment(f,mid,top+1.35,w+1,3.6,.3,13,white,cream,sheet)
  if(lod<2){
    f.text('БУДІВЕЛЬНИЙ',mid,top+2.4,.74,.36,letters)
    f.text('КОЛЕДЖ',mid,top+1.5,.74,.36,letters)
  }
}

export const place:Place={name:'mykolaivFleetBarracks',buildings:[[143461022,{
  shell({building,b,y,bottom,lod}){
    const p=building.p
    if(p.length!==14)return false
    const f=edge(p,10,b)
    rows(walls(b,p.filter((_,i)=>i!==10&&i!==11),bottom,y+eave,brick),y,bottom,lod)
    hipped(f,-33.6,55.6,-22.1,-5.5,y+eave,3.6,lod,sheet,{seams:1.2})
    hipped(f,-21.1,-3.6,-45.5,-18,y+eave,3.3,lod,sheet)
    hipped(f,-33.9,-20.5,-45.5,-31.1,y+eave,2.8,lod,sheet)
    hipped(f,42.5,55.6,-32.3,-10,y+eave,3.1,lod,sheet)
    portico(f,y,bottom,lod)
    return true
  }
}],[180551820,{
  // The range along the avenue repeats the same brick front without a portico.
  shell({building,b,y,bottom,lod}){
    if(building.p.length!==8)return false
    const f=edge(building.p,3,b)
    rows(walls(b,building.p,bottom,y+eave,brick),y,bottom,lod)
    hipped(f,0,91.1,-18.4,0,y+eave,3.8,lod,sheet,{seams:1.2})
    hipped(f,0,11.4,-27,-5,y+eave,2.9,lod,sheet)
    hipped(f,72.1,91.1,-28.3,-4,y+eave,3.6,lod,sheet)
    return true
  }
}]]}
