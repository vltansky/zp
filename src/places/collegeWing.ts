import {labWingId} from './scenery/myruPlan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const brick=0xc9c0a8,course=0xaba38f,band=0x7d4a3e,plinth=0x4c4540,wood=0x5b4a3e,white=0xe4e2da
const pitch=2.75,sills=[1.75,4.75,7.75]

// Three rows of wide windows in bare grey-yellow brick. The sports hall at the
// far end of the street front has one row of tall windows over a painted band.
export const place:Place={name:'college',buildings:[[labWingId,{
  facade({b,ring,y,bottom,top,lod}){
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,brick,b.brick,2.56,.86)
      f.panel(w/2,bottom,w,y+.9-bottom,.015,plinth,b.basement)
      f.box(w/2,top-.42,w+.06,.42,.02,.14,course)
      if(w<8)continue
      const long=w>90
      // The hall end lies towards Незалежної України, the north-east corner.
      const north=f.v<0,hall=long?27:0,from=north?0:hall,span=w-hall
      const count=Math.floor((span-1.4)/pitch),step=(span-1.4)/count
      for(let k=0;k<count;k++)for(const [j,sill] of sills.entries()){
        const x=from+.7+step*(k+.5),seed=k*5+j*3+i,tint=(k*7+j*5+i)%4?wood:white
        f.panel(x,y+sill-.06,2.12,2.02,.02,tint)
        f.pane(x,y+sill,2,1.9,.035,1+seed%6,0x9aa7ab)
        if(lod===2)continue
        f.box(x,y+sill-.13,2.2,.08,.02,.14,course)
        for(const t of [-.34,.34])f.box(x+t,y+sill,.06,1.9,.04,.03,tint)
        if(!lod)f.box(x,y+sill+1.34,2,.06,.04,.03,tint)
      }
      if(!hall)continue
      const h0=north?w-hall:0,tall=Math.round(hall/5)
      f.panel(h0+hall/2,y+.9,hall,1.9,.017,band,b.stucco)
      for(let k=0;k<tall;k++){
        const x=h0+hall*(k+.5)/tall
        f.panel(x,y+3,3.3,4.3,.02,wood)
        for(let r=0;r<2;r++)for(let c=0;c<2;c++)
          f.pane(x+(c-.5)*1.56,y+3.08+r*2.1,1.48,2.02,.035,1+(k+r*2+c)%5,0x93a1a6)
        if(lod<2)f.box(x,y+2.9,3.4,.09,.02,.16,course)
      }
    }
    return true
  }
}]]}
