import type {City} from '../../types.ts'
import {random} from '../../geography.ts'

// The square above the cascade is mapped as a bare parking lot, without a
// surface or access tag, with a street looped inside it. Photos show one open
// sheet of asphalt, kerbs only at the outer edge, covered with the circles of
// sliding cars (docs/places/rainbow-cascade.md). Without the tags a car drives
// it as soil and cannot hold a slide.
const lot=17636826,loop=1436487863

// Where people circle is known, each single circle is not.
function circles(){
  const roll=random(lot),list=[]
  for(const [x,z,n] of [[567,1540,9],[557,1562,6],[589,1533,5],[575,1572,4],[541,1553,3]])for(let i=0;i<n;i++)
    list.push({x:x+(roll()-.5)*9,z:z+(roll()-.5)*9,r:4.2+roll()*5.2,from:roll()*Math.PI*2,sweep:2.6+roll()*3.6})
  return list
}

export function withRainbowSquare(city:City):City{
  const i=city.areas.findIndex(a=>a.parking?.id===lot)
  if(i<0)return city
  const areas=[...city.areas]
  areas[i]={...areas[i],parking:{access:'yes',surface:'asphalt',...areas[i].parking!,circles:circles()}}
  return {...city,areas,roads:city.roads.map(r=>r.id===loop?{...r,open:areas[i].p}:r)}
}
