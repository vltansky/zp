import {cinema} from './scenery/kosmosCinema.ts'
import {school80} from './scenery/kosmosSchool.ts'
import {kosmosTowers} from './scenery/kosmosTowers.ts'
import {retail96} from './scenery/kosmosRetail.ts'
import {arcade98} from './scenery/kosmosArcade.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// The long SW face at 119 runs from the west corner toward the low annex.
// An entrance under a shallow canopy interrupts the screened stair stack.
function screen(f:Face,y:number,top:number,lod:number){
  const w=f.length,centre=w*.45,base=y+3.9,cream=0xe8e5df,steel=0x5a6064
  f.panel(w/2,y,w,4,.012,0x354047)
  f.box(w/2,base,w,top-base,.28,.3,cream)
  const h=(top-base)/6,n=Math.round(w/2.05),pitch=w/n
  for(let j=1;j<6;j++)f.panel(w/2,base+j*h-.06,w,j%2?.07:.18,.31,j%2?0xaeaead:steel)
  if(lod<2){
    for(let i=1;i<n;i++)f.panel(i*pitch,base,.046,top-base,.32,0xaaa9a6)
    // Folded concrete squares catch the light on alternate facets.
    if(!lod)for(let j=0;j<6;j++)for(let i=0;i<n;i++){
      const x=i*pitch+.04,r=x+pitch-.08,b=base+j*h+.13,t=b+h-.23
      f.poly([x,b,.29],[r,b,.29],[r,t,.29],[(x+r)/2,(b+t)/2,.4],0xc9c8c3)
    }
    for(let i=0;i<n;i++){
      const x=(i+.5)*pitch
      f.pane(x,y+.28,pitch-.14,3.3,.045,4,0x566972)
      f.panel(x-pitch/2+.06,y,.12,3.9,.065,cream)
    }
  }
  // Stay flush at pedestrian height. Above the door the cap breaks the skyline.
  f.box(centre,y,4.6,top-y+1,.11,.14,0xaa9881)
  f.box(centre,base,4.6,top-base+1,.88,.91,0xb9a88f,true)
  if(lod<2)for(let j=0;j<16;j++)for(let i=-3;i<=3;i++)
    f.panel(centre+i*.51,base+.25+j*(top-base)/16,.21,.29,.905,0x625d52)
  const door=centre-6
  f.box(door,y+3.25,10,.46,3,3.05,0x364b71,true)
  f.panel(door,y,4.3,3.24,.09,steel)
  for(const dir of [-1,1]){
    f.panel(door+dir,y+.03,1.98,2.95,.11,cream)
    f.pane(door+dir,y+.16,1.78,2.64,.14,4,0x3d555b)
  }
}

const centre:BuildingHooks={
  facade({b,ring,bottom,top,y,lod}){
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b)
      f.panel(f.length/2,bottom,f.length,top-bottom,0,0xb2aca0,b.stucco)
      if(f.length>75&&f.u>.8&&f.v>.4)screen(f,y,top,lod)
      else if(f.length>6){
        f.panel(f.length/2,top-.36,f.length,.36,.03,0x67635b)
        f.panel(f.length/2,bottom,f.length,y+.62-bottom,.02,0x767372)
      }
    }
    return true
  }
}

// Flat roofs in the 2017 imagery. The line of raised stair heads is
// perpendicular to the party walls. Keep the stock doors and balconies.
const slabs:BuildingHooks={
  facade({b,ring,top,lod}){
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b)
      if(f.length<35||f.u<0)continue
      const count=Math.round(f.length/24)
      for(let j=0;j<count;j++){
        const x=(j+.5)*f.length/count
        f.box(x,top-.05,3.6,1.96,-3,3.6,0x938f83,true)
        if(lod<2)f.box(x,top+1.91,4,.19,-2.8,4,0x565556,true)
      }
    }
    return false
  }
}

// Esri Wayback 11351, see docs/places/kosmos.md. The source edge
// refers to building.p before clockwise() reverses these rings.
// A setback or a turn starts a new run with its own spacing.
export function roofRows(...rows:[number,number][]):BuildingHooks{
  return {facade({building,b,top,lod}){
    const p=building.p
    for(const [edge,count] of rows){
      const f=new Face(p[(edge+1)%p.length],p[edge],b)
      for(let j=0;j<count;j++){
        const x=(j+.5)*f.length/count
        f.box(x,top-.05,4.8,1.96,-1,4.8,0x938f83,true)
        if(lod<2)f.box(x,top+1.91,5.2,.19,-.8,5.2,0x565556,true)
      }
    }
    return false
  }}
}

export const place:Place={name:'kosmos',buildings:[
  ...[47895647,47895648,47895654].map(id=>[id,roofRows([3,4])] as const),
  [47895653,roofRows([3,5])],
  ...[109442849,109442854,109442856,109442862,109442874].map(id=>[id,roofRows([1,4])] as const),
  ...[118441767,118441768,118441769].map(id=>[id,roofRows([1,3])] as const),
  [118442056,roofRows([2,3])],
  [118705986,roofRows([1,2])],
  [195056719,roofRows([1,4])],
  [195056737,roofRows([3,2])],
  [195056767,roofRows([2,3])],
  [195056781,roofRows([2,2])],
  [195056848,roofRows([2,3])],
  [195056862,roofRows([2,5])],
  [109442848,roofRows([1,4])],
  [109442877,roofRows([1,4])],
  [118441771,roofRows([2,3])],
  [118441775,roofRows([2,3])],
  [118442057,roofRows([0,2])],
  [118710347,roofRows([3,4])],
  [118710351,roofRows([1,6])],
  [118710354,roofRows([6,1],[4,2])],
  [118710356,roofRows([1,2])],
  [184470571,roofRows([0,1],[2,1])],
  [184470573,roofRows([0,1],[2,1],[4,1])],
  [195056746,roofRows([4,1],[3,4])],
  [195056749,roofRows([0,1],[2,1])],
  [195056764,roofRows([1,4])],
  [195056772,roofRows([0,1],[2,1])],
  [195056791,roofRows([0,1],[2,1])],
  [195056793,roofRows([0,1],[2,1])],
  [195056825,roofRows([1,2],[3,4])],
  [195056920,roofRows([3,4],[0,1])],
  [300550670,roofRows([3,1],[5,1])],
  [300505633,centre],
  [309261931,cinema],
  [195056875,school80],
  [195056680,retail96],
  ...kosmosTowers,
  [195056869,arcade98],
  [195056695,{facade({b,building,top,lod}){
    const f=new Face(building.p[2],building.p[1],b),span=f.length/3
    for(let i=0;i<3;i++){
      const x=span*(i+.5)
      f.box(x,top,span-.08,.26,0,14.5,i===0?0x958a82:0xa7a7a2,true)
      if(lod<2)for(const s of [-1,1])f.box(x+s,top+.25,.48,.82,-9,3,0x686562,true)
    }
    return false
  }}],
  [195056699,{facade({b,top}){
    // Two halves separated by a dark seam, running east-west on the tower.
    const f=new Face([7909,6796],[7929,6796],b)
    for(const d of [-.15,4.2]){
      f.box(10,top-.1,13.5,2.1,d,4,0xaca89c,true)
      f.box(10,top+2,13.8,.16,d+.1,4.2,0x646567,true)
    }
    return false
  }}],
  ...[195056858,195056859,195056866,195056867,195056868,195056870,195056698].map(id=>[id,slabs] as const)
]}
