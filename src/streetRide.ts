import {busLine,throughCoach,throughVan,type Service} from './busNetwork.ts'
import {bulkOf,cityBus} from './bulk.ts'
import {streetHandling} from './carChoice.ts'
import {metalurhivBus} from './places/traffic/bus38.ts'
import {mass} from './impact.ts'
import {sentModel} from './sharedRide.ts'
import {playerFleet} from './vehiclePose.ts'
import type {Lane} from './trafficLanes.ts'
import type {Motorist} from './traffic.ts'
import type {StreetCar} from './takeCar.ts'
import type {Player} from './motion.ts'

// What somebody drives, as the number the others receive. The seven garage cars
// keep their places. A body picked from the menu or taken in the street used to
// arrive as the garage car that lends its handling, mostly a Nexia (#1329, #1171).
const firstBus=playerFleet.length
const buses:readonly (()=>Partial<Service>)[]=[
  throughVan,()=>({...throughVan(),shuttle:'Ruta'}),throughCoach,
  ()=>({...throughCoach(),coach:false,trolleybus:true}),()=>({...throughCoach(),trolley:true}),
  ()=>({...throughCoach(),line:busLine(metalurhivBus.id)})
]
const busKind=(s:Service)=>cityBus(s)?5:s.trolley?4:s.trolleybus?3:s.coach?2:s.shuttle==='Ruta'?1:0
export const wireModel=(model:number,body?:StreetCar)=>
  body?.bus?firstBus+busKind(body.bus.service!):sentModel(model,body?.model)
export const isBus=(model:number)=>model>=firstBus
export const peerBulk=(model:number)=>isBus(model)?bulkOf({coach:false,...buses[model-firstBus]()}):undefined
// The weight its own driver counts with, see `heft` in impact.ts.
export const peerMass=(model:number)=>peerBulk(model)?.mass??mass[model]??mass[streetHandling[playerFleet[model]]]??1

const noLane=undefined as unknown as Lane
// A bus another player drives, drawn with the buses of traffic. Its route number
// and doors are not on the wire, so it runs without a board and with closed doors.
export function peerBus(model:number,seed:number):Motorist{
  return {lane:noLane,exit:noLane,at:0,x:0,y:0,z:0,u:1,v:0,speed:0,cruise:0,paint:0,shape:0,seed,metres:0,braking:false,
    service:{...buses[model-firstBus]()} as Service}
}
// Puts a passenger into the driver's car. A passenger of a bus still sits in an
// ordinary car of their own: the bus has no seats for players yet.
export function boardAs(p:Player,model:number){
  const street=isBus(model)?undefined:playerFleet[model],own=model<7
  p.board(own?model:streetHandling[street??3])
  if(!own&&street!==undefined)p.borrowed={model:street,paint:.32,seed:.5,metres:0,parked:false,selected:true}
}
