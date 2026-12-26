import type {Elevation} from '../../types.ts'
import type {Site} from '../../landmarks.ts'
import {riser,tread} from '../../stairDimensions.ts'
import {basin,flights,rossiyaId,terrace} from '../../rossiyaPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'labour-park',
  approaches:[[rossiyaId,({p},push)=>{
    const length=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])
    for(const stair of flights(length,tread,riser)){
      const {width,landing,count}=stair
      push(stair.edge,stair,[
        [-count*tread/2,width,2*landing+count*tread,.14],
        ...(stair.rise===terrace?[[landing,width/2,.14,width] as const]:[])
      ])
    }
    push(1,undefined,[[basin.offset,basin.out,basin.width,basin.depth]])
    return true
  }]]
}

// The 2016 camera looks down OSM 1158144379 from the hill towards the
// restaurant. The paving follows the grade, independent of the older arch.
const x=553.53,z=341.51,len=Math.hypot(18.74,1.02)
const u=-18.74/len,v=1.02/len,first=1.6,run=.6,count=13,half=1.18
function top(height:Elevation,i:number){
  const t=first+i*run,a=x+u*t,b=z+v*t
  // Clear both shoulders of the triangulated hill with a level tread.
  return Math.max(height(a,b),height(a-v*half,b+u*half),height(a+v*half,b-u*half))+.042
}

export function hillFloor(x0:number,z0:number,y:number,height:Elevation){
  const dx=x0-x,dz=z0-z,t=dx*u+dz*v
  // Snap sub-micron roundoff so the same boundary spans the whole step.
  if(t<first||t+1e-7>=first+run*count||Math.abs(dz*u-dx*v)>half)return y
  return Math.max(y,top(height,Math.floor((t-first+1e-7)/run)))
}

export function hillPaving(s:Site,height:Elevation){
  for(let i=0;i<count;i++){
    const t=first+(i+.5)*run
    s.at(x+u*t,top(height,i),z+v*t,Math.atan2(-v,u))
    s.put(0,-.191,0,run,.31,2*half,0x918982)
    for(const side of [-1,1])s.put(0,-.027,side*(half-.065),run,.054,.13,0xb4a89a)
    for(let j=-3;j<=3;j++)
      s.put(-.05,-.023,j*.30,run-.105,.046,.294,[0x9c7564,0xa47c6d,0x966e62][(i+j+3)%3])
    s.put((run-.1)/2,-.037,0,.10,.074,2*half-.26,0xb5a08e)
  }
}
