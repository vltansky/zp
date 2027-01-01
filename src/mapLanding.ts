import {arrivalSpot,clear} from './arrivalSpot.ts'
import {landingTolerance,mapApproach} from './districtTravel.ts'
import {Player} from './motion.ts'
import type {District} from './stream.ts'
import type {City,Place} from './types.ts'
type Solid=(x:number,z:number,r:number,y:number)=>boolean
type Ground={bounds:City['bounds'];district:District;solid:Solid;quality:()=>number;heading:(place:Place)=>number}
// Where a tap on the map or the view from above may put the player.
// Preview against resident geometry. Only a committed click streams new
// collision pages, then repeats the clearance check before moving the player.
export function mapLanding(player:Player,{bounds,district,solid,quality,heading}:Ground){
  const world=player.world
  const probe=new Player(world)
  probe.obstacle=(px,pz,r)=>solid(px,pz,r,probe.y)
  function landing(x:number,z:number,place?:Place,prepare=false){
    const [left,top,right,bottom]=bounds
    if(!(x>=left&&x<=right&&z>=top&&z<=bottom)||world.wet(x,z))return
    const driving=player.drive
    const yaw=place?heading(place):player.yaw
    // Large venues can be wider than the collision radius of a single
    // landing. Centre the streamed area on the nearest usable approach.
    const clearTarget=clear(world,x,z,driving,yaw)
    const first=!driving&&clearTarget?{x,z,yaw}:
      arrivalSpot(world,[x,z],driving,(px,pz,d,a)=>
        Math.hypot(px-x,pz-z)<=(clearTarget?landingTolerance:mapApproach)&&clear(world,px,pz,d,a))
    if(!first)return
    if(prepare&&!district.prepareLanding(first.x,first.z,first.yaw,quality()))return
    const free=(px:number,pz:number,drive:boolean,angle:number)=>{
      if(Math.hypot(px-first.x,pz-first.z)>landingTolerance||px<left||px>right||pz<top||pz>bottom)return false
      probe.y=world.ground(px,pz)
      return clear(world,px,pz,drive,angle)&&probe.free(px,pz,drive,angle)
    }
    return free(first.x,first.z,driving,first.yaw)?first:arrivalSpot(world,[x,z],driving,free)
  }
  return {landing,probe}
}
