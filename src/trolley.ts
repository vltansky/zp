import type {Lane} from './trafficLanes.ts'
import type {Pole} from './trolleySupports.ts'
import type {Edge} from './geography.ts'
import type {Point} from './types.ts'
import {damName,damContact,along,across,axis,roadLevel,midline} from './damba.ts'

type Pair=[Point,Point]
export interface WireSpan {poles:Pole[];a:Pair;b:Pair;side:number;baseA?:number;baseB?:number}
interface End {
  span:WireSpan
  start:boolean
  normal:Point
  offset:number
  road:number
}

function pair(p:Point,[nx,nz]:Point,center:number):Pair{
  return [[p[0]+nx*(center-.3),p[1]+nz*(center-.3)],[p[0]+nx*(center+.3),p[1]+nz*(center+.3)]]
}

// Build each pair once before tile streaming. Adjacent spans share the same
// two endpoints even at sharp bends or a change in carriageway width.
export function connectWires(edges:Edge[]){
  const ends=new Map<string,End[]>()
  const damJoints=new Set<string>()
  for(const {r,a,b} of edges)if(r.name===damName){
    damJoints.add(a.join(','));damJoints.add(b.join(','))
  }
  for(const e of edges){
    const {a,b,r,len}=e
    if(!r.trolley||r.name===damName)continue
    const offset=Math.max(.65,r.w/2-1.85)
    const sides=r.trolley==='both'?[1,-1]:[r.trolley==='forward'?1:-1]
    e.wires=sides.map(side=>{
      const normal:Point=[(a[1]-b[1])*side/len,(b[0]-a[0])*side/len]
      const span:WireSpan={poles:[],a:pair(a,normal,offset),b:pair(b,normal,offset),side}
      for(const start of [true,false]){
        const p=start?a:b,key=p.join(',')
        if(damJoints.has(key)){
          const s=along(...p)<400?damContact.first:damContact.last
          const sign=across(...p)<midline(s)?-1:1
          const contact=(d:number)=>axis(s,midline(s)+sign*(damContact.offset+d))
          span[start?'a':'b']=[contact(-damContact.half),contact(damContact.half)]
          span[start?'baseA':'baseB']=roadLevel(s)
          continue
        }
        let list=ends.get(key)
        if(!list){list=[];ends.set(key,list)}
        list.push({span,start,normal,offset,road:r.id})
      }
      return span
    })
  }
  for(const list of ends.values()){
    const incoming=list.filter(e=>e.start===(e.span.side<0))
    const outgoing=new Set(list.filter(e=>e.start===(e.span.side>0)))
    for(const a of incoming){
      // Continue the same way first. At branches use the straightest
      // plausible continuation rather than drawing an unevidenced switch.
      let best:End|undefined,score=-Infinity
      for(const b of outgoing){
        if(a.span===b.span)continue
        const dot=a.normal[0]*b.normal[0]+a.normal[1]*b.normal[1]
        if(dot<-.45)continue
        const rank=dot+(a.road===b.road?2:0)
        if(rank>score){score=rank;best=b}
      }
      if(!best)continue
      outgoing.delete(best)
      const nx=a.normal[0]+best.normal[0],nz=a.normal[1]+best.normal[1],n=Math.hypot(nx,nz)
      const p=a.span[a.start?'a':'b'][0]
      const center:Point=[p[0]-(a.offset-.3)*a.normal[0],p[1]-(a.offset-.3)*a.normal[1]]
      const joint=pair(center,[nx/n,nz/n],(a.offset+best.offset)/2)
      a.span[a.start?'a':'b']=best.span[best.start?'a':'b']=joint
    }
  }
}

export function wiredLane({road,sign}:Lane){
  return road.name!==damName&&(road.trolley==='both'||road.trolley===(sign>0?'forward':'backward'))
}
