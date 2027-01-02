import {lanePath} from './kerbRun.ts'
import type {Cell,Edge} from './geography.ts'
import {isDrive,kerbless} from './geography.ts'
import {unlined} from './paths.ts'
import {avenuePaint,paintBusEntry,sobornyiSection} from './places/terrain/sobornyiRoad.ts'
import {asphaltProfile,looseRoad} from './roadFinish.ts'
import type {Point,Road} from './types.ts'

type Interval=[number,number]
const unit=(a:Point,b:Point):Point=>{
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1
  return [(b[0]-a[0])/length,(b[1]-a[1])/length]
}
function intersection(a:Point,b:Point,c:Point,d:Point):number|undefined {
  const ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1]
  const den=ux*vz-uz*vx
  if(Math.abs(den)<1e-5)return
  const t=((c[0]-a[0])*vz-(c[1]-a[1])*vx)/den
  const u=((c[0]-a[0])*uz-(c[1]-a[1])*ux)/den
  return t>=0&&t<=1&&u>=0&&u<=1?t:undefined
}
function overlaps(a:Point,b:Point,e:Edge,pad:number){
  return Math.max(a[0],b[0])+pad>=Math.min(e.a[0],e.b[0])&&
    Math.min(a[0],b[0])-pad<=Math.max(e.a[0],e.b[0])&&
    Math.max(a[1],b[1])+pad>=Math.min(e.a[1],e.b[1])&&
    Math.min(a[1],b[1])-pad<=Math.max(e.a[1],e.b[1])
}
function merge(cuts:Interval[]):Interval[]{
  cuts.sort((a,b)=>a[0]-b[0])
  const result:Interval[]=[]
  for(const cut of cuts){
    const last=result.at(-1)
    if(last&&cut[0]<=last[1])last[1]=Math.max(last[1],cut[1])
    else result.push([...cut])
  }
  return result
}
export function laneIntervals(road:Road,edges:Edge[]):Interval[]{
  const cuts:Interval[]=[]
  let base=0
  for(let i=1;i<road.p.length;i++){
    const a=road.p[i-1],b=road.p[i]
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(length<.01)continue
    const direction=unit(a,b)
    for(const edge of edges){
      const other=edge.r
      if(other.id===road.id||other.bridge||!isDrive(other)||other.type==='service')continue
      if(!overlaps(a,b,edge,other.w+2))continue
      const across=unit(edge.a,edge.b)
      const sine=Math.abs(direction[0]*across[1]-direction[1]*across[0])
      if(sine<.36)continue
      const t=intersection(a,b,edge.a,edge.b)
      if(t===undefined)continue
      const reach=(other.w*.5+2)/sine
      const center=base+t*length
      cuts.push([Math.max(0,center-reach),center+reach])
    }
    base+=length
  }
  return merge(cuts)
}
function pointAt(points:Point[],distances:number[],distance:number):Point{
  let index=1
  while(index<distances.length&&distances[index]<distance)index++
  const start=distances[index-1],end=distances[index],t=(distance-start)/(end-start||1)
  return [points[index-1][0]+(points[index][0]-points[index-1][0])*t,
    points[index-1][1]+(points[index][1]-points[index-1][1])*t]
}
function strokeRange(g:CanvasRenderingContext2D,points:Point[],distances:number[],from:number,to:number,dashed:boolean){
  if(to<=from)return
  g.beginPath()
  g.moveTo(...pointAt(points,distances,from))
  for(let i=1;i<points.length;i++)if(distances[i]>from&&distances[i]<to)g.lineTo(...points[i])
  g.lineTo(...pointAt(points,distances,to))
  if(dashed){
    // Cuts use centreline metres. The dash pattern runs along the actual
    // stripe, which travels further around the outside of a turn.
    let phase=0
    for(let i=1;i<points.length&&distances[i-1]<from;i++){
      const span=distances[i]-distances[i-1]
      if(span>0)phase+=Math.min(1,(from-distances[i-1])/span)*Math.hypot(
        points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
    }
    g.lineDashOffset=phase%9
  }
  g.stroke()
}
function paintRoad(g:CanvasRenderingContext2D,r:Road,edges:Edge[],width:number){
  if(unlined.has(r.id)||r.bridge||!isDrive(r)||r.w<5.7||kerbless(r)||looseRoad(r))return
  const profile=asphaltProfile(r)
  if(profile==='local'&&r.type==='residential'&&!r.lanes&&r.w<6)return
  const section=profile==='avenue'?sobornyiSection(r):undefined
  const distances=[0]
  for(let i=1;i<r.p.length;i++)distances.push(distances[i-1]+Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]))
  const total=distances.at(-1)??0
  const lanes=r.lanes||Math.max(2,Math.round(r.w/3.4))
  const cuts=laneIntervals(r,edges)
  const ink=avenuePaint(g,section)
  for(let lane=1;lane<lanes;lane++){
    const offset=r.w*(lane/lanes-.5),points=lanePath(r,offset)
    const dashed=!!offset||r.oneway||r.w<=10
    g.setLineDash(dashed?[3,6]:[]);g.lineDashOffset=0
    g.lineCap='butt'
    g.strokeStyle=ink
    g.lineWidth=width
    let start=0
    if(section==='approach'&&lane===1&&distances[1]>=35){
      paintBusEntry(g,r,points[1])
      start=distances[1]
    }
    for(const [from,to] of [...cuts,[total,total]]){
      if(from>start)strokeRange(g,points,distances,start,from,dashed)
      start=Math.max(start,to)
    }
    g.setLineDash([]);g.lineDashOffset=0
  }
}
export function paintLanes(g:CanvasRenderingContext2D,cell:Cell,lod=1){
  // The near shader cuts the line at half coverage. Keep that above the limit
  // wherever the line falls between texels.
  const width=lod?.135:.17
  for(const road of cell.roads)paintRoad(g,road,cell.edges,width)
  if(cell.areas.some(a=>a.parking?.id===115537695)){
    // Match the two rows of generated spaces at Ukraina including vacant
    // bays. Use world positions so adjacent ground tiles meet at the seams.
    g.save()
    g.lineWidth=width;g.strokeStyle='#e2ffe2';g.lineCap='butt'
    for(const [x,z,count] of [[1472.03,853.64,18],[1513.17,794.86,11]]){
      g.save();g.translate(x,z);g.rotate(-.8808);g.beginPath()
      for(let i=0;i<=count;i++){
        const side=(i-.5)*2.84
        g.moveTo(-2.39,side);g.lineTo(2.39,side)
      }
      g.stroke();g.restore()
    }
    g.restore()
  }
}
