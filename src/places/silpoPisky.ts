import {shopMark} from '../chains.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import {stair} from './entrances/silpoPisky.ts'
import {block,piers} from './scenery/silpoPisky.ts'
import type {BuildingHooks,Place} from './place.ts'

const blue=0x24468e,gold=0xe4a323,stone=0xa7a39e,white=0xe3dfd3,metal=0x737877
const store:BuildingHooks={
  facade({building:{p},b,elevation,lod}){
    if(p.length!==4)return false
    const f=new Face(p[0],p[3],b),x=f.length*stair.center
    const y=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
    // The slab continues south past the last pier. Keep the neighbouring
    // units out of the yellow band. Poster text is unreadable.
    f.box(50.5,y-1.88,101,1.88,.42,.46,stone,true)
    f.box(50.5,y,101,3.24,.38,.4,white,true)
    f.box(50.5,y+2.04,101,1.19,1.28,1.3,gold,true)
    f.box(50.5,y+3.23,101,.13,1.34,1.36,metal,true)
    for(const [i,t] of piers.entries()){
      f.box(t,y,1.86,2.04,.65,.67,blue,true)
      f.box(t,y+2.04,1.86,1.42,1.35,1.37,blue,true)
      if(!i||i===3)continue
      const a=piers[i-1]+1.04,w=t-a-1.04
      for(let j=0;j<2;j++){
        const c=a+w*(j+.5)/2
        f.panel(c,y+.16,w/2-.1,1.79,.41,metal)
        f.panel(c,y+.22,w/2-.21,1.66,.43,i>=8?white:[0x8895b5,0x626f94,0xb3a9af][(j+i)%3])
        if(lod||i>=8)continue
        f.panel(c,y+1.46,w/2-.46,.23,.45,white)
        f.panel(c,y+.33,w/2-.46,.14,.45,0x9f5358)
      }
    }
    f.box(x,y,11.54,2.48,1.39,1.43,metal,true)
    for(let i=-4;i<=4;i++){
      const c=x+i*1.25
      f.pane(c,y+.06,1.16,2.24,1.42,4,0x71858c)
      if(!lod)f.panel(c,y+1.8,1.21,.06,1.45,white)
    }
    if(!lod)for(const side of [-1,1])f.panel(x+side*.46,y+.78,.045,.64,1.45,white)
    f.box(x,y+2.32,12.36,1.13,1.84,1.86,blue,true)
    shopMark(f,'silpo',x,y+2.76,6.26,2.22,1.9)
    for(let i=0;i<stair.count;i++){
      const d=stair.landing+i*tread,h=y-i*riser
      f.box(x,h-1,stair.width,1,d,i?tread:d,stone,true)
      if(lod<2)f.box(x,h-.045,stair.width,.045,d+.02,.09,white,true)
    }
    return false
  }
}
export const place:Place={name:'silpo-pisky',buildings:[[block,store]]}
