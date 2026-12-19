import {pliatskyBays,pliatskySteps} from './avenueEvenPlan.ts'
import type {Point} from './types.ts'

export const arcadeId=112577435
export const shafts=[-5.4,-1.8,1.8,5.4]
export const porticoDepth=1.48
export function arcadeColumns(p:Point[]):Point[]{
  const [[x,z]]=p,[u,v]=p[9],width=Math.hypot(u-x,v-z)
  return shafts.map(offset=>[(x+u)/2+((u-x)*offset-(v-z)*porticoDepth)/width,
                             (z+v)/2+((v-z)*offset+(u-x)*porticoDepth)/width])
}

export const steps={landing:2.19,tread:.32,rise:.153,count:5,half:6.39}
const midX=(1436.09+1548.70)/2,midZ=(594.12+686.29)/2
const along=112.61/Math.hypot(112.61,92.17),south=92.17/Math.hypot(112.61,92.17)
export function arcadeGround(x:number,z:number,base:number,height:(x:number,z:number)=>number){
  if(Math.abs(x-midX)>38||Math.abs(z-midZ)>38)return base
  const u=(x-midX)*along+(z-midZ)*south,v=(z-midZ)*along-(x-midX)*south
  const door=(pliatskyBays.first+.5-pliatskyBays.total/2)*Math.hypot(112.61,92.17)/pliatskyBays.total
  const bakery=pliatskySteps
  const run=bakery.landing+(bakery.count-1)*bakery.tread
  if(v>=0&&v<run&&Math.abs(u-door)<bakery.half){
    // The player follows the nosings continuously; the geometry retains three treads.
    const mix=Math.max(0,v-bakery.landing)/(run-bakery.landing)
    return Math.max(base,base*mix+(height(midX+door*along,midZ+door*south)+bakery.count*bakery.rise)*(1-mix))
  }
  if(Math.abs(x-midX)>11||Math.abs(z-midZ)>11)return base
  const {landing,tread,rise,count,half}=steps
  if(v<0||Math.abs(u)>half||v>=landing+count*tread)return base
  // A continuous ramp between the nosings avoids five camera jumps.
  const t=Math.max(0,v-landing)/(count*tread)
  return Math.max(base,base*t+(height(midX,midZ)+count*rise)*(1-t))
}
