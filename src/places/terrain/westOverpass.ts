import {roadClear,roadCrossings,roadSlab} from '../../roadOverpasses.ts'
import type {Point,Road} from '../../types.ts'

// The existing game map flattens this pair of overpasses into the lower road.
// July 2015 Street View views confirm raised decks and embanked approaches;
// the vertical dimensions are gameplay estimates, not measured elevations.
const approaches=new Map([[457855445,[457855446,457855442]],[457855448,[457855444,457855447]]])
const lowerRoad=1171249041
const smooth=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v)}
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const run=125,flank=20

type Segment={a:Point;u:number;v:number;len:number;start:number}
type Ramp={segments:Segment[];length:number;endHeight:number;flat:number}

export function westOverpassBanks(roads:Road[],base:(x:number,z:number)=>number){
  const decks=roads.filter(r=>r.bridge&&approaches.has(r.id))
  const lower=roads.find(r=>r.id===lowerRoad)
  if(decks.length!==2||!lower)return base
  const crossings=decks.flatMap(r=>roadCrossings(roads,r).filter(c=>c.under===lower))
  if(crossings.length!==2)return base
  const top=Math.max(...crossings.map(c=>base(c.x,c.z)+roadClear+roadSlab+.45),
    ...decks.flatMap(r=>[base(...r.p[0]),base(...r.p[r.p.length-1])]))
  const ramps:Ramp[]=[]
  for(const r of decks)for(const i of [0,1]){
    const end=r.p[i?r.p.length-1:0]
    const road=roads.find(q=>q.id===approaches.get(r.id)![i])
    if(!road)continue
    const points=distance(end,road.p[0])<.05?road.p:[...road.p].reverse()
    if(distance(end,points[0])>=.05)continue
    let start=0
    const segments:Segment[]=[]
    for(let j=1;j<points.length&&start<run;j++){
      const a=points[j-1],b=points[j],len=distance(a,b)
      if(len<.01)continue
      const used=Math.min(len,run-start)
      segments.push({a,u:(b[0]-a[0])/len,v:(b[1]-a[1])/len,len:used,start})
      start+=used
    }
    const last=segments[segments.length-1]
    if(last)ramps.push({segments,length:start,endHeight:base(last.a[0]+last.u*last.len,last.a[1]+last.v*last.len),flat:road.w/2+2})
  }
  if(!ramps.length)return base
  const xs=decks.flatMap(r=>r.p.map(p=>p[0])),zs=decks.flatMap(r=>r.p.map(p=>p[1]))
  const x0=Math.min(...xs)-run-flank,z0=Math.min(...zs)-run-flank,x1=Math.max(...xs)+run+flank,z1=Math.max(...zs)+run+flank
  return (x:number,z:number)=>{
    const y=base(x,z)
    if(x<x0||x>x1||z<z0||z>z1)return y
    let fill=0
    for(const r of ramps){
      let best=flank,station=0,px=0,pz=0,toe=0
      for(const q of r.segments){
        const dx=x-q.a[0],dz=z-q.a[1],s=dx*q.u+dz*q.v,t=dx*q.v-dz*q.u
        const local=Math.max(0,Math.min(q.len,s)),d=Math.hypot(t,s-local)
        if(d>=best)continue
        best=d;station=q.start+local;px=q.a[0]+q.u*local;pz=q.a[1]+q.v*local
        toe=q.start||s>=0?1:smooth((s+5)/5)
      }
      if(best>=flank||!toe)continue
      const side=smooth((flank-best)/(flank-r.flat))
      const target=top+(r.endHeight-top)*smooth(station/r.length)
      fill=Math.max(fill,Math.max(0,target-base(px,pz))*side*toe)
    }
    if(fill<=0)return y
    // Preserve the full lower carriageway and its verge even where a bank
    // approaches at an angle.
    let distanceToLower=Infinity
    for(let i=1;i<lower.p.length;i++){
      const a=lower.p[i-1],b=lower.p[i],dx=b[0]-a[0],dz=b[1]-a[1],q=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
      distanceToLower=Math.min(distanceToLower,Math.hypot(x-a[0]-q*dx,z-a[1]-q*dz))
    }
    return y+fill*smooth((distanceToLower-lower.w/2-1)/5)
  }
}

export function seatWestOverpassDecks(bridges:Map<Road,Point>,height:(x:number,z:number)=>number){
  if([...bridges.keys()].filter(road=>approaches.has(road.id)).length!==2)return
  for(const [road,ends] of bridges)if(approaches.has(road.id)){
    ends[0]=height(...road.p[0])-.14
    ends[1]=height(...road.p[road.p.length-1])-.14
  }
}
