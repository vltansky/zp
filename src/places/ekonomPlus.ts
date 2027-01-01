import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {stair} from './entrances/ekonomPlus.ts'
import {ekonom} from './scenery/ekonomPlus.ts'
import type {BuildingHooks,Place} from './place.ts'

const white=0xe7e4db,green=0x17653f,steel=0x808485,stone=0xb1aea6
const store:BuildingHooks={facade({building:{p},ring,b,top,bottom,lod,elevation}){
  if(p.length!==4||ring[0]!==p[3])return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,white)
    f.box(w/2,top-.12,w,.12,.06,.09,steel,true)
    if(a!==p[3])continue
    const x=w*stair.center,y=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
    f.panel(w/2,bottom,w,y-bottom,.04,stone)
    f.box(w/2,top-1.45,w,1.45,.18,.22,green,true)
    if(lod<2){
      f.box(5.66,top-1.5,1.07,.71,.56,.4,white,true)
      for(let j=0;j<5;j++)f.panel(5.66,top-1.4+.105*j,.8,.07,.575,steel)
    }
    const sign=w-3.04
    f.box(sign,top-1.44,5.7,1.34,.4,.24,0x347650,true)
    f.text('ЕКОНОМ+',sign,top-1.28,1.08,.43,white,true)
    // Only the colours of the window posters are distinguishable.
    const posters=[0xad453d,0xdb9b40,0xc96737,0xe4d8bd,0xb44635,0xce872d]
    for(const [i,[start,end]] of [[.15,x-1.12],[w-5.68,w-.15]].entries()){
      const span=(end-start)/3
      for(let j=0;j<3;j++){
        const s=start+(j+.5)*span
        f.panel(s,y+.06,span-.05,top-1.58-y,.06,green)
        f.panel(s,y+.33,span-.18,top-2.13-y,.08,posters[i*3+j])
        if(!lod)f.panel(s,y+1.81,span-.42,.27,.1,white)
      }
    }
    f.box(x,y-.04,2.16,2.72,.14,.12,green,true)
    for(const side of [-1,1]){
      f.pane(x+side*.5,y+.06,.89,2.52,.16,4,0x69877e)
      if(!lod)f.box(x+side*.14,y+.86,.04,.59,.25,.09,white,true)
    }
    if(!lod)markDoor(f,'shop',x,y,{name:ekonom.name})
    for(let i=0;i<stair.count;i++){
      const d=stair.landing+i*tread,h=y-riser*i
      f.box(x,h-1.1,stair.width,1.1,d,i?tread:d,stone,true)
      if(lod<2)f.box(x,h-.05,stair.width,.05,d+.02,.09,0xdcdad6,true)
    }
  }
  return true
}}

export const place:Place={name:'ekonom-plus',buildings:[[ekonom.id,store]]}
