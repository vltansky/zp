import {travel} from './addressPanel.ts'
import {arrivalSpot} from './arrivalSpot.ts'
import type {World} from './geography.ts'
import type {Player} from './motion.ts'
import {telemetry} from './telemetry.ts'
import type {Place} from './types.ts'

// The evening post in Telegram links to #at/x/z, the map point of a change. It is often the middle
// of a building, so the player arrives beside it like after «Перейти» on the map, on foot and facing it.
export function placeLink(key:string,world:World):Place|undefined{
  const match=/^at\/(-?\d{1,5}(?:\.\d{1,2})?)\/(-?\d{1,5}(?:\.\d{1,2})?)$/.exec(key)
  if(!match)return
  const x=Number(match[1]),z=Number(match[2]),[left,top,right,bottom]=world.city.bounds
  if(x<left||x>right||z<top||z>bottom)return
  const spot=arrivalSpot(world,[x,z],false)
  return spot&&{id:'address',name:'',current:'',p:[spot.x,spot.z],target:[x,z],note:''}
}

// Parked cars and street furniture are known only after the block has loaded.
export function followPlaceLink(player:Player,spawn:(p:Place)=>void,link:Place){
  const spot=travel(player,spawn,{label:link.name,detail:link.current,target:link.target},false)
  telemetry?.used('place-link',spot?'arrived':'blocked')
}
