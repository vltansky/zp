import type {City,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

export const glassOffice=93_000_041_661
// The green-grey pavilion stands across the reservation by Diahonalna 7A.
// Both shelters have a centre post under their thin fascia.
const shelters:MapDetail[]=[
  {kind:'shelter',id:'glass/south',p:[[1945.55,-1171.9]],angle:Math.atan2(304.01,-183.78),estimated:true,
    material:'corrugated_metal',shelterFrame:{panel:0x3b80b9,rail:0xf5d74b,centrePost:true,stripe:true}},
  {kind:'shelter',id:'glass/north',p:[[1931.1,-1216.4]],angle:Math.atan2(-69.69,38.58),estimated:true,
    material:'corrugated_metal',shelterFrame:{panel:0x989b99,rail:0x92b93c,centrePost:true}},
  // The next public waiting area on the same carriageway of Diahonalna.
  {kind:'shelter',id:'zaporizhkoks/grey',p:[[2228.83,-1647.8]],angle:Math.atan2(163.42,-97.18),
    estimated:true,material:'corrugated_metal'},
  {kind:'shelter',id:'zaporizhkoks/yellow',p:[[2225.77,-1642.64]],angle:Math.atan2(163.42,-97.18),
    estimated:true,material:'corrugated_metal'},
]
// Gaps between whitewashed trunks at the south shelter in May 2016.
export const glassTrees:Point[]=[[1948,-1176.9],[1953.4,-1176.5],[1956.4,-1171.4],[1955,-1164],[1951,-1159],[1947,-1152],[1946,-1145]]

export function withGlassOffice(city:City):City{
  // The roadside shelters are documented independently of the office.
  // Its roof is carried only in the supplemental building survey.
  if(!city.roads.some(r=>r.id===132637605)||city.details?.some(d=>d.id===shelters[0].id))return city
  const i=city.buildings.findIndex(b=>b.id===glassOffice)
  const buildings=i<0?city.buildings:city.buildings.slice()
  if(i>=0&&buildings[i].type==='industrial')buildings[i]={...buildings[i],type:'office',levels:2,height:8.2,material:'render',roof:'flat'}
  return {...city,buildings,details:[...city.details??[],...shelters]}
}
