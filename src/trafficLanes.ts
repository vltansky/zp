import type {Point,Road} from './types.ts'

export type Lane={
  road:Road;a:Point;b:Point;u:number;v:number;len:number
  sign:number;offset:number;limit:number;next:Lane[];merge?:Merge
}
const classes=new Map([
  ['primary',13.4],['secondary',11.8],['tertiary',10.6],['residential',7.7],
  ['unclassified',8.2],['primary_link',8.9],['secondary_link',8.4],['tertiary_link',8.1]
])

// PBF import already reverses oneway=-1. Join only identical vertices,
// never projected intersections between overpasses or parallel streets.
export function lanesFor(roads:Road[]){
  const lanes:Lane[]=[],starts=new Map<string,Lane[]>()
  function add(road:Road,a:Point,b:Point,limit:number,sign=1){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(!len)return
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const count=road.lanes||Math.max(1,Math.round(road.w/3.4))
    const offset=road.oneway?(count%2===0?-road.w/(2*count):0):
      Math.max(1.26,road.w/(2*Math.max(2,count))*(count%2===0?1:2))
    const lane={road,a,b,u,v,len,offset,sign,limit,next:[]}
    const key=a.join(',')
    if(!starts.has(key))starts.set(key,[])
    starts.get(key)!.push(lane)
    lanes.push(lane)
  }
  for(const r of roads){
    const limit=classes.get(r.type)
    if(!limit||r.w<(r.oneway?2.9:5.4)||r.type==='residential'&&!r.name)continue
    for(let i=1;i<r.p.length;i++){
      add(r,r.p[i-1],r.p[i],limit)
      if(!r.oneway)add(r,r.p[i],r.p[i-1],limit,-1)
    }
  }
  const incoming=new Map<Lane,Lane[]>()
  for(const l of lanes){
    const dot=(k:Lane)=>k.u*l.u+k.v*l.v
    const score=(k:Lane)=>dot(k)+(k.road.name&&k.road.name===l.road.name?.23:0)
    l.next=(starts.get(l.b.join(','))??[]).filter(k=>dot(k)>-.19).sort((a,b)=>score(b)-score(a))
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
  return active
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
