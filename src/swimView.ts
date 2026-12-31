import type * as T from 'three'
import {clamp} from './geography.ts'
import type {Player} from './motion.ts'

// Eases out of the walker's eyes to a camera behind the swimmer or dancer and back.
// It runs after followCamera and moves the lens it has just placed.
const boom=3.3,rate=1/.7
export function swimView(still=false){
  let away=0,dance=false
  return (camera:T.PerspectiveCamera,p:Player,dt:number,hidden:boolean)=>{
    if(p.dancing)dance=true
    else if(p.swim||!away)dance=false
    const out=!!p.swim?.floating||p.dancing||away>0&&!!p.vault&&!p.drive
    if(p.drive||p.trip||p.craft?.active){away=0;return hidden}
    away=still?Number(out):clamp(away+(out?dt:-dt*1.6)*rate,0,1)
    if(!away)return hidden
    const k=away*away*(3-2*away),pitch=p.pitch+(clamp(p.pitch*.8-.2,-1.15,.3)-p.pitch)*k
    const surface=p.swim?.surface??(dance?p.y:p.world.height(p.x,p.z))
    const fx=Math.sin(p.yaw)*Math.cos(pitch),fz=-Math.cos(p.yaw)*Math.cos(pitch),up=Math.sin(pitch)
    const {x,z}=camera.position,y=Math.max(camera.position.y,surface+.4)+.3*k
    // Stop short of a quay, a hull or a wall.
    let reach=0
    for(let d=.3;d<=boom*k;d+=.3){
      const a=x-fx*d,b=z-fz*d,c=Math.max(surface+.35,y-up*d)
      if(p.world.wall(a,b,.2,c)||c<p.world.ground(a,b,surface)+.2)break
      reach=d
    }
    if(reach>boom*k-.3)reach=boom*k
    camera.position.set(x-fx*reach,Math.max(surface+.35,y-up*reach),z-fz*reach)
    camera.rotation.x=pitch
    return reach<1.1
  }
}
