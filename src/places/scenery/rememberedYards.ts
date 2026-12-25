import type {City,Item,Point} from '../../types.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'
import {streetFridges} from '../../fridgePlan.ts'

// Inferred from the street views in #117–119, #123–124. Only synthetic
// infill is thinned. The surveyed avenue canopy remains authoritative.
export function aprilSpacing([x,z]:Point){
  return Math.hypot(x-104,z+464)<56?12:5
}

function ground(id:string,x:number,z:number,w:number,d:number,play:PlayUnit[]):MapDetail{
  return {id,estimated:true,kind:'playground',play,
    p:[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]}
}

// Benches of the quarter behind Жаботинського, issues #190 and #191. Generated
// yards seat only houses tagged as flats, and No. 3 and both 3-А are not.
// Yards are off the panorama route, so the spots are estimated.
const benches:[owner:number,x:number,z:number][]=[
  [118587612,14.6,-224.6],[118587612,19.4,-221],[118587612,31.4,-212],[118587612,35.6,-208.8],
  [118587617,29.6,-226.6],[118587617,66.6,-236.6],
  [118587614,81.6,-311.4],[118587614,95.6,-299.6],
]
function yardBenches(city:City){
  const ids=new Set(city.buildings.map(b=>b.id))
  return benches.filter(([owner])=>ids.has(owner)).map(([,x,z]):Item=>({type:'bench',p:[x,z],seat:{seats:3,backrest:true,bin:x===19.4||x===95.6}}))
}

export function rememberedYards(city:City){
  const additions:MapDetail[]=[]
  // The August 2016 panoramas on 12 Квітня replace the recalled railing by
  // 173 with low concrete walls on both sides of the yard drive, issue #192.
  if(city.buildings.some(b=>b.id===91461846))additions.push(
    {id:'krut/173-wall',kind:'wall',estimated:true,height:.62,p:[[24.3,-349.6],[31.4,-359.4],[37.4,-368]]},
    {id:'krut/173-shrubs',kind:'fence',fenceType:'hedge',estimated:true,height:.85,p:[[33.4,-359.4],[38.6,-366.8]]},
    {id:'krut/kiosk-wall',kind:'wall',estimated:true,height:.62,p:[[20.2,-345.4],[17.9,-341.2]]},
    ...streetFridges('krut/kiosk',[[11.9,-341.9,.916,'green'],[11.4,-341.2,.916,'cola'],[10.9,-340.5,.916,'cola'],
      [8.6,-337.4,.916,'dark'],[8.1,-336.7,.916,'cola']]))
  // Asked for in #119 and #191. The satellite picture shows bare trodden soil
  // under the trees between the drive and 3-А, the equipment is estimated.
  if(city.buildings.some(b=>b.id===118587614))additions.push(ground('krut/3-swings',88,-305,8,7,[
    {kind:'swing',x:83.6,z:-301.4,angle:-.935,length:3.6,width:2},
    {kind:'slide',x:91.5,z:-309.4,angle:-.935,length:3.1,width:.65},
    {kind:'sandpit',x:92,z:-302.6,angle:-.935,length:3,width:2.6},
    {kind:'roundabout',x:86.8,z:-307.2,angle:0,length:2.5,width:2.5},
    {kind:'ladder',x:88.6,z:-300,angle:-.935,length:2.2,width:.9}
  ]))
  if(city.roads.some(r=>r.id===1158144125))additions.push(ground('labour/clearing',566,469,8,6,[
    {kind:'swing',x:562,z:466,angle:.17,length:3.6,width:2},
    {kind:'swing',x:568,z:467,angle:.17,length:3.6,width:2},
    {kind:'roundabout',x:562,z:472,angle:0,length:2.5,width:2.5},
    {kind:'sandpit',x:568,z:472,angle:.17,length:3,width:2.6}
  ]))
  if(city.campuses?.some(c=>c.id==='w1393982432'))additions.push(ground('labour/rocket',514,793,4,3,[
    {kind:'rocket',x:512,z:793,angle:0,length:1.2,width:1.2},
    {kind:'slide',x:514.1,z:793,angle:0,length:3.1,width:.65}
  ]))
  // Defer to a later surveyed replacement in the same clearing.
  const extra=additions.filter(a=>!city.details?.some(b=>a.id===b.id||a.kind===b.kind&&
    b.p.some(([x,z])=>a.kind==='playground'?x>=a.p[0][0]&&x<=a.p[2][0]&&z>=a.p[0][1]&&z<=a.p[2][1]:
      a.p.some(([u,v])=>Math.hypot(x-u,z-v)<2))))
  return extra.length?{...city,items:[...city.items,...yardBenches(city)],details:[...city.details??[],...extra]}:city
}
