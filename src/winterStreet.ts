import * as T from 'three'
import {Breath,type Mouth} from './breath.ts'
import {snowTrail} from './snowTrail.ts'
import {footprints} from './footprints.ts'
import type {Person} from './footTraffic.ts'
import type {Player} from './motion.ts'
import {snowfall} from './wetness.ts'
import {playerFleet,tracks,type Surface} from './vehiclePose.ts'
import {streetFittings} from './streetFittings.ts'
import {key,size} from './grid.ts'

type Car={x:number;z:number;u:number;v:number}
const hear=15
// Presses the player's own way into the snow. The stroke ends a little behind,
// so the body still meets loose snow ahead and is slowed by it.
export function snowPlough(ground:Surface){
  const last=[NaN,NaN,NaN,NaN,NaN,NaN]
  let mode='',falling=0
  const pull=(k:number,x:number,z:number,half:number,hard:number,lip:number,step:number)=>{
    const d=Math.hypot(x-last[k],z-last[k+1])
    if(d<step)return
    if(d<3)snowTrail.stroke(last[k],last[k+1],x,z,half,hard,lip)
    last[k]=x;last[k+1]=z
  }
  /** Returns how deep the drift is that the player is breaking through. */
  return (p:Player)=>{
    const out=p.trip||p.seat||p.passage||p.inClub||p.swim||p.belowStreet||p.craft?.active||p.world.wet(p.x,p.z)
    const now=out?'':p.drive?'drive'+p.model:'walk'
    if(now!==mode){mode=now;last.fill(NaN);falling=0}
    if(out||Math.abs(p.y-ground(p.x,p.z,p.y))>.25&&p.drive)return 0
    const deep=p.drift?.(p.x,p.z)??0
    if(p.drive){
      const s=Math.sin(p.yaw),c=-Math.cos(p.yaw),[,rear,track]=tracks[playerFleet[p.model]]
      const x=p.x-s*rear,z=p.z-c*rear
      for(const k of [0,2]){
        const across=k?track:-track
        pull(k,x-c*across,z+s*across,.1,.95,.6,.12)
      }
      // Bumper and floor flatten a drift over the whole width of the car.
      if(deep>.15){
        const back=p.speed<0?-1.1:1.1
        pull(4,p.x-s*back,p.z-c*back,p.bulk?.radius??track+.14,.94,1,.2)
      }else last[4]=NaN
      return deep
    }
    // A jump lands in a round pit.
    if(p.vertical<-2)falling=p.vertical
    else if(falling&&Math.abs(p.vertical)<.01){
      snowTrail.stroke(p.x,p.z,p.x,p.z,.24,.95,.8)
      falling=0
    }
    if(deep>.18){
      const d=Math.hypot(p.x-last[4],p.z-last[5])
      // Legs drag a trench. It stays a step behind the walker.
      if(!(d<4)){last[4]=p.x;last[5]=p.z}
      else if(d>.42){
        const t=1-.3/d
        pull(4,last[4]+(p.x-last[4])*t,last[5]+(p.z-last[5])*t,.25,.88,.8,0)
      }
    }else last[4]=NaN
    return deep
  }
}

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
  const plough=snowPlough(ground),burst:Mouth={...dust,key:{},warm:'burst',pace:.045}
  let gust=0,deep=0,thrown=0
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
      // The bumper throws the drift up and forward, a cloud for every step of the way.
      if(Math.abs(p.speed)>2){
        const nose=p.speed<0?-1:1,x=p.x+s*1.9*nose,z=p.z+c*1.9*nose
        const pile=p.belowStreet?0:p.drift?.(x,z)??0
        thrown=pile>.15?thrown+moved:0
        if(thrown>.3){
          thrown=0
          burst.x=x;burst.z=z;burst.y=p.y+.2+.4*pile;burst.yaw=p.yaw
          burst.force=Math.min(1,Math.abs(p.speed)/14)*nose;burst.pace=0
          yield burst
        }
      }
    }else if(!p.trip&&!p.inClub&&!p.passage&&!p.swim&&!p.craft?.active){
      const yaw=seen?heading:p.yaw,ahead=seen?.16:.34
      own.x=p.x+Math.sin(yaw)*ahead;own.z=p.z-Math.cos(yaw)*ahead;own.y=p.y+(seen?1.6:1.52)
      own.yaw=yaw;own.pace=moved>.05?1.5:3
      yield own
      if(deep>.18&&moved>.008){
        burst.x=p.x+Math.sin(heading)*.3;burst.z=p.z-Math.cos(heading)*.3;burst.y=p.y+.2+.35*deep
        burst.yaw=heading;burst.force=0;burst.pace=.3
        yield burst
      }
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
      snowTrail.follow(p.x,p.z)
      deep=dt>0?plough(p):0
      snowTrail.settle(dt)
      prints.update(p,moved,seen?heading:p.yaw,dt,people)
      breath.frame(dt,light,mouths(p,moved,heading,seen,people,cars))
    }}
}
