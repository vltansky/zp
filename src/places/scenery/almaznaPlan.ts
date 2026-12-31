import type {Building,City,Point} from '../../types.ts'

export const market=831778506
// Along the Almazna pavement from the NW corner, then back toward the palace.
export function boothPoint(s:number,d:number):Point{
  return [2794.79+.926005*s+.377511*d,-5126.82-.377511*s+.926005*d]
}

// Roof groups, approximate after matching the Aug 2017 and winter views to
// the palace and the crossing. Leave the centre of the former slab open.
export const shops=[
  {id:market,left:5,right:16,near:5,far:12,height:3.22,front:1},
  {id:-market,left:49,right:62,near:5,far:12,height:3.02,front:1},
  {id:-market-1,left:6,right:14,near:21,far:29,height:3.07,front:2},
  {id:-market-2,left:18,right:29,near:23,far:30,height:3.28,front:3},
  {id:-market-3,left:32,right:38,near:23,far:30,height:3.04,front:3},
  {id:-market-4,left:43,right:55,near:23,far:30,height:3.32,front:3},
  {id:-market-5,left:58,right:66,near:21,far:29,height:3.02,front:2}
]

export function withAlmaznaMarket(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===market&&b.amenity==='marketplace'&&b.p.length===4)
  if(i<0||city.buildings.some(b=>b.id===-market))return city
  const site=city.buildings[i]
  if(Math.hypot(site.p[0][0]-2794.79,site.p[0][1]+5126.82)>1)return city
  const buildings=city.buildings.slice()
  const rows:Building[]=shops.map(({id,left,right,near,far,height})=>({
    ...(id===market?site:{}),id,type:'retail',height,levels:1,
    p:[boothPoint(left,near),boothPoint(right,near),boothPoint(right,far),boothPoint(left,far)]
  }))
  buildings[i]=rows[0]
  buildings.push(...rows.slice(1))
  return {...city,buildings,areas:[...city.areas,{id:-market,type:'pedestrian',use:'forecourt',
    surface:'paving_stones',p:[boothPoint(0,-2),boothPoint(79,-2),boothPoint(79,33),boothPoint(1,33)]}]}
}
