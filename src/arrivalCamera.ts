import type {PerspectiveCamera} from 'three'
import {canSkipArrival} from './startup.ts'

// Start above the actual car. Interpolate height logarithmically so the last
// few metres get enough time, and finish at the live, collision-tested boom.
export function descentWeight(seconds:number){
  const t=Math.min(1,Math.max(0,seconds/2.6))
  return Math.expm1(3*(1-t*t*(3-2*t)))/Math.expm1(3)
}

export function arrivalCamera(enabled:boolean,isOverlookActive=()=>false){
  let active=enabled&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  let elapsed=0
  const interrupt=()=>{if(canSkipArrival()&&!isOverlookActive())stop()}
  const stop=()=>{
    if(!active)return
    active=false
    window.removeEventListener('keydown',interrupt)
    window.removeEventListener('pointerdown',interrupt)
  }
  if(active){
    window.addEventListener('keydown',interrupt)
    window.addEventListener('pointerdown',interrupt)
  }
  return {stop,frame(camera:PerspectiveCamera,p:{x:number;y:number;z:number;speed:number},dt:number){
    if(!active)return
    if(Math.abs(p.speed)>.2)return stop()
    elapsed+=dt
    const w=descentWeight(elapsed)
    if(!w)return stop()
    const eye=camera.position
    // A point on the current optical axis gives a continuous handoff even
    // when the starter and the full city use different chase cameras.
    const aim=camera.getWorldDirection(eye.clone()).multiplyScalar(9).add(eye)
    const height=54/Math.max(1,camera.aspect/2)
    eye.x+=(p.x-eye.x)*w*.97
    eye.z+=(p.z-eye.z)*w*.97
    eye.y+=(p.y+height-eye.y)*w
    camera.lookAt(aim.x+(p.x-aim.x)*w,aim.y+(p.y-aim.y)*w,aim.z+(p.z-aim.z)*w)
  }}
}
