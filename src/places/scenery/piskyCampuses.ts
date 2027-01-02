import type {Front} from '../../institutionPlan.ts'
import type {Building,Campus,City,Point} from '../../types.ts'

export const school110=112565559,hospital7=214150917
const nursery285=113194782
const nurseryFence='osm/w113220519/2#0'

// The school entrance is recessed between the stair and the six-bay wing.
// At the hospital the front building is smaller than the ward behind it.
// The nursery walk enters the court between the two wings. See docs/places/pisky.md.
const fronts=new Map([
  ['w112565567',{id:school110,count:29,start:18,end:17,offset:null,width:6,out:1.6}],
  ['w214150911',{id:hospital7,count:4,start:0,end:3,offset:24.7,width:9,out:1.8}],
  ['w113220519',{id:nursery285,count:52,start:22,end:21,offset:4.4,width:5.6,out:1.2}],
])

export function piskyEntry(c:Campus,members:{b:Building}[]){
  const site=fronts.get(c.id)
  if(!site)return
  const building=members.find(({b})=>b.id===site.id)?.b
  if(!building||building.p.length!==site.count)return
  const a=building.p[site.start],b=building.p[site.end]
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const at=site.offset??length/2
  const front:Front={a,b,at,width:site.width,out:site.out,
    door:[a[0]+at*dx/length,a[1]+at*dz/length],normal:[-dz/length,dx/length]}
  return {building,front}
}

// The eastern fence is in the map itself, so the campus generator cannot cut it.
export function withPiskyGate(city:City):City{
  const fence=city.details?.find(d=>d.id===nurseryFence)
  if(!fence||fence.p.length!==2||!city.buildings.some(b=>b.id===nursery285))return city
  const [a,b]=fence.p
  if(a[1]>7189||b[1]<7194)return city
  const at=(z:number):Point=>[a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z]
  const north={...fence,p:[a,at(7189)]}
  const south={...fence,id:nurseryFence+'/south',p:[at(7194),b]}
  return {...city,details:city.details!.map(d=>d===fence?north:d).concat(south)}
}
