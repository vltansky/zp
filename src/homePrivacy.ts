// The game owns one multiplayer session for this page. Arrival can precede its
// deferred creation or interrupt a live connection. Never persist this hold.
export let privateArrival:{x:number;z:number}|undefined
let disconnect:(()=>void)|undefined

export function beginHomePrivacy(x:number,z:number){
  privateArrival={x,z}
  disconnect?.()
}

export function onHomeArrival(stop:()=>void){
  disconnect=stop
  if(privateArrival)stop()
}

type Position={x:number;z:number}
export function leftHome(player:Position,presence?:Position){
  const home=privateArrival
  if(!home)return false
  // Spectating or flying can publish a different point than the camera.
  const outside=(p:Position)=>Math.hypot(p.x-home.x,p.z-home.z)>100
  if(!outside(player)||presence&&!outside(presence))return false
  privateArrival=undefined
  return true
}
