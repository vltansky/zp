import {boardRef,type Service} from './busNetwork.ts'
import type {Traffic,Motorist} from './traffic.ts'
import type {Trams,Tram} from './trams.ts'
import {hasT6} from './tramModel.ts'
import {takeTram} from './tramDrive.ts'
import {cityBus} from './bulk.ts'
import {trolleyModel} from './trolleyModel.ts'
import {takeBus} from './takenBus.ts'
import type {Player} from './motion.ts'
import {tr} from './i18n.ts'

type Route={ref:string;model:string;vehicle:Tram|Motorist}
export function routeChoices(flow:Traffic,trams:Trams,from:{x:number;z:number}){
  const rail:Route[]=[],electric:Route[]=[],buses:Route[]=[],vans:Route[]=[]
  for(const [ref,vehicle] of trams.departures(from)){
    rail.push({ref,model:'Tatra T3',vehicle:{...vehicle,model:'T3'}})
    if(hasT6(ref))rail.push({ref,model:'Tatra T6B5',vehicle:{...vehicle,model:'T6B5'}})
  }
  for(const network of [flow.buses,flow.trolleys])for(const stop of network.starts){
    const add=(s:Service,seed=stop.id*4)=>{
      const ref=boardRef(s)
      if(!ref)return
      const group={trolley:electric,bus:buses,van:vans}[tourOf(s)]
      const body=trolleyModel(s,seed)
      const model=cityBus(s)?'103.062':body==='laz'?'E183D1':body==='t2'?'T2':body==='dnipro'?tr('Дніпро Т103'):
        s.trolleybus?tr('Високопідлоговий'):s.trolley?tr('Низькопідлоговий'):
        s.vehicle?.name.startsWith('PAZ-')?tr('Малий автобус'):s.vehicle?.name??(s.coach?tr('Богдан'):'Sprinter')
      const old=group.find(r=>r.ref===ref&&r.model===model)
      if(old){
        const {a,u,v}=stop.lane
        const d=Math.hypot(a[0]+u*stop.at-from.x,a[1]+v*stop.at-from.z)
        if(d>=Math.hypot(old.vehicle.x-from.x,old.vehicle.z-from.z))return
      }
      const vehicle=flow.departure(stop.lane,stop.at,s,seed)
      if(!vehicle)return
      if(old)old.vehicle=vehicle
      else group.push({ref,model,vehicle})
    }
    for(let i=0;i<stop.lines.length*2;i++)add(network.dispatch(stop,stop.id,false,i))
    if(network===flow.buses&&network.serves(stop,true)){
      for(let i=0;i<stop.trolleys.length;i++){
        const service=network.trolleyDeparture(stop,stop.id,(i+1)*28)
        const seed=stop.id*4
        add(service,seed)
        if(trolleyModel(service,seed)!==trolleyModel(service,seed+1))add(service,seed+1)
      }
    }
  }
  return [rail,electric,buses,vans].map(group=>group.sort((a,b)=>parseInt(a.ref)-parseInt(b.ref)||a.ref.localeCompare(b.ref)))
}

/** Which button of the transport menu a service belongs to. */
export const tourOf=(s:Pick<Service,'trolleybus'|'trolley'|'coach'>)=>s.trolleybus||s.trolley?'trolley':s.coach?'bus':'van'

// After the normal district jump has loaded the street and cleared its old traffic.
export function driveRoute(p:Player,trams:Trams,{vehicle:c}:Route){
  if('tram' in c){
    trams.trams.push(c)
    takeTram(p,c)
    return
  }
  p.board(p.model)
  p.x=c.x;p.z=c.z;p.yaw=Math.atan2(c.u,-c.v);p.y=p.world.ground(c.x,c.z)
  p.borrowed={model:0,paint:c.paint,seed:c.shape,parked:false,metres:0,bus:takeBus(c)}
}
