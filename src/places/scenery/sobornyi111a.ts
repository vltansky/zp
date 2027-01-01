import type {Area,City,Point} from '../../types.ts'
import type {Solid} from '../place.ts'

export const bank111a=300601889
// Two supports under the bow and one at either end of the projecting glass.
export const columns:Solid[]=[[-14.8,1.12,.58,.58],[-5.34,2.52,.74,.74],[5.34,2.52,.74,.74],[14.8,1.12,.58,.58]]

export function withSobornyi111a(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===bank111a),bank=city.buildings[i]
  if(!bank||bank.amenity!=='bank'||bank.levels!=null||bank.p.length!==4||
    bank.p[2][0]!==3526.6||bank.p[1][1]!==2169.84)return city
  const buildings=city.buildings.slice()
  buildings[i]={...bank,type:'office',levels:5,height:18.6,roof:'flat',material:'cladding'}
  const [x,z]=bank.p[2],[a,b]=bank.p[1],w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  const apron:Area={id:-bank111a,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[at(0,-.12),at(w,-.12),at(w,3.2),at(w-8,3.2),at(w-8,10),at(8,10),at(8,3.2),at(0,3.2)]}
  // The two approaches flank a planted strip. Tie their far ends to
  // the avenue footway, keeping the public path and trees in place.
  const path=city.roads.find(r=>r.id===162954023)
  const areas=[...city.areas,apron]
  if(path?.p.some(([x,z])=>x===3552.36&&z===2163.37)){
    const curb=(s:number)=>at(s,39.3-(s-6.9)*.639)
    for(const s of [10.5,20.5])areas.push({type:'pedestrian',surface:'paving_stones',
      p:[at(s-1.25,9.9),at(s+1.25,9.9),curb(s+1.25),curb(s-1.25)]})
  }
  return {...city,buildings,areas}
}
