import type {World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import {towerFeet} from './memorySites.ts'

// The TSN and Zabytki views show an open iron frame with a short cage
// above the deck. Each foot lands on the hill independently.
export function beacon(batch:Batch,w:World,blocks:Blocker[],near:boolean,x:number,z:number){
  const y=w.height(x,z),iron=0x393431,rust=0x61483a
  const deck=y+5.7
  for(const [i,[u,v]] of towerFeet.entries()){
    const px=x+u,pz=z+v,base=w.height(px,pz)
    const tx=x+u*.62,tz=z+v*.62
    batch.block(px,base-.07,pz,.39,.37,.39,0x867e6b)
    batch.rod(px,base,pz,tx,deck,tz,.135,iron)
    batch.rod(tx,deck,tz,tx,deck+1.03,tz,.074,iron)
    const [du,dv]=towerFeet[(i+1)%4]
    for(const high of [.48,1.03])batch.rod(tx,deck+high,tz,x+du*.62,deck+high,z+dv*.62,.052,iron)
    for(const f of [.35,.71]){
      const k=1-.38*f,h=y+5.7*f
      batch.rod(x+u*k,h,z+v*k,x+du*k,h,z+dv*k,.085,iron)
    }
    if(i!==1)batch.rod(x+u*.867,y+1.995,z+v*.867,x+du*.73,y+4.05,z+dv*.73,.054,rust)
    if(near)blocks.push([px,pz,.2])
  }
  batch.block(x,deck,z,1.83,.17,1.83,rust)
  // The ladder faces the trail. Only its base blocks ground movement.
  for(const d of [-.32,.32])batch.rod(x+1.65,y-.54,z+d,x+.86,deck,z+d,.06,iron)
  for(let i=0;i<19;i++){
    const f=i/19
    batch.block(x+1.58-.72*f,y+.09+f*5.6,z,.06,.045,.69,iron)
  }
  if(near)for(const d of [-.26,0,.26])blocks.push([x+1.6,z+d,.1])
  for(const d of [-.43,.43])batch.rod(x+d,deck,z,x+d,deck+1.47,z,.086,iron)
  batch.block(x,deck+1.45,z,1.14,.095,1.14,iron)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8
    const px=x+.78*Math.cos(a),pz=z+.78*Math.sin(a)
    batch.rod(x+.49*Math.cos(a),deck+1.44,z+.49*Math.sin(a),px,deck+2.34,pz,.06,rust)
    batch.rod(px,deck+2.34,pz,x+.78*Math.cos(b),deck+2.34,z+.78*Math.sin(b),.075,iron)
  }
}
