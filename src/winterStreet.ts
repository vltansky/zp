import * as T from 'three'
import {Breath,type Mouth} from './breath.ts'
import {footprints} from './footprints.ts'
import type {Person} from './footTraffic.ts'
import type {Player} from './motion.ts'
import {snowfall} from './wetness.ts'
import {playerFleet,tracks,type Surface} from './vehiclePose.ts'
import {streetFittings} from './streetFittings.ts'
import {key,size} from './grid.ts'

type Car={x:number;z:number;u:number;v:number}
const hear=15
// What frost adds around the player: prints underfoot, breath and exhaust.
export function winterStreet(ground:Surface){
  const group=new T.Group(),breath=new Breath(),prints=footprints(ground)
  group.name='Frost'
  group.add(prints.mesh,breath.group)
  const own:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'breath',pace:3},pipe:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'exhaust',pace:.16}
  const other:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'breath',pace:3.2}
  // The generator pauses at each car until Breath has decided whether to emit.
  let car:Car
  const exhaust:Mouth={...pipe,pace:.45,sampleY:()=>ground(car.x,car.z,exhaust.y)+.3}
  const dust:Mouth={x:0,y:0,z:0,yaw:0,key:{},warm:'spray',pace:.1}
  const drift:Mouth={...dust,key:{},warm:'drift',pace:.72},branch:Mouth={...dust,key:{},warm:'branch',pace:2.8}
  // Only a few castings vent warm air. Share the exact survey and lid
  // coordinates with ironwork, and leave most puff slots for exhaust.
  const vents:Mouth[]=[]
  let lastX=Infinity,lastZ=Infinity
  function steam(p:Player){
    if(Math.abs(p.x-lastX)+Math.abs(p.z-lastZ)<4)return
    lastX=p.x;lastZ=p.z
    vents.length=0
    for(let i=Math.floor((p.x-32)/size);i<=(p.x+32)/size;i++)for(let j=Math.floor((p.z-32)/size);j<=(p.z+32)/size;j++){
      const cell=p.world.cells.get(key(i,j))
      if(!cell)continue
      for(const lid of streetFittings(p.world,cell)){
        if(lid.kind!=='lid'||lid.seed%3||Math.hypot(lid.x-p.x,lid.z-p.z)>32)continue
        const y=p.world.height(lid.x,lid.z)+.06
        if(Math.abs(y-p.y)>6)continue
        vents.push({x:lid.x,y,z:lid.z,yaw:0,key:lid,warm:'steam',pace:.24})
        if(vents.length===2)return
      }
    }
  }
  let gust=0
  function* mouths(p:Player,moved:number,heading:number,seen:boolean,people:readonly Person[],cars:readonly Car[]):Generator<Mouth>{
    if(p.drive){
      const s=Math.sin(p.yaw),c=-Math.cos(p.yaw)
      pipe.x=p.x-s*1.95+c*.45;pipe.z=p.z-c*1.95-s*.45;pipe.y=p.y+.3;pipe.yaw=p.yaw
      yield pipe
      if(p.speed>3&&!p.belowStreet){
        const [,rear,track]=tracks[playerFleet[p.model]]
        dust.track=track
        dust.x=p.x-s*rear;dust.z=p.z-c*rear;dust.y=p.y+.12;dust.yaw=p.yaw
        dust.pace=Math.max(.075,.65/p.speed)
        yield dust
      }
    }else if(!p.trip&&!p.inClub&&!p.passage&&!p.swim&&!p.craft?.active){
      const yaw=seen?heading:p.yaw,ahead=seen?.16:.34
      own.x=p.x+Math.sin(yaw)*ahead;own.z=p.z-Math.cos(yaw)*ahead;own.y=p.y+(seen?1.6:1.52)
      own.yaw=yaw;own.pace=moved>.05?1.5:3
      yield own
    }
    const outside=!p.belowStreet&&!p.inClub&&!p.passage&&!p.swim&&!p.craft?.active
    if(outside){
      steam(p)
      for(const vent of vents)yield vent
    }
    if(snowfall.value>.2&&outside){
      // Sample terrain and nearby trees only once per gust.
      if(gust<=0){
        gust=1.35/snowfall.value
        drift.x=p.x+Math.random()*20-8;drift.z=p.z+Math.random()*20-11
        drift.y=ground(drift.x,drift.z,p.y)+.14
        // Don't blow a flat ribbon out over a drop or through a wall.
        const end=ground(drift.x-4.2,drift.z+2.5,p.y)
        if(Math.abs(end+.14-drift.y)>.25||p.world.wall(drift.x-2.1,drift.z+1.25,2.5)||p.world.wet(drift.x,drift.z))drift.y=-Infinity
        const tree=p.world.near(p.x,p.z).items.find(t=>t.type==='tree'&&Math.hypot(t.p[0]-p.x,t.p[1]-p.z)<13)
        branch.y=-Infinity
        if(tree){
          branch.x=tree.p[0]+.65;branch.z=tree.p[1]
          branch.y=ground(branch.x,branch.z,p.y)+3.2
        }
      }
      if(Number.isFinite(drift.y))yield drift
      if(Number.isFinite(branch.y))yield branch
    }
    for(const w of people){
      if(Math.abs(w.x-p.x)>hear||Math.abs(w.z-p.z)>hear)continue
      other.x=w.x+Math.sin(w.heading)*.17;other.z=w.z-Math.cos(w.heading)*.17;other.y=w.y+1.6*w.scale;other.yaw=w.heading
      other.key=w;other.warm='breath';other.pace=2.9
      yield other
    }
    for(const c of cars){
      if(Math.abs(c.x-p.x)>2*hear||Math.abs(c.z-p.z)>2*hear)continue
      car=c
      exhaust.x=c.x-c.u*2;exhaust.z=c.z-c.v*2;exhaust.y=p.y;exhaust.yaw=Math.atan2(c.u,-c.v)
      exhaust.key=c
      yield exhaust
    }
  }
  return {group,
    frame(p:Player,dt:number,moved:number,heading:number,light:number,seen:boolean,people:readonly Person[],cars:readonly Car[]){
      gust-=dt
      prints.update(p,moved,seen?heading:p.yaw,dt,people)
      breath.frame(dt,light,mouths(p,moved,heading,seen,people,cars))
    }}
}
