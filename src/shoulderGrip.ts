import {clamp,distSegSq,inArea,isDrive,type Cell,type Edge,type World} from './geography.ts'
import {looseRoad} from './roadFinish.ts'
import {tracks,playerFleet} from './vehiclePose.ts'

export type ShoulderGrip={firm:number;front:number;rear:number;split:number}

// Use the same 40 cm margin as the centre check in Player. A road that
// covers every wheel should never tug the car toward its centreline.
export const roadHalfWidth=(e:Edge)=>e.r.w*.5+.4

function coverage(cell:Cell,x:number,z:number){
  let best=0
  // At a junction take the union of paved roads. Only the last tyre width
  // needs a continuous blend, including when rolling across an edge end.
  for(const e of cell.edges){
    if(e.r.bridge||!isDrive(e.r))continue
    const radius=roadHalfWidth(e),d2=distSegSq(x,z,e.a,e.b)
    if(d2>=(radius+.12)**2||looseRoad(e.r))continue
    if(d2<=(radius-.12)**2)return 1
    best=Math.max(best,(radius+.12-Math.sqrt(d2))/.24)
  }
  if(cell.pavedLots)for(const lot of cell.pavedLots)if(inArea(x,z,lot))return 1
  return best
}

export function shoulderGrip(w:World,e:Edge|undefined,d:number,x:number,z:number,yaw:number,model:number,speed:number,paved:boolean):ShoulderGrip|undefined{
  // A missing sidewalk tag usually means inferred pavement. Restrict the
  // verge estimate to roads explicitly without walks and exclude elevated decks.
  if(speed<=4||!e||e.r.sidewalk!=='no'||e.r.bridge||Math.abs(d-roadHalfWidth(e))>1.8||looseRoad(e.r))return
  const [front,rear,half]=tracks[playerFleet[model]]
  const u=Math.sin(yaw),v=-Math.cos(yaw)
  function sample(axle:number,side:number){
    const i=x+axle*u-side*v,j=z+axle*v+side*u
    return coverage(w.near(i,j),i,j)
  }
  const fl=sample(front,-half),fr=sample(front,half),rl=sample(-rear,-half),rr=sample(-rear,half)
  // Fade out before parking. Front tyres carry more braking load, so a
  // single front wheel changes heading more than the corresponding rear.
  const base=paved?1:0,amount=clamp((speed-4)/8,0,1)
  const nose=base+((fl+fr)*.5-base)*amount,tail=base+((rl+rr)*.5-base)*amount
  const firm=(nose+tail)*.5
  if(firm===base)return
  return {firm,front:nose,rear:tail,split:(.6*(fr-fl)+.4*(rr-rl))*amount}
}
