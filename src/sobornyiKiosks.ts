import {frame,type MapDetail} from './mapDetail.ts'
import type {City} from './types.ts'
import type {KioskType} from './kioskTypes.ts'

// Only the visible sections of the photographed rows. Local coordinates
// are metres along the frontage and towards traffic from each OSM node.
// The footprint areas and offsets are estimates. See docs/kiosks.md.
const parkBooth='sobornyi/pivdennoukrainska/booth'
export const snackCounter='osm/n622289923'
export const mallTent='sobornyi/147/tent'
export const iceBooth='ts/1796'
export const grassClub='ts/1100'
export const serviceBooth='sobornyi/mayakovskoho/services'
export const snackAwning='sobornyi/151/awning'
export const mallCounters=new Set(['osm/n4287997928','sobornyi/147/circus','sobornyi/147/west','sobornyi/147/east'])
export const stalevarivCounters=new Map<string,'shawarma'|'bistro'>([
  ['sobornyi/190/left','shawarma'],['sobornyi/190/right','bistro']
])
const rows:[node:number,angle:number,units:[id:string,trade:KioskType,along:number,out:number,area:number][]][]=[
  [622289923,.68-Math.PI,[
    [snackCounter,'grocery',0,0,7.5],['sobornyi/151/drinks','tobacco',-3.7,0,6],
    [snackAwning,'grocery',-7.35,0,7.8]
  ]],
  // Opposite the circus. Leave the platform marker at +4.84 and the
  // mapped through walk behind the kiosks clear on both banks.
  [1054380481,.69487-Math.PI,[
    ['sobornyi/147/west','tobacco',6.59,-.38,5.4],
    ['sobornyi/147/east','grocery',9.9,-.38,7.2],
    [mallTent,'pavilion',-67.1,-13.2,16]
  ]],
  [1054380500,.69404,[
    ['sobornyi/147/circus','tobacco',6.58,-4.86,5.4]
  ]],
  [622289924,.67438,[
    ['sobornyi/190/left','legacy',-6.15,-.53,5.5],['sobornyi/190/right','legacy',6.9,-.53,5.5]
  ]],
  [4281115356,.68303,[
    ['sobornyi/222/press','press',-9.65,-.45,6],['sobornyi/222/stall','tobacco',-12.95,-.45,6]
  ]]
]
export const sobornyiTrades=new Map(rows.flatMap(([,,units])=>units.map(([id,trade])=>[id,trade] as const)))

sobornyiTrades.set(parkBooth,'legacy')
sobornyiTrades.set(iceBooth,'coffee')
sobornyiTrades.set(grassClub,'grocery')
sobornyiTrades.set(serviceBooth,'tobacco')
sobornyiTrades.set('osm/n4287997928','tobacco')

export function addSobornyiKiosks(city:City){
  const details=city.details??[],added:MapDetail[]=[]
  // #159. The report is from a car at the kerb. Face the park walk,
  // leaving the gap between the traffic signal and the footpath open.
  const avenue=city.roads.find(r=>r.id===213514944)
  if(avenue&&avenue.p.length>=2){
    const [a,b]=avenue.p.slice(-2),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    const booth:MapDetail={kind:'kiosk',id:parkBooth,p:[b],angle,area:5.5,estimated:true}
    const p=frame(booth)(-13,12.5)
    if(!details.some(d=>d.id===parkBooth||d.kind==='kiosk'&&Math.hypot(d.p[0][0]-p[0],d.p[0][1]-p[1])<4))
      added.push({...booth,p:[p]})
  }
  const grass=details.find(d=>d.id===grassClub)
  if(grass){
    const p=frame(grass)(4.1,0)
    if(!details.some(d=>d.kind==='kiosk'&&Math.hypot(d.p[0][0]-p[0],d.p[0][1]-p[1])<3))
      added.push({kind:'kiosk',id:serviceBooth,p:[p],angle:grass.angle,area:4.2,estimated:true})
  }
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
