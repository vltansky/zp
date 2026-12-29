import {distance,isDrive,isRail,nearest,within,type Cell,type Edge,type World} from './geography.ts'
import {preobWestStubs} from './bridgePlan.ts'
import type {Point,Road} from './types.ts'

export const headWidth=.068
// Gauge is the distance between inner running faces. Only two ways in
// this extract need the local majority gauge as an estimate.
export function railOffset(r:Road){
  return ((r.gauge??1524)*.001+headWidth)/2
}

export function tramAt(cell:Cell,x:number,z:number){
  return cell.edges.some(e=>e.r.type==='tram'&&!e.r.bridge&&distance(nearest(x,z,e.a,e.b),[x,z])<1.59)
}

export function trackBed(w:World,e:Edge,x:number,z:number){
  if(e.r.bridge)return 'bridge'
  const cell=w.near(x,z)
  // Two parallel ways down the middle of the street share their paving
  // even when one OSM centreline is closer to the kerb than the other.
  const points:[number,number][]=[[x,z]]
  for(const o of cell.edges){
    if(o.r.type!=='tram'||o.r===e.r||o.r.bridge)continue
    const dot=(o.b[0]-o.a[0])*(e.b[0]-e.a[0])+(o.b[1]-o.a[1])*(e.b[1]-e.a[1])
    if(!(Math.abs(dot)>.975*o.len*e.len))continue
    const p=nearest(x,z,o.a,o.b)
    if(!(distance(p,[x,z])>3.6))points.push(p)
  }
  let paved=false
  for(const o of cell.edges){
    if(o.r.bridge||isRail(o.r))continue
    const close=(limit:number)=>{
      for(const p of points)if(within(p[0],p[1],o.a,o.b,limit))return true
      return false
    }
    if(!close(o.r.w/2+2.15))continue
    if(isDrive(o.r)){
      const dot=(o.b[0]-o.a[0])*(e.b[0]-e.a[0])+(o.b[1]-o.a[1])*(e.b[1]-e.a[1])
      if(Math.abs(dot)>.92*e.len*o.len){paved=true;continue}
    }
    if(close(o.r.w/2+1.55))return 'crossing'
  }
  return paved?'paved':'open'
}

function crosses(a:Point,b:Point,c:Point,d:Point){
  const turn=(p:Point,q:Point,r:Point)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))
  return turn(a,b,c)!==turn(a,b,d)&&turn(c,d,a)!==turn(c,d,b)
}

export function bridgeShoulder(w:World,e:Edge,x:number,z:number,side:number){
  if(preobWestStubs.has(e.r.id))return {guard:false,width:0}
  const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
  // Shared decks have a single outer edge. A guard between neighbouring
  // tracks or between an adjacent lane and the track can cut across a rail.
  let gap=Infinity
  for(const o of w.near(x,z).edges){
    if(o.r===e.r||!o.r.bridge||e.r.type!=='tram'&&o.r.type!=='tram')continue
    if(Math.abs(u*(o.b[0]-o.a[0])+v*(o.b[1]-o.a[1]))<.93*o.len)continue
    const [a,b]=nearest(x,z,o.a,o.b)
    const across=((b-z)*u-(a-x)*v)*side
    if(Math.abs(u*(a-x)+v*(b-z))<1.6&&across>0)gap=Math.min(gap,across-(o.r.w+e.r.w)*.5)
  }
  // At a fork, either end of a six-metre panel can cut across the other
  // road. Retain the rail when the two carriageways cross at different levels.
  if(gap>=2.43&&isDrive(e.r)){
    const offset=side*(e.r.w/2+1.59),half=e.len/Math.ceil(e.len/6)/2
    for(const t of [-half,0,half]){
      const a=x+t*u-v*offset,b=z+t*v+u*offset
      for(const o of w.near(a,b).edges){
        if(o.r===e.r||!isDrive(o.r))continue
        const q=nearest(a,b,o.a,o.b)
        if(distance([a,b],q)>o.r.w/2+.5)continue
        const h=Math.max(w.height(a,b),w.deck(e,Math.min(1,distance(e.a,[x+u*t,z+v*t])/e.len))+.14)
        const road=o.r.bridge?Math.max(w.height(...q),w.deck(o,distance(o.a,q)/o.len)+.14):w.height(...q)
        // Keep the structural apron as the branches diverge, but carry the
        // asphalt across it. A raised sidewalk here runs across the merging lane.
        if(Math.abs(h-road)<2)return {guard:false,width:0,apron:1.75}
      }
    }
  }
  // A mapped path or flight of steps that meets a culvert or a low deck needs
  // a gap in its rail. A path passing under a high deck does not.
  if(gap>=2.43){
    const offset=side*(e.r.w/2+1.59),half=e.len/Math.ceil(e.len/6)/2
    const ends:[Point,Point]=[[x-half*u-v*offset,z-half*v+u*offset],[x+half*u-v*offset,z+half*v+u*offset]]
    for(const o of w.near(x,z).edges){
      if(o.r===e.r||o.r.bridge||isDrive(o.r)||isRail(o.r)||!crosses(ends[0],ends[1],o.a,o.b))continue
      if(Math.abs(w.deck(e,Math.min(1,distance(e.a,[x,z])/e.len))+.14-w.height(...ends[0]))<1&&
        Math.abs(w.height(...ends[0])-w.height(...ends[1]))<1)return {guard:false,width:1.75}
    }
  }
  // Each adjacent way owns half the gap, plus a narrow seam allowance.
  // Outside faces must carry the post at 1.59 m beyond the mapped edge.
  return gap<2.43?{guard:false,width:Math.max(0,gap*.5)+.075}:{guard:true,width:1.75}
}
