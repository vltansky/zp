import {frame,type MapDetail} from './mapDetail.ts'
import type {City} from './types.ts'
import type {KioskType} from './kioskTypes.ts'

// Only the visible sections of the photographed rows. Local coordinates
// are metres along the frontage and towards traffic from each OSM node.
// The footprint areas and offsets are estimates. See docs/kiosks.md.
export const snackCounter='osm/n622289923'
const rows:[node:number,angle:number,units:[id:string,trade:KioskType,along:number,out:number,area:number][]][]=[
  [622289923,.68-Math.PI,[
    [snackCounter,'grocery',0,0,7.5],['sobornyi/151/drinks','tobacco',-3.7,0,6]
  ]],
  [622289924,.67438,[
    ['sobornyi/190/left','legacy',-6.15,-.53,5.5],['sobornyi/190/right','legacy',6.9,-.53,5.5]
  ]],
  [4281115356,.68303,[
    ['sobornyi/222/press','press',-9.65,-.45,6],['sobornyi/222/stall','tobacco',-12.95,-.45,6]
  ]]
]
export const sobornyiTrades=new Map(rows.flatMap(([,,units])=>units.map(([id,trade])=>[id,trade] as const)))

export function addSobornyiKiosks(city:City){
  const details=city.details??[],added:MapDetail[]=[]
  for(const [node,angle,units] of rows){
    const pin=city.items.find(i=>i.node===node)
    if(!pin)continue
    const at=frame({id:String(node),kind:'kiosk',p:[pin.p],angle})
    for(const [id,,along,out,area] of units){
      const p=at(along,out)
      if(details.some(d=>d.id===id||d.kind==='kiosk'&&Math.hypot(d.p[0][0]-p[0],d.p[0][1]-p[1])<3))continue
      added.push({kind:'kiosk',id,p:[p],angle,area,estimated:true})
    }
  }
  return added.length?{...city,details:[...details,...added]}:city
}
