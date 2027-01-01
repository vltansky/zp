import {boiler,office,streetFrame} from './shkilnaDepotPlan.ts'
import type {Interior} from '../../retail.ts'
import type {Building,City,Point} from '../../types.ts'

// Шкільна, 7: a 137 m five-storey large-block house parallel to the street.
// Measured on eight street panoramas of July 2015. See docs/places/shkilna.md.
export const shkilna7=52500968

// Metres along the street wall from its north-western corner. The stairs come
// in mirrored pairs, 14.4 m apart inside a pair and 20 m between pairs.
export const stairs=[10,24.4,44.5,58.9,79.1,93.5,113.6,128] as const

export interface Shop {from:number;to:number;steps:number;base:number;fascia:number;goods:Interior;name?:string}
export const shops:readonly Shop[]=[
  {from:25.6,to:34.8,steps:30.1,base:0x6b3a2c,fascia:0x84402d,goods:'showroom',name:'ДВЕРІ'},
  {from:35.4,to:43.6,steps:40.6,base:0x4d8a64,fascia:0x96302a,goods:'devices',name:'ТВІЙ ДІМ'},
  {from:59.9,to:69.6,steps:64.5,base:0x6e2b28,fascia:0xb4ac98,goods:'general'},
  {from:80.4,to:87,steps:82.9,base:0x5b3a33,fascia:0xc7c4ba,goods:'toys'},
  {from:95.4,to:104.6,steps:100.4,base:0x7d4534,fascia:0x9db04a,goods:'toys',name:'ИСТОЧНИК'},
  {from:120.3,to:126.4,steps:122.6,base:0x5a3b38,fascia:0xb22c6b,goods:'cosmetics'}
]
export const reach={shop:1.2,steps:1.5,stepWidth:2.2}

// The street side faces south-west. The ring may be stored either way round.
export function streetEdge(p:readonly Point[]){
  let best=0,score=-Infinity
  const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]
    if(Math.hypot(b[0]-a[0],b[1]-a[1])<100)continue
    const value=(cx-(a[0]+b[0])/2)*.785+((a[1]+b[1])/2-cz)*.62
    if(value>score){score=value;best=i}
  }
  return best
}

function streetPoint(p:readonly Point[],s:number):Point{
  const edge=streetEdge(p),a=p[edge],b=p[(edge+1)%p.length]
  const [from,to]=a[0]<b[0]?[a,b]:[b,a],w=Math.hypot(to[0]-from[0],to[1]-from[1])
  return [from[0]+(to[0]-from[0])*s/w,from[1]+(to[1]-from[1])*s/w]
}

export function withShkilna(city:City):City{
  const block=city.buildings.find(b=>b.id===shkilna7)
  if(!block||block.p.length!==4||block.entrances?.length)return city
  // Stair doors open straight onto the street, none are mapped.
  const entrances=stairs.map(s=>streetPoint(block.p,s))
  const door=(p:readonly Point[],s:number):Point=>{
    const {edge,length,forward}=streetFrame(p),a=p[edge],b=p[(edge+1)%p.length],t=(forward?s:length-s)/length
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  }
  return {...city,buildings:city.buildings.map((b):Building=>b===block?{...b,entrances}:
    b.id===office?{...b,entrances:[door(b.p,8.9)]}:b.id===boiler?{...b,entrances:[door(b.p,3.4)]}:b)}
}
