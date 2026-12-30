import {route} from './games/route.ts'
import {along} from './navigation.ts'
import type {Player} from './motion.ts'
import type {Point} from './types.ts'

// The nearest lane may lead the wrong way. Turn the car along the road to the
// goal, in the right-hand lane, if that lane is free.
export function headOff(p:Player,goal:Point){
  const path=route(p.world,[p.x,p.z],goal)
  if(!path)return
  // The first metres may be a turn, so look a little further down the road.
  for(const start of [0,8,16,24]){
    const a=along(path,start),b=along(path,start+8),yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
    for(const side of [2.2,1.2,3.4,0]){
      const x=a[0]+Math.cos(yaw)*side,z=a[1]+Math.sin(yaw)*side
      if(!p.free(x,z,true,yaw))continue
      p.x=x;p.z=z;p.yaw=yaw;p.y=p.world.ground(x,z)
      return
    }
  }
}
