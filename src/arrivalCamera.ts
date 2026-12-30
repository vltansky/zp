import {arrivalFraming} from './arrivalFraming.ts'
import type {PerspectiveCamera} from 'three'
import {canSkipArrival} from './startup.ts'

// Start above the actual car. Interpolate height logarithmically so the last
// few metres get enough time, and finish at the live, collision-tested boom.
export function descentWeight(seconds:number){
  const t=Math.min(1,Math.max(0,seconds/2.6))
  return Math.expm1(3*(1-t*t*(3-2*t)))/Math.expm1(3)
}

export type ArrivalEnd='complete'|'skip'|'stop'

export function arrivalCamera(
  enabled:boolean,
  isOverlookActive=()=>false,
  tilt=arrivalFraming.cityTilt,
  onEnd?:(reason:ArrivalEnd)=>void
){
  let active=enabled&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  let elapsed=0
  const finish=(reason:ArrivalEnd)=>{
    if(!active)return
    active=false
    window.removeEventListener('keydown',interrupt)
    window.removeEventListener('pointerdown',interrupt)
    onEnd?.(reason)
  }
  const interrupt=()=>{if(canSkipArrival()&&!isOverlookActive())finish('skip')}
  const stop=()=>finish('stop')
  if(active){
    window.addEventListener('keydown',interrupt)
    window.addEventListener('pointerdown',interrupt)
  }
  return {get active(){return active},stop,frame(camera:PerspectiveCamera,p:{x:number;y:number;z:number;speed:number},dt:number){
    if(!active)return
    if(Math.abs(p.speed)>.2)return finish('stop')
    elapsed+=dt
    const w=descentWeight(elapsed)
    if(!w)return finish('complete')
    const eye=camera.position
    // A point on the current optical axis gives a continuous handoff even
    // when the starter and the full city use different chase cameras.
    const aim=camera.getWorldDirection(eye.clone()).multiplyScalar(9).add(eye)
    // Match the height and cover crop of the last poster frame. On phones
    // the wider vertical field of view needs less height for the same block.
    const crop=Math.max(1,camera.aspect/(camera.aspect<=1 ? .75 : 2))
    const {height:altitude,lens,zoom}=arrivalFraming
    const height=altitude/(zoom*lens*crop*Math.tan(camera.fov*Math.PI/360))
    const offset=height*Math.tan(tilt)/Math.max(.001,Math.hypot(eye.x-aim.x,eye.z-aim.z))
    eye.x+=(p.x+(eye.x-aim.x)*offset-eye.x)*w
    eye.z+=(p.z+(eye.z-aim.z)*offset-eye.z)*w
    eye.y+=(p.y+height-eye.y)*w
    camera.lookAt(aim.x+(p.x-aim.x)*w,aim.y+(p.y-aim.y)*w,aim.z+(p.z-aim.z)*w)
  }}
}
