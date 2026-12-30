import {workSolids} from './works/plan.ts'
import type {World} from './geography.ts'
import {nearest,distance,inside,within} from './geography.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {modernBridgeIds,type RiverBridge} from './bridgePlan.ts'
import {mastHeight,mastSpread,riverMastSites,riverCrossingPaths} from './riverMastPlan.ts'
import {launch} from './places/shore/fleet.ts'
import {shipSolid} from './places/shore/plan.ts'
import type {Point,Road} from './types.ts'
import {key,size} from './grid.ts'

// Upright boxes shared by boats and the helicopter: piers, decks, the pylon
// with its stay fans, masts and moored hulls. u, v is the long axis on the
// map, a and b are the half sizes along and across it.
export type Solid={x:number;z:number;u:number;v:number;a:number;b:number;low:number;high:number}
// Two pools, one above and one below the dam (data/river_grade.py).
export const pools={lower:14.5,upper:48.5}
// The graded surface is exact offshore and rises over the shallow edge. The
// narrow reach of the Old Dnipro crosses one such rise of about 0.8 m, so a
// hull follows the surface up to this height and grounds beyond it.
const shoal=.9

type Line={length:number;at:(s:number,t:number)=>{x:number;y:number;z:number;u:number;v:number}}
// The same axis the renderers extrude, without their mitred corners.
function axis(road:Road,ends:Point,offset:(s:number)=>number=()=>0):Line{
  const parts:{a:Point;u:number;v:number;start:number;len:number}[]=[]
  let length=0
  for(let i=1;i<road.p.length;i++){
    const a=road.p[i-1],b=road.p[i],len=distance(a,b)
    if(len<.01)continue
    parts.push({a,u:(b[0]-a[0])/len,v:(b[1]-a[1])/len,start:length,len})
    length+=len
  }
  return {length,at(s,t){
    const e=parts.find(p=>s<=p.start+p.len)??parts.at(-1)!,d=s-e.start,k=t+offset(s)
    return {x:e.a[0]+d*e.u-k*e.v,z:e.a[1]+d*e.v+k*e.u,u:e.u,v:e.v,y:ends[0]+(ends[1]-ends[0])*Math.max(0,Math.min(1,s/length))+.15}
  }}
}

// Cross sections follow riverSpans.ts. The ribs close the water off near a
// pier and leave the middle of an arch open.
function archSolids(run:RiverBridge,add:(s:Solid)=>void){
  const {first,span,count,half}=run.profile,steel=run.steel,web=steel?5.36:3.98
  const line=axis(run.road,run.ends,s=>run.offset(s)),end=first+count*span
  const put=(s:number,a:number,b:number,low:number,high:number)=>{
    const {x,z,u,v}=line.at(s,0)
    add({x,z,u,v,a,b,low,high})
  }
  // The upper deck of the Preobrazhensky bridges carries railway masts.
  const crown=run.tracks.length?16.5:9.2
  for(let k=0;k<=count;k++){
    const s=first+k*span
    // Caisson with cutwaters, then the portal and its towers above the deck.
    put(s,steel?3.5:5.6,steel?8.1:11.9,-Infinity,run.top(s))
    if(!steel)put(s,2.7,8.3,run.top(s),run.top(s)+13.4)
  }
  const bay=span/(steel?16:span===140?12:20)
  for(let s=first%bay;s<run.length;s+=bay)if(s<first-.2||s>end+.2)
    put(s,1.35,web+1.35,-Infinity,run.top(s))
  const step=8
  for(let s=step/2;s<run.length;s+=step){
    let drop=2
    if(s>first&&s<end){
      const d=2*((s-first)%span)/span-1
      const at=Math.min(1,Math.abs(d)+step/span)
      const foot=run.top(s)-(steel?19.6:19.1),depth=steel?3.04:3.32
      const sag=steel?(190-Math.sqrt(190**2-(at*span/2)**2))/(190-Math.sqrt(190**2-(span/2)**2)):at*at
      drop=depth+(foot-depth)*sag+1.7
    }
    put(s,step/2+.3,half+.3,run.top(s)-drop,run.top(s)+crown)
  }
}

// modernBridges.ts places these piers from the same lengths.
function modernPiers(id:number,length:number):{s:number;heavy:boolean}[]{
  if(id===890160610)return [10,65,120,495,555,612,length-8].map(s=>({s,heavy:s===10||s===495}))
  const n=Math.max(4,Math.round(length/89))
  return Array.from({length:n+1},(_,i)=>({s:i===0?8:i===n?length-8:i*length/n,heavy:i>=3&&i<=n-3}))
}
const pylonAt=225
function modernSolids(road:Road,ends:Point,add:(s:Solid)=>void){
  const line=axis(road,ends),curb=road.w/2,half=curb+1.75
  const put=(s:number,a:number,b:number,low:number,high:number,t=0)=>{
    const {x,z,u,v}=line.at(s,t)
    add({x,z,u,v,a,b,low,high})
  }
  const top=(s:number)=>line.at(s,0).y
  for(const {s,heavy} of modernPiers(road.id,line.length))
    put(s,heavy?3.6:3.2,curb*.72+(heavy?6.5:6),-Infinity,top(s))
  for(let s=6;s<line.length;s+=12)put(s,6.3,half+.3,top(s)-4.2,top(s)+9.8)
  if(road.id!==890160610)return
  const foot=half+2.8,y=top(pylonAt)
  put(pylonAt,7.7,foot+12.2,-Infinity,19.6)
  put(pylonAt,3.7,foot+2.6,19.6,y+143)
  // The stays leave a wedge on both sides of the deck, highest at the pylon.
  for(const [reach,dir] of [[254,1],[202,-1]])for(let d=6;d<reach;d+=12){
    const s=pylonAt+dir*d
    if(s>0&&s<line.length)put(s,6.3,half+1.2,top(s),top(s)+130*(1-(d-6)/reach))
  }
}

function moored([x,z,a]:readonly [number,number,number],length:number,width:number,high:number):Solid{
  return {x,z,u:Math.cos(a),v:Math.sin(a),a:length/2,b:width/2,low:-Infinity,high:pools.lower+high}
}

// Tall landmarks without a building outline: left, top, right, bottom and the
// highest point. Bounds were read off the resident landmark meshes by probing
// every vertex more than 9 m above the ground. Lamp posts are left out.
const monuments=[
  // The lock with its gate towers, then the columns and halls of Khortytsia.
  [-1615,-1609,-1493,-1354,61.7],[-2923,-1216,-2913,-1210,104.4],[-2630,-821,-2612,-810,70.6],[-2673,-869,-2659,-856,64.7],
  [-2605,-853,-2602,-847,60],[-2581,-764,-2569,-752,61.2],
  // Both road decks of the Dam avenue, the arch in the park, the roof exhibit.
  [3078,1917,3122,1958,48.6],[2802,1714,2847,1756,65.3],[447,1589,538,1682,49.6],[-1023,-1762,-1009,-1749,75.8],
  // Floodlights of the two sports grounds and the four squares' columns.
  ...[[-174,-301],[-140,-275],[-115,-255],[-209,-256],[-175,-230],[-149,-210]].map(([x,z])=>[x-1.2,z-1.2,x+1.2,z+1.2,89]),
  ...[[-151,-396],[-116,-414],[-90,-427],[-127,-350],[-92,-368],[-66,-381]].map(([x,z])=>[x-1.4,z-1.2,x+1.4,z+1.2,90.1]),
  [-12.3,-571.1,-8.3,-567.1,88],[-30.8,-548,-26.9,-544,87.8],[48.2,-522.6,52.1,-518.6,87.1],[29.6,-499.5,33.6,-495.5,87.4],
  [4950,3777,4951.4,3779,44.5]
]
function riverSolids(w:World){
  const list:Solid[]=[],add=(s:Solid)=>list.push(s)
  for(const run of new Set(w.riverBridges.values()))archSolids(run,add)
  for(const [road,ends] of w.bridges)if(modernBridgeIds.has(road.id))modernSolids(road,ends,add)
  for(const triple of riverMastSites)for(const {p:[x,z]} of triple){
    const y=w.height(x,z),[p,q]=triple[0].p,[r,t]=triple[2].p,len=Math.hypot(r-p,t-q)
    // Two tiers keep the narrow top from claiming the width of the feet.
    add({x,z,u:1,v:0,a:mastSpread(0)*1.3,b:mastSpread(0)*1.3,low:-Infinity,high:y+20})
    add({x,z,u:1,v:0,a:4.5,b:4.5,low:y+20,high:y+mastHeight+1})
    // Crossarms reach 9 m along the row of masts.
    add({x,z,u:(r-p)/len,v:(t-q)/len,a:10,b:2.2,low:y+45,high:y+mastHeight+1})
  }
  for(const path of riverCrossingPaths(w.height))for(let i=1;i<path.length;i++){
    const [x,y,z]=path[i-1],[p,q,r]=path[i],len=Math.hypot(p-x,r-z)
    add({x:(x+p)/2,z:(z+r)/2,u:(p-x)/len,v:(r-z)/len,a:len/2,b:.6,low:Math.min(y,q)-.6,high:Math.max(y,q)+.6})
  }
  for(const [l,t,r,b,high] of monuments)add({x:(l+r)/2,z:(t+b)/2,u:1,v:0,a:(r-l)/2+.6,b:(b-t)/2+.6,low:-Infinity,high})
  add({x:-2054,z:-2328,u:-.438,v:-.899,a:130,b:9.5,low:49,high:61.5})
  workSolids(w.height,add)
  add(moored(launch,30,6.6,8.4));add({...shipSolid,low:-Infinity})
  return list
}

// Distance from a point to the box outline, zero inside.
export function solidGap(s:Solid,x:number,z:number){
  const dx=x-s.x,dz=z-s.z
  return Math.hypot(Math.max(0,Math.abs(dx*s.u+dz*s.v)-s.a),Math.max(0,Math.abs(dz*s.u-dx*s.v)-s.b))
}

const rimX=Float64Array.from({length:8},(_,i)=>Math.cos(i*Math.PI/4))
const rimZ=Float64Array.from({length:8},(_,i)=>Math.sin(i*Math.PI/4))
const [damLeft,damTop,damRight,damBottom]=[
  Math.min(...damFootprint.map(p=>p[0])),Math.min(...damFootprint.map(p=>p[1])),
  Math.max(...damFootprint.map(p=>p[0])),Math.max(...damFootprint.map(p=>p[1]))]
// Nothing floats this close to the dam: the open gates discharge below it
// and the forebay leads straight onto the crest.
export const damExclusion=60
export function damGap(x:number,z:number){
  const far=Math.hypot(Math.max(damLeft-x,0,x-damRight),Math.max(damTop-z,0,z-damBottom))
  if(far>damExclusion)return far
  if(inside(x,z,damFootprint))return 0
  let d=Infinity
  for(let i=0;i<damFootprint.length;i++)
    d=Math.min(d,distance([x,z],nearest(x,z,damFootprint[i],damFootprint[(i+1)%damFootprint.length])))
  return d
}

// Where a hull can float. Level water of one pool, clear of supports, decks
// and rocks. Everything here is static and shared by routes and the player.
export class Waterway{
  readonly world:World
  readonly solids:Solid[]
  private cells=new Map<number,Solid[]>()
  constructor(w:World){
    this.world=w
    this.solids=riverSolids(w)
    for(const s of this.solids){
      const r=Math.hypot(s.a,s.b)+16
      for(let i=Math.floor((s.x-r)/size);i<=(s.x+r)/size;i++)for(let j=Math.floor((s.z-r)/size);j<=(s.z+r)/size;j++){
        const k=key(i,j),list=this.cells.get(k)
        if(list)list.push(s)
        else this.cells.set(k,[s])
      }
    }
  }
  nearSolids(x:number,z:number):readonly Solid[]{
    return this.cells.get(key(Math.floor(x/size),Math.floor(z/size)))??[]
  }
  // Height of the water surface at a point, or undefined off open water.
  level(x:number,z:number){
    const w=this.world,bounds=w.city.bounds
    if(x<bounds[0]+2||x>bounds[2]-2||z<bounds[1]+2||z>bounds[3]-2)return
    const water=w.near(x,z).water
    let hit=false
    for(let i=0;i<water.length;i++)if(water[i](x,z)){hit=true;break}
    if(!hit)return
    const y=w.height(x,z)
    if(y>pools.lower-.05&&y<pools.lower+shoal||y>pools.upper-.05&&y<pools.upper+shoal)return y
  }
  // Is a disc of radius r clear for a hull that stands `tall` above water?
  free(x:number,z:number,r:number,tall=2){
    const y=this.level(x,z)
    if(y===undefined||damGap(x,z)<damExclusion)return false
    for(let i=0;i<8;i++){
      const edge=this.level(x+rimX[i]*r,z+rimZ[i]*r)
      if(edge===undefined||Math.abs(edge-y)>shoal)return false
    }
    const solids=this.cells.get(key(Math.floor(x/size),Math.floor(z/size)))
    if(solids)for(let i=0;i<solids.length;i++){
      const s=solids[i]
      if(s.low<y+tall&&s.high>y&&solidGap(s,x,z)<r)return false
    }
    const w=this.world,cell=w.near(x,z),piers=cell.piers
    if(piers)for(let pi=0;pi<piers.length;pi++){
      const pts=piers[pi].p
      if(inside(x,z,pts))return false
      for(let i=0;i<pts.length;i++)if(within(x,z,pts[i],pts[(i+1)%pts.length],r))return false
    }
    // Low footbridges and the forebay deck sit just above the water.
    const edges=cell.edges
    for(let i=0;i<edges.length;i++){
      const e=edges[i]
      if(e.r.bridge&&!w.riverBridges.has(e.r.id)&&!modernBridgeIds.has(e.r.id)){
        if(within(x,z,e.a,e.b,e.r.w/2+1.5+r)&&(w.bridges.get(e.r)?.[0]??y)-1<y+tall+2)return false
      }
    }
    return !w.wall(x,z,r)
  }
}
