// The river polygon follows both banks through the culvert. Cut each long
// bank chord at the two mouths before water, shore paint and collision split.
import source from '../../../data/serednia.json' with {type:'json'}
import type {City,Point} from '../../types.ts'

const [x,z]=source.west,dx=source.east[0]-x,dz=source.east[1]-z
const length=Math.hypot(dx,dz),u=dx/length,v=dz/length
const end=length+source.extension

function bank(a:Point,b:Point){
  const s=(a[0]-x)*u+(a[1]-z)*v,t=(b[0]-x)*u+(b[1]-z)*v
  if(Math.min(s,t)>=0||Math.max(s,t)<=end)return
  const at=(d:number):Point=>[a[0]+(b[0]-a[0])*(d-s)/(t-s),a[1]+(b[1]-a[1])*(d-s)/(t-s)]
  const west=at(0),east=at(end)
  if([west,east].every(([a,b])=>Math.abs((a-x)*v-(b-z)*u)<6))return {west,east,upstream:s>t}
}

export function withSerednia(city:City):City{
  if(!city.roads.some(r=>r.id===source.road))return city
  for(let k=0;k<city.areas.length;k++){
    const area=city.areas[k]
    if(area.type!=='water')continue
    const p=area.p
    for(let i=0;i<p.length-1;i++){
      const south=bank(p[i],p[i+1])
      if(!south?.upstream)continue
      for(let j=i+1;j<p.length-1;j++){
        const north=bank(p[j],p[j+1])
        if(!north||north.upstream)continue
        const main={...area,p:[...p.slice(0,i+1),south.east,north.east,...p.slice(j+1)]}
        const pocket={type:'water',p:[south.west,...p.slice(i+1,j+1),north.west]}
        const areas=city.areas.slice()
        areas[k]=main
        areas.push(pocket)
        return {...city,areas}
      }
    }
  }
  return city
}
