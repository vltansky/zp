import type {World} from './geography.ts'
import type {Point} from './types.ts'
import {restorePole,type IndexedPole,type SurveyGeometry} from './surveyGeometry.ts'
import {placeBulb} from './lampField.ts'

export type GeometryPatch={
  bulbs?:[number,Point][]
  trams?:SurveyGeometry['trams'][number][2]
  poles?:[number,number,IndexedPole][]
}

const ranks=new WeakMap<World,WeakMap<Point,number>>()

// Keep the survey's exact emitter order in shared light footprints. Otherwise
// terrain shading at a seam can depend on which district finished first.
export function applyGeometry(world:World,i:number,j:number,patch:GeometryPatch){
  const g=world.city.surveyIndex!.geometry!
  if(patch.trams)world.at(i,j).tramTies=patch.trams
  for(const [edge,span,pole] of patch.poles??[]){
    const poles=world.wiredEdges[edge].wires![span].poles
    let slot=poles.length
    while(slot&&poles[slot-1].t>pole.t)slot--
    if(!slot||poles[slot-1].t!==pole.t)poles.splice(slot,0,restorePole(pole,g.wires.joints))
  }
  if(patch.bulbs){
    let order=ranks.get(world)
    if(!order){
      order=new WeakMap()
      for(const [n,id] of g.bulbRanks!.entries())order.set(g.bulbs[n],id)
      ranks.set(world,order)
    }
    for(const [id,p] of patch.bulbs){
      order.set(p,id)
      placeBulb(world,p,order)
    }
  }
}
