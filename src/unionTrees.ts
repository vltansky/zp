import {distance,inArea,nearest,size,type Cell,type World} from './geography.ts'
import {gardenCenter} from './civicGardenPlan.ts'
import {parkWalks} from './parkWalks.ts'
import {streetFittings} from './streetFittings.ts'
import {nearStem} from './stemClearance.ts'
import {onPaving,pavement} from './pavement.ts'
import type {Point} from './types.ts'

const [cx,cz]=gardenCenter
const yaw=Math.atan2(.627,.779),c=Math.cos(yaw),s=Math.sin(yaw)
const toWorld=([u,v]:Point):Point=>[cx+u*c-v*s,cz+u*s+v*c]

// Gaps between canopy clusters on the overhead photo. Positions are
// estimates in the square's frame, with the ring at the origin.
const groups:Point[]=[
  [-31,-23],[-34,-14],[-28,-10],[-21,-8],[-23,0],[-32,6],[-25,9],[-31,16],
  [-22,13],[-34,21],[-28,33],[-23,40],[-28,45],[-16,42],[-17,24],
  [-17,-30],[-10,-28],[-8,-35],[7,-28],[18,-31],
  [31,-21],[26,-15],[33,-11],[27,-5],[21,0],[31,5],[24,10],[36,15],[29,18],
  [36,23],[23,29],[29,35],[35,40],[28,44],[17,43],[16,35],[34,46],
  [-33,126],[-26,127],[-19,126],[-11,127],[9,127],[17,126],[25,127],[33,126]
]
const sites=groups.map(toWorld)
type Tree=[x:number,z:number,height:number,form:number,clearance:number]
const cache=new WeakMap<Cell,Tree[]>()

export function unionTrees(w:World,cell:Cell){
  const known=cache.get(cell)
  if(known)return known
  const result:Tree[]=[]
  cache.set(cell,result)
  if(cell.i<18||cell.i>19||cell.j<6||cell.j>8)return result
  for(const [i,p] of sites.entries()){
    const [x,z]=p
    if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j)continue
    const strip=groups[i][1]>120
    if(!strip&&!cell.areas.some(a=>a.type==='park'&&inArea(x,z,a)))continue
    if(cell.areas.some(a=>a.type==='parking'&&inArea(x,z,a)))continue
    if(cell.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+1.75))continue
    if(nearStem(w,x,z,5.3)||w.wall(x,z,3)||w.wet(x,z))continue
    if(cell.items.some(o=>distance(o.p,p)<4)||cell.covers.some(o=>distance(o.p[0],p)<4))continue
    if(parkWalks(w,cell).some(o=>Math.hypot(o.x-x,o.z-z)<3.3))continue
    if(streetFittings(w,cell).some(o=>Math.hypot(o.x-x,o.z-z)<3.3))continue
    const {walks,margins}=pavement(w,cell)
    if(onPaving(walks,x,z)||onPaving(margins,x,z))continue
    result.push([x,z,strip?7+i%3:10+i*7%6,strip?0:i%3,2.55])
  }
  return result
}

// Two verge pieces between the through walk and Nezalezhnoi Ukrainy.
// Keep the central axis open rather than planting across the approach.
export function paintUnionVerge(g:CanvasRenderingContext2D){
  g.save()
  g.translate(cx,cz)
  g.rotate(yaw)
  g.fillStyle='#d10000'
  g.strokeStyle='#0000ae'
  g.lineWidth=.18
  for(const u of [-36,6]){
    g.fillRect(u,123.8,30,5.7)
    g.strokeRect(u,123.8,30,5.7)
  }
  g.restore()
}

// The strip crosses z=1024. Test its projected bounds plus the texture
// gutter, since the two halves can be loaded at different resolutions.
const [mx,mz]=toWorld([0,126.65])
const halfX=36*c+2.85*s+1.1,halfZ=36*s+2.85*c+1.1
export function hasUnionVerge(cell:Cell){
  return Math.abs((cell.i+.5)*size-mx)<size/2+halfX&&Math.abs((cell.j+.5)*size-mz)<size/2+halfZ
}
