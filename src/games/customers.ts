import type {World} from '../geography.ts'
import type {Person} from '../footTraffic.ts'
import {features,garb} from '../portrait.ts'
import {strides} from '../stride.ts'

// Customers of a staged stall. They are the same people who walk the street:
// the crowd draws them, a game only says who stands where.
export interface Look{woman?:boolean;age?:'young'|'adult'|'old';cap?:boolean;shirt?:number}

// The face, hair and build all follow one seed, so look for the first seed
// that fits instead of overriding parts of a person.
export function castSeed(start:number,{woman=false,age='adult',cap=false}:Look){
  for(let i=0;i<20000;i++){
    const seed=(start+i*7919)%1e6,f=features(seed),years=f.tile%4
    if((f.tile<4)!==woman||(f.cut==='cap')!==cap)continue
    if(age==='old'?years===3:age==='young'?years===0:years===1||years===2)return seed
  }
  return start
}

const pace=1.5,turnRate=7
// Staged people never consult the path network. The crowd only asks an edge
// whether it is a staircase.
const nowhere={} as Person['edge']
export function customer(world:World,seed:number,x:number,z:number,heading:number,shirt?:number):Person{
  return {edge:nowhere,at:0,sign:1,seed,x,z,y:world.ground(x,z),heading,speed:0,phase:0,rest:(seed%97)/97,
    metres:0,pause:0,scale:.94+(seed%89)/89*.1,blend:0,cruise:pace,stride:strides[1],jersey:shirt,waiting:0,
    // The stall trades in summer: nobody queues in a sweater.
    garb:Math.max(3,garb(seed))}
}
// Walks towards a spot, then turns to `facing` and settles into a waiting
// pose. Returns the distance left. `restless` 0..1 makes them look around.
export function walkTo(w:Person,world:World,x:number,z:number,facing:number,dt:number,restless=0){
  const dx=x-w.x,dz=z-w.z,left=Math.hypot(dx,dz),going=left>.02
  const speed=going?Math.min(pace,.25+left*2.6):0,step=Math.min(left,speed*dt)
  if(going){w.x+=dx/left*step;w.z+=dz/left*step;w.y=world.ground(w.x,w.z)}
  w.phase+=step/w.scale;w.speed=speed
  // The last half metre is a turn on the spot, not a walk with a twisted body.
  const aim=left>.45?Math.atan2(dx,dz):facing
  w.heading+=Math.atan2(Math.sin(aim-w.heading),Math.cos(aim-w.heading))*(1-Math.exp(-dt*turnRate))
  const settled=left<.06
  // The waiting pose replaces the walk slot, so let the walk fade out first.
  w.blend=Math.max(0,Math.min(1,w.blend+dt*(left>.3?5:-4)))
  if(settled&&!w.blend||w.waiting)w.waiting=settled?Math.min(.65,(w.waiting??0)+dt):Math.max(0,w.waiting!-dt*3)
  w.rest=(w.rest+dt/(5.7+w.seed%24*.112))%1
  w.lead=restless*.4*Math.sin(w.rest*Math.PI*6+w.seed)
  return left
}
