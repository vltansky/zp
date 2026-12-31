import type {TreeRow} from '../../treeSurvey.ts'
import type {City,Point} from '../../types.ts'
import {college} from '../entrances/hydroCollege.ts'

// Two lines of trees flank the existing paved square, see the 2014 view.
export function withHydroCollege(city:City):City{
  const trees=city.trees
  if(trees?.rows?.some(r=>r.id===-college))return city
  const b=city.buildings.find(b=>b.id===college)
  if(!b)return city
  const [x,z]=b.p[17],[a,d]=b.p[16],length=Math.hypot(a-x,d-z)
  const u=(a-x)/length,v=(d-z)/length
  const rows=[-1,1].map((s,i):TreeRow=>{
    const at=(depth:number):Point=>[(a+x)/2+s*15*u-v*depth,(d+z)/2+s*15*v+u*depth]
    return {id:-college-i,form:'unknown',p:[at(2),at(24)],
      stems:[2,9,16,23].map((t,j)=>[...at(t),j===1?14:10,j===1?4.2:6.7])}
  })
  // Flight clearance must include the tower. The different roof planes
  // preclude a helicopter landing on the footprint as a single flat deck.
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,type:'college',name:'Запорізький гідроенергетичний коледж',levels:4,height:26,roof:'gabled'}
  return {...city,buildings,trees:trees&&{...trees,rows:[...trees.rows??[],...rows]}}
}
