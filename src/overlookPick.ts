import {Vector3,type PerspectiveCamera} from 'three'
import type {World} from './geography.ts'
import type {City,Point} from './types.ts'

type Surface=Pick<World,'ground'>&{city:Pick<City,'bounds'>}

// Follow the visible camera ray to the first playable surface. Marching from
// above lets a raised bridge intercept the ray before the ground beneath it.
export function overlookPick(world:Surface,camera:PerspectiveCamera,u:number,v:number):Point|undefined{
  if(u<0||u>1||v<0||v>1)return
  const eye=camera.position
  const ray=new Vector3(u*2-1,1-v*2,1).unproject(camera).sub(eye)
  if(ray.y>=0)return
  const [left,top,right,bottom]=world.city.bounds
  const point=new Vector3()
  const above=(t:number)=>{
    point.copy(eye).addScaledVector(ray,t)
    return point.y>world.ground(point.x,point.z)
  }
  const steps=Math.ceil(ray.length()/2)
  for(let i=1;i<=steps;i++){
    let high=i/steps
    if(above(high))continue
    let low=(i-1)/steps
    for(let j=0;j<10;j++){
      const mid=(low+high)/2
      if(above(mid))low=mid
      else high=mid
    }
    const {x,z}=point.copy(eye).addScaledVector(ray,high)
    if(x>=left&&x<=right&&z>=top&&z<=bottom)return [x,z]
    return
  }
}
