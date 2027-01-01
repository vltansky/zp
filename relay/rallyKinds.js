import * as drift from '../src/rally/drift.ts'
import {passes} from '../src/rally/checkpoints.ts'
import {spots} from '../src/rally/checkpointSpots.ts'

// How each kind of rally counts. One object lives for one run.
// Poses arrive every 50 to 100 ms. A longer silence is not counted as sliding.
const longestStep=250

class DriftRun{
  cars=new Map()
  left(name){this.cars.delete(name)}
  // The points one new position earns.
  earn(p,now){
    const last=this.cars.get(p.name)
    // The measured speed has to agree with the reported one.
    const slides=drift.sliding(p.pose)&&p.speed>3
    this.cars.set(p.name,slides?now:undefined)
    return slides&&last!==undefined?drift.points(p.pose,Math.min(longestStep,now-last)/1000):0
  }
  // What members hear with every update, and what a new member needs at once.
  news(){return {}}
  known(){return {}}
}

class CheckpointRun{
  taken=new Set()
  fresh=[]
  last=new Map()
  left(name){this.last.delete(name)}
  earn(p){
    const to=p.pose,from=to.jump?undefined:this.last.get(p.name)
    // A car that passes through others takes nothing.
    if(to.ghost)return 0
    this.last.set(p.name,{x:to.x,y:to.y,z:to.z})
    // A jump across the map must not take what stands at its end.
    if(!from)return 0
    let count=0
    for(const [i,spot] of spots.entries()){
      if(!passes(from,to,spot)||this.taken.has(i))continue
      this.taken.add(i)
      this.fresh.push(i)
      count++
    }
    return count
  }
  news(){
    const taken=this.fresh
    this.fresh=[]
    return {taken}
  }
  known(){return {taken:[...this.taken]}}
}

export const runs={drift:DriftRun,checkpoints:CheckpointRun}
// Drift is called from the square, checkpoints from anywhere in the city.
export const mayStart={drift:p=>drift.drivesIn(p),checkpoints:p=>!!p}
