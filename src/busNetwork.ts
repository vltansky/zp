import {metalurhivBus,metalurhivApproach} from './places/traffic/bus38.ts'
import passengerRoutes from '../data/trolleyLines.json' with {type:'json'}
import {periodVehicle} from './periodFleet.ts'
import {laterBuses,routes,termini} from './busRoutes.ts'
import trolleyRoutes from '../data/trolleybusLines.json' with {type:'json'}
import type {World} from './geography.ts'
import type {Lane} from './trafficLanes.ts'

// Trolleybus relations (data/trolleybusLines.json) use the same lanes and
// stops as buses; each berth keeps them in a list of their own.
const lines=[...routes.map(r=>({...r,trolleybus:false})),...trolleyRoutes.map(r=>({...r,trolleybus:true}))]
  .map(r=>({...r,roads:new Set(r.ways),nodes:new Set(r.stops)}))
// Do not narrow bus or trolleybus routes with inferred roadside parking.
// Separately mapped parking lots and hand-placed cars remain independent.
const passengerLines=passengerRoutes.map(r=>({...r,trolleybus:false,roads:new Set(r.ways),nodes:new Set(r.stops)}))
const regularRoads=new Set(lines.flatMap(r=>r.ways))
const electricRoads=new Set(passengerRoutes.flatMap(r=>r.ways))
export const busRoads=new Set([...regularRoads,...electricRoads])
type Line=typeof lines[number]&{to?:string}
type Berth={id:number;lane:Lane;at:number;lines:Line[];trolleys:Line[]}
// An unnumbered vehicle on the original road relation can still stop
// at platforms now served by the documented 38. Never infer the reverse.
export function callsAt(b:Berth,line:Line){
  return b.lines.includes(line)||b.trolleys.includes(line)||
    line.id===metalurhivApproach&&b.lines.some(l=>l.id===metalurhivBus.id)
}
export type Service={
  coach:boolean;line:Line;atStop?:number;last?:number
  vehicle?:ReturnType<typeof periodVehicle>
  shuttle?:'Sprinter'|'Ruta'
  // A three-door vehicle on a trolleybus relation.
  trolleybus?:boolean
  // Low-floor passenger runs use the coach cabin and their own directed lines.
  trolley?:boolean;terminal?:boolean;unwired?:number
  destination?:{id:number;gap:number;at:boolean;open:boolean;served:number}
  entering?:number;onboard?:number[];passenger?:boolean;noMoreStops?:boolean
  door:number;remaining:number;outOfService:boolean
}
export function boardRef(s:Pick<Service,'line'|'trolleybus'|'trolley'>){
  return s.trolleybus||s.trolley||s.line.stops.length&&!laterBuses.has(s.line.ref)?s.line.ref:''
}
// Through traffic has no invented stop or route number. Only mapped
// departures participate in boarding and operate their doors.
const transfer:Line={id:0,ref:'',ways:[],stops:[],trolleybus:false,roads:new Set(),nodes:new Set()}
// Shared NPC snapshots name a route by its stable id. Unknown ids show no number.
export function busLine(id:number):Line{
  return (id<=-1000?passengerLines:lines).find(l=>l.id===id)??transfer
}
export function throughCoach():Service{
  return {coach:true,line:transfer,door:0,remaining:0,outOfService:true}
}
// A minibus passing through: full, or running another line.
export function throughVan():Service{
  return {coach:false,shuttle:'Sprinter',line:transfer,door:0,remaining:0,outOfService:true}
}
const hubs=new Set([442086694,622289924,1054380481,1054380500,1738581407,3828659729,4126457164,4281115356,13432089245])
// Start both liveries on different platforms so a short visit shows
// the same variety as a full rotation. Preserve the two line 17 ride views.
const openingRuns=new Map<number,readonly [string,boolean?]>([
  [1054380481,['89']],[1054380500,['69']],[442086694,['46']],[622289924,['93']],
  [1738581407,['93',true]],[1747406412,['46',true]],[1738581416,['17']],[4281115356,['17']]
])
const yellow=new Set([4126457164,1054380481,442086694,4281115356])
const curb=(lane:Lane)=>lane.road.w/2-1.59
export function busOffset(lane:Lane,at=0){
  const side=Math.max(lane.road.oneway?0:1.29,curb(lane))
  if(!lane.road.oneway)return side
  // On Sobornyi the kerb lane overlaps no. 43 and the next frontage.
  // Move into the middle lane after the stop and return before the junction.
  if(lane.road.id===1442596890)return side*Math.min(1,Math.max(0,(lane.len-at)/24))
  if(lane.road.id===723264320)return side*Math.min(1,Math.max(0,(at-180)/32))
  // At the bend by footprint 354831716 both incident edges need the
  // same clearance. Taper back to the usual kerb line outside the bend.
  if(lane.road.id===199623510){
    const z=lane.a[1]+lane.v*at
    return side-.8*Math.max(0,Math.min(1,(z-5455)/14,(5500-z)/15))
  }
  return side
}

export function through(lane:Lane,s:Service){
  if(s.outOfService)return lane.next[0]
  const {ways,roads}=s.line
  const same=lane.next.find(l=>l.road===lane.road)
  if(same)return same
  // An OSM relation can return on the same street. Prefer an adjacent
  // member in travel order, and only ever take an actual directed exit.
  for(let i=0;i<ways.length;i++)if(ways[i]===lane.road.id){
    const next=lane.next.find(l=>l.road.id===ways[i+1])
    if(next)return next
  }
  return lane.next.find(l=>roads.has(l.road.id))??lane.next[0]
}

export class BusNetwork {
  private incoming=new Map<Lane,Lane[]>()
  private behind=new Map<Line,Map<Lane,Lane|undefined>>()
  readonly stops=new Map<Lane,Berth[]>()
  readonly served=new Map<number,Berth>()
  readonly starts:Berth[]=[]
  private electric:boolean
  constructor(w:World,lanes:Lane[],electric=false){
    this.electric=electric
    const roads=electric?electricRoads:regularRoads,services=electric?passengerLines:lines
    const byRoad=new Map<number,Lane[]>()
    for(const l of lanes){
      if(!roads.has(l.road.id))continue
      if(!byRoad.has(l.road.id))byRoad.set(l.road.id,[])
      byRoad.get(l.road.id)!.push(l)
      for(const next of l.next){
        if(!this.incoming.has(next))this.incoming.set(next,[])
        this.incoming.get(next)!.push(l)
      }
    }
    for(const c of w.cells.values())for(const s of c.details){
      if(s.kind!=='bus_stop')continue
      const [x,z]=s.p[0],id=Number(s.id.slice(5)),angle=s.angle??0
      const {edge}=w.street(x,z,false,true)
      if(!edge)continue
      let best:Berth|undefined,score=Infinity
      for(const l of byRoad.get(edge.r.id)??[]){
        const dx=x-l.a[0],dz=z-l.a[1],offset=dz*l.u-dx*l.v
        // A platform faces traffic, so its local longitudinal axis points
        // against the direction of a vehicle whose doors are on the right.
        if(offset<l.road.w/2||offset>l.road.w/2+13||l.u*Math.cos(angle)+l.v*Math.sin(angle)>-.86)continue
        const at=Math.max(0,Math.min(l.len,dx*l.u+dz*l.v))
        const d=Math.hypot(dx-l.u*at,dz-l.v*at)
        if(d>=score||d-offset>.8)continue
        // Buses and trolleybuses are matched apart: a stop listed by one
        // mode must not take the other mode's unlisted routes away.
        const [eligible,trolleys]=[false,true].map(trolleybus=>{
          const mode=services.filter(line=>line.trolleybus===trolleybus&&line.roads.has(l.road.id))
          const served=mode.filter(line=>line.nodes.has(id))
          // Road membership alone allows an unnumbered local reconstruction.
          return served.length?served:mode.filter(line=>!line.stops.length)
        })
        if(!eligible.length&&!trolleys.length)continue
        best={id,lane:l,at,lines:eligible,trolleys};score=d
      }
      if(!best)continue
      if(best.lines.length)this.served.set(id,best)
      if(!this.stops.has(best.lane))this.stops.set(best.lane,[])
      this.stops.get(best.lane)!.push(best)
      if(electric||best.lines.some(l=>l.id===metalurhivBus.id)){
        const departures=best.lines.filter(l=>l.stops.at(-1)!==id)
        if(departures.length||best.trolleys.length)this.starts.push({...best,lines:departures})
      }else if(hubs.has(id)||id%3!==1)this.starts.push(best)
    }
    for(const stops of this.stops.values())stops.sort((a,b)=>a.at-b.at)
  }

  // Reverse the same directed route the driver will follow. A disconnected
  // relation must not materialize a bus beside someone waiting at the stop.
  upstream(stop:Berth,s:Service,metres:number){
    let lane=stop.lane,at=stop.at-metres
    // A run in service always reaches a lane the same way.
    let known=s.outOfService?undefined:this.behind.get(s.line)
    if(!known&&!s.outOfService)this.behind.set(s.line,known=new Map())
    while(at<0){
      const on=lane
      let previous=known?.get(on)
      if(!previous&&!known?.has(on)){
        previous=this.incoming.get(on)?.find(l=>s.line.roads.has(l.road.id)&&through(l,s)===on)
        known?.set(on,previous)
      }
      if(!previous)return
      lane=previous;at+=lane.len
    }
    return {lane,at}
  }

  departure(stop:Berth,seed:number,wave:number){
    // Vehicle seeds advance by 2.8 billion per departure and would
    // lock stops with 2, 4 or 5 lines to a single route.
    const opening=openingRuns.get(stop.id)
    const first=opening?stop.lines.findIndex(l=>l.ref===opening[0]):-1
    const index=(first<0?stop.id%90000000+1000000000:first+(opening?.[1]?stop.lines.length:0))+Math.ceil(wave/28)
    return this.dispatch(stop,seed,wave===0,index)
  }

  // Trolleybuses run their own rotation, so every bus departure stays as it was.
  trolleyDeparture(stop:Berth,seed:number,wave:number):Service{
    const line=stop.trolleys[(stop.id+Math.ceil(wave/28))%stop.trolleys.length]
    const waiting=wave===0
    return {coach:false,trolleybus:true,line,door:waiting?1:0,atStop:waiting?stop.id:undefined,
      remaining:waiting?4+seed%4:0,outOfService:false}
  }
  // The yellow stops reproduce dated photos of a yellow bus: no trolleybus there.
  serves(stop:Berth,trolleybus:boolean){
    return trolleybus?stop.trolleys.length>0&&!yellow.has(stop.id):stop.lines.length>0
  }

  dispatch(stop:Berth,seed:number,waiting:boolean,departure=seed):Service{
    const line=stop.lines[departure%stop.lines.length]
    if(this.electric)return {coach:true,trolley:true,line,door:waiting?1:0,atStop:waiting?stop.id:undefined,
      remaining:waiting?10+seed%4:0,outOfService:false}
    if(line.id===metalurhivBus.id)return {coach:true,line,door:waiting?1:0,atStop:waiting?stop.id:undefined,
      remaining:waiting?5:0,outOfService:false}
    // A complete rotation changes the vehicle, never a door opening or an LOD swap.
    const vehicle=periodVehicle(line.ref,Math.floor(departure/stop.lines.length)%2===1)
    const coach=vehicle?vehicle.body==='Bogdan':yellow.has(stop.id)||(!hubs.has(stop.id)&&stop.id%3===0)
    const shuttle=vehicle?.body==='Bogdan'?undefined:vehicle?.body
    return {coach,line,vehicle,shuttle,door:waiting?1:0,atStop:waiting?stop.id:undefined,
      remaining:waiting?4+seed%4:0,outOfService:false}
  }

  // Ride only along the directed exits used by the driver. A line may
  // leave the map or loop back to the boarding stop without serving another.
  private connects(lane:Lane,at:number,s:Service){
    const visited=new Set<Lane>()
    while(s.line.roads.has(lane.road.id)){
      if(this.stops.get(lane)?.some(b=>b.at>=at-.12&&b.id!==s.last&&callsAt(b,s.line)))return true
      if(visited.has(lane))break
      visited.add(lane)
      lane=through(lane,s)
      at=0
    }
    return false
  }

  advance(c:{lane:Lane;at:number;speed:number;service?:Service},dt:number){
    const s=c.service
    if(!s||s.outOfService)return Infinity
    if(s.atStop!==undefined){
      if(s.terminal&&s.passenger)s.remaining=Math.max(s.remaining,2)
      s.remaining=Math.max(s.entering===undefined?0:1.05,s.remaining-dt)
      s.door=Math.max(0,Math.min(1,s.door+(s.remaining>.9?dt:-dt)*1.65))
      if(s.remaining>0||s.door>0)return 0
      s.last=s.atStop;s.atStop=undefined
      // Stop serving before the driver continues on the shared lane past a turn.
      if(s.terminal||termini.get(s.line.id)?.has(s.last)){
        s.outOfService=true
        if(s.passenger)s.noMoreStops=true
        return Infinity
      }
      if(s.passenger)s.noMoreStops=!this.connects(c.lane,c.at,s)
    }
    let lane=c.lane,d=-c.at
    while(d<58&&s.line.roads.has(lane.road.id)){
      for(const b of this.stops.get(lane)??[]){
        const gap=d+b.at
        if(b.id===s.last||gap<-.12||!callsAt(b,s.line))continue
        if(gap<.13&&c.speed<.6){
          s.atStop=b.id;s.remaining=6+b.id%4
          s.terminal=(s.trolley||s.line.id===metalurhivBus.id)&&b.id===s.line.stops.at(-1)
          return 0
        }
        return Math.max(0,gap)
      }
      d+=lane.len;lane=through(lane,s)
    }
    return Infinity
  }
}
