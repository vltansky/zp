import type {Area,Building,City,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

// View west from the tram stop. u runs along the kerb to the right,
// t from the centre of the outbound carriageway up the avenue.
const angle=Math.atan2(-129.96,78.97)
const dx=Math.cos(angle),dz=Math.sin(angle)
export const avenue=(u:number,t:number):Point=>[2330.7+dx*u+dz*t,-1881.51+dz*u-dx*t]
const rectangle=(l:number,r:number,a:number,b:number)=>[avenue(r,a),avenue(l,a),avenue(l,b),avenue(r,b)]
export const skyline=-20996305,walk=-34772212
export const zebra=avenue(-3.36,0)
const front:Building={id:skyline,type:'industrial',levels:1,height:27.5,
  p:rectangle(-13,13,174,198)}
const shelters:MapDetail[]=[-8.4,8.4].map(u=>({kind:'shelter',material:'blue_frame',
  id:'ferroalloys/'+u,estimated:true,angle,p:[avenue(u,6.5)]}))
const paving:Area[]=[
  rectangle(-5.1,-1.62,8.3,129),
  rectangle(-12,12,3.45,8.3),
  rectangle(1.62,5.1,8.3,129),
  rectangle(-5.1,5.1,129,135),
].map((p,i)=>({id:walk-i,type:'pedestrian',use:'forecourt',surface:'asphalt',p}))

export function withFerroalloys(city:City):City{
  if(!city.roads.some(r=>r.id===36577565)||city.buildings.some(b=>b.id===skyline))return city
  const items=city.items.some(i=>i.type==='crossing'&&Math.hypot(i.p[0]-zebra[0],i.p[1]-zebra[1])<4)
    ?city.items:[...city.items,{type:'crossing',node:walk,p:zebra,markings:'dashes',crossing:'traffic_signals'}]
  return {...city,items,buildings:[...city.buildings,front],areas:[...city.areas,...paving],
    details:[...city.details??[],...shelters]}
}

// Keep only the documented central planting between the twin paths.
// Side trees are retained beyond their edges.
export function clearAvenue(x:number,z:number){
  if(x<2200||x>2334||z< -1960||z> -1870)return false
  const u=x-2330.7,v=z+1881.51,t=u*dz-v*dx
  return t>3&&t<136&&Math.abs(u*dx+v*dz)<6.4
}
