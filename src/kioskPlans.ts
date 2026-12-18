import {frame,kioskSize} from './mapDetail.ts'
import {aprilKiosk,aprilKioskPoint} from './aprilPlan.ts'
import {boothDepth,boothWidth,kiosk} from './blockLayout.ts'
import type {Point} from './types.ts'
import type {Cell} from './geography.ts'

function corners(at:(u:number,v:number)=>Point,width:number,depth:number){
  const u=width/2,v=depth/2
  return [at(-u,-v),at(u,-v),at(u,v),at(-u,v)]
}

// Use the render owner, as collision cells repeat objects across tile edges.
// The two hand-built booths replace their registry records in the scene.
export function kioskPlans(cells:Iterable<Cell>){
  const plans=new Map<string,Point[]>()
  for(const c of cells)for(const d of c.details)if(d.kind==='kiosk'){
    const {width,depth}=kioskSize(d)
    plans.set(d.id,corners(frame(d),width,depth))
  }
  plans.set('ts/1848',corners(aprilKioskPoint,aprilKiosk.width,aprilKiosk.depth))
  plans.set('ts/1890',corners(frame({kind:'kiosk',id:'ts/1890',p:[kiosk],angle:-2.469}),boothWidth,boothDepth))
  return plans
}
