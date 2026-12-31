import routes from '../data/tramLines.json' with {type:'json'}
import {historicalRoutes} from './places/traffic/tram8.ts'
import {additionalStops,stopExceptions,tramStopNames} from './places/traffic/tramStops.ts'
import type {Edge} from './geography.ts'
import type {Point,Road} from './types.ts'

// One directed piece of running track between two map vertices. `edge` is the
// same piece in the way's own direction, as World.deck and trackBed expect.
export type Track={
  id:number;road:Road;a:Point;b:Point;u:number;v:number;len:number
  edge:Edge;reversed:boolean;next:Track[];prev:Track[]
  // Distances from `a` to each potential halt, including estimated positions.
  stops:number[]
  // Names and line restrictions in the same order.
  names:string[]
  service:Stop[]
  // The track leaves the map here. A tram that reaches the end leaves with it.
  exit?:boolean
}
export type TramLine={id:number;ref:string;ways:number[];roads:Set<number>}
export const tramLines:TramLine[]=routes.lines.map(l=>{
  const ways=historicalRoutes.get(l.id)??l.ways
  return {...l,ways,roads:new Set(ways)}
})
type Stop={id:number|string;road:number;p:number[];name:string|null;only?:string[];except?:string[]}
export const tramStops:Stop[]=[
  ...routes.stops.map(s=>({...s,name:s.name??tramStopNames.get(s.id)??null,except:stopExceptions.get(s.id)})),
  ...additionalStops,
]

export function callsAt(stop:Stop,line?:TramLine){
  const ref=line?.ref??''
  return stop.only?stop.only.includes(ref):!stop.except?.includes(ref)
}

// A switch diverges at a few degrees, and OSM splits curves into short pieces.
// Never continue through a sharper angle than this: it is a crossing, not a turnout.
const turnout=.5

// Running tracks only. Depot yards stay empty: the Tatra T3 is single-ended and
// the fan of yard roads has no loop to leave it by in the map.
export function trackGraph(roads:Road[],bounds?:readonly number[]){
  const tracks:Track[]=[],starts=new Map<string,Track[]>()
  const twin=new Map<Track,Track>()
  for(const r of roads){
    if(r.type!=='tram'||r.yard)continue
    let total=0
    for(let i=1;i<r.p.length;i++)total+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1])
    let start=0
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!len)continue
      const edge:Edge={a,b,r,start,len,total}
      start+=len
      const forward=add(r,a,b,len,edge,false)
      if(!r.oneway)twin.set(forward,add(r,b,a,len,edge,true))
    }
  }
  function add(road:Road,a:Point,b:Point,len:number,edge:Edge,reversed:boolean){
    const t:Track={id:tracks.length,road,a,b,u:(b[0]-a[0])/len,v:(b[1]-a[1])/len,len,edge,reversed,next:[],prev:[],stops:[],names:[],service:[]}
    tracks.push(t)
    const key=a.join(',')
    if(!starts.has(key))starts.set(key,[])
    starts.get(key)!.push(t)
    return t
  }
  for(const [a,b] of twin)twin.set(b,a)
  for(const t of tracks){
    t.next=(starts.get(t.b.join(','))??[]).filter(k=>k!==twin.get(t)&&k.u*t.u+k.v*t.v>turnout)
      .sort((x,y)=>y.u*t.u+y.v*t.v-(x.u*t.u+x.v*t.v))
    for(const k of t.next)k.prev.push(t)
  }
  // The Tatra T3 has one cab. Peel chains that end at a siding or a spur so a
  // tram never runs into a dead end and has to reverse. A line that runs on
  // past the map edge keeps its track: trams leave the map there.
  const edge=(p:Point)=>!!bounds&&Math.min(p[0]-bounds[0],bounds[2]-p[0],p[1]-bounds[1],bounds[3]-p[1])<5
  for(const t of tracks)if(!t.next.length&&edge(t.b))t.exit=true
  const queue=tracks.filter(t=>!t.next.length&&!t.exit)
  for(const dead of queue)for(const k of dead.prev){
    k.next=k.next.filter(t=>t!==dead)
    if(!k.next.length&&!k.exit)queue.push(k)
  }
  const live=tracks.filter(t=>t.next.length||t.exit)
  for(const t of live)t.prev=t.prev.filter(k=>k.next.length||k.exit)
  live.forEach((t,i)=>t.id=i)
  // Halt at each stop on every direction of the way it was snapped to. The
  // snap predates spreadTracks, so take the nearest piece in each direction.
  for(const s of tramStops){
    for(const reversed of [false,true]){
      let best:Track|undefined,at=0,gap=1.5
      for(const t of live){
        if(t.road.id!==s.road||t.reversed!==reversed)continue
        const along=Math.min(t.len,Math.max(0,(s.p[0]-t.a[0])*t.u+(s.p[1]-t.a[1])*t.v))
        const d=Math.hypot(t.a[0]+t.u*along-s.p[0],t.a[1]+t.v*along-s.p[1])
        if(d<gap){gap=d;best=t;at=along}
      }
      if(best){
        // stopAhead takes the first eligible mark. Source IDs do not follow travel order.
        const next=best.stops.findIndex(mark=>mark>at)
        const index=next<0?best.stops.length:next
        best.stops.splice(index,0,at)
        best.names.splice(index,0,s.name??'')
        best.service.splice(index,0,s)
      }
    }
  }
  return live
}

// The continuation a tram of `line` takes at the end of `t`. An OSM relation
// lists its ways in travel order, so prefer the member after the current one,
// then any member way, then the straightest track.
export function onward(t:Track,line?:TramLine){
  if(t.next.length<2||!line)return t.next[0]
  const same=t.next.find(k=>k.road===t.road)
  if(same)return same
  const {ways,roads}=line
  for(let i=0;i<ways.length;i++)if(ways[i]===t.road.id){
    const k=t.next.find(k=>k.road.id===ways[i+1])
    if(k)return k
  }
  return t.next.find(k=>roads.has(k.road.id))??t.next[0]
}

// The route a tram starting on `t` serves: the first relation that lists the way.
export function lineFor(t:Track,seed:number){
  const serving=tramLines.filter(l=>l.roads.has(t.road.id))
  return serving.length?serving[seed%serving.length]:undefined
}
