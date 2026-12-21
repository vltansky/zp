import {distance,isDrive,nearest,type Edge,type World} from './geography.ts'
import {blockBands} from './blockSidewalk.ts'
import {obstructsStopExit} from './stopWalks.ts'
import {underCanopy} from './platforms.ts'
import type {WireSpan} from './trolley.ts'

type Grip={i:number;t:number;along:number}
type Joint=[x:number,y:number,z:number]
type Tie={mid:Joint;grips:Grip[]}
export type Pole={x:number;z:number;t:number;tie?:Tie}
type Candidate={pole:Pole;span:WireSpan;edge:Edge;nx:number;nz:number;y:number}

export function lampSite(w:World,x:number,z:number){
  // Test the cell under the mast, even when drawing a neighbouring wire.
  // Otherwise a path across a seam can leave one half of a span hanging.
  const source=w.near(x,z)
  if(source.covers.some(d=>d.kind==='bus_stop'&&distance(d.p[0],[x,z])<(d.id==='stop/4126457164'?2.86:3.25)))return false
  if(source.covers.some(d=>underCanopy(d,x,z)))return false
  if(source.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.32))return false
  if(w.city.places.some(p=>distance([x,z],nearest(x,z,p.p,p.target))<1))return false
  if(w.wall(x,z,.5)||Math.hypot(x-18,z+161)<8)return false
  return !source.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+(isDrive(e.r)?.55:.19))
}

// A divided avenue has separately digitised lanes and staggered poles.
// Intersect the actual pair of conductors, not the nearest road centre.
function intersect({pole,span}:Candidate,dx:number,dz:number){
  const grips:Grip[]=[]
  for(const i of [0,1]){
    const [x,z]=span.a[i],ux=span.b[i][0]-x,uz=span.b[i][1]-z
    const a=x-pole.x,b=z-pole.z,det=dx*uz-dz*ux
    if(Math.abs(det)<.0001)return
    const t=(a*dz-b*dx)/det,along=(a*uz-b*ux)/det
    if(t<0||t>1||along<.025||along>.46)return
    grips.push({i,t,along})
  }
  return grips.sort((a,b)=>a.along-b.along)
}

function connect(w:World,a:Candidate,b:Candidate){
  const x=a.pole.x,z=a.pole.z,dx=b.pole.x-x,dz=b.pole.z-z
  const length=Math.hypot(dx,dz)
  if(length<5||length>39||Math.abs(a.y-b.y)>1.45)return
  if((a.nx*dx+a.nz*dz)<.84*length||(b.nx*dx+b.nz*dz)>-.84*length)return
  const first=intersect(a,dx,dz),second=intersect(b,-dx,-dz)
  if(!first||!second)return
  const mid:Joint=[x+dx/2,(a.y+b.y)/2+.62,z+dz/2]
  if(w.wall(mid[0],mid[2],.5))return
  a.pole.tie={mid,grips:first}
  b.pole.tie={mid,grips:second}
}

export function* planSupports(w:World,edges:Edge[]){
  const grid=new Map<number,Candidate[]>()
  for(const edge of edges){
    yield
    const {a,b,len,start,r}=edge
    if(!edge.wires||r.bridge)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(const span of edge.wires){
      const nx=dz*span.side,nz=-dx*span.side
      const stations:number[]=[]
      for(let d=19+39*Math.ceil((start-19)/39)-start;d<len;d+=39)stations.push(d)
      // Frame 190 puts a mast near the middle of the yellow shelter.
      // Fit its chainage on the mapped road and reuse the actual wire grips.
      const platform=r.id===162975639&&span.side===1?80.65-start:-1
      if(platform>=0&&platform<len)stations.push(platform)
      // Try nearby chainages only when a generated support would block a
      // boarding route. Keep the measured platform pole and span endpoints fixed.
      for(const station of stations){
        let blocked=false
        search:for(const delta of [0,1.2,-1.2,2.4,-2.4]){
          if(delta&&!blocked)break
          const d=station+delta
          if(d<0||d>=len)continue
          for(const extra of station===platform?[.61]:[1.15,1.95,2.75,3.55]){
            const offset=r.w/2+extra
            const x=a[0]+dx*d-nx*offset,z=a[1]+dz*d-nz*offset
            if(!lampSite(w,x,z))continue
            // A transverse span can put its mast on the next street's walk.
            // Retry the existing offsets before attaching either contact wire.
            if(station!==platform&&(obstructsStopExit(w,x,z)||w.near(x,z).roads.some(road=>
              blockBands(road).some(b=>distance([x,z],nearest(x,z,b.a,b.b))<.6)))){
              blocked=true
              continue
            }
            const pole:Pole={x,z,t:d/len}
            span.poles.push(pole)
            const i=Math.floor(x/40),j=Math.floor(z/40)
            const current={pole,edge,span,nx,nz,y:w.height(a[0]+dx*d,a[1]+dz*d)+6.12}
            // A 40 m bin fits the largest accepted span. Process in PBF order
            // once, so streaming or evicting a page cannot reassign a partner.
            for(let u=i-1;u<=i+1&&!pole.tie;u++)for(let v=j-1;v<=j+1&&!pole.tie;v++){
              for(const o of grid.get(u*65536+v)??[]){
                if(o.pole.tie||nx*o.nx+nz*o.nz>-.96)continue
                if(o.edge!==edge&&(!r.oneway||!o.edge.r.oneway||!r.name||o.edge.r.name!==r.name))continue
                connect(w,current,o)
                if(pole.tie)break
              }
            }
            const k=i*65536+j
            if(!grid.has(k))grid.set(k,[])
            grid.get(k)!.push(current)
            break search
          }
        }
      }
    }
  }
}
