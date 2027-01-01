import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

// The old «54 магазин» shelter beside Charivna 159 faces the road.
// The October 2016 stop pin farther west remains in the route network.
const angle=Math.atan2(-175.4,257.32),c=Math.cos(angle),s=Math.sin(angle)
function at(u:number,v:number):Point{
  return [9173+u*c-v*s,587+u*s+v*c]
}
const shelter:MapDetail={id:'charivna/54',kind:'shelter',angle,p:[at(2.4,0)],estimated:true}
const stall:MapDetail={id:'charivna/54/kiosk',kind:'kiosk',angle,p:[at(-2.35,0)],estimated:true,
  size:{width:4.1,depth:2.3},area:9.43,booth:{trade:'grocery',look:{
    frame:0xe6ebde,body:0xf3f3e9,lower:0x469c90,hatch:true,height:2.62,sill:.92,
    sign:'grey',display:['drinks','snacks'],awning:undefined,extra:undefined,canopy:false}}}

function strip(id:number,left:number,right:number,back:number,front:number):Area{
  return {id,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(left,back),at(right,back),at(right,front),at(left,front)]}
}

export function withCharivnaStop(city:City):City{
  if(!city.buildings.some(b=>b.id===158438533)||city.details?.some(d=>d.id===shelter.id))return city
  return {...city,details:[...city.details??[],shelter,stall],areas:[...city.areas,
    strip(-41959145961,-9,11,-2.4,4.5),
    strip(-41959145962,-8.8,-6.6,-15,-2.4),
    strip(-41959145963,8,10.4,-35,-2.4)]}
}
