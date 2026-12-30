import type {Person} from './footTraffic.ts'
import {cornerDistance,heading,sample} from './footPaths.ts'
import type {Driver} from './trafficLook.ts'

export type Approach={vx:number;vz:number;speed:number;stop:number}

export function approach(p:Driver,speed:number|undefined,previous:number|undefined,dt:number):Approach|undefined{
  if(speed===undefined||speed<4||previous===undefined||p.belowStreet)return
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),forward=p.speed??0,side=p.side??0
  return {vx:(forward*s+side*c)/speed,vz:(side*s-forward*c)/speed,speed,
    stop:previous>speed?speed*speed*dt/(2*(previous-speed)):Infinity}
}

// A walker can step aside only on the current strip, not across a kerb.
// Measure from its centre so the walker holds the new line until the rear
// clears. Otherwise a successful first step immediately reverses itself.
function stepAside(w:Person,p:Driver,car:Approach,fx:number,fz:number,offset:number,room:number){
  const dx=w.x-p.x,dz=w.z-p.z
  if(dx*dx+dz*dz>256||room<.3||w.edge.fromDoor||p.y!==undefined&&Math.abs(p.y-w.y)>.9)return
  const {vx,vz,speed,stop}=car
  const parallel=vx*fx+vz*fz
  if(Math.abs(parallel)<.98)return
  // 2.4 m includes the nose and the pedestrian radius. Allow 0.85 s
  // for a diagonal step, using cruise so the step cannot cancel itself.
  const ahead=dx*vx+dz*vz,gap=ahead-2.4
  if(ahead< -3.25||ahead<0&&Math.abs(offset)<.01||gap>.85*(speed-parallel*w.cruise)||stop<gap)return
  const side=dx*vz-dz*vx,centre=side-offset*parallel
  if(Math.abs(centre)>1.45||Math.abs(centre)<.08||side*centre<0)return
  const target=Math.sign(centre*parallel)*Math.min(room,(1.75-Math.abs(centre))/Math.abs(parallel))
  return Math.abs(target)<Math.abs(offset)?offset:target
}

// Adapted from Yuka ObstacleAvoidanceBehavior (MIT, assets/sam-pedestrian-CREDITS.txt).
// Project expanded discs into the walker’s path frame. The route owns forward
// progress, so steering can spend only part of the stride moving sideways.
export function passing(w:Person,people:Person[],player:Driver,speed:number,dt:number,car?:Approach,berth=1.02){
  const e=w.edge
  if(e.access&&!e.zebra||e.crossing)return
  const [x,z]=sample(w),a=heading(w),fx=Math.sin(a),fz=Math.cos(a)
  const offset=(w.x-x)*fz-(w.z-z)*fx
  // On a crossing people only keep their distance from whoever is ahead.
  const room=e.zebra?0:Math.max(0,Math.min(1.05,e.r.w/2-(berth<1?.24:.31)))
  const pace=speed,range=1.9+speed*1.4
  let closest=range,target=0
  function avoid(o:{x:number;z:number},moving:boolean){
    const dx=o.x-x,dz=o.z-z
    const front=dx*fx+dz*fz,side=dx*fz-dz*fx
    const wide=berth-.06
    if(front<-.85||front>range||Math.abs(side)>wide)return
    const contact=front-Math.sqrt(wide**2-side**2)
    if(contact>=closest)return
    closest=contact
    // Facing walkers both keep right. A stationary obstacle needs the
    // entire gap on one side. Hold the offset until shoulders are clear.
    const gap=moving?.51:berth
    target=Math.max(-room,Math.min(room,moving?gap:side+(side>.02?-gap:gap)))
  }
  if(room||e.zebra){
    for(const o of people){
      if(Math.abs(o.x-x)>range+1||Math.abs(o.z-z)>range+1)continue
      if(o===w||o.ride?.phase==='aboard'||Math.abs(o.y-w.y)>1.85)continue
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
  const left=cornerDistance(w)
  // Queueing and person-to-person passing take priority. Use the same
  // diagonal gait and clearance checks as ordinary passing, never a warp.
  const escape=car&&left>3&&closest===range&&speed===pace?
    stepAside(w,player,car,fx,fz,offset,room):undefined
  const evading=escape!==undefined
  if(evading){
    target=escape
    if(Math.abs(target-offset)>.05)speed=Math.max(speed,2.45)
  }
  const distance=speed*dt
  const limit=Math.max(0,(left-distance)*.4)
  const lateral=distance*(evading?.6:.46)
  const change=Math.max(-lateral,Math.min(lateral,Math.max(-limit,Math.min(limit,target))-offset))
  const forward=Math.sqrt(Math.max(0,distance**2-change**2))
  return {forward,offset:offset+change,fx,fz,speed,evading,turn:Math.atan2(change,forward)}
}
