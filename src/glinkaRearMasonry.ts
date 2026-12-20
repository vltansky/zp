import type {Face} from './masonry.ts'
import {ring} from './poliakStone.ts'

const stone=0xc6af96,light=0xe1cdb2,shade=0x9c856c

export function glinkaRearMasonry(f:Face,y:number,lod:number){
  const w=f.length,x=w/2
  // The rear of the existing pediment is already solid. Add the
  // photographed arched relief to its face without duplicating the roof.
  ring(f,x,y+18.11,1.82,-.241,.22,shade,Math.PI,lod===2?8:16)
  ring(f,x,y+18.11,1.65,-.218,.17,light,Math.PI,lod===2?8:16)
  f.box(x,y+17.97,3.55,.14,-.172,.145,light)
  f.box(x,y+19.93,.30,.28,-.17,.142,light)
  f.box(w/2,y+15.46,w,.18,.19,.21,light)
  f.box(w/2,y+1.9,w,.18,.19,.21,light)

  // The five window bays belong to the low wing to the left of the
  // landing. Leave the historic exterior stair and its doorway clear.
  const start=.75,span=w*.46-start,pitch=span/5
  f.panel(start+span/2,y+2.08,span,10.25,.055,stone,f.batches.stucco)
  f.box(start+span/2,y+11.79,span+.17,.305,.22,.27,light)
  f.box(start+span/2,y+12.24,span+.20,.171,.19,.24,light)
  for(let i=0;i<=5;i++){
    const p=start+i*pitch
    f.box(p,y+2.04,.51,7.83,.22,.23,light)
    f.box(p,y+9.78,.65,.20,.27,.26,light)
    if(i===5)continue
    const u=p+pitch/2
    for(const h of [2.48,6.04]){
      f.panel(u,y+h,1.39,2.78,.08,shade)
      f.pane(u,y+h+.12,1.15,2.53,.10,(i+4)%8,0xb2a894)
      f.box(u,y+h-.12,1.48,.115,.163,.20,light)
    }
    f.pane(u,y+10.49,.94,.86,.089,5,0xb5a896)
  }
}
