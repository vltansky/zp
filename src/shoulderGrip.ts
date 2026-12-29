import {clamp,distSegSq,inArea,isDrive,isRail,type Edge,type World} from './geography.ts'
import {pavement,type Band} from './pavement.ts'
import {looseRoad} from './roadFinish.ts'
import {shoulderSpans} from './shoulderSpans.ts'
import {tracks,playerFleet} from './vehiclePose.ts'

export type ShoulderGrip={firm:number;front:number;rear:number;split:number}

// Use the same 40 cm margin as the centre check in Player. A road that
// covers every wheel should never tug the car toward its centreline.
export const roadHalfWidth=(e:Edge)=>e.r.w*.5+.4

// Follow the exported way, independent of which way the car faces.
function station(e:Edge,x:number,z:number){
  return e.start+((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/e.len
}
function offset(e:Edge,x:number,z:number){
  return ((z-e.a[1])*(e.b[0]-e.a[0])-(x-e.a[0])*(e.b[1]-e.a[1]))/e.len
}

// Same clearance as onPaving, without allocating a nearest point per band.
function touches(bands:Band[],x:number,z:number){
  for(const b of bands)if(distSegSq(x,z,b.a,b.b)<(b.width*.5+.32)**2)return true
  return false
}

function coverage(w:World,road:Edge,x:number,z:number){
  const cell=w.near(x,z)
  let best=0
  // A path or junction under even one tyre invalidates the verge estimate.
  // Keep ordinary handling there instead of pulling across the crossing.
  for(const e of cell.edges){
    if(e.r.bridge||isRail(e.r))continue
    const radius=isDrive(e.r)?roadHalfWidth(e):e.r.w*.5,d2=distSegSq(x,z,e.a,e.b)
    if(d2>=(radius+.12)**2||looseRoad(e.r))continue
    if(e.r.id!==road.r.id)return
    best=Math.max(best,(radius+.12-Math.sqrt(d2))/.24)
  }
  if(cell.pavedLots)for(const lot of cell.pavedLots)if(inArea(x,z,lot))return
  const plan=pavement(w,cell)
  if(touches(plan.margins,x,z)||touches(plan.walks,x,z))return
  return Math.min(best,1)
}

export function shoulderGrip(w:World,e:Edge|undefined,d:number,x:number,z:number,yaw:number,model:number,speed:number,paved:boolean):ShoulderGrip|undefined{
  if(speed<=4||!e||!e.len||e.r.bridge||Math.abs(d-roadHalfWidth(e))>1.8)return
  const spans=!e.r.sidewalk?shoulderSpans.get(e.r.id):undefined
  if((!spans&&e.r.sidewalk!=='no')||looseRoad(e.r))return
  const at=station(e,x,z),bank=Math.sign(offset(e,x,z))
  const span=spans?.find(([side,from,to])=>bank===side&&at>=from&&at<=to)
  if((spans&&!span)||at<0||at>e.total)return
  const road=e
  const [front,rear,half]=tracks[playerFleet[model]]
  const u=Math.sin(yaw),v=-Math.cos(yaw)
  function sample(axle:number,side:number){
    const i=x+axle*u-side*v,j=z+axle*v+side*u
    const firm=coverage(w,road,i,j)
    if(!span||firm===undefined||firm===1)return firm
    // The ground mask mixes kerb and verge inside 65 cm. Blend over the
    // next 10 cm and only use the measured strip, even on angled entries.
    const along=station(road,i,j),gap=offset(road,i,j)*span[0]-road.r.w*.5
    if(along<span[1]||along>span[2]||gap>1.85)return
    return Math.max(firm,clamp((.75-gap)/.1,0,1))
  }
  const fl=sample(front,-half),fr=sample(front,half),rl=sample(-rear,-half),rr=sample(-rear,half)
  if(fl===undefined||fr===undefined||rl===undefined||rr===undefined)return
  // Fade out before parking. Front tyres carry more braking load, so a
  // single front wheel changes heading more than the corresponding rear.
  const base=paved?1:0,amount=clamp((speed-4)/8,0,1)
  const nose=base+((fl+fr)*.5-base)*amount,tail=base+((rl+rr)*.5-base)*amount
  const firm=(nose+tail)*.5
  if(firm===base)return
  return {firm,front:nose,rear:tail,split:(.6*(fr-fl)+.4*(rr-rl))*amount}
}
