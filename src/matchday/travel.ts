import {clear,facing} from '../arrivalSpot.ts'
import type {Player} from '../motion.ts'
import type {Place,Point} from '../types.ts'

// The ordinary map arrival chooses a nearby street. For the match, put the
// player on foot inside the stadium, facing the pitch or their own ball.
export function matchTravel(player:Player,jump:(p:Place)=>void,target:Point,label:string,face?:Point){
  const world=player.world
  let spot:Point|undefined
  for(let i=0;i<=40;i++){
    const r=i===0?0:.45*Math.sqrt(i),a=i*2.4
    const x=target[0]+r*Math.sin(a),z=target[1]+r*Math.cos(a)
    if(clear(world,x,z,false,0)){spot=[x,z];break}
  }
  if(!spot)return false
  const look=face??target
  jump({id:'address',name:label,current:'',note:'',p:spot,target:look})
  player.drive=false
  player.yaw=facing([player.x,player.z],look)
  player.view=0;player.rear=false
  player.pitch=player.y-world.ground(look[0],look[1])>3?-.22:-.12
  return true
}
