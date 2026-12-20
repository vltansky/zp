import {noHangingFrames} from './places/entrances/heroivKrut15.ts'
import {distance,inArea,nearest,size,type World,type Cell} from './geography.ts'
import {entranceSeats} from './entranceSeats.ts'
import {streetFittings} from './streetFittings.ts'
import {yardPlan} from './yardPlan.ts'
import {nearStem} from './stemClearance.ts'
import type {Point} from './types.ts'

const games=['domino','bars','rug'] as const
type Court={kind:typeof games[number];p:Point;angle:number;seed:number;trail:Point[]}
const reserved=new Set(['parking','pitch','playground','water','flowerbed','pedestrian','park','wood','sand'])
// Both the ground mask and street meshes read the same plan. Cache only
// by live page so changing worlds never reuses old terrain or doors.
const plans=new WeakMap<Cell,Court[]>()
export function yardGames(w:World,c:Cell){
  const saved=plans.get(c)
  if(saved)return saved
  const result:Court[]=[]
  const inside=([x,z]:Point,r:number)=>Math.max(Math.abs(x-(c.i+.5)*size),Math.abs(z-(c.j+.5)*size))<size/2-r
  const free=(p:Point,r:number)=>{
    const [x,z]=p
    return inside(p,r+1)&&!w.wall(x,z,r)&&!w.wet(x,z)&&!nearStem(w,x,z,r+.3)&&
      !c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+r+.25)&&
      !c.items.some(o=>distance(o.p,p)<r+1)&&!c.parked.some(o=>Math.hypot(o.x-x,o.z-z)<r+2.7)&&
      !c.gardens?.some(([a,b])=>Math.hypot(a-x,b-z)<r+.65)&&
      !c.areas.some(o=>reserved.has(o.type)&&inArea(x,z,o))&&
      !c.covers.some(o=>distance(o.p[0],p)<r+2||o.play?.some(t=>Math.hypot(t.x-x,t.z-z)<r+3))&&
      !streetFittings(w,c).some(o=>Math.hypot(o.x-x,o.z-z)<r+1.6)&&
      !yardPlan(w,c).some(o=>Math.hypot(o.x-x,o.z-z)<r+2.5)&&
      !entranceSeats(w,c).some(o=>distance(o.p,p)<r+1.3)
  }
  for(const d of c.walks){
    if(!d.to||d.source==='plan'||Math.hypot(d.p[0],d.p[1]+145)<145)continue
    const len=distance(d.p,d.to)
    if(len<8.1)continue
    const {edge}=w.street(...d.to,false,true)
    if(edge?.r.type!=='service')continue
    const [a,b]=d.p,u=(d.to[0]-a)/len,v=(d.to[1]-b)/len
    const seed=Math.abs(Math.round(a*271+b*157)),kind=games[seed%3]
    if(kind==='rug'&&noHangingFrames(d.p))continue
    const at=Math.min(8,len*.52),x=a+u*at,z=b+v*at
    // Keep the whole spur and its feathered edge on one page. Try both
    // sides in a stable order so switching LOD cannot flip the furniture.
    search:for(const side of seed%2?[1,-1]:[-1,1])for(const reach of [5.5,7.6,4.3]){
      const p:Point=[x-side*v*reach,z+side*u*reach]
      if(!free(p,1.85)||result.some(o=>distance(p,o.p)<12))continue
      if(c.walks.some(o=>o.to&&distance(p,nearest(...p,o.p,o.to))<3.12))continue
      const y=w.height(...p)
      if([[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].some(([i,j])=>Math.abs(w.height(p[0]+i,p[1]+j)-y)>.1))continue
      const trail:Point[]=[]
      for(let i=0;i<=12;i++){
        const t=i/12,bend=Math.sin(t*Math.PI)*(.24+seed%6*.044)
        const q:Point=[x+(p[0]-x)*t+bend*u,z+(p[1]-z)*t+bend*v]
        if(!free(q,.44)||result.some(o=>distance(o.p,q)<2))break
        trail.push(q)
      }
      if(trail.length!==13)continue
      result.push({p,angle:Math.atan2(v,u),kind,trail,seed})
      break search
    }
  }
  plans.set(c,result)
  return result
}

// Stamp the path into the terrain before pavement and lane paint. Both
// renderers use world coordinates, so the shortcut survives an LOD change.
export function paintYardTrails(g:CanvasRenderingContext2D,w:World,c:Cell){
  g.save()
  g.lineCap=g.lineJoin='round'
  for(const {p,trail,angle,kind,seed} of yardGames(w,c)){
    const width=.48+seed%5*.06
    g.beginPath()
    for(const q of trail)g.lineTo(...q)
    for(const [scale,alpha] of [[2.15,.19],[1.52,.36],[1,.78]]){
      g.lineWidth=width*scale
      g.strokeStyle='rgba(30,0,0,'+alpha+')'
      g.stroke()
    }
    g.beginPath()
    g.ellipse(...p,kind==='domino'?1.43:1.67,kind==='rug'?.78:1.18,angle,0,Math.PI*2)
    g.fillStyle='#310000a8'
    g.fill()
    for(let i=1;i<trail.length;i++){
      const [x,z]=trail[i],shift=Math.sin(i*8+seed)*width*.53
      g.beginPath()
      g.arc(x+Math.cos(angle)*shift,z+Math.sin(angle)*shift,.09+i%3*.042,0,Math.PI*2)
      g.fillStyle='#1f000069'
      g.fill()
    }
  }
  g.restore()
}
