import type {MapDetail} from '../../mapDetail.ts'
import type {City,Point} from '../../types.ts'

// Existing homeSurvey roof, confirmed by Wikimapia 13688699 and Wayback 11351.
export const clinic=93_000_024_082
// Concrete enclosure estimated from the grove edges. Leave the eastern drive
// to the highway open. The trees obscure individual posts in the aerial.
export const clinicFirs:Point[]=[[4886,-3267],[4887,-3261]]
export const boundary:Point[]=[[4899,-3263],[4891,-3287],[4833,-3267],[4851,-3218],[4909,-3239],[4903,-3253]]

export function withVodolikarnia(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===clinic)
  if(i<0||city.buildings[i].type!=='industrial')return city
  const buildings=city.buildings.slice(),b=buildings[i]
  // Reverse the survey winding so edge 0 faces the south portico and
  // the entrance frames and the renderer share the same outward normal.
  buildings[i]={...b,p:b.p.slice().reverse(),type:'clinic',levels:2,height:9.8,
    roof:'hipped',material:'brick',abandoned:true,name:'Водолікарня'}
  const fence:MapDetail={id:'vodolikarnia/perimeter',kind:'wall',p:boundary,height:1.85,estimated:true}
  // Short paved strip at the foot of the steps in the 2014 front view.
  return {...city,buildings,details:[...city.details??[],fence],areas:[...city.areas,
    {type:'pedestrian',use:'forecourt',surface:'concrete',
      p:[[4867.3,-3239.1],[4876.6,-3242.3],[4877.4,-3240],[4868.1,-3236.8]]}]}
}
