import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {booths,crossing,martens,sheet} from './scenery/northernTramPlan.ts'

const chalk=0xd7d3c8,grey=0x817e75,navy=0x365887,green=0x365349,trim=0x53534e

function sheetFront(f:Face,y:number,h:number,lod:number){
  const w=f.length,m=w/2
  // Stepped shoulders and the raised centre of the white parapet.
  f.box(m,h-.12,w,.46,.14,.46,chalk,true)
  f.box(m,h+.34,w*.66,.32,.14,.46,chalk,true)
  f.box(m,h+.66,w*.29,.32,.14,.46,chalk,true)
  f.box(m-.88,y-.23,3.28,2.74,.09,.12,navy)
  f.panel(m-.88,y-.1,1.24,2.43,.11,0x303339)
  f.box(m-.88,y+2.52,3.46,.14,.68,.72,grey)
  // The period photograph does not resolve the lettering.
  f.box(m-1.19,y+2.82,1.53,.44,.12,.15,trim)
  f.box(m+2.53,y+1.34,2.5,.99,.1,.12,0xb9a977)
  if(!lod){
    for(const s of [-1,1])f.box(m+s*(m-.38),y+.03,.66,4.2,.24,.28,chalk)
    for(let j=0;j<6;j++)f.panel(m,y+.53+j*.55,w,.035,.035,0xada99f)
    f.box(m,h+.02,.87,.56,.25,.31,grey)
  }
}

function martensFront(f:Face,y:number,lod:number){
  const x=f.length-1.19
  f.box(x,y-.22,2.27,2.91,.16,.21,green)
  for(const s of [-1,1])f.pane(x+s*.48,y+1.12,.68,.98,.19,2,0xaaa995)
  f.box(x,y+2.64,2.65,.31,.87,.94,green)
  const gate=f.length+2.25
  f.box(gate,y-.28,4.5,2.99,-.23,.16,green,true)
  for(const s of [-1,1])f.panel(gate+s*1.11,y+.21,2.12,1.81,-.21,0x5a665d)
  f.box(1.82,y+1.16,2.06,.9,.14,.18,0xa8997d)
  if(!lod)for(let i=0;i<6;i++)f.box(.24+i*.56,y+2.8,.22,.33,.1,.13,0x766055)
}

// Crossing keeper's hut, #779. The narrow wing slopes away to the right.
// Its wall shares the existing footprint and the openings face the tracks.
function crossingHut(f:Face,edge:number,y:number,h:number,depth:number,lod:number){
  const w=f.length
  if(edge===0||edge===2){
    const span=3.04,x=edge===0?0:w-span,m=x+span/2
    f.poly([x-.14,h,0],[x+span+.14,h,0],[m,h+1.15,0],[m,h+1.15,0],0x497d9e)
    if(!lod)for(let i=-5;i<=5;i++)f.panel(m+i*.25,h,.023,1.06-Math.abs(i)*.18,.012,0x345b76)
    const a=edge===0?span:w-span,b=edge===0?w:0
    if(edge===0)f.poly([a,h,0],[b,h,0],[b,h+.015,0],[a,h+.165,0],0xe1ddd4)
    else f.poly([b,h,0],[a,h,0],[a,h+.165,0],[b,h+.015,0],0xe1ddd4)
    if(edge===2)return
    const peak=h+1.15,red=0x83473a
    f.poly([-.14,h,.18],[m,peak,.18],[m,peak,-depth-.15],[-.14,h,-depth-.15],red)
    f.poly([m,peak,.18],[span+.14,h,.18],[span+.14,h,-depth-.15],[m,peak,-depth-.15],red)
    f.poly([span-.16,h+.18,.13],[w+.13,h,.13],[w+.13,h,-depth-.1],[span-.16,h+.18,-depth-.1],0x733e34)
    f.poly([-.14,h-.08,.18],[m,peak-.08,.18],[m,peak,.18],[-.14,h,.18],trim)
    f.poly([m,peak-.08,.18],[span+.14,h-.08,.18],[span+.14,h,.18],[m,peak,.18],trim)
    f.poly([span-.16,h+.09,.13],[w+.13,h-.09,.13],[w+.13,h,.13],[span-.16,h+.18,.13],red)
    f.box(m,h-.045,span+.19,.09,.1,.13,trim)
    f.panel(m,y+.76,1.23,1.55,.025,trim)
    for(const sign of [-1,1])f.pane(m+sign*.29,y+.81,.54,1.44,.05,3,0xa0a3a4)
  }
  if(edge===0||edge===3){
    const at=edge===0?w-.76:w/2
    f.panel(at,y+1.08,.94,1.09,.026,trim)
    f.pane(at,y+1.13,.85,.99,.05,3,0x77808a)
    if(!lod)for(const i of [-1,0,1])f.panel(at+.21*i,y+1.13,.026,.99,.063,trim)
  }
}

const shell:BuildingHooks['shell']=({building,b,y,bottom,lod})=>{
  const {id,p}=building,white=id===sheet.id,brick=id===martens.id,hut=id===crossing.id
  const colour=white?chalk:brick?0x957765:hut?0xf2efe5:0xb4ab99
  const h=y+building.height!,depth=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),m=f.length/2
    f.panel(m,bottom,f.length,y+.31-bottom,0,grey,b.basement)
    f.panel(m,y+.31,f.length,h-y-.31,0,colour,brick?b.brick:b.stucco)
    if(hut){crossingHut(f,i,y,h,depth,lod);continue}
    if(i!==0)continue
    // Flat booths have a 20 cm roof cap above the wall (roofTop).
    // The white gatehouse has a stepped parapet and no landing deck.
    f.box(m,h-.12,f.length+.28,white?.19:.32,.15,depth+.3,trim,true)
    if(white)sheetFront(f,y,h,lod)
    else if(brick)martensFront(f,y,lod)
    else{
      // Only the roofs can be measured in the archival aerial views.
      f.panel(m,y+1.1,2.11,1.13,.045,trim)
      for(const s of [-1,1])f.pane(m+s*.51,y+1.17,.94,.99,.06,3,0x85929a)
      f.box(m,y+1.04,2.29,.09,.19,.19,grey)
    }
  }
  return true
}
export const place:Place={name:'northernTram',buildings:booths.map(({id})=>[id,{shell}])}
