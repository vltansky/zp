import {scuff} from './stepSound.ts'
import {acousticBin,acousticFootprints} from './districtBuildings.ts'
import type {Strike} from './storm.ts'
import {birdActive,birdDurations,birdHabitat,firstSparrow,sparrowCalls} from './localBirds.ts'
import {durations,vehicleClips} from './streetClips.ts'
import {basinKind,poolJets} from './boulevard.ts'
import {key,size,type World} from './geography.ts'
import {colour,filter,mode,seat,shot,shotStride} from './soundField.ts'
import type {Motorist} from './traffic.ts'
import {estimatedFloors} from './residential.ts'
import type {Building,Point} from './types.ts'

type Listener={x:number;z:number;yaw:number;speed?:number}
type Source={type:string;p:readonly [number,number]}
type Channel={gain:number;pan:number;p?:Point}
// A tram is heard as transit: traction hum plus rail roar, lower than a bus.
export type Vehicle=Pick<Motorist,'x'|'z'|'speed'|'service'>&Partial<Pick<Motorist,'u'|'v'|'seed'|'braking'|'bumped'|'waiting'|'courtesy'|'dash'|'stalled'|'startled'>>&{tram?:boolean}
export type Row=Partial<Record<keyof typeof seat,number>>
// A continuous source competing for one of the worklet seats. Beds carry a
// large priority so a busy avenue never pushes out wind or rain.
export type Voice={key:unknown;layer:string;priority:number;row:Row}
export type Scene={drivingRush?:boolean;hour:number;rain:boolean;rainfall?:number;open:number;traffic:number;height:number;inside:boolean;roof:boolean;gust:number;wet?:number;covered?:boolean;canopy?:boolean;time?:number}

// Limit each layer to its strongest nearby source. A queue of buses or
// a whole avenue of fountains must not sum to an uncontrolled level.
export function ambientMix(listener:Listener,items:readonly Source[],cars:readonly Vehicle[],hour:number,rain:boolean){
  const water={gain:0,pan:0},road={gain:0,pan:0},birds={gain:0,pan:0},leaves={gain:0,pan:0}
  const voices:Channel={gain:0,pan:0},dog:Channel={gain:0,pan:0},transit={gain:0,pan:0}
  const c=Math.cos(listener.yaw),s=Math.sin(listener.yaw)
  function hear(channel:Channel,x:number,z:number,radius:number,amount=1){
    const dx=x-listener.x,dz=z-listener.z,d=Math.hypot(dx,dz)
    const gain=(1-d/radius)*amount
    if(gain<=channel.gain)return
    if(channel===dog||channel===voices)channel.p=[x,z]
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
const BIN=acousticBin
// Normaliser for the road bed: the busiest one percent of road points
// reach 1. Recalibrate qa/citySound.spec.ts if the weights above change.
const busiest=4500
const binKey=(i:number,j:number)=>(i+32768)*65536+j+32768

// Openness (1 = no buildings within ~80 m) and distant road load (0..1),
// lazily indexed per 128 m cell so audio startup never stalls on 48k buildings.
export function surroundings(world:World){
  const built=new Map<number,number>(),roads=new Map<number,number>()
  const indexed=new Set<number>()
  const seenBuildings=new WeakSet<Building>(),seenRoads=new WeakSet<object>()
  const indexAround=(x:number,z:number)=>{
    const ci=Math.floor(x/size),cj=Math.floor(z/size)
    // Built bins cover ±64 m (1 cell); road bins cover ±320 m (3 cells).
    for(let a=ci-3;a<=ci+3;a++)for(let b=cj-3;b<=cj+3;b++){
      const ck=key(a,b)
      if(indexed.has(ck))continue
      indexed.add(ck)
      const cell=world.cells.get(ck)
      if(!cell)continue
      for(const house of cell.buildings){
        if(seenBuildings.has(house))continue
        seenBuildings.add(house)
        const saved=acousticFootprints.get(house)
        if(saved){
          const bk=binKey(saved[0],saved[1])
          built.set(bk,(built.get(bk)??0)+saved[2])
          continue
        }
        let area=0,cx=0,cz=0
        for(let k=0;k<house.p.length;k++){
          const [x0,z0]=house.p[k],[x1,z1]=house.p[(k+1)%house.p.length]
          area+=x0*z1-x1*z0;cx+=x0;cz+=z0
        }
        const at=binKey(Math.floor(cx/house.p.length/BIN),Math.floor(cz/house.p.length/BIN))
        built.set(at,(built.get(at)??0)+Math.abs(area)/2)
      }
      for(const r of cell.roads){
        if(seenRoads.has(r))continue
        seenRoads.add(r)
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
    }
  }
  const cache=new Map<number,{open:number;traffic:number}>()
  return (x:number,z:number)=>{
    const i=Math.floor(x/BIN),j=Math.floor(z/BIN),k=binKey(i,j)
    const hit=cache.get(k)
    if(hit)return hit
    indexAround(x,z)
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

// All continuous sources around the listener, unsorted. The pool keeps the
// loudest ones; positions stay in world metres so turning is done by ears.
export function soundVoices(listener:Listener,items:readonly Source[],cars:readonly Vehicle[],scene:Scene):Voice[]{
  const out:Voice[]=[]
  const near=(x:number,z:number)=>Math.hypot(x-listener.x,z-listener.z)
  const audible=(level:number,d:number)=>level*Math.min(1,3/Math.max(d,.5))
  const placed=(key:unknown,layer:string,x:number,z:number,level:number,row:Row)=>{
    const priority=audible(level,near(x,z))
    out.push({key,layer,priority,row:{x,z,mode:mode.world,level,...row}})
    return priority
  }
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
    const wave=scene.time===undefined?1:.85+.15*Math.sin(scene.time*2.2-x*.33-z*.14)
    if(item.type==='tree'&&near(x,z)<18)placed(item,'leaves',x,z,.095*(.35+scene.gust)*wave,
      {colour:colour.pink,filter:filter.band,freq:2300+900*scene.gust,q:.45,noise:1})
    if(nightCalls(scene.hour,scene.rain)){
      const h=hash(x,z)
      placed('cricket:'+x+','+z,'crickets',x,z,.035,{tone:4100+900*h,toneLevel:1,noise:0,pulse:1.4+2.2*h,trill:34+22*hash(z,x)})
    }
  }
  const firstVehicle=out.length
  let strongest=0,power=0
  for(const car of cars){
    const d=near(car.x,car.z),speed=Math.abs(car.speed),moving=Math.min(1,speed/11)
    const trolley=car.service?.trolleybus||car.service?.trolley
    const diesel=car.service&&!trolley,tram=car.tram
    if(d>=75||(!diesel&&speed<.35))continue
    const seed=car.seed??0,variant=Math.floor(hash(seed,2)*vehicleClips.car.length)
    const clip=tram?vehicleClips.tram:trolley?vehicleClips.trolley:diesel?vehicleClips.bus:vehicleClips.car[variant]
    // Rolling sound dies with wheel speed. A stopped diesel still idles.
    const roll=Math.min(1,speed/4),fade=Math.min(1,(75-d)/20)
    const level=tram?.41*roll:diesel?.14+.22*moving:trolley?.34*roll:.16*roll+.14*moving
    const playback=(.94+.12*hash(seed,1))*(tram||trolley?
      .52+.051*Math.min(speed,17):.75+.024*Math.min(speed,21))
    // Add passing air to the existing spatial voice, strongest alongside
    // oncoming traffic. Matching its speed produces no extra rush.
    const vx=(car.u??0)*car.speed,vz=(car.v??0)*car.speed
    const pace=listener.speed??0
    const relative=Math.hypot(vx-pace*Math.sin(listener.yaw),vz+pace*Math.cos(listener.yaw))
    const rush=Math.max(0,1-d/14)*Math.min(1,Math.max(0,(relative-10)/25))
    const heard=placed(car,car.service||tram?'transit':'tyres',car.x,car.z,level*fade,{
      vx,vz,clip,playback,
      motor:car.braking&&!tram?.7:1,colour:colour.pink,filter:filter.band,freq:480+55*speed,q:.55,
      noise:tram?0:(scene.drivingRush?.55:.29)*rush+(.32+.38*(scene.wet??Number(scene.rain)))*moving})
    strongest=Math.max(strongest,heard)
    power+=heard*heard
  }
  // Use distance-adjusted levels before seat selection. A smooth difference
  // avoids swapping the lead abruptly when two passing cars cross.
  // Leave headroom for a lone tram (.41) while bounding a whole queue.
  const crowd=Math.max(1,Math.sqrt(power)/.45)
  for(let i=firstVehicle;i<out.length;i++){
    const v=out[i],scale=1/(crowd+3*(strongest-v.priority))
    v.row.level!*=scale
    v.priority*=scale
  }
  // Head-locked beds come in pairs at mirrored angles with independent noise,
  // which reads as a wide field rather than a point.
  const bed=(layer:string,angle:number,d:number,level:number,row:Row,m:number=mode.head)=>{
    for(const side of [-1,1])out.push({key:layer+side,layer,priority:10+level,row:{x:side*angle,z:d,mode:m,level,...row}})
  }
  // The forecast switches instantly, but the visible shower builds and fades over seconds.
  const rain=scene.rainfall??Number(scene.rain),intensity=Math.sqrt(rain)
  const gust=scene.gust
  bed('wind',2,3,Math.min(.5,(.065+.16*scene.open+.2*scene.height)*(.12+.88*gust**1.5)*(1+.3*intensity)),
    {colour:colour.brown,filter:filter.low,freq:260+520*gust,q:.9,noise:1})
  const night=scene.hour<5||scene.hour>=23?.45:1
  // Distant traffic fills gaps between individual vehicles. Roadless
  // areas have no traffic floor and a close pass masks the distant bed.
  const rumble=.12*scene.traffic**1.4*night/(1+2*strongest)
  if(rumble>0)bed('rumble',.8,3,rumble,{colour:colour.brown,filter:filter.band,freq:260,q:.65,noise:1})
  if(rain>0){
    const leaves=trees.find(item=>item.type==='tree'&&near(...item.p)<4)
    const sheltered=scene.covered||scene.canopy
    bed('rain',1.1,3,intensity*(sheltered?.045:leaves?.076:.11),{colour:colour.white,filter:filter.high,freq:2600,q:.7,noise:.45,crackle:900*rain})
    if(scene.canopy&&!scene.roof)bed('canopy',1.6,3,.14*intensity,
      {colour:colour.white,filter:filter.band,freq:1850,q:2.4,noise:.24,crackle:245*rain})
    else if(leaves&&!sheltered)placed('drips','drips',...leaves.p,.12*intensity,
      {colour:colour.pink,filter:filter.band,freq:3200,q:1.1,noise:.29,crackle:43*rain})
    if(scene.roof)out.push({key:'roof',layer:'roof',priority:20,
      row:{x:0,z:1.2,mode:mode.cabin,level:.2*intensity,colour:colour.white,filter:filter.band,freq:1100,q:.8,noise:.25,crackle:380*rain}})
  }
  return out
}

// A bridge deck shaking underfoot, a low sound from all around. Slow long
// spans move more than they sound; the short spans of the dam drone.
export function deckRumble(tremor?:{level:number;slow:boolean}):Voice[]{
  if(!tremor||tremor.level<.02)return []
  const level=(tremor.slow?.2:.34)*tremor.level
  return [-1,1].map(side=>({key:'deck'+side,layer:'deck',priority:10+level,
    row:{x:side*.9,z:2,mode:mode.head,level,colour:colour.brown,filter:filter.low,freq:tremor.slow?95:140,q:1.2,noise:1}}))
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
export function rows(list:readonly Shot[]){
  const out=new Float32Array(list.length*shotStride)
  list.forEach((s,i)=>{for(const [name,value] of Object.entries(s))out[i*shotStride+shot[name as keyof typeof shot]]=value})
  return out
}
export const tone=(delay:number,x:number,z:number,level:number,f0:number,f1:number,f2:number,bend:number,length:number,rich=0,attack=.012):Shot=>
  ({kind:1,delay,x,z,mode:mode.world,level,f0,f1,f2,bend,attack,length,q:rich,street:1})
export const hiss=(delay:number,x:number,z:number,level:number,f0:number,f1:number,length:number,q:number,attack=.009):Shot=>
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

export function streetClip([x,z]:Point,clip:number,speed:number,level:number,delay=0){
  return rows([{kind:4,x,z,mode:mode.world,level,street:1,clip,speed,delay,length:durations[clip]/speed}])
}

// Air brakes of a bus settling at a stop.
export const brakeHiss=(car:Vehicle,random:Random=Math.random)=>
  rows([hiss(0,car.x,car.z,.16+random()*.08,5800+random()*900,3400+random()*600,.56+random()*.48,.5,.04)])

// Footfalls are head-locked just below the listener and bypass the street
// mute, so stairs and underpasses stay audible.
export function footfall(kind:keyof typeof scuff,speed:number,side:number,wet:number,random:Random){
  const [frequency,gain,length]=scuff[kind]
  const run=Math.max(0,Math.min(1,(speed-1.7)/2.6))
  const weight=.35*gain*(.72+.28*Math.min(1,speed/1.7)+.32*run)*(.93+.14*random())
  const pitch=.91+.18*random(),angle=side*.16
  const soft=kind==='grass'||kind==='soil'||kind==='snow'||kind==='slush'
  const heel=(soft?112:kind==='stair'?190:158)*pitch
  // Compress heel-to-toe time as pace rises. Keep each contact within the
  // shared shot budget, including the last few stones settling on gravel.
  const toe=(.092+.026*random())*(1-.54*run)
  const contact=(delay:number,level:number,from:number,to:number,span:number,q=1,attack=.005)=>
    ({...hiss(delay,angle,1,weight*level,from,to,span,q,attack),mode:mode.head,street:0})
  const pavement=kind==='asphalt'||kind==='stone'
  const impact=soft?2:pavement?2.05:2.85
  const list=[
    contact(0,impact,heel,heel*.63,.125-.025*run,1,.014),
    contact(toe*.2,1.65,frequency*pitch,frequency*.6,length,kind==='metal'?6:1,soft?.018:.012),
    contact(toe,soft?1.55:1.12,frequency*.74*pitch,frequency*.38,length*1.15,.85,.012)
  ]
  if(kind==='slush'){
    list.push(contact(toe*.78,.88,740,2550,.105,1.4,.018))
  }else if(kind==='snow'||kind==='packed'){
    // Frost squeaks: the boot shears packed crystals in quick small breaks,
    // higher as the weight rolls over the toe.
    const breaks=kind==='packed'?3:7
    for(let i=0;i<breaks;i++){
      const t=i/(breaks-1),f=(1500+1900*t)*(.85+.3*random())
      list.push(contact(.012+toe*(.15+1.25*t)+.012*random(),(.55+.75*Math.sin(Math.PI*t))*(.7+.6*random()),f,f*1.22,.032+.02*random(),3.4,.003))
    }
  }else if(kind==='gravel'){
    for(let i=0;i<3;i++){
      const f=1600+3100*random()
      list.push(contact(toe*(.4+i*.46+.28*random()),.65+random()*.6,f,f*.65,.046,2,.002))
    }
  }else if(kind==='metal'){
    list.push({...tone(.005,angle,1,weight*.31,735,729,725,.02,.24,.2,.003),mode:mode.head,street:0})
  }
  if(wet>0&&!soft)list.push(contact(toe*.72,wet*1.35,2100,5100,.145,.65,.023))
  return rows(list)
}

export function thunder(ear:{x:number;z:number},{distance,bearing,power}:Strike,random:Random){
  const place=200,far=Math.min(1,distance/5200),loud=power*place/3*(2.9-1.7*far)
  const list:Shot[]=[]
  const burst=(delay:number,level:number,f0:number,f1:number,length:number,q:number,attack:number)=>{
    const angle=bearing+(random()-.5)*.7
    list.push(hiss(delay,ear.x+place*Math.sin(angle),ear.z-place*Math.cos(angle),level*loud,f0,f1,length,q,attack))
  }
  if(distance<1900){
    const close=1-distance/1900
    burst(0,.5+.5*close,1300,260,.55,.5,.004)
    burst(.09+.08*random(),.4+.3*close,700,170,.9,.5,.01)
  }
  for(let i=0,n=7+Math.floor(random()*4),t=0;i<n;i++){
    burst(t,(1-.55*i/n)*(.65+.7*random()),(170-70*far)*(.8+.5*random()),62,1.9+2.6*random()+1.2*far,.8,.05+.3*random()+.2*far)
    t+=.25+random()*(.7+.6*far)
  }
  return rows(list)
}

const twoTone=(t:number)=>({tone:452*(t*.86%1<.5?1:1.335),toneLevel:.55,harmonics:.8})
// The field fades a source from three metres on, which suits an engine. A siren
// has to reach the driver of a closed car a block behind, so its level makes up
// for most of the distance.
export const patrolSiren=(c:Vehicle,t:number,ear:{x:number;z:number},gain=1):Voice=>{
  const d=Math.max(3,Math.hypot(c.x-ear.x,c.z-ear.z))
  return {key:c,layer:'siren',priority:5,row:{x:c.x,z:c.z,vx:(c.u??0)*c.speed,vz:(c.v??0)*c.speed,mode:mode.world,
    level:gain*.8/(1+d/80)*d/3,...twoTone(t)}}
}
export function sirenPass(ear:{x:number;z:number},random:Random){
  const heading=random()*Math.PI*2,u=Math.sin(heading),v=-Math.cos(heading),speed=16+4*random()
  const offset=(75+65*random())*(random()<.5?-1:1),span=430,length=span*2/speed,key={}
  const x0=ear.x-v*offset-u*span,z0=ear.z+u*offset-v*span
  return {length,at(t:number):Voice|undefined{
    if(t<0||t>length)return
    const fade=Math.min(1,t/6,(length-t)/6)
    return {key,layer:'siren',priority:5,row:{x:x0+u*speed*t,z:z0+v*speed*t,vx:u*speed,vz:v*speed,mode:mode.world,
      level:1*fade,...twoTone(t)}}
  }}
}
