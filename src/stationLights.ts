import {ShapeUtils,Vector2} from 'three'
import type {World} from './geography.ts'
import type {XYZ} from './bridgePlan.ts'
import type {Point} from './types.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {eastPowerhouseId,spillwaySections,spillwayWay} from './dniproHesPlan.ts'
import {powerhousePlan,intakeEnd} from './powerhousePlan.ts'

type Light={kind:'mast'|'deck'|'gate'|'west'|'east'|'base',point:XYZ,reflection:number}

// Keep both rows on the actual curved deck. Only light visible from the
// tailrace contributes to the long streaks on the lower pool.
export function stationLights(w:World){
  const lights:Light[]=[]
  const run=w.damCrossings.get(spillwayWay)
  if(!run)return lights
  for(const span of w.damCrossings.values()){
    for(const s of span.masts())lights.push({kind:'mast',point:span.bulb(s),reflection:0})
  }
  const sections=spillwaySections(run)
  for(const [i,{s}] of sections.entries()){
    lights.push({kind:'deck',point:run.pos(s,-run.profile.half-.5,-.42),reflection:0})
    if(s<intakeEnd||!i)continue
    const mid=(s+sections[i-1].s)*.5
    lights.push({kind:'gate',point:run.pos(mid,-10,-6.8),reflection:1})
  }
  const tail=w.city.river?.levels[0]??14.5
  function hall(ring:Point[],west:boolean){
    const {bays,lower}=powerhousePlan(ring,tail,west)
    // A centroid falls outside the curved east hall. Winding keeps the
    // end bays facing the river even where the wall bends back.
    const sign=ShapeUtils.isClockWise(ring.map(([x,z])=>new Vector2(x,z)))?1:-1
    for(const [i,[x,z]] of ring.entries()){
      const [a,b]=ring[(i+1)%ring.length]
      const len=Math.hypot(a-x,b-z)
      if(len<=30)continue
      const nx=sign*(z-b)/len,nz=sign*(a-x)/len
      // The short western return faces the bank. The east hall follows
      // the bend all the way to its last glazed section.
      if(west?nz<.5:nx>-.45)continue
      const count=bays(len)
      for(let k=0;k<count;k++){
        const f=(k+.5)/count
        const at=(y:number,d:number):XYZ=>[x+(a-x)*f+nx*d,y,z+(b-z)*f+nz*d]
        lights.push({kind:west?'west':'east',point:at(lower+2,1.3),reflection:west?.72:1})
        lights.push({kind:'base',point:at(tail+4.5,4.8),reflection:.23})
      }
    }
  }
  hall(damFootprint.slice(44,50),true)
  const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
  if(east)hall(east.p,false)
  return lights
}
