import type {MapDetail} from '../../mapDetail.ts'
import {streetFridges} from '../../fridgePlan.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// Corners tagged in issues #112, #125, #127, #128, #154 and #159 where the
// August 2016 panoramas show something else than the map data. Positions come
// from bearings and the ground line in one frame, so expect one to two metres.
export const domovychokId=-1328912592
const stationShop=354865183,stationRoof=1585450814

// ЗНП, Перемоги 54. OSM outlines the roof on posts as one more building.
function station(city:City):City{
  const roof=city.buildings.find(b=>b.id===stationRoof),shop=city.buildings.find(b=>b.id===stationShop)
  if(!roof||!shop)return city
  const p:Point=[403.9,861.8],end:Point=[414.7,870.6],angle=Math.atan2(end[1]-p[1],end[0]-p[0])
  const width=Math.hypot(end[0]-p[0],end[1]-p[1]),depth=17.2,c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[p[0]+c*u-s*v,p[1]+s*u+c*v]
  const detail:MapDetail={id:'fuel/'+stationRoof,kind:'fuel_canopy',p:[p,end,at(width,depth),at(0,depth)],
    fuel:{p,angle,width,depth,livery:'grey',fixtures:[
      ...[4.2,10.2].flatMap(u=>[4.6,12.4].map(v=>({kind:'pump' as const,p:at(u,v),width:2.25,depth:1.16}))),
      {kind:'pylon',p:[391.4,853],width:.65,depth:1.25}]}}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',p:[
    [392.5,846.5],[399,852],[421,869.5],[426,874.5],[417,881],[404,893],[381,879]]}
  return {...city,areas:[...city.areas,paving],details:[...city.details??[],detail],
    buildings:city.buildings.filter(b=>b!==roof).map(b=>b===shop?{...b,levels:1,height:3.7}:b)}
}

// «Домовичок», Сталеварів 12А: a pale rendered pavilion with a rounded end.
export const domovychok={front:[1137.4,466.1] as Point,ahead:[.682,-.731] as Point,half:2.65,length:9.6}
export function pavilionPoint(u:number,d:number):Point{
  const {front:[x,z],ahead:[a,b]}=domovychok
  return [x+a*d-b*u,z+b*d+a*u]
}
function pavilion():Building{
  const {half,length}=domovychok
  return {id:domovychokId,type:'yes',levels:1,height:4.06,
    p:[pavilionPoint(-half,1.5),pavilionPoint(-half*.72,.42),pavilionPoint(-half*.27,0),pavilionPoint(half*.27,0),
      pavilionPoint(half*.72,.42),pavilionPoint(half,1.5),pavilionPoint(half,length),pavilionPoint(-half,length)]}
}

const tones=new Map([[47497174,'#a9c6cf'],[47497173,'#a9c6cf'],[47497162,'#97a6b0']])

export function withPanoramaCorners(city:City):City{
  if(city.buildings.some(b=>b.id===domovychokId))return city
  city=station(city)
  const details:MapDetail[]=[]
  if(city.buildings.some(b=>b.id===47497173)){
    city={...city,buildings:city.buildings.map(b=>tones.has(b.id)?{...b,colour:tones.get(b.id)}:b)}
    details.push(
      ...streetFridges('stalevariv/112',[[731.6,959.1,-1.36,'pepsi'],[731.75,958.35,-1.36,'cola'],[731.9,957.6,-1.36,'cola']]),
      ...streetFridges('peremohy/127',[[663.1,1068.2,2.304,'white'],[662.57,1068.8,2.304,'white'],[662.04,1069.4,2.304,'pepsi'],
        [661.5,1070,2.304,'green'],[660.97,1070.6,2.304,'green']]))
  }
  const beside=city.buildings.some(b=>b.id===1328912591)
  return {...city,buildings:beside?[...city.buildings,pavilion()]:city.buildings,
    areas:beside?[...city.areas,{type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[pavilionPoint(-6.5,-4),pavilionPoint(6.5,-4),pavilionPoint(6.5,12),pavilionPoint(-6.5,12)]}]:city.areas,
    details:[...city.details??[],...details]}
}
