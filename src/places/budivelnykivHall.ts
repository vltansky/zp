import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {hall} from './scenery/budivelnykivHall.ts'

const silver=0xbec1c1,base=0x64696a,frame=0xeae9dc,ink=0x344753

// Only the broad colour fields survive in the two archived previews.
// The joins are cladding joints, not invented lettering or shop logos.
function boards(f:Face,y:number,west:boolean,lod:number){
  const tones=west?[0xc4bfc8,0xb8c4c9,0xd5d1ce]:[0xaecdd8,0xdeb95f,0xb04042]
  const w=(f.length-1)/tones.length
  for(const [i,tone] of tones.entries()){
    const x=.5+w*(i+.5)
    f.box(x,y,w-.1,2.67,.09,.1,frame,true)
    f.panel(x,y+.08,w-.24,2.51,.105,tone)
    if(lod<2){
      // The pink blocks on the end, blue diagonal, amber and red strips
      // are readable from the opposite lane. Keep all copy anonymous.
      if(west){
        if(i>0){
          f.panel(x+.7,y+1,2.52,1.35,.124,0xe88fa6)
          f.panel(x-.98,y+1.43,.72,.96,.124,0x986979)
        }
      }else if(i===0){
        f.poly([x-3.5,y+1.6,.123],[x+2,y+.62,.123],[x+3.7,y+.97,.123],[x-2.8,y+2,.123],0x3a718f)
        f.panel(x+.7,y+2.15,4.23,.12,.125,frame)
      }else if(i===1){
        f.poly([x-1.8,y+.6,.123],[x+.4,y+.6,.123],[x+1.45,y+1.8,.123],[x-.7,y+2.19,.123],0xb98234)
      }else{
        f.panel(x,y+1.75,w*.61,.22,.124,0xf3d0ac)
        f.panel(x,y+.94,w*.78,.1,.124,0xe69c86)
      }
      f.panel(x,y+.08,w-.24,.32,.12,base)
      f.panel(x,y+.45,w-.24,.065,.12,frame)
    }
  }
}

const model:BuildingHooks={facade({b,building,ring,bottom,top,lod,elevation}){
  const p=building.p
  if(ring.length!==14||ring[0]!==p[13]||building.type!=='retail')return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,silver)
    f.panel(m,bottom,w,top-4.1-bottom,.012,base)
    f.box(m,top-.18,w,.18,.1,.13,ink,true)
    if(!lod){
      for(let x=1.25;x<w;x+=1.25)f.panel(x,bottom,.028,top-bottom,.022,0x767f83)
      for(const y of [top-1.2,top-2.4,top-3.6])f.panel(m,y,w,.027,.024,0x767f83)
    }
    if(a===p[1]||a===p[0])boards(f,top-3.6,a===p[1],lod)
    if(a!==p[13]&&a!==p[12]&&a!==p[11])continue
    const door=a===p[13],grade=elevation(a[0]+m*f.u,a[1]+m*f.v)
    const bays=door?8:Math.round(w/1.5),span=w/bays,lintel=top-1.62
    f.panel(m,grade-.24,w,lintel-grade+.24,.04,ink)
    for(let j=0;j<bays;j++){
      const leaf=door&&(j===3||j===4),x=(j+.5)*span,y=grade+(leaf?.04:.49)
      f.pane(x,y,span-.1,lintel-y-.05,.066,4,0x879fab,true)
      f.panel(x,grade+2.23,span,.075,.09,frame)
      f.panel(x-span/2,grade,.08,lintel-grade,.09,frame)
      if(leaf&&!lod)f.box(x+(j===3?1:-1)*(span/2-.17),grade+.83,.055,.74,.19,.12,frame)
    }
    f.box(m,lintel,w,.18,.85,.89,ink,true)
    f.box(m,lintel+.18,w,1.06,.2,.23,0xe7bb46,true)
    if(door&&!lod)markDoor(f,'door',m,grade)
  }
  return true
}}

export const place:Place={name:'budivelnykiv-hall',buildings:[[hall,model]]}
