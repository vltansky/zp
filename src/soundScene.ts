import {birdActive,birdDurations,birdHabitat,firstSparrow,sparrowCalls} from './localBirds.ts'
import {basinKind,poolJets} from './boulevard.ts'
import {key,size,type World} from './geography.ts'
import {colour,filter,mode,seat,shot,shotStride} from './soundField.ts'
import type {Motorist} from './traffic.ts'
import {estimatedFloors} from './residential.ts'
import type {Building,Point} from './types.ts'

type Listener={x:number;z:number;yaw:number}
type Source={type:string;p:readonly [number,number]}
type Channel={gain:number;pan:number}
// A tram is heard as transit: traction hum plus rail roar, lower than a bus.
export type Vehicle=Pick<Motorist,'x'|'z'|'speed'|'service'>&Partial<Pick<Motorist,'u'|'v'|'seed'>>&{tram?:boolean}
export type Row=Partial<Record<keyof typeof seat,number>>
// A continuous source competing for one of the worklet seats. Beds carry a
// large priority so a busy avenue never pushes out wind or rain.
export type Voice={key:unknown;layer:string;priority:number;row:Row}
export type Scene={hour:number;rain:boolean;open:number;traffic:number;height:number;inside:boolean;roof:boolean;gust:number}

// Limit each layer to its strongest nearby source. A queue of buses or
// a whole avenue of fountains must not sum to an uncontrolled level.
export function ambientMix(listener:Listener,items:readonly Source[],cars:readonly Vehicle[],hour:number,rain:boolean){
  const water={gain:0,pan:0},road={gain:0,pan:0},birds={gain:0,pan:0},leaves={gain:0,pan:0}
  const voices={gain:0,pan:0},dog={gain:0,pan:0},transit={gain:0,pan:0}
  const c=Math.cos(listener.yaw),s=Math.sin(listener.yaw)
  function hear(channel:Channel,x:number,z:number,radius:number,amount=1){
    const dx=x-listener.x,dz=z-listener.z,d=Math.hypot(dx,dz)
    const gain=(1-d/radius)*amount
    if(gain<=channel.gain)return
    channel.gain=gain
    channel.pan=.81*(dx*c+dz*s)/Math.max(2,d)
  }
  let atStop=false
  for(const {type,p:[x,z]} of items){
    if(type==='fountain')hear(water,x,z,29)
    if(type==='tree'){
      hear(leaves,x,z,16)
      if(birdActive(hour,rain))hear(birds,x,z,22)
    }
    if(!rain&&hour>=7&&hour<21){
      if(type==='bench'||type==='bus_stop')hear(voices,x,z,13)
      if(type==='yard')hear(dog,x,z,38)
    }
    if(type==='bus_stop'&&Math.hypot(x-listener.x,z-listener.z)<9)atStop=true
  }
  for(const car of cars){
    const moving=Math.min(1,Math.abs(car.speed)/11)
    hear(road,car.x,car.z,atStop?39:31,moving)
    if(car.service||car.tram)hear(transit,car.x,car.z,26,.48+.52*moving)
  }
  return {water,road,birds,leaves,voices,dog,transit}
}

// Field crickets call through warm nights and stop in rain.
const nightCalls=(hour:number,rain:boolean)=>!rain&&(hour>=21||hour<4.5)
// Dawn chorus is densest; the city quietens at midday and again at dusk.
export function birdInterval(hour:number){
  if(!birdActive(hour,false))return Infinity
  return hour<9?1.3:hour<17?3.4:2.2
}

// Keep the sound field independent of camera direction and page eviction.
// Only reindex the adjoining blocks when the player crosses a block edge.
export function soundSources(world:World,trees:readonly number[][]){
  // Water polygons can span multiple terrain pages. Index their outlets
  // once, independent of which side the listener approaches from.
  const outlets:Source[]=[]
  for(const area of world.city.areas){
    const kind=basinKind(area)
    if(!kind||kind==='hearts')continue
    const jets=poolJets(area)
    if(!jets.length)jets.push([(area.p[0][0]+area.p[2][0])/2,(area.p[0][1]+area.p[2][1])/2])
    for(const p of jets)outlets.push({type:'fountain',p})
  }
  let last=NaN,points:Source[]=[]
  return ({x,z}:Listener)=>{
    const i=Math.floor(x/size),j=Math.floor(z/size)
    if(last===key(i,j))return points
    last=key(i,j)
    points=outlets.filter(({p:[u,v]})=>Math.abs(u/size-i-.5)<1.5&&Math.abs(v/size-j-.5)<1.5)
    for(const [u,v] of trees)if(Math.abs(u/size-i-.5)<1.5&&Math.abs(v/size-j-.5)<1.5)
      points.push({type:'tree',p:[u,v]})
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const cell=world.cells.get(key(a,b))
      if(!cell)continue
      for(const item of cell.items)if(item.type==='fountain'||item.type==='tree'||item.type==='bench'||item.type==='bus_stop')points.push(item)
      for(const house of cell.buildings){
        if(house.type==='house'||house.type==='detached')points.push({type:'yard',p:house.p[0]})
        if(flats(house))for(const p of flatWindows(house.p))points.push({type:'flat',p})
      }
      for(const item of cell.details)if(item.kind==='bus_stop')points.push({type:item.kind,p:item.p[0]})
      for(const row of cell.treeRows??[])for(const [u,v] of row.stems)points.push({type:'tree',p:[u,v]})
    }
    return points
  }
}

// Tagged flats, and untagged blocks that the housing register reads as
// three or more storeys of flats (residential.ts).
export const flats=(b:Building)=>b.type==='apartments'||b.type==='residential'&&(b.levels??3)>=3||(estimatedFloors(b)??0)>=3

// Points along the long walls of a block of flats, one per 18 m, where a
// television or a radio can be heard through an open window.
export function flatWindows(ring:readonly (readonly [number,number])[]){
  const out:[number,number][]=[]
  for(let k=0;k<ring.length;k++){
    const [x0,z0]=ring[k],[x1,z1]=ring[(k+1)%ring.length],length=Math.hypot(x1-x0,z1-z0)
    if(length<12)continue
    for(let i=0,n=Math.round(length/18)||1;i<n;i++){
      const t=(i+.5)/n
      out.push([x0+(x1-x0)*t,z0+(z1-z0)*t])
    }
  }
  return out
}

// Evening television through open windows, mostly in the warm months the
// scene shows. Quiet in rain, when windows close, and after midnight.
export const televisionHours=(hour:number,rain:boolean)=>!rain&&hour>=18.5&&hour<23.5

// Weight per metre of carriageway for the distant traffic bed.
const carriage=new Map([['primary',3],['primary_link',2],['secondary',2.2],['secondary_link',1.6],['tertiary',1.4],
  ['tertiary_link',1],['unclassified',.5],['residential',.4],['living_street',.15],['tram',.8],['rail',.4]])
const BIN=32
// Normaliser for the road bed: the busiest one percent of road points
// reach 1. Recalibrate qa/citySound.spec.ts if the weights above change.
const busiest=4500
const binKey=(i:number,j:number)=>(i+32768)*65536+j+32768

// Openness (1 = no buildings within ~80 m) and distant road load (0..1),
// from whole-city bins, so neither depends on which pages are streamed in.
export function surroundings(world:World){
  const built=new Map<number,number>(),roads=new Map<number,number>()
  for(const b of world.city.buildings){
    let area=0,cx=0,cz=0
    for(let k=0;k<b.p.length;k++){
      const [x0,z0]=b.p[k],[x1,z1]=b.p[(k+1)%b.p.length]
      area+=x0*z1-x1*z0;cx+=x0;cz+=z0
    }
    const at=binKey(Math.floor(cx/b.p.length/BIN),Math.floor(cz/b.p.length/BIN))
    built.set(at,(built.get(at)??0)+Math.abs(area)/2)
  }
  for(const r of world.city.roads){
    const weight=carriage.get(r.type)
    if(!weight)continue
    for(let k=1;k<r.p.length;k++){
      const [x0,z0]=r.p[k-1],[x1,z1]=r.p[k],length=Math.hypot(x1-x0,z1-z0),n=Math.ceil(length/16)
      for(let s=0;s<n;s++){
        const t=(s+.5)/n,at=binKey(Math.floor((x0+(x1-x0)*t)/(BIN*2)),Math.floor((z0+(z1-z0)*t)/(BIN*2)))
        roads.set(at,(roads.get(at)??0)+weight*length/n)
      }
    }
  }
  const cache=new Map<number,{open:number;traffic:number}>()
  return (x:number,z:number)=>{
    const i=Math.floor(x/BIN),j=Math.floor(z/BIN),k=binKey(i,j)
    const hit=cache.get(k)
    if(hit)return hit
    let area=0
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)area+=built.get(binKey(i+a,j+b))??0
    let load=0
    const I=Math.floor(x/(BIN*2)),J=Math.floor(z/(BIN*2))
    for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
      const w=roads.get(binKey(I+a,J+b))
      if(w)load+=w/(1+((a*a+b*b)*(BIN*2)**2)/150**2)
    }
    const result={open:Math.max(0,Math.min(1,1-area/(25*BIN*BIN)/.25)),traffic:Math.min(1,load/busiest)}
    if(cache.size>4096)cache.clear()
    cache.set(k,result)
    return result
  }
}

// Stable per-position variation, so a cricket keeps its own pitch.
function hash(x:number,z:number){
  const h=Math.sin(x*12.9898+z*78.233)*43758.5453
  return h-Math.floor(h)
}

// Different final drives keep passing cars from singing in unison.
function passingTone(car:Vehicle){
  const speed=Math.abs(car.speed),ratio=.87+.26*hash(car.seed??0,1)
  return Math.max(29,speed*ratio*(speed<7?14:speed<14?8:5))
}

// All continuous sources around the listener, unsorted. The pool keeps the
// loudest ones; positions stay in world metres so turning is done by ears.
export function soundVoices(listener:Listener,items:readonly Source[],cars:readonly Vehicle[],scene:Scene):Voice[]{
  const out:Voice[]=[]
  const near=(x:number,z:number)=>Math.hypot(x-listener.x,z-listener.z)
  const audible=(level:number,d:number)=>level*Math.min(1,3/Math.max(d,.5))
  const placed=(key:unknown,layer:string,x:number,z:number,level:number,row:Row)=>
    out.push({key,layer,priority:audible(level,near(x,z)),row:{x,z,mode:mode.world,level,...row}})
  const trees:Source[]=[]
  for(const item of items){
    const [x,z]=item.p,d=near(x,z)
    if(item.type==='fountain'&&d<40)placed(item,'water',x,z,.3,
      {colour:colour.white,filter:filter.band,freq:1500,q:.6,noise:1,crackle:650})
    if((item.type==='tree'||item.type==='yard')&&d<30)trees.push(item)
  }
  if(televisionHours(scene.hour,scene.rain)){
    // Only the nearest window plays, so a long block never becomes a choir.
    // A low band with a syllable gate reads as speech muffled by a room.
    let best:Source|undefined,closest=19
    for(const item of items)if(item.type==='flat'){const d=near(...item.p);if(d<closest){closest=d;best=item}}
    if(best){
      const h=hash(...best.p)
      placed(best,'television',...best.p,.026,{colour:colour.pink,filter:filter.band,freq:560+260*h,q:1.1,noise:1,pulse:3.1+1.6*h})
    }
  }
  trees.sort((a,b)=>near(...a.p)-near(...b.p))
  for(const item of trees.slice(0,3)){
    const [x,z]=item.p
    if(item.type==='tree'&&near(x,z)<18)placed(item,'leaves',x,z,.095*(.35+scene.gust),
      {colour:colour.pink,filter:filter.band,freq:2300+900*scene.gust,q:.45,noise:1})
    if(nightCalls(scene.hour,scene.rain)){
      const h=hash(x,z)
      placed('cricket:'+x+','+z,'crickets',x,z,.035,{tone:4100+900*h,toneLevel:1,noise:0,pulse:1.4+2.2*h,trill:34+22*hash(z,x)})
    }
  }
  for(const car of cars){
    const d=near(car.x,car.z),moving=Math.min(1,Math.abs(car.speed)/11)
    if(d>75||(!car.service&&!car.tram&&moving<.04))continue
    const speed=Math.abs(car.speed),u=car.u??0,v=car.v??0
    const bus=!!car.service,tram=!!car.tram
    if(car.service?.trolleybus){
      // Traction motor whine and tyres; no diesel rumble.
      placed(car,'transit',car.x,car.z,.17+.1*moving,{
        vx:u*car.speed,vz:v*car.speed,colour:colour.pink,filter:filter.band,freq:300+40*speed,q:.6,
        noise:.5*moving,tone:44+speed*7,toneLevel:.36,harmonics:.8})
      continue
    }
    if(tram){
      placed(car,'transit',car.x,car.z,.21+.11*moving,{
        vx:u*car.speed,vz:v*car.speed,colour:colour.pink,filter:filter.band,freq:180+40*speed,q:.7,
        noise:.85*moving,tone:30+speed*3.4,toneLevel:.5,harmonics:1})
      continue
    }
    placed(car,bus?'transit':'tyres',car.x,car.z,bus?.18+.09*moving:.22*(.25+moving),{
      vx:u*car.speed,vz:v*car.speed,colour:colour.pink,filter:filter.band,freq:240+34*speed,q:.55,
      noise:bus?.7*moving:1,tone:bus?38+speed*2:passingTone(car),toneLevel:bus?.38:.085,harmonics:bus?1:1.3})
  }
  // Head-locked beds come in pairs at mirrored angles with independent noise,
  // which reads as a wide field rather than a point.
  const bed=(layer:string,angle:number,d:number,level:number,row:Row,m:number=mode.head)=>{
    for(const side of [-1,1])out.push({key:layer+side,layer,priority:10+level,row:{x:side*angle,z:d,mode:m,level,...row}})
  }
  const gust=scene.gust
  bed('wind',2,3,Math.min(.5,(.065+.16*scene.open+.2*scene.height)*(.3+.7*gust)*(scene.rain?1.3:1)),
    {colour:colour.brown,filter:filter.low,freq:260+520*gust,q:.9,noise:1})
  const night=scene.hour<5||scene.hour>=23?.45:1
  bed('rumble',.8,3,(.012+.11*scene.traffic)*night,{colour:colour.brown,filter:filter.band,freq:260,q:.65,noise:1})
  if(scene.rain){
    bed('rain',1.1,3,.11,{colour:colour.white,filter:filter.high,freq:2600,q:.7,noise:.45,crackle:900})
    if(scene.roof)out.push({key:'roof',layer:'roof',priority:20,
      row:{x:0,z:1.2,mode:mode.cabin,level:.2,colour:colour.white,filter:filter.band,freq:1100,q:.8,noise:.25,crackle:380}})
  }
  return out
}

// Assigns voices to a fixed seat pool. A seat keeps its source while that
// source stays among the loudest; a dropped one is posted silent once
// before the seat is reused, so the worklet can fade it without a click.
export function seatPool(count:number,stride:number){
  const rows=new Float32Array(count*stride)
  const keys:unknown[]=Array(count).fill(undefined),leaving=new Set<number>()
  let next=1
  return (voices:readonly Voice[])=>{
    const chosen=[...voices].sort((a,b)=>b.priority-a.priority).slice(0,count)
    const wanted=new Map(chosen.map(v=>[v.key,v]))
    for(const i of leaving){keys[i]=undefined;rows.fill(0,i*stride,(i+1)*stride)}
    leaving.clear()
    for(let i=0;i<count;i++){
      if(keys[i]===undefined)continue
      const v=wanted.get(keys[i])
      if(v){write(i,v.row);wanted.delete(keys[i])}
      else{rows[i*stride+seat.level]=0;leaving.add(i)}
    }
    for(const [key,v] of wanted){
      const i=keys.findIndex((k,i)=>k===undefined&&!leaving.has(i))
      if(i<0)break
      keys[i]=key
      rows.fill(0,i*stride,(i+1)*stride)
      rows[i*stride+seat.id]=next++
      write(i,v.row)
    }
    return rows
  }
  function write(i:number,row:Row){
    const o=i*stride
    for(const [name,value] of Object.entries(row))if(name!=='id')rows[o+seat[name as keyof typeof seat]]=value
  }
}

type Random=()=>number
type Shot=Partial<Record<keyof typeof shot,number>>
function rows(list:readonly Shot[]){
  const out=new Float32Array(list.length*shotStride)
  list.forEach((s,i)=>{for(const [name,value] of Object.entries(s))out[i*shotStride+shot[name as keyof typeof shot]]=value})
  return out
}
const tone=(delay:number,x:number,z:number,level:number,f0:number,f1:number,f2:number,bend:number,length:number,rich=0,attack=.012):Shot=>
  ({kind:1,delay,x,z,mode:mode.world,level,f0,f1,f2,bend,attack,length,q:rich,street:1})
const hiss=(delay:number,x:number,z:number,level:number,f0:number,f1:number,length:number,q:number,attack=.009):Shot=>
  ({kind:2,delay,x,z,mode:mode.world,level,f0,f1,f2:f1,bend:length,attack,length,q,street:1})

export function recordedBird([x,z]:readonly number[],clip:number,random:Random){
  const speed=.96+.08*random()
  return rows([{kind:3,x,z,mode:mode.world,level:clip<2?.57:clip<firstSparrow?.4:.58,street:1,clip,speed,length:birdDurations[clip]/speed}])
}

// Three common city calls: house sparrow chirps, great tit two-note
// phrases and a collared dove coo. Each call is a short burst of tones.
export function birdCall(x:number,z:number,random:Random){
  const pick=random(),list:Shot[]=[]
  if(pick<.5){
    const f=3100+1100*random()
    for(let i=0,n=2+Math.floor(random()*3);i<n;i++)
      list.push(tone(i*(.15+.05*random()),x,z,.09,f,f*1.28,f*.86,.035,.11,.12))
  }else if(pick<.85){
    const hi=4300+600*random(),lo=hi*.72
    for(let i=0,n=2+Math.floor(random()*2);i<n;i++){
      list.push(tone(i*.34,x,z,.07,hi,hi*1.04,hi,.03,.1))
      list.push(tone(i*.34+.14,x,z,.07,lo,lo*.97,lo*.94,.05,.14))
    }
  }else{
    for(const [t,f,l] of [[0,380,.3],[.38,450,.55],[1.05,360,.4]])
      list.push(tone(t,x,z,.05,f*.92,f,f*.88,.08,l,.2,.06))
  }
  return rows(list)
}

// One audio clock for all species. Choose the next phrase only when due,
// so a change of location or weather cannot leave queued replies behind.
export function birdSchedule(world:World,random:Random){
  const habitat=birdHabitat(world.city.areas),chirp=sparrowCalls(world)
  let due=0,flockDue=0,lastFlock=-1,lastFlockAt=-Infinity,replies=0
  let replyTo:Point|undefined
  function reset(){due=0;replyTo=undefined;replies=0}
  function tick(t:number,p:Listener,items:readonly Source[],hour:number,rain:boolean){
    if(!birdActive(hour,rain)){reset();return}
    if(!due){due=t+.7+random()**2*5;return}
    if(t<due)return
    const {x,z}=p
    const pace=birdInterval(hour)
    if(replyTo&&(t-due>1||Math.hypot(x-replyTo[0],z-replyTo[1])>70))replyTo=undefined
    const flock=!replyTo&&t>=flockDue?habitat(x,z,items,hour,rain,random):undefined
    const recent=flock&&flock.clip===lastFlock&&t-lastFlockAt<35
    if(recent)flockDue=t+4+random()*9
    if(flock&&!recent){
      lastFlock=flock.clip;lastFlockAt=t
      const call=recordedBird(flock.p,flock.clip,random)
      due=t+call[shot.length]+1+random()**2*7
      flockDue=due+7+random()**2*30
      return call
    }
    const bird=chirp(x,z,items,hour,rain,random,replyTo)
    if(!bird){
      due=t+(replyTo?2+random()*pace*3:1+random()*2)
      replyTo=undefined
      return
    }
    // An occasional tit or dove sings alone. Sparrows may answer from
    // another tree, with at most two responses in a single exchange.
    const solo=!replyTo&&Math.hypot(x-bird.p[0],z-bird.p[1])<22&&random()<.16
    const call=solo?birdCall(...bird.p,random):recordedBird(bird.p,bird.clip,random)
    let end=t
    for(let i=0;i<call.length;i+=shotStride)
      end=Math.max(end,t+call[i+shot.delay]+call[i+shot.length])
    if(!replyTo)replies=0
    if(!solo&&replies<2&&random()<(replies?.22:.39)){
      replies++
      replyTo=bird.p
      due=end+.18+random()**2*1.1
    }else{
      replyTo=undefined
      // Mostly short rests, with a long tail of quiet spells at midday.
      due=end+1.8+pace*(.5+random()**2*3+(random()<.2?3+random()*4:0))
    }
    return call
  }
  return {tick,reset}
}

// Short falling resonances suggest a bark or indistinct syllables.
// Leave gaps so a whole row of sources never becomes a continuous loop.
export function distantCall(x:number,z:number,dog:boolean,random:Random){
  const list:Shot[]=[]
  for(let i=0;i<(dog?2:6);i++){
    const start=i*(dog?.29:.16)+random()*.05,pitch=(dog?540:290)*(1+random()*.42)
    list.push(hiss(start,x,z,dog?.5:.2,pitch,pitch*.63,dog?.24:.31,7))
    list.push(hiss(start,x,z,dog?.2:.06,pitch*(dog?1.8:3.2),pitch*(dog?1.8:3.2)*.63,.19,4))
  }
  return rows(list)
}

// Car horns are two detuned reeds; a bus horn sits lower and lasts longer.
export function horn(car:Vehicle,random:Random){
  const bus=!!car.service,base=bus?300:400+40*random(),length=bus?.62:.22+.2*random()
  const list:Shot[]=[]
  for(let i=0,n=bus||random()<.6?1:2;i<n;i++)for(const ratio of [1,1.26])
    list.push(tone(i*(length+.08),car.x,car.z,.12,base*ratio,base*ratio,base*ratio*.99,.02,length,.85,.008))
  return rows(list)
}

// Air brakes of a bus settling at a stop.
export const brakeHiss=(car:Vehicle)=>rows([hiss(0,car.x,car.z,.22,6400,3800,.85,.5,.04)])

// Footfalls are head-locked just below the listener and bypass the street
// mute, so stairs and underpasses stay audible.
export function footfall(heel:number,frequency:number,gain:number,length:number,q:number,gravel:boolean,random:Random){
  const list:Shot[]=[
    {...hiss(0,0,1,heel,158,158*.63,.124,1),mode:mode.head,street:0},
    {...hiss(.022,0,1,gain,frequency*(.9+random()*.2),frequency*.6,length,q),mode:mode.head,street:0}
  ]
  if(gravel)list.push({...hiss(.053,0,1,.039,2460,1550,.17,1),mode:mode.head,street:0})
  return rows(list)
}
