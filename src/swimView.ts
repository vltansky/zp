import type * as T from 'three'
import {clamp} from './geography.ts'
import type {Player} from './motion.ts'

// Eases out of the walker's eyes to a camera behind the swimmer and back. A dancer
// is seen from the front quarter, or the body would hide the kicks.
// It runs after followCamera and moves the lens it has just placed.
const boom=3.3,rate=1/.7,swing=1/1.3,quarter=2.5
export function swimView(still=false){
  let away=0,dance=false,side=0
  // How far back from the eyes the lens may go: short of a quay, a hull or a wall.
  const room=(p:Player,x:number,y:number,z:number,yaw:number,pitch:number,surface:number,want:number)=>{
    const fx=Math.sin(yaw)*Math.cos(pitch),fz=-Math.cos(yaw)*Math.cos(pitch),up=Math.sin(pitch)
    let reach=0
    for(let d=.3;d<=want;d+=.3){
      const a=x-fx*d,b=z-fz*d,c=Math.max(surface+.35,y-up*d)
      if(p.world.wall(a,b,.2,c)||c<p.world.ground(a,b,surface)+.2)break
      reach=d
    }
    return reach>want-.3?want:reach
  }
  return (camera:T.PerspectiveCamera,p:Player,dt:number,hidden:boolean)=>{
    const starts=p.dancing&&!dance
    if(p.dancing)dance=true
    else if(p.swim||!away)dance=false
    const out=!!p.swim?.floating||p.dancing||away>0&&!!p.vault&&!p.drive
    if(p.drive||p.trip||p.craft?.active){away=0;return hidden}
    away=still?Number(out):clamp(away+(out?dt:-dt*1.6)*(dance?swing:rate),0,1)
    if(!away)return hidden
    const k=away*away*(3-2*away),pitch=p.pitch+(clamp(p.pitch*.8-(dance?.24:.2),-1.15,.3)-p.pitch)*k
    const surface=p.swim?.surface??(dance?p.y:p.world.height(p.x,p.z))
    const {x,z}=camera.position,y=Math.max(camera.position.y,surface+.4)+(dance?-.15:.3)*k
    // Whoever dances with the face to a wall is seen from where there is room.
    if(starts)side=[quarter,-quarter,1.5,-1.5].find(a=>room(p,x,y,z,p.yaw+a,-.2,surface,boom)>=boom*.8)??0
    const yaw=p.yaw+(dance?side*k:0),reach=room(p,x,y,z,yaw,pitch,surface,boom*k)
    camera.position.set(x-Math.sin(yaw)*Math.cos(pitch)*reach,Math.max(surface+.35,y-Math.sin(pitch)*reach),z+Math.cos(yaw)*Math.cos(pitch)*reach)
    camera.rotation.x=pitch
    if(dance)camera.rotation.y-=yaw-p.yaw
    return reach<1.1
  }
}
