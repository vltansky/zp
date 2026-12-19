import {damYardsServices} from './damYardsPlan.ts'
import {downspout} from './downspout.ts'
import {condenser} from './fittings.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

// The 2014 shot shows a dark vertical casing. The 2021 view confirms a
// large outlet beside the portal, with an exposed bend at the lower end.
export function drawDamYardsServices(f:Face,top:number,elevation:Elevation,lod:number){
  if(lod===2)return
  const plan=damYardsServices(f.length),near=lod===0
  const grade=(u:number)=>elevation(f.x+f.u*u,f.z+f.v*u)
  const x=plan.duct.u,y=grade(x),start=y+3.62,head=top-.40
  f.box(x,start,.46,head-start,.337,.34,0x857065,true)
  f.box(x+.153,start,.035,head-start,.355,.049,0xaea095)
  f.box(x-.07,start-.36,.49,.37,.431,.405,0x9c8d81,true)
  f.box(x-.14,start-.56,.48,.22,.495,.315,0xa79c91,true)
  if(near)for(let h=start+.19;h<head;h+=1.21){
    f.box(x,h,.493,.039,.365,.363,0x75665c,true)
  }
  for(const drain of plan.drains)downspout(f,drain.u,top,elevation,'zinc',near)
  for(const unit of plan.condensers)condenser(f,unit.u,grade(unit.u)+unit.height,near)

  // The ladder is a facade fitting above the annex line. Its rails and
  // standoffs end on the same wall at both visible detail levels.
  const {u}=plan.ladder,low=grade(u)+2.96,high=top-.31
  for(const side of [-1,1]){
    const rail=u+side*.226
    f.box(rail,low,.048,high-low,.303,.05,0x524a43,true)
    for(let h=low+.36;h<high;h+=1.79)f.box(rail,h,.072,.052,.301,.318,0x675b4f,true)
  }
  for(let h=low+.13;h<high;h+=near?.304:.456){
    f.box(u,h,.452,.038,.300,.053,0x62574e,true)
  }
}
