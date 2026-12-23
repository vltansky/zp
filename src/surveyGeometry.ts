import type {AvenuePlan} from './avenueLayout.ts'
import type {Door,DoorPlan} from './doorPlan.ts'
import type {Edge} from './geography.ts'
import type {MapDetail} from './mapDetail.ts'
import type {ParkedCar} from './parking.ts'
import type {RailApproach} from './railOverpasses.ts'
import type {DeckProfile} from './roadOverpasses.ts'
import type {TramTie} from './tramSupports.ts'
import type {WireSpan} from './trolley.ts'
import type {Pole} from './trolleySupports.ts'
import type {Building,Point} from './types.ts'

type Tie=NonNullable<Pole['tie']>
export type IndexedPole=Omit<Pole,'tie'>&{tie?:{mid:number;grips:Tie['grips']}}
type IndexedWire=Omit<WireSpan,'a'|'b'|'poles'>&{a:number;b:number;poles:IndexedPole[]}

// Building and road ordinals refer to the prepared city. The wire index
// follows the wired edges in road order, before they fan out to cells.
export interface SurveyGeometry {
  cells:Point[]
  corners:number[]
  entrances:number[]
  doors:[building:number,draw:boolean,doors:Door[]][]
  parked:ParkedCar[]
  gardens:MapDetail[]
  avenue:AvenuePlan
  counters:MapDetail[]
  bridges:[number,Point][]
  decks:[number,DeckProfile][]
  rail:[number,RailApproach][]
  wires:{pairs:WireSpan['a'][];joints:Tie['mid'][];edges:[number,IndexedWire[]][]}
  trams:[number,number,TramTie[]][]
  bulbs:Point[]
  bulbRanks?:number[]
}

export function restoreDoors(buildings:Building[],records:SurveyGeometry['doors']){
  const plans:DoorPlan=new Map(),walkPlans:DoorPlan=new Map()
  for(const [i,draw,doors] of records){
    const b=buildings[i]
    if(draw)plans.set(b,doors)
    walkPlans.set(b,doors)
  }
  return {plans,walkPlans}
}

export function restorePole({x,z,t,tie}:IndexedPole,joints:Tie['mid'][]):Pole{
  return tie?{x,z,t,tie:{mid:joints[tie.mid],grips:tie.grips}}:{x,z,t}
}

export function restoreWires(wired:Edge[],{pairs,joints,edges}:SurveyGeometry['wires']){
  for(const [i,spans] of edges){
    wired[i].wires=spans.map(span=>({
      ...span,a:pairs[span.a],b:pairs[span.b],
      poles:span.poles.map(p=>restorePole(p,joints))
    }))
  }
}
