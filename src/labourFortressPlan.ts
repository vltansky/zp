import {terrainStep,terrainY} from './lawnField.ts'
import type {City,Point} from './types.ts'

// The Soviet brick play fortress in the lower Labour Glory park, opposite
// the former «Россия» restaurant. Demolished 15.06.2015 (ZaBor, 16.06.2015).
// The hilltop playground OSM 1158144378 replaced it in August 2015 on the
// same mound, so its outline sets the walls. Wikimapia 16646008 puts the
// fortress inside the same bounds. Heights, towers and gates follow one
// undated photo of the ruin; sizes are estimates. Notes: docs/places/labour-fortress.md
export const lateFortressPlayground='osm/w1158144378'
export const fortressRing:Point[]=[
  [557.72,351.21],[553.53,341.51],[554.62,331.42],[562.08,330.15],[564.13,329.79],
  [570.14,334.31],[569.83,340.46],[569.53,346.36],[565.35,350.94],
]
const fortressCentre:Point=[562,341]
// Three mapped spurs end on the ring. The west one meets the arched
// gate tower; the north and east spurs get plain breaches.
export const fortressGate={at:1,width:3.4,depth:2.1,height:3.05}
const fortressBreaches=[3,6]
const breachWidth=1.5
export const fortressTowers=[0,2,5,8]
export const towerSize=2.5,towerHeight=2.55
export const wallHeight=1.65,wallThickness=.5,merlonHeight=.45
// The plateau sits this far above the original grade at the centre. The
// 25 m DEM does not resolve the mound; ZaBor mentions paving around it.
export const moundRise=1.45
const moundApron=2.2,moundSlope=6.5

const inset=(p:Point):Point=>{
  const dx=fortressCentre[0]-p[0],dz=fortressCentre[1]-p[1],d=Math.hypot(dx,dz)
  return [p[0]+dx/d*.35,p[1]+dz/d*.35]
}
export const wallRing=fortressRing.map(inset)

function edgeDistance(x:number,z:number,ring:Point[]){
  let best=Infinity,inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j],[bx,bz]=ring[i]
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
    const ex=bx-ax,ez=bz-az,t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)))
    best=Math.min(best,Math.hypot(x-ax-t*ex,z-az-t*ez))
  }
  return inside?-best:best
}

type Ground=(x:number,z:number)=>number
const left=532,north=308,span=64
// Lift the four-metre terrain vertices to a level plateau over the ring
// and its apron, easing back to the original grade down the slope.
export function fortressGrade(surface:Ground):Ground{
  const top=surface(...fortressCentre)+moundRise
  const n=span/terrainStep+1,lifts=new Float32Array(n*n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=left+i*terrainStep,z=north+j*terrainStep
    const d=edgeDistance(x,z,fortressRing)-moundApron
    const t=Math.max(0,Math.min(1,1-d/moundSlope))
    lifts[j*n+i]=Math.max(0,top-surface(x,z))*t*t*(3-2*t)
  }
  return (x,z)=>x<=left||x>=left+span||z<=north||z>=north+span?0:
    terrainY(x-left,z-north,n-1,i=>lifts[i])
}

// Wall runs between towers, gate and breaches, as [start,end] on each edge.
export function wallRuns(){
  const runs:[Point,Point][]=[]
  const n=wallRing.length
  for(let i=0;i<n;i++){
    const a=wallRing[i],b=wallRing[(i+1)%n]
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const cut=(k:number)=>fortressTowers.includes(k)?towerSize/2:
      k===fortressGate.at?fortressGate.width/2:fortressBreaches.includes(k)?breachWidth/2:wallThickness/2
    const s=cut(i)/len,e=1-cut((i+1)%n)/len
    if(e>s)runs.push([[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s],[a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e]])
  }
  return runs
}

// Yaw for a corner piece: local +X runs along the wall, local +Z faces out.
export function cornerYaw(k:number){
  const n=wallRing.length,p=wallRing[k],a=wallRing[(k+n-1)%n],b=wallRing[(k+1)%n]
  const yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0])
  const out=Math.sin(yaw)*(p[0]-fortressCentre[0])+Math.cos(yaw)*(p[1]-fortressCentre[1])
  return out<0?yaw+Math.PI:yaw
}

export function fortressBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const [a,b] of wallRuns())line(a,b,wallThickness/2)
  for(const k of fortressTowers)line(wallRing[k],wallRing[k],towerSize*.62)
  // The gate tower's two piers leave the arched passage open.
  const g=wallRing[fortressGate.at],yaw=cornerYaw(fortressGate.at)
  for(const side of [-1,1]){
    const o=side*(fortressGate.width/2-.5)
    const p:Point=[g[0]+o*Math.cos(yaw),g[1]-o*Math.sin(yaw)]
    line(p,p,.72)
  }
}

// The fortress stood until June 2015. Drop the replacement playground and
// its rubber surface so the two periods never overlap on the mound.
export function withFortress(city:City):City{
  if(!city.details?.some(d=>d.id===lateFortressPlayground))return city
  const covers=(p:Point[])=>p.length>2&&p.every(q=>edgeDistance(q[0],q[1],fortressRing)<1)
  return {...city,details:city.details.filter(d=>d.id!==lateFortressPlayground),
    areas:city.areas.filter(a=>!(a.type==='pitch'&&covers(a.p)))}
}
