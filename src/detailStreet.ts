import {drawShopBoards} from './shopBoards.ts'
import {liftGates} from './liftGates.ts'
import {drawSignal} from './signalHeads.ts'
import {arcade} from './arcades.ts'
import {drawStop} from './transit.ts'
import type * as T from 'three'
import {binOverflow,drawCurbTrade} from './curbTrade.ts'
import {planLitter} from './litterPlan.ts'
import {drawProp,propBlocks} from './detailProps.ts'
import {drawKiosk} from './kiosk.ts'
import {drawStreetFridge} from './streetFridge.ts'
import {drawFuelForecourt} from './fuelForecourt.ts'
import {barrier} from './barriers.ts'
import {drawLots} from './lotFence.ts'
import {drawShelterRoof} from './shelterRoof.ts'
import type {Batch,Blocker} from './street.ts'
import type {Cell,World} from './geography.ts'

export function drawDetails(batch:Batch,c:Cell,w:World,lod:number,blocks:Blocker[],lamps:T.Vector3[]){
  drawShopBoards(batch,w,c,lod,blocks)
  drawLots(batch,c,w.height,lod)
  for(const r of c.details){
    if(r.shelterRoof)drawShelterRoof(batch,r,r.shelterRoof,w.height,lod)
    else if(r.fuel)drawFuelForecourt(batch,r.fuel,w.height,lod)
    else if(r.portal)arcade(batch,r,w.height,lod)
    else if(r.kind==='kiosk')drawKiosk(batch,r,w,c,lod,blocks)
    else if(r.kind==='fridge')drawStreetFridge(batch,r,w.height,lod)
    else if(r.kind==='shelter'||r.kind==='bus_stop')drawStop(batch,r,w.height,lod,lamps)
    else if(r.kind==='wall'||r.kind==='fence')barrier(batch,r,w.height,lod)
    else if(lod<2||liftGates.has(r.id)){
      const start=blocks.length
      if(r.kind==='waste_basket')batch.beginProp?.('bin',r.p[0][0],w.height(...r.p[0]),r.p[0][1])
      if(r.kind==='signal')batch.beginProp?.('signal',r.p[0][0],w.height(...r.p[0]),r.p[0][1])
      const approach=r.kind==='signal'&&w.signals?.heads.get(r.id)
      if(approach)drawSignal(batch,r.p[0],w.height,lod,approach)
      else drawProp(batch,r,w.height,lod)
      for(const [x,z,radius] of propBlocks(r)){
        const mass=r.kind==='waste_basket'?.08:r.kind==='waste_disposal'?.35:undefined
        blocks.push(mass?[x,z,radius,mass]:[x,z,radius])
      }
      if(r.kind==='waste_basket'||r.kind==='signal')batch.endProp?.(blocks,start)
      if(r.kind==='waste_disposal')binOverflow(batch,w,c,r,lod,blocks)
    }
  }
}

// Sellers and litter settle around the furniture above.
export function* streetLife(batch:Batch,c:Cell,w:World,lod:number,blocks:Blocker[]){
  yield* drawCurbTrade(batch,w,c,lod,blocks)
  if(!lod)yield* planLitter(w,c)
}
