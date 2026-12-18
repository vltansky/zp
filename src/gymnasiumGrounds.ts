import {fenceRuns,gateLeaves,panel,fenceHeight} from './gymnasiumPlan.ts'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'

// Grey steel bar panels on square posts along the pavement (2014 and 2020
// photos). One shared box instance set: posts, rails and bars draw together.
const grey=0x8f9592,post=0x7d8381
export function gymnasiumFence(w:World,s:Site){
  const run=([a,b]:[Point,Point],leaf=false)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx)
    const n=Math.max(1,Math.ceil(len/panel)),step=len/n
    const point=(t:number):Point=>[a[0]+dx*t/len,a[1]+dz*t/len]
    for(let i=0;i<=n;i++){
      const [x,z]=point(i*step),y=w.height(x,z),gate=!leaf&&(i===0||i===n)
      s.put(x,y+(gate?1.03:.95),z,gate?.11:.07,gate?2.06:1.9,gate?.11:.07,post,undefined,undefined,yaw)
    }
    for(let i=0;i<n;i++){
      const [x,z]=point((i+.5)*step),y=w.height(x,z)+(leaf?.06:0)
      for(const h of [.12,1.46,fenceHeight])s.put(x,y+h,z,step-.07,.035,.035,grey,undefined,undefined,yaw)
      const bars=Math.round(step/.125)
      for(let k=1;k<bars;k++){
        const [bx,bz]=point(i*step+k*step/bars)
        s.put(bx,y+(fenceHeight+.12)/2,bz,.016,fenceHeight-.12,.016,grey,undefined,undefined,yaw)
      }
    }
  }
  for(const r of fenceRuns())run(r)
  for(const r of gateLeaves())run(r,true)
}
