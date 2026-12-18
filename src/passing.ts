import type {Person} from './footTraffic.ts'
import {heading,sample} from './footPaths.ts'

// Adapted from Yuka ObstacleAvoidanceBehavior (MIT, assets/sam-pedestrian-CREDITS.txt).
// Project expanded discs into the walker’s path frame. The route owns forward
// progress, so steering can spend only part of the stride moving sideways.
export function passing(w:Person,people:Person[],player:{x:number;z:number;y?:number;drive:boolean;belowStreet?:boolean},speed:number,dt:number){
  const e=w.edge
  if(e.access||e.crossing)return
  const [x,z]=sample(w),a=heading(w),fx=Math.sin(a),fz=Math.cos(a)
  const offset=(w.x-x)*fz-(w.z-z)*fx
  const room=Math.max(0,Math.min(1.05,e.r.w/2-.31))
  const range=1.9+speed*1.4
  let closest=range,target=0
  function avoid(o:{x:number;z:number},moving:boolean){
    const dx=o.x-x,dz=o.z-z
    const front=dx*fx+dz*fz,side=dx*fz-dz*fx
    if(front<-.85||front>range||Math.abs(side)>.96)return
    const contact=front-Math.sqrt(.96**2-side**2)
    if(contact>=closest)return
    closest=contact
    // Facing walkers both keep right. A stationary obstacle needs the
    // entire gap on one side. Hold the offset until shoulders are clear.
    const gap=moving?.51:1.02
    target=Math.max(-room,Math.min(room,moving?gap:side+(side>.02?-gap:gap)))
  }
  if(room){
    for(const o of people){
      if(o===w||o.ride?.phase==='aboard'||Math.abs(o.y-w.y)>1.85)continue
      if(Math.abs(o.x-x)>range+1||Math.abs(o.z-z)>range+1)continue
      const facing=Math.cos(o.heading-a)
      if(facing>.65&&o.speed>.1){
        const gap=(o.x-w.x)*fx+(o.z-w.z)*fz
        if(gap>0&&gap<2&&Math.abs((o.x-w.x)*fz-(o.z-w.z)*fx)<.83)
          speed=Math.min(speed,o.speed+Math.max(0,gap-1.12))
      }else avoid(o,facing<-.65&&o.speed>.1)
    }
    if(!player.drive&&(player.y===undefined?!player.belowStreet:Math.abs(player.y-w.y)<1.85))avoid(player,false)
  }
  // Centre before a corner so changing the edge normal cannot teleport us.
  const left=w.sign===1?e.len-w.at:w.at
  const distance=speed*dt
  const limit=Math.max(0,(left-distance)*.4)
  const change=Math.max(-distance*.46,Math.min(distance*.46,Math.max(-limit,Math.min(limit,target))-offset))
  const forward=Math.sqrt(Math.max(0,distance**2-change**2))
  return {forward,offset:offset+change,fx,fz,speed,turn:Math.atan2(change,forward)}
}
