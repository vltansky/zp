import type {Motion} from './sampleMotion.ts'
import type {Rider} from './sharedRide.ts'

// A relay restart closes every socket at once, and most players are back within
// two seconds. The city keeps their last picture for this long instead of
// emptying, ms. Held players are a picture only: nothing counts, hits or
// boards them.
export const holdTime=3000
// Shortest wait for a returning player once this page is back itself, and how
// far apart those who never return disappear, ms.
const grace=2000,spread=800
export const heldUntil=(since:number,now:number,share:number)=>Math.max(since+holdTime,now+grace)+share*spread

type Place={x:number;y:number;z:number;yaw:number}
const ease=.5
// Rolls on from the last shown place and stops within half a second's way.
// `pace` is the share of the speed still left.
export function coast(from:Place,m:Motion,now:number,blocked:(x:number,z:number)=>boolean=()=>false){
  const {x,y,z,yaw}=from,{vx,vy,vz,spin}=m
  // Silence longer than a report means the player was already shown standing.
  const live=Math.max(0,Math.min(1,1-((now-m.at)/1000-Math.max(m.gap,.1))/.3))
  // Somebody already touching an obstacle may still roll out of it.
  const touching=blocked(x,z)
  let lead=0,stopped=!live
  const at=(lead:number)=>{
    const turn=spin*lead,s=Math.sin(turn/2)*lead,c=Math.cos(turn/2)*lead
    return {x:x+c*vx-s*vz,y:y+vy*lead,z:z+s*vx+c*vz,yaw:yaw+turn}
  }
  return (time:number)=>{
    const left=Math.exp(-Math.max(0,time-now)/1000/ease)
    if(!stopped){
      const next=ease*(1-left)*live,to=at(next)
      if(!touching&&blocked(to.x,to.z))stopped=true
      else lead=next
    }
    return {...at(lead),pace:stopped?0:left*live}
  }
}

// How far a car gets in an outage, m. Closer than this it drives to its place
// in view, farther it is simply there.
export const returnRange=60
// How far from the shown place a pose after `silence` seconds may be for its
// player to go there in view. Poses are checked by the relay, which marks real
// jumps, so the rest is ground somebody covered while the network was stuck.
export const comeRange=(silence:number,car:boolean)=>Math.min(returnRange,24+Math.max(0,silence)*(car?45:12))
// A player whose connection broke is usually back under the same name within a
// second or two. Until then the picture stays instead of blinking out, ms.
export const partTime=2500
// A returning player may be metres from the held picture. Close the distance
// at a bounded speed instead of one leap.
export const catchUp=(blend:number,gap:number,speed:number,dt:number)=>
  gap>0?Math.min(blend,(speed+4+gap*3)*dt/gap):blend

export type Waiting={name:string;pose:Rider;x:number;z:number;speed:number;since:number;
  // From a room that is gone: its guest numbers now belong to other people.
  old:boolean}
// Whose held picture the player who has just reported takes over.
export function heir<K>(waiting:Iterable<readonly [K,Waiting]>,name:string,p:Rider,now:number):K|undefined{
  let best:K|undefined,range=Infinity
  for(const [key,w] of waiting){
    if(!w.old){
      if(w.name===name)return key
      continue
    }
    const {pose}=w,far=Math.hypot(p.x-w.x,p.z-w.z)
    if((pose.nick??'')!==(p.nick??'')||far>=range)continue
    // Without a nick only the same vehicle, no farther than it could have got, will do.
    if(!p.nick&&(pose.model!==p.model||(pose.coat??0)!==(p.coat??0)||pose.hull?.kind!==p.hull?.kind||!pose.ride!==!p.ride||
      far>Math.min(returnRange,8+(w.speed+6)*(now-w.since)/1000)))continue
    best=key;range=far
  }
  return best
}
