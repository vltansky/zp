import {cityDay} from './cityDay/mode.ts'
import {openRoads} from './cityDay/plan.ts'
import {unlined} from './blockSidewalk.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'
import {lanesFor,type Lane} from './trafficLanes.ts'

export interface SignalNode {
  id:number;p:Point;kind:string;ways:[number,number][]
}
export interface Approach {
  lane:Lane;at:number;node:number;offset:number;center:Point
  width:number;pole?:Point
}
interface Candidate {lane:Lane;at:number;node:SignalNode}
export const period=60
export const greenEnd=25,amberEnd=28,readyAt=58
// The green wave on Соборний while a street race runs there. Offsets of the
// junctions on the avenue carry one whole period along it and two across it,
// which changes nothing in the ordinary cycle.
const waveStreet='Соборний проспект'
export const greenWave={value:0}
export const waveGreen=10,waveRed=40
export const elapsedAt=(t:number,offset:number)=>
  greenWave.value&&offset>=period?offset<2*period?waveGreen:waveRed:(t+offset)%period
export function phase(t:number,offset:number){
  const elapsed=elapsedAt(t,offset)
  if(elapsed<greenEnd)return 'green'
  if(elapsed<amberEnd)return 'amber'
  return elapsed<readyAt?'red':'ready'
}
const range=([x,z]:Point,[u,v]:Point)=>Math.hypot(u-x,v-z)
const dot=(a:Lane,b:Lane)=>a.u*b.u+a.v*b.v
function locate(lane:Lane,d:number,side:number):Point{
  return [lane.a[0]+lane.u*d-lane.v*side,lane.a[1]+lane.v*d+lane.u*side]
}
function candidates(signals:SignalNode[],lanes:Lane[]){
  const ways=new Map<number,Lane[]>()
  for(const l of lanes){
    if(!ways.has(l.road.id))ways.set(l.road.id,[])
    ways.get(l.road.id)!.push(l)
  }
  const groups:Candidate[][]=[]
  for(const node of signals){
    if(node.kind==='tram_priority')continue
    const approaches:Candidate[]=[]
    for(const [id,sign] of node.ways)for(const lane of ways.get(id)??[]){
      if(sign&&lane.sign!==sign||lane.road.bridge)continue
      const dx=node.p[0]-lane.a[0],dz=node.p[1]-lane.a[1]
      const at=dx*lane.u+dz*lane.v
      // Simplification displaces interior points by up to 18 cm. Require
      // the source way ID as well, so nearby parallel streets cannot match.
      if(at<.05||at>lane.len+.22||Math.abs(dx*lane.v-dz*lane.u)>.23)continue
      approaches.push({lane,at:Math.min(at,lane.len),node})
    }
    if(!approaches.length)continue
    // Divided roads have multiple OSM nodes per intersection. Bound the
    // whole group to avoid chaining a series of separate crossings.
    const cluster=groups.find(g=>g.some(v=>range(v.node.p,node.p)<36)&&g.every(v=>range(v.node.p,node.p)<59))
    if(cluster)cluster.push(...approaches)
    else groups.push(approaches)
  }
  return groups
}

function verge(w:World,e:Approach,occupied:Point[]){
  const {lane:l,at}=e
  // On the narrow block walks the ordinary .92 m setback lands in the
  // pedestrian lane. Only generated poles can move toward the kerb.
  const setback=unlined.has(l.road.id)&&l.road.w>5 ? .44 : .92
  for(const side of [1,-1])for(const shift of [2,3.5,1,5,0,-1,7]){
    if(side<0&&!l.road.oneway)continue
    const p=locate(l,at+shift,side*(l.road.w/2+setback))
    if(w.wall(...p,.56)||w.wet(...p)||occupied.some(q=>range(p,q)<2.1))continue
    const c=w.near(...p)
    if(c.covers.some(d=>range(d.p[0],p)<2.2)||c.walks.some(d=>range(d.p,p)<2.4))continue
    if(c.edges.some(o=>{
      const u=(o.b[0]-o.a[0])/o.len,v=(o.b[1]-o.a[1])/o.len
      const x=p[0]-o.a[0],z=p[1]-o.a[1],along=Math.min(o.len,Math.max(0,x*u+z*v))
      return Math.hypot(x-along*u,z-along*v)<o.r.w/2+.19
    }))continue
    return p
  }
}

export class SignalNetwork {
  time=0
  lanes:Lane[]
  entries:Approach[]=[]
  stops=new Map<Lane,Approach[]>()
  heads=new Map<string,Approach>()
  constructor(w:World,place:(d:MapDetail)=>void){
    this.lanes=lanesFor(cityDay?openRoads(w.city.roads):w.city.roads)
    const poles=(w.city.details??[]).filter(d=>d.kind==='signal')
    const markings=new Set<ReturnType<World['at']>['crossings'][number]>()
    for(const cell of w.cells.values())for(const c of cell.crossings)markings.add(c)
    const occupied=poles.map(d=>d.p[0])
    for(const g of candidates(w.city.signals??[],this.lanes)){
      const axis=g.reduce((a,b)=>a.lane.limit>=b.lane.limit?a:b)
      const base=Math.min(...g.map(k=>k.node.id))%period
      const main=g.find(k=>k.lane.road.name===waveStreet)?.lane
      for(const a of g){
        const {lane:l,node}=a
        // Select the first controlled point along a given approach.
        // Downstream duplicates on the island must never stop a turning car.
        if(g.some(b=>{
          if(a===b||dot(l,b.lane)<.86)return false
          const dx=b.node.p[0]-node.p[0],dz=b.node.p[1]-node.p[1]
          return dx*l.u+dz*l.v<-.2&&Math.abs(dx*l.v-dz*l.u)<8
        }))continue
        const crossing=node.kind==='crossing'
        const cross=g.some(b=>Math.abs(dot(l,b.lane))<.65&&range(b.node.p,node.p)<5)
        const setback=cross&&!crossing?8.8:4.1
        const width=l.road.w/(l.road.oneway?1:2)
        // Signal nodes may mark the middle of a junction. Keep the entire
        // bar upstream of the first zebra, including skewed footpaths.
        let at=a.at-setback
        const initial=locate(l,at,l.road.oneway?0:width/2)
        for(const c of markings){
          const dx=c.center[0]-initial[0],dz=c.center[1]-initial[1]
          if(Math.abs(dx)>20||Math.abs(dz)>20||c.paint==='none')continue
          if(Math.abs(c.dx*l.u+c.dz*l.v)<.88||Math.abs(dx*l.v-dz*l.u)>width*.72)continue
          const along=dx*l.u+dz*l.v
          if(along>=-10&&along<=4.4)at=Math.min(at,a.at-setback+along-3.65-Math.abs(c.skew)*c.half)
        }
        const center=locate(l,at,l.road.oneway?0:width/2)
        if(this.entries.some(e=>dot(l,e.lane)>.86&&range(center,e.center)<22))continue
        const along=main&&(l.road.name===waveStreet||Math.abs(dot(main,l))>=.7)
        const offset=(base+(Math.abs(dot(axis.lane,l))<.7?period/2:0))%period+(!main?0:along?period:2*period)
        const e:Approach={lane:l,at,node:node.id,offset,width,center}
        const pole=poles.filter(d=>!this.heads.has(d.id)&&range(d.p[0],center)<17&&
          Math.abs(Math.cos(d.angle!-Math.atan2(l.v,l.u)))>.84)
          .sort((a,b)=>range(a.p[0],center)-range(b.p[0],center))[0]
        if(pole){
          e.pole=pole.p[0];this.heads.set(pole.id,e)
        }else{
          e.pole=verge(w,e,occupied)
          if(e.pole){
            const id='approach/'+node.id+'/'+l.road.id+'/'+l.sign
            this.heads.set(id,e)
            occupied.push(e.pole)
            place({kind:'signal',id,p:[e.pole],angle:Math.atan2(l.v,l.u)})
          }
        }
        this.entries.push(e)
        if(!e.pole)continue
        if(!this.stops.has(l))this.stops.set(l,[])
        this.stops.get(l)!.push(e)
      }
    }
    for(const stops of this.stops.values())stops.sort((a,b)=>a.at-b.at)
  }
}
