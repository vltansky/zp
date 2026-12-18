import {avenueRoof} from './avenueRoofPlan.ts'
import {Face,type Batches} from './masonry.ts'
import type {Building,Point} from './types.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void

// Add only the volume above the shared deck. Keeping the deck intact also
// preserves the original courtyard, ground entrances and collision polygon.
export function raisedSection(b:Batches,building:Building,base:number,rise:number,tint:number,lod:number,cap:Cap){
  const plan=avenueRoof(building)
  if(!plan)return false
  const {ring,rows,columns}=plan
  const attic=building.id===163553744
  const step=attic?2.78:rise,top=base+rows*step
  const stone=building.id===163557387?0xf1ebda:attic?0xc3b8a5:0xd1b795
  cap(b,ring,top,0x766961)
  for(let i=0;i<4;i++){
    const f=new Face(ring[(i+1)%4],ring[i],b),w=f.length,c=w/2
    f.panel(c,base,w,top-base,0,tint)
    const count=i%2?3:columns,pitch=w/count
    for(let row=0;row<rows;row++){
      const high=row===rows-1
      const h=attic?1.47:high?step*.58:step*.47
      const bottom=base+row*step+(high?.46:.64)
      for(let j=0;j<count;j++){
        const x=pitch*(j+.5),width=pitch*(attic?.86:.48)
        if(lod===2)f.panel(x,bottom,width,h,.04,0x45535a)
        else f.pane(x,bottom,width,h,.06,2)
        if(lod===0)f.box(x,bottom-.12,width+.27,.13,.21,.23,stone)
        if(high&&rows===2){
          const u=j*pitch+(j===0?.18:0)
          f.box(u,top-step+.07,.35,step-.46,.19,.21,stone)
        }
      }
    }
    if(rows===2){
      f.box(w-.18,top-step+.07,.35,step-.46,.19,.21,stone)
      f.box(c,top-step,w+.34,.19,.21,.23,stone)
    }
    f.box(c,top-.38,w+.51,.23,.31,.34,stone)
    f.box(c,top-.15,w+.84,.16,.45,.48,0x74675a)
    if(!lod&&rows===2)for(let x=.18;x<w;x+=.56)f.box(x,top-.54,.16,.17,.21,.24,stone)
  }
  return true
}
