import {distance,inside,type World} from './geography.ts'
import {guidePiers} from './lockPlan.ts'
import {Waterway} from './waterway.ts'
import {Airspace} from './flight.ts'
import type {Point} from './types.ts'

// Where the player finds a boat or the helicopter. Berths are read off the
// mapped piers. Parking places for the helicopter are invented: open ground
// near a well-known place, checked with clearing() in flight.ts.
export type Spot={id:number;x:number;z:number;yaw:number}

const beam=.85
// One runabout per stretch of bank, alongside a straight pier edge.
function *berths(w:World,water:Waterway,apart=330):Generator<void,(Spot&{deck:Point})[]>{
  const out:(Spot&{deck:Point})[]=[]
  for(const pier of w.city.shore?.piers??[]){
    yield
    if(guidePiers.has(pier.id))continue
    let best:(Spot&{deck:Point})|undefined,longest=0
    const n=pier.p.length
    for(let i=0;i<n;i++){
      const a=pier.p[i],b=pier.p[(i+1)%n],len=distance(a,b)
      if(len<3||len<=longest)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
      for(const side of [-1,1])for(const t of [.5,.3,.7]){
        const x=a[0]+u*len*t,z=a[1]+v*len*t,nx=-v*side,nz=u*side
        const deck:Point=[x-nx*.55,z-nz*.55]
        if(!inside(deck[0],deck[1],pier.p)||inside(x+nx*.3,z+nz*.3,pier.p))continue
        const cx=x+nx*(beam+.32),cz=z+nz*(beam+.32)
        if(![-1.5,0,1.45].every(k=>water.free(cx+u*k,cz+v*k,.95,1.6)))continue
        // Room to pull away from the pier as well.
        if(!water.free(cx+nx*4,cz+nz*4,2.4,1.6)||w.wall(...deck,.32))continue
        best={id:pier.id,x:cx,z:cz,yaw:Math.atan2(u,-v),deck};longest=len
        break
      }
    }
    if(best&&!out.some(o=>Math.hypot(o.x-best.x,o.z-best.z)<apart))out.push(best)
  }
  return out
}

// Anchors in game metres: the opening avenue, the square by the dam, the
// central beach, Khortytsia, the southern district and the station.
const wishes:Point[]=[[80,-472],[-1150,-1450],[-760,1560],[-2620,-790],[950,213],[3227,2024],[5746,6098]]
function *pads(w:World,air:Airspace):Generator<void,Spot[]>{
  const out:Spot[]=[]
  for(const [id,[x,z]] of wishes.entries())for(let k=0;k<1400;k++){
    if(k%8===0)yield
    const r=9*Math.sqrt(k),a=2.39996*k,px=x+r*Math.cos(a),pz=z+r*Math.sin(a)
    if(!air.clearing(px,pz)||!(w.near(px,pz).edges.length))continue
    out.push({id,x:px,z:pz,yaw:Math.atan2(x-px,pz-z)})
    break
  }
  return out
}

// Probing every pier takes about 0.1 s, so the game runs this in slices.
export type Spots={water:Waterway;air:Airspace;boats:Spot[];helis:Spot[]}
export function *findSpots(w:World,obstacle?:Airspace['obstacle'],water=new Waterway(w)):Generator<void,Spots>{
  yield
  const air=new Airspace(water,obstacle)
  return {water,air,boats:yield* berths(w,water),helis:yield* pads(w,air)}
}
