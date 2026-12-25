import {isDrive,isRail,nearest,type Deck,type World} from './geography.ts'
import type {Airspace,Landing} from './flight.ts'

// Where a called helicopter comes to stand: a legal landing place near the
// player, in sight and within a plain walk if there is one.
export type Beside={x:number;z:number;yaw:number;at:Landing;away:number}
export type Caller={x:number;y:number;z:number;yaw:number;view?:number;roof?:Deck;free(x:number,z:number,driving?:boolean):boolean}
export type Someone={x:number;z:number}
// The blades reach 7.25 m from the mast.
const closest=10,farthest=60
// How many metres of walking each drawback is worth.
const behind=10,onRoad=25,onRails=45,cutOff=30,cramped=24

export function carriageway(w:World,x:number,z:number){
  let cost=0
  for(const {a,b,r} of w.near(x,z).edges){
    const rail=isRail(r)
    if(!rail&&!isDrive(r)||cost>=(rail?onRails:onRoad))continue
    const [u,v]=nearest(x,z,a,b)
    if(Math.hypot(u-x,v-z)<r.w/2+2.5)cost=rail?onRails:onRoad
  }
  return cost
}
// A straight walk from the player to the cabin door.
export function walk(w:World,p:Caller,x:number,z:number,away:number){
  let y=p.y
  for(let d=1;d<away-3.2;d+=.6){
    const u=p.x+(x-p.x)*d/away,v=p.z+(z-p.z)*d/away,next=p.roof?y:w.ground(u,v,y)
    if(Math.abs(next-y)>.7||!p.free(u,v,false))return false
    y=next
  }
  return true
}
export function besidePlayer(air:Airspace,p:Caller,others:readonly Someone[]=[]):Beside|undefined{
  const w=air.world,look=p.yaw+(p.view??0)
  let best:Beside|undefined,least=Infinity
  for(let k=0;;k++){
    const away=Math.sqrt(closest**2+k*3.2)
    if(away>farthest||away>=least)return best
    const a=k*2.39996,x=p.x+Math.sin(a)*away,z=p.z-Math.cos(a)*away
    let cost=away+behind*(1-Math.cos(a-look))/2
    if(cost>=least||others.some(o=>Math.hypot(o.x-x,o.z-z)<8))continue
    cost+=carriageway(w,x,z)
    if(cost>=least)continue
    // Broadside first: that is how a cabin door faces the one who walks up.
    for(const turn of [Math.PI/2,-Math.PI/2,0,Math.PI]){
      const yaw=a+turn,at=air.landing(x,z,yaw,p.roof?p.y+.4:Math.max(w.ground(x,z,p.y),w.height(x,z))+.4)
      if(!at||at.roof?.b!==p.roof?.b||Math.abs(at.y-p.y)>12)continue
      if(!walk(w,p,x,z,away))cost+=cutOff
      // Out from under the crowns when there is a lawn or a square nearby.
      if(!p.roof&&cost<least&&!air.clearing(x,z))cost+=cramped
      if(cost<least){least=cost;best={x,z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),at,away}}
      break
    }
  }
}
