import type {Building,Point} from './types.ts'
import {readings} from './housingReadings.ts'

// A heating tariff alone doesn't identify a building type. Use only the
// well separated ranges checked against labelled local buildings.
export function floorBand(rate:number,ratio:number){
  if(rate===175.10775&&ratio>=.98&&ratio<=1.72)return 2
  if(rate===67.50530){
    if(ratio>=3.02&&ratio<=4.03)return 5
    if(ratio>=5.21&&ratio<=6.63)return 9
  }
}

const residential=new Set(['apartments','residential','yes'])
export function estimatedFloors(b:Building){
  // Central 25 has no tagged level count. Listings give twelve
  // residential floors, while a photograph archive gives fourteen.
  const central=b.id===117092395&&b.number==='25'&&b.type==='apartments'
  const reading=readings.get(b.id)
  if((!reading&&!central)||b.levels!=null||b.height!=null||!residential.has(b.type))return
  let sum=0
  for(let i=0;i<b.p.length;i++){
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length]
    sum+=x*v-z*u
  }
  // Do not transfer a full-building measurement to one part after a map split.
  const area=Math.abs(sum)*.5
  if(central&&Math.abs(area-1254.86)<.55)return 12
  if(!reading)return
  const [number,footprint,heated,rate]=reading
  if(number!==b.number||Math.abs(area-footprint)>.55)return
  return floorBand(rate,heated/area)
}

const divnohorska=new Set([164372296,164372284,164372364])
const length=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

// No. 7A has two staircases. Its matching neighbours share the same service
// lane. The two positions along that wall are estimates, symmetric under reversal.
export function pairedStairs(b:Building,a:Point,end:Point){
  if(!divnohorska.has(b.id)||b.entrances?.length||estimatedFloors(b)!==2)return
  const w=length(a,end)
  if(w<31||w>35||a[0]+end[0]>b.p.reduce((sum,p)=>sum+p[0],0)/2)return []
  return [w*.25,w*.75]
}

export function roofWings(points:Point[]){
  const n=points.length
  if(n!==4&&n!==6)return []
  // The local depth axis of a Face points into a clockwise ring at negative
  // offsets. Reverse without mutating the survey shared by collisions and shops.
  const winding=points.reduce((s,[x,z],i)=>s+x*points[(i+1)%n][1]-z*points[(i+1)%n][0],0)
  const p=winding>0?points.slice().reverse():points
  const sides=p.map((a,i)=>({a,end:p[(i+1)%n],w:length(a,p[(i+1)%n])}))
  const wings:{a:Point;end:Point;depth:number}[]=[]
  for(const [i,{a,end,w}] of sides.entries()){
    const next=sides[(i+1)%n],prev=sides[(i+n-1)%n]
    const dot=(end[0]-a[0])*(next.end[0]-end[0])+(end[1]-a[1])*(next.end[1]-end[1])
    if(Math.abs(dot)>.10*w*next.w)return []
    const depth=Math.min(next.w,prev.w)
    if(w<18||depth<9||depth>16)continue
    if(n===4&&wings.length)continue
    if(n===6&&Math.max(next.w,prev.w)<19)continue
    wings.push({a,end,depth})
  }
  // Keep only the outside edges of the L. The inside legs terminate at the valley.
  return wings.sort((a,b)=>length(b.a,b.end)-length(a.a,a.end)).slice(0,n===4?1:2)
}

// Keep heads level along a sloping street. When the clear opening would be
// narrower vertically than a cellar light, leave the masonry uninterrupted.
export function clearSill(sill:number,height:number,grade:number){
  const start=Math.max(sill,grade+.36)
  if(sill+height-start>=.52)return start
}
