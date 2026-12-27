import type {Building,City,Point} from '../../types.ts'

// Серікова, 28 and 30 with the mill beside them (#227). OSM joins the Koop
// mansion, which is the TB dispensary, and the office at 30 into one outline,
// and the painted silo and the low blue house into another.
export const mansionId=379448270,officeId=-379448270
export const greenSiloId=379448345,blueHouseId=-379448345,greySiloId=379448359

/** Metres along the street front and into the yard, from its western corner. */
export type Frame=(t:number,d:number)=>Point
const frame=([x,z]:Point,[u,v]:Point):Frame=>(t,d)=>[x+t*u-d*v,z+t*v+d*u]
export const street=frame([5766.96,5401.25],[.9222,.3867])
export const mill=frame([5828.69,5411.96],[.9252,.3795])

/** Along the street: gabled bay, corner turret, then the gap before No. 30. */
export const bay=[6,15] as const,chamfer=2.2,mansionEnd=34,officeFrom=36.4,officeTo=55.9
const depth=15.15,houseEnd=26,stripEnd=70.4,stripDepth=11.4

export function withSerikova(city:City):City{
  const old=city.buildings.find(b=>b.id===mansionId),strip=city.buildings.find(b=>b.id===greenSiloId)
  if(!old||!strip||city.buildings.some(b=>b.id===officeId))return city
  const ring=(f:Frame,p:Point[])=>p.map(q=>f(...q))
  const mansion:Building={...old,number:'28',levels:2,height:8.5,p:ring(street,[
    [mansionEnd,0],[bay[1],0],[bay[1],-1],[bay[0],-1],[bay[0],0],[chamfer,0],[0,chamfer],[0,depth],
    [13.4,depth],[13.4,30.7],[26.7,30.7],[26.7,depth],[mansionEnd,depth]])}
  const office:Building={id:officeId,type:'office',number:'30',levels:2,height:8.6,p:ring(street,[
    [officeTo,0],[officeFrom,0],[officeFrom,34.5],[50.3,34.5],[50.3,depth],[officeTo,depth]])}
  const silo:Building={...strip,type:'industrial',levels:1,height:29,p:ring(mill,[
    [stripEnd,0],[houseEnd,0],[houseEnd,stripDepth],[stripEnd,stripDepth]])}
  const house:Building={id:blueHouseId,type:'industrial',levels:3,height:9,p:ring(mill,[
    [houseEnd,0],[0,0],[0,stripDepth],[houseEnd,stripDepth]])}
  return {...city,buildings:[...city.buildings.map(b=>b===old?mansion:b===strip?silo:
    b.id===greySiloId?{...b,type:'industrial',levels:1,height:41}:b),office,house]}
}
