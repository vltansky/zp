import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// Two views from Pryberezhna put the doors 75–77 m from the east corner.
// Keep the rest of the long screen and the parking entrance in shoppingCentre.
const mall:BuildingHooks={facade({building:{p},b,bottom,top,elevation,lod}){
  if(p.length!==16)return false
  const f=new Face(p[2],p[1],b),x=76,y=elevation(f.x+x*f.u,f.z+x*f.v)
  const gold=0xe3ab20,red=0xb91e19,steel=0xd6d6cd
  f.box(73,y+3.62,28,top-y-3.62,.6,.62,gold)
  f.box(66,bottom,14,y+3.62-bottom,.29,.32,gold)
  f.box(83,bottom,8,y+3.62-bottom,.29,.32,gold)
  f.panel(x,bottom,6,y+3.63-bottom,.24,0x263439)
  for(let i=0;i<4;i++)f.pane(x-2.25+1.5*i,y,1.5,3.62,.25,4+i,0x445963)
  for(const h of [0,2.48,3.55])f.panel(x,y+h,6,.07,.28,steel)
  for(let i=-2;i<=2;i++)f.panel(x+1.5*i,y,.08,3.62,.29,steel)
  f.box(73,y+3.62,17,.48,2.66,2.4,red)
  f.text('CITY MALL',73,top-2.35,3.2,.71,red,true)
  if(!lod){
    for(let i=59.25;i<87;i+=.5)f.panel(i,y+4.1,.04,top-y-4.1,.61,0xc89721)
    for(const t of [66,73,80]){
      f.poly([t-.04,y+4.1,2.52],[t+.04,y+4.1,2.52],[t+.04,y+6,.62],[t-.04,y+6,.62],steel)
    }
    markDoor(f,'door',x,y,{name:'City Mall'})
  }
  return false
}}

export const place:Place={name:'city-mall',buildings:[[199519495,mall]]}
