import type {XYZ} from './bridgePlan.ts'
import type {DamCrossing} from './dniproHesPlan.ts'

// Estimated from the October 2016 trolleybus views. Heights follow the
// road grade so the girders, tracks and crane trucks share one datum.
export const trackRise=6.1,trackCentre=6,halfGauge=4.8

// The horizon overlaps the street model. Both must use the same rigid
// frame, even when opposite ends of a truck straddle a bend in the road.
export function gantryFrame(run:DamCrossing,s:number){
  const tCenter=run.profile.half+trackCentre,railHeight=run.top(s)+trackRise
  const [x,,z]=run.pos(s,tCenter,0)
  const p=run.pos(Math.max(0,s-1),0),q=run.pos(Math.min(run.length,s+1),0)
  const yaw=-Math.atan2(q[2]-p[2],q[0]-p[0])
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const at=(u:number,t:number,h:number):XYZ=>[x+cos*u+sin*t,railHeight+h,z-sin*u+cos*t]
  const half=5,white=0xe2e3df,shade=0xc3c7c8,trim=0x777f84,cab=0x6f7a84
  const levels=[.9,8.6,15.6,22.2,28,33]
  function lattice(bar:(a:XYZ,b:XYZ,size:number,tint?:number)=>void){
    const faces:readonly [[number,number],[number,number]][]=[
      [[-half,-halfGauge],[half,-halfGauge]],[[half,-halfGauge],[half,halfGauge]],
      [[half,halfGauge],[-half,halfGauge]],[[-half,halfGauge],[-half,-halfGauge]],
    ]
    for(const [a,b] of faces)for(let k=1;k<levels.length;k++){
      const low=levels[k-1],high=levels[k],mid:[number,number]=[(a[0]+b[0])/2,(a[1]+b[1])/2]
      bar(at(...a,high),at(...b,high),.42)
      // Alternating chevrons and crosses, as in the near view from the footway.
      if(k%2){
        bar(at(...a,low),at(...mid,high),.26,shade)
        bar(at(...b,low),at(...mid,high),.26,shade)
      }else{
        bar(at(...a,low),at(...b,high),.24,shade)
        bar(at(...b,low),at(...a,high),.24,shade)
      }
    }
  }
  return {at,yaw,half,white,shade,trim,cab,levels,lattice}
}
