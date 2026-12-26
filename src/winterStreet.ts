import * as T from 'three'
import {Breath,type Mouth} from './breath.ts'
import {footprints} from './footprints.ts'
import type {Person} from './footTraffic.ts'
import type {Player} from './motion.ts'
import type {Surface} from './vehiclePose.ts'

type Car={x:number;z:number;u:number;v:number}
const hear=15
// What frost adds around the player: prints underfoot, breath and exhaust.
export function winterStreet(ground:Surface){
  const group=new T.Group(),breath=new Breath(),prints=footprints(ground)
  group.name='Frost'
  group.add(prints.mesh,breath.group)
  const own:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'breath',pace:3},pipe:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'exhaust',pace:.16}
  const other:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'breath',pace:3.2}
  function* mouths(p:Player,moved:number,heading:number,seen:boolean,people:readonly Person[],cars:readonly Car[]):Generator<Mouth>{
    if(p.drive){
      const s=Math.sin(p.yaw),c=-Math.cos(p.yaw)
      pipe.x=p.x-s*1.95+c*.45;pipe.z=p.z-c*1.95-s*.45;pipe.y=p.y+.3;pipe.yaw=p.yaw
      yield pipe
    }else if(!p.trip&&!p.inClub&&!p.passage&&!p.swim&&!p.craft?.active){
      const yaw=seen?heading:p.yaw,ahead=seen?.16:.34
      own.x=p.x+Math.sin(yaw)*ahead;own.z=p.z-Math.cos(yaw)*ahead;own.y=p.y+(seen?1.6:1.52)
      own.yaw=yaw;own.pace=moved>.05?1.5:3
      yield own
    }
    for(const w of people){
      if(Math.abs(w.x-p.x)>hear||Math.abs(w.z-p.z)>hear)continue
      other.x=w.x+Math.sin(w.heading)*.17;other.z=w.z-Math.cos(w.heading)*.17;other.y=w.y+1.6*w.scale;other.yaw=w.heading
      other.key=w;other.warm='breath';other.pace=2.9
      yield other
    }
    for(const c of cars){
      if(Math.abs(c.x-p.x)>2*hear||Math.abs(c.z-p.z)>2*hear)continue
      other.x=c.x-c.u*2;other.z=c.z-c.v*2;other.y=ground(c.x,c.z,p.y)+.3;other.yaw=Math.atan2(c.u,-c.v)
      other.key=c;other.warm='exhaust';other.pace=.45
      yield other
    }
  }
  return {group,
    frame(p:Player,dt:number,moved:number,heading:number,light:number,seen:boolean,people:readonly Person[],cars:readonly Car[]){
      prints.update(p,moved,seen?heading:p.yaw,dt)
      breath.frame(dt,light,mouths(p,moved,heading,seen,people,cars))
    }}
}
