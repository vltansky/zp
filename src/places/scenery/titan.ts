import type {Site} from '../../landmarks.ts'
import type {City,Elevation,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

// docs/places/titan.md. Follow the long straight of the mapped oval.
// Positive z runs downfield to the south-east, x towards the road.
export const titan:Point=[4392,-4474]
const yaw=Math.atan2(35.31,93.58),c=Math.cos(yaw),s=Math.sin(yaw)
export const atTitan=(x:number,z:number):Point=>[titan[0]+c*x+s*z,titan[1]-s*x+c*z]
const pitch:MapDetail={
  id:'titan/football',kind:'pitch',sport:'soccer',surface:'grass',estimated:true,
  p:[atTitan(-31,-53),atTitan(31,-53),atTitan(31,53),atTitan(-31,53)],
  court:{point:titan,angle:Math.PI/2-yaw,length:102,width:60}
}
export const titanCampus='w82513557'
export const titanGate:Point=[4371,-4554.7]
export const hasTitan=(city:City)=>city.campuses?.some(c=>c.id===titanCampus)
export function withTitan(city:City):City{
  if(!hasTitan(city)||city.details?.some(d=>d.id===pitch.id))return city
  return {...city,areas:[...city.areas,{type:'pitch',p:pitch.p}],details:[...city.details??[],pitch]}
}

// Estimate the split from the transverse aisles. At 55 cm per place the
// two banks hold about 2000 spectators without modelling individual chairs.
const sectors=[-40,-20,0,20,40],half=9.2,rows=6,step=.78
const bank=35.25
export function titanBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const side of [-1,1])for(const z of sectors){
    // Keep the ends square enough to leave a walkway between sectors.
    for(const offset of [-1.56,0,1.56]){
      const x=side*bank+offset
      line(atTitan(x,z-half+.78),atTitan(x,z+half-.78),.78)
    }
  }
}

export function titanStands(height:Elevation,site:Site){
  site.at(titan[0],0,titan[1],yaw)
  for(const side of [-1,1])for(const z of sectors){
    const grade=height(...atTitan(side*bank,z))
    for(let row=0;row<rows;row++){
      const x=side*(bank+(row-(rows-1)/2)*step)
      const rise=.32+row*.34
      site.put(x,grade+(rise-.24)/2,z,step,rise+.24,2*half,0xa19a8e)
      site.put(x-side*.14,grade+rise+.055,z,.47,.11,2*half,0x856040)
    }
  }
}
