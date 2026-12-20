import {campus71} from './threeSchoolPlans.ts'
import {lyceum79Campus} from '../quarter20.ts'
import type {City,Point} from '../types.ts'
import type {MapDetail} from '../mapDetail.ts'

// The two yards follow the same street grid. The historic imagery gives
// the clearings, while the player recalled the sports, not the dimensions.
const angle=Math.atan2(-.781,.625),c=Math.cos(angle),s=Math.sin(angle)
function offset([x,z]:Point,u:number,v:number):Point{
  return [x+u*c-v*s,z+u*s+v*c]
}

function pitch(site:string,point:Point,sport:'soccer'|'basketball'):MapDetail{
  const [length,width]=sport==='soccer'?[40,20]:[26,14]
  const a=length/2+1,b=width/2+1
  return {id:'campus/'+site+'/'+sport,kind:'pitch',sport,surface:sport==='soccer'?'grass':'asphalt',
    court:{point,angle,length,width},
    p:[offset(point,-a,-b),offset(point,a,-b),offset(point,a,b),offset(point,-a,b)]}
}

const grounds=new Map([
  [lyceum79Campus,[
    pitch(lyceum79Campus,offset([828,355],-8,-8),'soccer'),
    pitch(lyceum79Campus,offset([828,355],-2,16),'basketball')
  ]],
  [campus71,[
    pitch(campus71,offset([1050,750],-18,0),'soccer'),
    pitch(campus71,offset([1050,750],22,0),'basketball')
  ]]
])

export function withSchoolPitches(city:City):City{
  const extra:MapDetail[]=[]
  for(const site of city.campuses??[]){
    const pitches=grounds.get(site.id)
    if(!pitches)continue
    for(const pitch of pitches)if(!city.details?.some(d=>d.id===pitch.id))extra.push(pitch)
  }
  return extra.length?{...city,details:[...city.details??[],...extra]}:city
}
