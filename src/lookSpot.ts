import {clear,facing,leads} from './arrivalSpot.ts'
import {inside,type World} from './geography.ts'
import type {Point} from './types.ts'

type Free=(x:number,z:number,drive:boolean,yaw:number)=>boolean

// Where to stand to see a whole building: back from its wall, with nothing between,
// on the side the player arrived from. Undefined when the yard is too tight for it.
export function lookSpot(world:World,target:Point,from:Point,free:Free){
  const house=world.near(...target).walls.find(b=>inside(target[0],target[1],b.p))
  const side=Math.atan2(from[0]-target[0],from[1]-target[1])
  let best:{x:number;z:number;yaw:number}|undefined,cost=Infinity
  for(let i=0;i<24;i++)for(const gap of [22,28,16]){
    const turn=(i%2?-1:1)*Math.ceil(i/2)*Math.PI/12,a=side+turn,s=Math.sin(a),c=Math.cos(a)
    // Out of the building first, then the gap.
    let wall=0
    if(house)while(wall<120&&inside(target[0]+s*wall,target[1]+c*wall,house.p))wall+=1
    const x=target[0]+s*(wall+gap),z=target[1]+c*(wall+gap),yaw=facing([x,z],target)
    if(!clear(world,x,z,false,yaw)||!free(x,z,false,yaw))continue
    // Trunks and kiosks spoil the view, another building hides it.
    let score=Math.abs(turn)*3+Math.abs(gap-22)*.1,hidden=false
    for(let d=1;d<gap-1;d+=.7){
      const px=x-s*d,pz=z-c*d
      if(world.near(px,pz).walls.some(b=>b!==house&&inside(px,pz,b.p))){hidden=true;break}
      if(!free(px,pz,false,yaw))score+=d<8?4:1
    }
    if(hidden||score>=cost||!leads((u,v)=>free(u,v,false,yaw),x,z))continue
    best={x,z,yaw};cost=score
  }
  return best
}
