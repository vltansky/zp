import type {Batch} from './street.ts'
import type {World} from './geography.ts'
import type {Seat} from './types.ts'
import {dome,round} from './detailPlay.ts'
import {at,borders,gardenTrees,gardenSeats,plazaBoard,yawU} from './pintaPlan.ts'

// These trees and seats are owned by the forecourt cell. The open paved
// frontage shown in 2016 does not get the old formal garden furniture.
export function pintaGarden(batch:Batch,w:World,lod:number,inside:(x:number,z:number)=>boolean,
  bench:(x:number,z:number,a:number,seat?:Seat)=>void,tree:(x:number,z:number,h:number,species:number,clearance?:number)=>void){
  for(const [u,v,h,species] of gardenTrees){
    const p=at(u,v)
    if(inside(...p))tree(...p,h,species,2.6)
  }
  const billboard=at(...plazaBoard)
  if(inside(...billboard)){
    const [x,z]=billboard,y=w.height(x,z)
    batch.block(x,y+1.35,z,1.13,2.7,.45,0x8b8880,yawU)
    batch.block(x,y+3.88,z,5.5,2.35,.19,0x6c7374,yawU)
    batch.block(x,y+3.85,z,5.32,2.14,.225,0x7198ae,yawU)
    batch.block(x,y+4.77,z,5.31,.32,.235,0x943d36,yawU)
  }
  // Stepped brickwork follows the grade. One lantern per free end or corner.
  for(const [a,b,c,d] of borders){
    const n=Math.hypot(a-b,c-d),angle=yawU+(a===b?Math.PI/2:0)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,[x,z]=at(a+(b-a)*t,c+(d-c)*t)
      if(!inside(x,z))continue
      const y=w.height(x,z)
      batch.block(x,y+.14,z,1,.47,.32,lod?0xa18155:0x89755c,angle)
      if(lod===2)continue
      batch.block(x,y+.404,z,.993,.065,.39,0xc1ac86,angle)
      if(!lod){
        // Alternate half bricks at the ends of each metre of wall.
        for(let row=0;row<4;row++)for(let k=0;k<4+row%2;k++){
          const start=Math.max(0,k-.5*(row%2)),end=Math.min(4,k+1-.5*(row%2))
          const shift=(start+end)/8-.5
          const tint=[0xb4966a,0xb99b70,0xb09265,0xc2a476,0xb59665][(row*3+k+j*2+a)%5]
          batch.block(x+shift*Math.cos(angle),y+.041+.094*row,z-shift*Math.sin(angle),
            (end-start)/4-.009,.085,.337,tint,angle)
        }
      }
    }
    if(a===b)continue
    for(const u of [a,b]){
      const [x,z]=at(u,c)
      if(!inside(x,z))continue
      const y=w.height(x,z)
      batch.block(x,y+.22,z,.47,.62,.47,0xaf905f,yawU)
      batch.block(x,y+.56,z,.53,.08,.53,0xd1bf9e,yawU)
      if(lod===2)continue
      const lampBase=y+(a===9&&c===11?.55:0)
      batch.block(x,lampBase+.69,z,.09,.19,.09,0x343334,0,round)
      batch.block(x,lampBase+.86,z,.18,.21,.18,0xe5dbbc,0,round)
      if(!lod)for(const dx of [-.057,.057])for(const dz of [-.057,.057]){
        batch.block(x+dx,lampBase+.86,z+dz,.014,.226,.014,0x393735)
      }
      batch.block(x,lampBase+.99,z,.24,.07,.24,0x39383a,0,round)
      batch.block(x,lampBase+1.05,z,.09,.1,.09,0x39383a,0,dome)
    }
  }
  // Recessed earth under the planted strips. Short blocks follow the
  // terrain and stop inside the wall ends, clear of both cross paths.
  if(lod>=2)return
  for(const [a,b,c,d] of borders){
    if(c!==d)continue
    for(let i=a;i<b;i++){
      const [x,z]=at(i+.5,c+(c===11?.69:-.69))
      if(inside(x,z))batch.block(x,w.height(x,z)+.018,z,1,.153,1.04,0x514334,yawU)
    }
  }
  // The panorama shows red paver bands across the open paving. Stamp them
  // in short runs so they follow the slope without a new surface material.
  for(let v=-6;v<10;v++){
    const p=at(14.8,v+.5)
    if(inside(...p))batch.block(p[0],w.height(...p)+.016,p[1],1,.055,.26,0xa78977,yawU+Math.PI/2)
  }
  for(let u=15;u<36;u++){
    const p=at(u+.5,9.8)
    if(inside(...p))batch.block(p[0],w.height(...p)+.016,p[1],1,.055,.26,0xa78977,yawU)
  }
  for(const [u,v,r] of [[-6.8,-8.1,.41],[-5.4,-8.6,.52],[-2.7,-8.05,.28]]){
    const p=at(u,v)
    if(inside(...p))batch.block(p[0],w.height(...p)+r*.17,p[1],r*2,r,r*1.4,0x8a806a,yawU,dome)
  }
  for(const [u,v] of gardenSeats){
    const p=at(u,v)
    if(inside(...p)&&!w.wall(...p,.7))bench(...p,Math.atan2(.6342,-.7732),{backrest:true})
  }
}
