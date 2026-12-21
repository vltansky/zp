import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// Beach pavilions between the road and the pier approach. Keep surveyed
// footprints and wall collisions, replacing the inferred apartment floors.
const cafes=[785970110,1434634357,1434634358,1434634359,1434634360,1434634361,
  1434634364,1434634365,1434634366,1434634367,1434634368,1434634369,1434634370,1434634371,1434634372]
const cafe:BuildingHooks={shell({building,b,ring,y,bottom,cap,lod}){
  const id=building.id,top=y+3.36+id%4*.17
  const fabric=[0x24726e,0xb35938,0x567452,0x385d7a][id%4]
  const wood=0x594135
  cap(b,ring,top,0x756859)
  for(let i=0;i<ring.length;i++){
    const f=new Face(ring[i],ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,wood,b.stucco)
    f.box(w/2,top-.25,w+.18,.29,.18,.19,fabric)
    if(w<1.9)continue
    const count=Math.ceil(w/2.35),bay=w/count
    for(let j=0;j<count;j++){
      const u=(j+.5)*bay,door=w>5&&j===Math.floor(count/2)
      f.pane(u,y+(door?.04:.6),bay-.15,door?2.45:1.89,.025,0,0x527172)
      if(lod===2)continue
      f.box(u,y+2.65,bay,.12,.65,.68,j%2?fabric:0xe8dfc8)
      f.box(u,y+2.43,bay,.24,.65,.04,j%2?fabric:0xe8dfc8)
      f.box(u-bay/2,y-.06,.1,2.77,.11,.14,0xa57950)
      if(door)f.box(u+.28,y+.98,.043,.43,.095,.056,0xd4c3a7)
      else f.box(u,y+.49,bay,.1,.19,.22,0x986640)
    }
  }
  return true
}}
export const place:Place={name:'central-beach',buildings:cafes.map(id=>[id,cafe] as const)}
