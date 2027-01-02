import {trafficRoad,islandTurn,routeTurn} from './places/traffic/cable.ts'
import type {Point,Road} from './types.ts'

export type Lane={
  road:Road;a:Point;b:Point;u:number;v:number;len:number
  sign:number;offset:number;limit:number;next:Lane[];merge?:Merge
  // Two-way kerb offset a one-way lane eases into before joining that road
  // (tail) or out of after forking from it (head), and the distance in
  // metres from this lane's end (tail) or start (head) to that node.
  tail?:Seam;head?:Seam
  // Leads only to a turn kept for scheduled routes: ordinary cars stay out.
  routeOnly?:boolean
}
type Seam={side:number;dist:number}
// A one-way centreline meets a two-way road on its centreline, so a car
// kept there reaches the node inside the oncoming lane. Shift across over
// this many metres before a join or after a fork.
export const seam=26
const straight=(a:Lane,b:Lane)=>a.u*b.u+a.v*b.v>.75
// A shallow left feeder must cross the oncoming lanes. It queues on its
// own axis and waits for its slot in markMerges instead of easing over.
const leftFeeder=(a:Lane,b:Lane)=>a.u*b.v-a.v*b.u<-.1
const classes=new Map([
  ['primary',13.4],['secondary',11.8],['tertiary',10.6],['residential',7.7],
  ['unclassified',8.2],['primary_link',8.9],['secondary_link',8.4],['tertiary_link',8.1]
])

// PBF import already reverses oneway=-1. Join only identical vertices,
// never projected intersections between overpasses or parallel streets.
export function lanesFor(roads:Road[]){
  const lanes:Lane[]=[],starts=new Map<number,Map<number,Lane[]>>()
  const at=(p:Point)=>starts.get(p[0])?.get(p[1])
  function add(road:Road,a:Point,b:Point,limit:number,sign=1){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(!len)return
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const count=road.lanes||Math.max(1,Math.round(road.w/3.4))
    const offset=road.oneway?(count%2===0?-road.w/(2*count):0):
      Math.max(1.26,road.w/(2*Math.max(2,count))*(count%2===0?1:2))
    const lane:Lane={road,a,b,u,v,len,offset,sign,limit,next:[],merge:undefined,tail:undefined,head:undefined}
    let row=starts.get(a[0])
    if(!row)starts.set(a[0],row=new Map())
    let bucket=row.get(a[1])
    if(!bucket)row.set(a[1],bucket=[])
    bucket.push(lane)
    lanes.push(lane)
  }
  for(const source of roads){
    const r=trafficRoad(source)
    const limit=classes.get(r.type)
    // The unnamed median crossing joins the two carriageways for the return of line 93.
    if(!limit||r.w<(r.oneway?2.9:5.4)||r.type==='residential'&&!r.name&&r.id!==379527269)continue
    for(let i=1;i<r.p.length;i++){
      add(r,r.p[i-1],r.p[i],limit)
      if(!r.oneway)add(r,r.p[i],r.p[i-1],limit,-1)
    }
  }
  const incoming=new Map<Lane,Lane[]>()
  for(const l of lanes){
    const dot=(k:Lane)=>k.u*l.u+k.v*l.v
    const score=(k:Lane)=>islandTurn(l.road.id,k.road.id)?.5:dot(k)+(k.road.name&&k.road.name===l.road.name?.23:0)
    l.next=(at(l.b)??[]).filter(k=>dot(k)>-.19||islandTurn(l.road.id,k.road.id))
      .sort((a,b)=>score(b)-score(a))
    for(const k of l.next){
      if(!incoming.has(k))incoming.set(k,[])
      incoming.get(k)!.push(l)
    }
  }
  // Peel terminal chains backwards so cars never need to vanish at a
  // blind end, reverse down a one-way segment or enter an unmapped lane.
  const queue=lanes.filter(l=>!l.next.length)
  for(const dead of queue)for(const k of incoming.get(dead)??[]){
    k.next=k.next.filter(l=>l!==dead)
    if(!k.next.length)queue.push(k)
  }
  const live=lanes.filter(l=>l.next.length)
  // The same walk back from a turn kept for routes finds what only it serves.
  const open=new Map(live.map(l=>[l,l.next.filter(k=>!routeTurn(l.road.id,k.road.id)).length]))
  const reserved=live.filter(l=>!open.get(l))
  for(const lane of reserved){
    lane.routeOnly=true
    for(const k of incoming.get(lane)??[])if(k.next.includes(lane)){
      open.set(k,open.get(k)!-1)
      if(!open.get(k))reserved.push(k)
    }
  }
  // A driver's first two choices must be streets open to everyone.
  for(const l of live)if(!l.routeOnly)l.next.sort((a,b)=>Number(!!a.routeOnly)-Number(!!b.routeOnly))
  // Apply the same rule at the upstream end. A surviving direction must
  // have an approach from which traffic could actually arrive.
  const count=new Map(live.map(l=>[l,incoming.get(l)?.length??0]))
  const sources=live.filter(l=>!count.get(l))
  for(const source of sources)for(const k of source.next){
    count.set(k,count.get(k)!-1)
    if(!count.get(k))sources.push(k)
  }
  const active=live.filter(l=>count.get(l))
  markMerges(active)
  markSeams(active)
  return active
}

// Tag each one-way lane within `seam` metres of a node where its road
// continues straight from or into a two-way road. Walk along the same
// way so a short final OSM segment still gets the whole transition.
function markSeams(lanes:Lane[]){
  const before=new Map<Lane,Lane[]>()
  for(const l of lanes)for(const k of l.next){
    if(!before.has(k))before.set(k,[])
    before.get(k)!.push(l)
  }
  for(const l of lanes){
    if(!l.road.oneway)continue
    const exit=l.next[0]
    if(!exit.road.oneway&&straight(l,exit)&&!leftFeeder(l,exit)){
      let k:Lane|undefined=l,dist=0
      while(k&&dist<seam&&!k.tail){
        k.tail={side:exit.offset,dist}
        dist+=k.len
        k=before.get(k)?.find(o=>o.road===l.road)
      }
    }
    const fork=(before.get(l)??[]).filter(o=>!o.road.oneway&&straight(o,l))
      .sort((a,b)=>b.u*l.u+b.v*l.v-(a.u*l.u+a.v*l.v))[0]
    if(fork){
      let k:Lane|undefined=l,dist=0
      while(k&&dist<seam&&!k.head){
        k.head={side:fork.offset,dist}
        dist+=k.len
        k=k.next.find(o=>o.road===l.road)
      }
    }
  }
}

export type Merge={x:number;z:number;feeder:Road;opposing:Road;sharedExit:boolean}

// A shallow left feeder crosses the opposing carriageway before reaching
// the mapped node. Only surviving approaches can compete for the crossing.
function markMerges(lanes:Lane[]){
  for(const feeder of lanes){
    const k=feeder.next[0]
    if(!feeder.road.oneway||k.road.oneway||feeder.u*k.u+feeder.v*k.v<=.75||
      feeder.u*k.v-feeder.v*k.u>=-.1)continue
    const [x,z]=feeder.b
    const entries=lanes.filter(l=>l.b[0]===x&&l.b[1]===z)
    const reverse=entries.find(l=>l.road===k.road&&l.sign!==k.sign)
    if(!reverse)continue
    const sharedExit=entries.some(l=>l!==reverse&&l!==feeder&&l.next[0]===reverse.next[0])
    const merge={x,z,feeder:feeder.road,opposing:k.road,sharedExit}
    const roads=new Set(entries.flatMap(l=>[l.road,...l.next.map(n=>n.road)]))
    // Include short adjacent edges on both sides so a lane switch at the
    // node cannot release the reservation while the tail is still crossing.
    for(const l of lanes)if(roads.has(l.road)&&
      Math.min(Math.hypot(x-l.a[0],z-l.a[1]),Math.hypot(x-l.b[0],z-l.b[1]))<46)l.merge=merge
  }
}
