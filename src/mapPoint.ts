import type {World} from './geography.ts'
import type {Point} from './types.ts'

/** The point itself, or the closest dry and open ground around it. On a map of the
 *  whole city most clicks land on a roof, and the player meant the place beside it. */
export function openGround(world:Pick<World,'wall'|'wet'|'city'>,[x,z]:Point,reach=45):Point|undefined{
  const [l,t,r,b]=world.city.bounds
  if(x<l||x>r||z<t||z>b)return
  const open=(x:number,z:number)=>!world.wall(x,z,.4)&&!world.wet(x,z)
  if(open(x,z))return [x,z]
  for(let d=2;d<=reach;d+=2){
    const steps=Math.ceil(d*1.6)
    for(let i=0;i<steps;i++){
      const a=i/steps*Math.PI*2,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d
      if(open(u,v))return [u,v]
    }
  }
}
