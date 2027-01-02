import type {Motorist,Traffic} from './traffic.ts'
import type {Lane} from './trafficLanes.ts'

// How a patrol finds its way to a player who drives off: the shortest way over
// the streets, looked up again several times a second. It never leaves the road, so a
// yard is a way out. traffic.ts moves the car along `dash.plan`.
type Spot={x:number;z:number;yaw?:number;speed?:number}
// Metres of driving that turning round in the street is worth, lanes looked at
// before giving up, and metres before a corner where it is too late to choose.
const turnCost=30,most=2500,settled=5

// The lanes around a player. The city has thirty thousand, so keep the few
// hundred nearby and look for them again only after some driving.
export class Nearby{
  private list:Lane[]=[]
  private x=Infinity
  private z=Infinity
  private lanes:readonly Lane[]
  constructor(lanes:readonly Lane[]){this.lanes=lanes}
  at(p:Spot){
    if(!(Math.hypot(p.x-this.x,p.z-this.z)<120)){
      this.x=p.x;this.z=p.z
      this.list=this.lanes.filter(l=>Math.abs(l.a[0]-p.x)<l.len+220&&Math.abs(l.a[1]-p.z)<l.len+220)
    }
    return this.list
  }
}

// The lanes a player is on or next to, with the place beside them. While they
// move, the ones going their way: at a corner that is the street they took.
export function lanesNear(lanes:readonly Lane[],p:Spot,reach=90){
  const found:{lane:Lane;at:number;d:number}[]=[]
  let best=reach
  for(const lane of lanes){
    const dx=p.x-lane.a[0],dz=p.z-lane.a[1],far=lane.len+best
    if(dx>far||dx< -far||dz>far||dz< -far||lane.routeOnly)continue
    const at=Math.max(0,Math.min(lane.len,dx*lane.u+dz*lane.v)),d=Math.hypot(dx-lane.u*at,dz-lane.v*at)
    if(d>best+4)continue
    best=Math.min(best,d)
    found.push({lane,at,d})
  }
  const close=found.filter(f=>f.d<=best+4)
  const u=Math.sin(p.yaw??0),v=-Math.cos(p.yaw??0)
  const along=p.yaw===undefined||!p.speed||p.speed<3?[]:close.filter(f=>f.lane.u*u+f.lane.v*v>.6)
  return new Map((along.length?along:close).map(f=>[f.lane,f]))
}
type Goals=ReturnType<typeof lanesNear>

// A* over the lanes. `at` is how far along the first lane the car already is.
function plan(from:Lane,at:number,goals:Goals,p:Spot){
  const ahead=(l:Lane)=>Math.hypot(l.b[0]-p.x,l.b[1]-p.z)
  const start=goals.get(from)
  if(start&&start.at>at-12)return {cost:Math.max(0,start.at-at),next:new Map<Lane,Lane>()}
  // Cost at the far end of each lane, and a binary heap by cost plus distance.
  const cost=new Map([[from,from.len-at]]),back=new Map<Lane,Lane>(),done=new Set<Lane>()
  const heap:[number,Lane][]=[[cost.get(from)!+ahead(from),from]]
  const push=(item:[number,Lane])=>{
    let i=heap.push(item)-1
    while(i){const up=i-1>>1;if(heap[up][0]<=item[0])break;heap[i]=heap[up];i=up}
    heap[i]=item
  }
  const pop=()=>{
    const top=heap[0],last=heap.pop()!
    if(heap.length){
      let i=0
      for(;;){
        let k=2*i+1
        if(k>=heap.length)break
        if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++
        if(heap[k][0]>=last[0])break
        heap[i]=heap[k];i=k
      }
      heap[i]=last
    }
    return top[1]
  }
  while(heap.length&&done.size<most){
    const l=pop()
    if(done.has(l))continue
    done.add(l)
    const so=cost.get(l)!
    if(l!==from&&goals.has(l)){
      const next=new Map<Lane,Lane>()
      for(let k=l,prior=back.get(k);prior;k=prior,prior=back.get(k))next.set(prior,k)
      return {cost:so-l.len+goals.get(l)!.at,next}
    }
    for(const k of l.next){
      if(k.routeOnly||k===from)continue
      const total=so+k.len
      if(total>=(cost.get(k)??Infinity))continue
      cost.set(k,total);back.set(k,l);push([total+ahead(k),k])
    }
  }
}

// Point a car at the player. Says how many metres of road are left.
export function aim(traffic:Traffic,c:Motorist,goals:Goals,p:Spot,mayTurn:boolean){
  const late=c.lane.len-c.at<settled
  const way=late?plan(c.exit,0,goals,p):plan(c.lane,c.at,goals,p)
  const back=mayTurn&&!c.knock?traffic.opposite(c.lane):undefined
  if(back){
    const round=plan(back,(c.x-back.a[0])*back.u+(c.z-back.a[1])*back.v,goals,p)
    if(round&&round.cost+turnCost<(way?.cost??Infinity)){
      c.dash!.plan=round.next
      traffic.turnBack(c)
      return {left:round.cost,turned:true}
    }
  }
  if(!way)return {left:Infinity,turned:false}
  c.dash!.plan=way.next
  if(!late)c.exit=way.next.get(c.lane)??c.exit
  return {left:way.cost+(late?c.lane.len-c.at:0),turned:false}
}
