import type {City,Point,Road} from '../../types.ts'

// The two sets of surviving sidings in the 2017 aerial. Stop at the
// visible ends before the unresolved turnouts. See docs/places/demokratychna-depot.md.
const hall=311086242,shed=1251127685
const u=.931,v=Math.sqrt(1-u*u)
const at=(across:number,along:number):Point=>[2412.78+u*across+v*along,-4902.72-v*across+u*along]
export const depotSidings:Road[]=[
  [-8,-99,21],[-13.5,-100,34],[-19,-101,87],[-24.5,-101,99],[-30,-101,105],[-35.5,-101,110],
  [29,-18,38],[34.5,-18,43],[40,-18,47],[45.5,-18,54],[51,-18,58],[56.5,-18,60],
].map(([a,start,end],i)=>({id:-31108624201-i,type:'tram',w:2.65,gauge:1524,tramPower:'no',yard:true,
  p:[at(a,start),at(a,end)]}))

export function withDemokratychnaDepot(city:City):City{
  if(!city.buildings.some(b=>b.id===hall&&b.p.length===12)||city.roads.some(r=>r.id===depotSidings[0].id))return city
  const buildings=city.buildings.map(b=>{
    if(b.type!=='yes'||b.levels!=null||b.height!=null)return b
    if(b.id===hall)return {...b,type:'industrial',levels:1,height:9,roof:'flat'}
    if(b.id===shed&&b.p.length===6)return {...b,type:'industrial',levels:1,height:4.6,roof:'flat'}
    return b
  })
  return {...city,buildings,roads:[...city.roads,...depotSidings]}
}
