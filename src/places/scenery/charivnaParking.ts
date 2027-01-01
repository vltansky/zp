import type {Area,City,Point} from '../../types.ts'
import type {Lot} from '../../parking.ts'

// Positions along and across the street. These are representative occupied
// bays, not counts of vehicles or a claim about capacity. See charivna-44.md.
const c=.83,s=Math.sqrt(1-c*c)
const along=(x:number,z:number)=>(a:number,d:number):Point=>[x+c*a+s*d,z-s*a+c*d]
const avenue=along(8360.47,1157.01)
const shops=along(9246.12,547.86)
function row(at:typeof shops,offset:number,bays:number[]):Lot['cars']{
  return bays.map(u=>[...at(u,offset),Math.atan2(-c,s)])
}
const strip:Lot={id:-84551106,surface:'asphalt',cars:[
  ...row(avenue,4,[74,80,85,96,104,119,127,141,155,162]),
  ...row(avenue,19,[83,87,100,112,116,130,144,153,167])
]}
// The small apron is open on the road side, with an aisle behind the row
// joining the service drive at the eastern end.
const apron:Area={type:'parking',p:[shops(-33,6),shops(1,6),shops(1,19),shops(-33,19)],
  parking:{id:-92370563,access:'yes',surface:'asphalt',cars:row(shops,9.8,[-29,-25.8,-22.6,-19.4,-9.8,-6.6])}}

export function withCharivnaParking(city:City):City{
  const stripIndex=city.areas.findIndex(a=>a.type==='parking'&&!a.parking&&a.p[0]?.[0]===8378.53&&a.p[0][1]===1185.02)
  const add=city.roads.some(r=>r.id===1095905039)&&!city.areas.some(a=>a.parking?.id===apron.parking!.id)
  // At No. 62 the mapped access stops short of the wash bays.
  const wash=city.roads.some(r=>r.id===476436606)&&!city.areas.some(a=>a.id===-476436607)
    ?city.buildings.find(b=>b.id===476436607):undefined
  if(stripIndex<0&&!add&&!wash)return city
  const areas=city.areas.slice()
  if(stripIndex>=0)areas[stripIndex]={...areas[stripIndex],parking:strip}
  if(add)areas.push(apron)
  if(wash)areas.push({id:-wash.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[wash.p[0],wash.p[1],[8582.16,1050.16],[8551.87,1071.07]]})
  return {...city,areas}
}
