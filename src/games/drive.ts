import type {Pose} from './valet.ts'
import type {Stage} from './types.ts'

// Middle of the upper square of the Rainbow cascade.
export const rainbowSquare:[number,number]=[565,1545]
export const myruStart:[number,number]=[920,213.4]

// Put the player behind the wheel at a chosen pose. Without `exact` the car
// takes the nearest lane, as it does when the player gets in on foot.
export function seat(stage:Stage,{x,z,yaw}:Pose,exact:boolean){
  const {player:p,world}=stage
  stage.jump({id:'game',name:'',current:'',p:[x,z],target:[x+Math.sin(yaw)*10,z-Math.cos(yaw)*10],note:''})
  const drove=p.toggle('opening')
  if(exact&&p.free(x,z,true,yaw)){
    p.drive=true;p.x=x;p.z=z;p.yaw=yaw;p.y=world.ground(x,z,undefined,true);p.speed=0;p.pitch=-.035
    return true
  }
  // Something the survey does not know stands there. The nearest free lane
  // still starts the round, only a little further away.
  if(drove)return true
  p.drive=true
  if(p.recover())return true
  p.drive=false
  return false
}
// A jump from the map or an address search leaves the round behind.
export const teleported=(x:number,z:number,u:number,v:number)=>Math.hypot(u-x,v-z)>40
