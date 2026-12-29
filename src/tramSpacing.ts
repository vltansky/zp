import type {MapDetail} from './mapDetail.ts'
import type {Point,Road} from './types.ts'

// Distance between the centres of two adjacent running tracks. The Tatra T3
// body is 2.5 m wide. 3.0 m leaves 0.5 m between passing cars; it is the
// smallest street spacing assumed here, not a figure from the local network.
export const trackSpacing=3
// OSM draws many double tracks closer than that, down to a metre, so two
// passing trams would run through each other. Each track gives way half of
// the shortfall, at most this far.
const most=1.2
// A track this close to a mapped platform stays where it is drawn, so its
// kerb keeps the platform edge; the other track takes the whole shortfall.
const platformReach=2.5
// Reach back to the true spacing over this distance from a switch or a way
// joined to a street, where the vertex itself has to stay put.
const taper=24

const key=(p:Point)=>p[0]+','+p[1]
const cell=8

// Spread parallel tram ways to `trackSpacing`. Runs before the world is
// indexed, so the rails, beds, kerb gaps and the tram simulation all use the
// same centrelines. Only vertices on running track (not depot yards) move.
// A vertex is measured against its neighbours' segments, which move too, so
// three passes are needed to settle.
export function* spreadTracks(roads:Road[],platforms:readonly (readonly Point[])[]=[],passes=3){
  const tracks=roads.filter(r=>r.type==='tram'&&!r.yard)
  if(!tracks.length)return roads
  const points=tracks.map(r=>r.p.map(p=>[p[0],p[1]] as Point))
  // Vertices with the same position move together: a way joined end to end
  // to the next one must stay joined.
  const groups=new Map<string,{members:[number,number][];pinned:boolean;held:boolean;scale:number}>()
  const cells=new Set<number>(),at=(p:Point)=>Math.floor(p[0]/cell)*65536+Math.floor(p[1]/cell)
  tracks.forEach((r,ri)=>r.p.forEach((p,vi)=>{
    const k=key(p)
    let g=groups.get(k)
    if(!g)groups.set(k,g={members:[],pinned:false,held:false,scale:1})
    g.members.push([ri,vi])
    cells.add(at(p))
  }))
  // A vertex is pinned when moving it would detach something: a switch
  // (three or more pieces meet), a way end without a continuation, or a
  // node shared with a street, a yard or any other way.
  const running=new Set(tracks)
  for(const r of roads)if(!running.has(r))for(const p of r.p){
    if(!cells.has(at(p)))continue
    const g=groups.get(key(p))
    if(g)g.pinned=true
  }
  for(const g of groups.values()){
    let ends=0
    for(const [ri,vi] of g.members)ends+=vi===0||vi===tracks[ri].p.length-1?1:2
    if(ends!==2)g.pinned=true
  }
  // Reach the full spread only `taper` metres along the way from a pinned vertex.
  for(const r of tracks){
    const along=[0]
    for(let i=1;i<r.p.length;i++)along.push(along[i-1]+Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]))
    const own=r.p.map(p=>groups.get(key(p))!),fixed=along.filter((_,i)=>own[i].pinned)
    own.forEach((g,i)=>{
      let scale=g.scale
      for(const f of fixed)scale=Math.min(scale,Math.abs(f-along[i])/taper)
      g.scale=scale
    })
  }
  // A segment that runs past a platform holds both of its ends.
  for(const ring of platforms){
    yield
    const x0=Math.min(...ring.map(p=>p[0]))-platformReach,x1=Math.max(...ring.map(p=>p[0]))+platformReach
    const z0=Math.min(...ring.map(p=>p[1]))-platformReach,z1=Math.max(...ring.map(p=>p[1]))+platformReach
    for(const r of tracks)for(let i=1;i<r.p.length;i++){
      const [ax,az]=r.p[i-1],[bx,bz]=r.p[i]
      if(Math.max(ax,bx)<x0||Math.min(ax,bx)>x1||Math.max(az,bz)<z0||Math.min(az,bz)>z1)continue
      const n=Math.ceil(Math.hypot(bx-ax,bz-az))
      for(let k=0;k<=n;k++)if(nearRing(ring,ax+(bx-ax)*k/n,az+(bz-az)*k/n,platformReach)){
        groups.get(key(r.p[i-1]))!.held=groups.get(key(r.p[i]))!.held=true
        break
      }
    }
  }
  const heldAt=tracks.map(r=>r.p.map(p=>groups.get(key(p))!.held))
  const list=[...groups.values()].filter(g=>!g.pinned&&!g.held&&g.scale>0)
  for(let pass=0;pass<passes;pass++){
    // Segments by 8 m cell; a query looks one cell around the vertex.
    // Skip empty cells inside long diagonal bounds. Only a movable vertex
    // can query the buckets within one cell of its current position.
    type Segment=[number,Point,Point,boolean]
    const grid=new Map<number,Map<number,Segment[]>>()
    for(const g of list){
      const [ri,vi]=g.members[0],p=points[ri][vi]
      const gx=Math.floor(p[0]/cell),gz=Math.floor(p[1]/cell)
      for(let x=gx-1;x<=gx+1;x++){
        let column=grid.get(x)
        if(!column)grid.set(x,column=new Map())
        for(let z=gz-1;z<=gz+1;z++)if(!column.has(z))column.set(z,[])
      }
    }
    points.forEach((pts,ri)=>{for(let j=1;j<pts.length;j++){
      const c=pts[j-1],d=pts[j]
      const x0=Math.floor(Math.min(c[0],d[0])/cell),x1=Math.floor(Math.max(c[0],d[0])/cell)
      const z0=Math.floor(Math.min(c[1],d[1])/cell),z1=Math.floor(Math.max(c[1],d[1])/cell)
      const segment:Segment=[ri,c,d,heldAt[ri][j-1]||heldAt[ri][j]]
      for(let x=x0;x<=x1;x++){
        const column=grid.get(x)
        if(!column)continue
        for(let z=z0;z<=z1;z++)column.get(z)?.push(segment)
      }
    }})
    const moves:[typeof list[number],number,number][]=[]
    for(const g of list){
      yield
      const [ri,vi]=g.members[0],pts=points[ri],p=pts[vi]
      const a=pts[Math.max(0,vi-1)],b=pts[Math.min(pts.length-1,vi+1)]
      const tl=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!tl)continue
      const tu=(b[0]-a[0])/tl,tv=(b[1]-a[1])/tl
      const own=new Set(g.members.map(m=>m[0]))
      let best=Infinity,nx=0,nz=0,share=.5
      const gx=Math.floor(p[0]/cell),gz=Math.floor(p[1]/cell)
      for(let x=gx-1;x<=gx+1;x++)for(let z=gz-1;z<=gz+1;z++)for(const [o,c,d,held] of grid.get(x)?.get(z)??[]){
        if(own.has(o))continue
        const dx=d[0]-c[0],dz=d[1]-c[1],len=Math.hypot(dx,dz)
        if(!len||Math.abs((dx*tu+dz*tv)/len)<.95)continue
        const t=((p[0]-c[0])*dx+(p[1]-c[1])*dz)/(len*len)
        if(t<0||t>1)continue
        const qx=c[0]+dx*t,qz=c[1]+dz*t,dist=Math.hypot(p[0]-qx,p[1]-qz)
        if(dist<best){best=dist;nx=p[0]-qx;nz=p[1]-qz;share=held?1:.5}
      }
      // Under 0.3 m the two ways cross or overlap: no side to move to.
      if(best>=trackSpacing||best<.3)continue
      const push=Math.min(most*share*2,(trackSpacing-best)*share)*Math.min(1,g.scale)/best
      moves.push([g,nx*push,nz*push])
    }
    for(const [g,dx,dz] of moves)for(const [ri,vi] of g.members){
      const p=points[ri][vi]
      p[0]+=dx;p[1]+=dz
    }
  }
  const index=new Map(tracks.map((r,i)=>[r,i]))
  return roads.map(r=>{
    const i=index.get(r)
    if(i===undefined)return r
    const p=points[i].map(([x,z])=>[Math.round(x*100)/100,Math.round(z*100)/100] as Point)
    return p.some((q,j)=>q[0]!==r.p[j][0]||q[1]!==r.p[j][1])?{...r,p}:r
  })
}

// Inside the platform outline or within `reach` of its edge.
function nearRing(ring:readonly Point[],x:number,z:number,reach:number){
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j],[bx,bz]=ring[i]
    if((az>z)!==(bz>z)&&x<ax+(z-az)*(bx-ax)/(bz-az))inside=!inside
    const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz
    const t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0
    if(Math.hypot(x-ax-dx*t,z-az-dz*t)<reach)return true
  }
  return inside
}

// Footprints of the tram shelters placed on platforms (data/tramShelters.json):
// a 4.4 by 1.9 m roof, padded a little.
export function shelterOutlines(details:readonly MapDetail[]=[]):Point[][]{
  return details.filter(d=>d.kind==='shelter'&&d.id.startsWith('tram-platform/')).map(d=>{
    const [x,z]=d.p[0],c=Math.cos(d.angle??0),s=Math.sin(d.angle??0)
    return ([[-2.3,-1],[2.3,-1],[2.3,1],[-2.3,1]] as const).map(([u,v]):Point=>[x+u*c-v*s,z+u*s+v*c])
  })
}
