import {Face} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import type {BuildingHooks,Place} from './place.ts'
import {modules} from './scenery/piskyModules.ts'

// The long sides have windows, the street ends mostly blank panels.
// Narrow dark door frames and a continuous metal rim, August 2016.
const block:BuildingHooks={shell({building,b,ring,y,bottom,top:roof,cap,lod,elevation}){
  const p=building.p
  cap(b,ring,roof,0xd3d2cd)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,roof-bottom,0,0xe5e1da)
    f.panel(m,bottom,w,y+.2-bottom,.024,0x737677)
    f.box(m,roof-.14,w+.12,.14,.09,.12,0xbabcb9,true)
    if(!lod)for(let x=2.45;x<w-.3;x+=2.45)f.panel(x,y,.039,2.8,.018,0xbec0be)
    if(i===0){
      const h=elevation(f.x+m*f.u,f.z+m*f.v)
      f.panel(m,h,1.12,2.24,.05,0x767879)
      f.panel(m,h+.06,.95,2.11,.066,0x48494a)
      if(!lod)markDoor(f,'door',m,h)
    }else if(i%2){
      const bays=Math.round(w/3)
      for(let j=0;j<bays;j++)f.roomWindow((j+.5)*w/bays,y+1.04,1.15,1.16,.044,j%6,0xe2e4de)
    }
  }
  return true
}}

export const place:Place={name:'pisky-modules',buildings:modules.map(({id})=>[id,block])}
