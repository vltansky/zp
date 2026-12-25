import {hiss,rows,tone,televisionHours,type Vehicle,type Voice} from './soundScene.ts'
import {carHorns,busHorns} from './streetClips.ts'
import {shot} from './soundField.ts'
import type {Point} from './types.ts'

// A brief scatter of birds. Each pair of wing strokes moves up the street
// and dies away. Jitter the intervals separately so they never march together.
export function wings(x:number,z:number,random:()=>number,flock=2){
  const beats=[]
  const direction=random()<.5?-1:1
  for(let bird=0;bird<Math.min(4,flock);bird++){
    let delay=random()*.24
    for(let i=0;i<6;i++){
      const level=(.17+random()*.08)*(1-i/7)
      beats.push(hiss(delay,x+direction*i*.85,z+bird-i*.45,level,650+random()*400,260,.097,.8,.019),
        hiss(delay+.044,x+direction*i*.85,z+bird-i*.45,level*.54,3200,900,.062,.65))
      delay+=.115+random()*.04
    }
  }
  return rows(beats)
}

// Short fragments of a neighbour playing music. After a latch closes,
// the upper notes disappear and only the bass reaches the pavement.
function music([x,z]:Point,closed:boolean,random:()=>number){
  const root=110*2**(Math.floor(random()*6)/12),beat=.33+random()*.22
  const notes=[]
  for(let i=0;i<3;i++){
    const f=root*[1,1.5,random()<.5?1.25:4/3][i],delay=i*beat*2
    notes.push(tone(delay,x,z,closed?.005:.018,f,f,f,.04,beat*2,.22,.04))
    if(!closed)for(const ratio of [2,random()<.5?2.5:3]){
      const hz=f*ratio
      notes.push(tone(delay+beat*(ratio===2?.1:1),x,z,.012,hz,hz,hz,.04,beat*1.45,.12,.026))
    }
  }
  return rows(notes)
}

type Item={type:string;p:readonly [number,number]}
export function streetLife(random:()=>number){
  let close=new Set<Vehicle>(),quiet=0,scatter=0
  let windowAt:Point|undefined,until=0,closed=false,nextMusic=0
  function reset(){
    close.clear();windowAt=undefined;quiet=0
  }
  function tick(t:number,p:{x:number;z:number},items:readonly Item[],cars:readonly Vehicle[],hour:number,rain:boolean,
    voices:Voice[],event?:Float32Array){
    const near=new Set<Vehicle>()
    let noise=!!event&&[...carHorns,...busHorns].includes(event[shot.clip])&&
      Math.hypot(event[shot.x]-p.x,event[shot.z]-p.z)<20
    let takeoff:Float32Array|undefined,latch:Float32Array|undefined,phrase:Float32Array|undefined
    for(const car of cars){
      if(Math.hypot(car.x-p.x,car.z-p.z)>10||Math.abs(car.speed)<4)continue
      near.add(car)
      if(close.has(car))continue
      if(car.service||car.tram||Math.abs(car.speed)>14)noise=true
      if(rain||hour<5||hour>=20||t<scatter)continue
      const perch=items.find(({type,p:[x,z]})=>
        (type==='bench'||type==='tree'||type==='bus_stop')&&Math.hypot(x-car.x,z-car.z)<7)
      if(perch&&random()<.22){
        scatter=t+50+random()*120
        takeoff=wings(...perch.p,random)
      }
    }
    close=near
    if(takeoff||noise&&(!quiet||t>=quiet+6))quiet=t+1.8+random()*3
    // Only close a window the listener has actually been hearing. The
    // latch and the drop in treble belong to the same facade.
    const tv=televisionHours(hour,rain)&&voices.find(v=>v.layer==='television')
    if(tv){
      const {x=0,z=0}=tv.row
      if(!windowAt||windowAt[0]!==x||windowAt[1]!==z){
        windowAt=[x,z];closed=false;until=t+21+random()**2*100
        nextMusic=t+5+random()**2*38
      }else if(t>=until){
        closed=!closed;until=t+33+random()*145
        latch=rows([hiss(0,x,z,.13,620,160,.18,1.1),hiss(.1,x,z,.065,2600,1300,.065,1.6)])
      }
      if(t>=nextMusic&&until-t>4&&!takeoff&&!latch){
        phrase=music(windowAt,closed,random)
        nextMusic=t+10+random()**2*55
      }
      if(closed){tv.row.level=.009;tv.row.freq=350;tv.priority*=.35}
    }else windowAt=undefined
    return {quiet:t<quiet,takeoff,latch,phrase}
  }
  return {tick,reset}
}
