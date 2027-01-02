import {hospitalWalk,hospitalWalkCell} from './kioskPlans.ts'
import {towerBands} from './sobornyiYard.ts'
import {blockBands} from './blockSidewalk.ts'
import {kerbGap} from './stopPlan.ts'
import {onShopPlot,shopPlots} from './shopPaving.ts'
import {vergeStones} from './vergeStones.ts'
import {apron,pad} from './platforms.ts'
import {inCrossing} from './crossings.ts'
import {forecourt} from './culturePlan.ts'
import {frontCourt} from './civicPlan.ts'
import {square} from './islandCourt.ts'
import {paved} from './groundGrid.ts'
import {stopWalks} from './stopWalks.ts'
import {railCrossingCut} from './railCrossings.ts'
import {roadsideLights} from './tramSupports.ts'
import type {Blocker} from './streetBatch.ts'
import type {Point} from './types.ts'
import {pavement,walkWidth,onPaving,crossingCut,sidewalkBands} from './pavement.ts'
import {size,distance,inArea,inside as inPolygon,isDrive,isRail,nearest,within,type Edge,type Cell,type World} from './geography.ts'
import {lowCover} from './lowCover.ts'
import {onTownFront,townFronts} from './townFrontage.ts'
import {onTownWalk,townTrails} from './townWear.ts'
import {yardEdges,type Strip} from './yardWalk.ts'

export function streetLimits(c:Cell,w:World,shops=shopPlots(w,c)){
  const exits=stopWalks(w,c),fronts=townFronts(w,c),yards=townTrails(w,c).filter(t=>t.paved)
  const onFront=(x:number,z:number)=>onTownFront(fronts,x,z)||onTownWalk(yards,x,z)
  const courtyard=c.i===1&&c.j===-2
  const hospital=hospitalWalkCell(c)
  const onWalk=(x:number,z:number)=>hospital&&inPolygon(x,z,hospitalWalk)||c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.41)
    ||courtyard&&inPolygon(x,z,square)||onPaving(exits,x,z)||onShopPlot(shops,x,z)
  const onPlatform=(x:number,z:number)=>c.covers.some(d=>{
    if(!d.portal&&d.kind!=='bus_stop'&&d.kind!=='shelter')return false
    const {width,depth}=apron(d),a=d.angle??0,u=x-d.p[0][0],v=z-d.p[0][1]
    if(d.kind==='bus_stop'&&u*u+v*v<3.25**2)return true
    const across=v*Math.cos(a)-u*Math.sin(a)
    const along=Math.abs(u*Math.cos(a)+v*Math.sin(a))
    if(along>=width/2+pad.end+.15||across<= -depth/2-pad.back-.15)return false
    if(across<depth/2+pad.front+.15)return true
    return across<8.15&&along<width*.48+.15&&across<kerbGap(w,d,depth)+.15
  })
  // Test the same three discs as the parked car collider, including
  // the clearance for a pedestrian walking along a shop approach.
  const blocksShop=(x:number,z:number,dx:number,dz:number)=>shops.some(({link})=>link&&
    [-1.37,0,1.37].some(k=>{
      const u=x+dx*k,v=z+dz*k
      return distance([u,v],nearest(u,v,link.from,link.to))<.92+.32+.05
    }))
  return {onWalk,onFront,onPlatform,blocksShop,exits,shops}
}

const strips=new WeakMap<Cell,Strip[]>()
function clipped(w:World,c:Cell){
  const cached=strips.get(c)
  if(cached)return cached
  const plan=pavement(w,c),{onWalk,onPlatform}=streetLimits(c,w)
  // A candidate can straddle the page boundary. Every page must sample
  // the same exclusions before assigning each stone to its midpoint.
  const exclude=(page:Cell)=>{
    const {onFront,onPlatform,exits,shops}=streetLimits(page,w),{walks,margins}=pavement(w,page)
    return (x:number,z:number)=>{
      if(onFront(x,z)||onPlatform(x,z)||onPaving(exits,x,z)||onShopPlot(shops,x,z)||paved(x,z)||
        frontCourt(x,z)||forecourt(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))return true
      const crossings=page.crossings
      for(let i=0;i<crossings.length;i++)if(inCrossing(crossings[i],x,z,1.6))return true
      return false
    }
  }
  const local=exclude(c)
  let otherCache:Map<Cell,(x:number,z:number)=>boolean>|undefined
  const result=yardEdges(w,c,(x,z)=>{
    const owner=w.near(x,z)
    if(owner===c)return local(x,z)
    let fn=otherCache?.get(owner)
    if(!fn){
      if(!otherCache)otherCache=new Map()
      otherCache.set(owner,fn=exclude(owner))
    }
    return fn(x,z)
  })
  const inside=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  // The low edge belongs to the planted side of the avenue. Leave breaks
  // for platform access, side streets, crosswalks and authored forecourts.
  for(const {a,b,road} of plan.verges){
    // Retain one tile owner for the entire strip, even after subdivision.
    if(!inside((a[0]+b[0])/2,(a[1]+b[1])/2))continue
    const stones=vergeStones(a,b,(x,z)=>{
      if(onWalk(x,z)||onPlatform(x,z)||paved(x,z)||frontCourt(x,z)||forecourt(x,z))return true
      const crossings=c.crossings
      for(let i=0;i<crossings.length;i++)if(inCrossing(crossings[i],x,z,1.6))return true
      const edges=c.edges
      for(let i=0;i<edges.length;i++){
        const e=edges[i]
        if(e.r!==road&&!e.r.bridge&&within(x,z,e.a,e.b,isDrive(e.r)?e.r.w/2+.74:walkWidth(e.r,false)/2+.24))return true
      }
      const areas=c.areas
      for(let i=0;i<areas.length;i++){
        const o=areas[i]
        if((o.type==='parking'||o.type==='pedestrian'||o.type==='water')&&inArea(x,z,o))return true
      }
      return false
    })
    if(stones.length)result.push({yaw:-Math.atan2(b[1]-a[1],b[0]-a[0]),stones})
  }
  // Paths and setbacks are immutable for the lifetime of a world. Both
  // visible levels must cut the same gaps when the player crosses a seam.
  strips.set(c,result)
  return result
}

export function streetPlan(w:World,c:Cell,lod:number){
  const {walks,margins}=pavement(w,c)
  const cover=()=>{
    const {onWalk,onFront,onPlatform}=streetLimits(c,w)
    return lowCover(w,c,(x,z)=>onFront(x,z)||onWalk(x,z)||onPlatform(x,z))
  }
  // GroundGrid paints these independently of pavement(). Include them in
  // the stem placement mask without modifying the shared terrain plan.
  const block=c.roads.flatMap(blockBands).concat(c.roads.flatMap(towerBands))
  // The terrain worker already computed these aprons for the ground mask.
  // Even an empty result avoids a second neighbourhood scan during rendering.
  return {shops:shopPlots(w,c),walks:block.length?walks.concat(block):walks,margins,strips:lod<2?clipped(w,c):[],low:lod<2&&c.low?cover():[]}
}

// Street names occupy the first few metres of each way. Only move a
// post where a continuous right-hand strip actually carries pedestrians.
export function streetNamePost(w:World,c:Cell,e:Edge,p:Point,blocks:Blocker[],reserved:(x:number,z:number)=>boolean){
  const band=sidewalkBands(w,e).find(b=>{
    const foot=nearest(...p,b.a,b.b)
    return distance(foot,b.a)>5&&distance(foot,b.b)>9&&distance(p,foot)<.32+.075
  })

  const dx=(e.b[0]-e.a[0])/e.len,dz=(e.b[1]-e.a[1])/e.len
  const walk=band?undefined:c.edges.find(o=>{
    if(o.r.type!=='footway'||o.r.bridge||o.r.footway==='crossing'||o.len<14||o.r.w<1.6)return false
    const foot=nearest(...p,o.a,o.b)
    return distance(p,foot)<.32+.075&&Math.min(distance(foot,o.a),distance(foot,o.b))>4&&
      Math.abs(dx*(o.b[0]-o.a[0])+dz*(o.b[1]-o.a[1]))>.97*o.len
  })
  if(!band&&!walk)return p
  // Keep the same station and facing. Wide strips have room by the
  // kerb, narrow ones only at the back.
  let shift=band&&band.width>2?-.5:.25
  if(walk){
    // Slide across a mapped parallel walk towards its back edge.
    const [u,v]=nearest(...p,walk.a,walk.b)
    shift=.62+(v-p[1])*dx-(u-p[0])*dz
    if(shift>.8)return p
  }
  const q:Point=[p[0]-dz*shift,p[1]+dx*shift]
  const [x,z]=q
  if(walk){
    const gap=distance(q,nearest(x,z,walk.a,walk.b))
    if(gap<.55||gap>walk.r.w/2-.15||sidewalkBands(w,e).some(b=>distance(q,nearest(x,z,b.a,b.b))<.65))return p
  }
  const curb:Point=[p[0]+dz*1.04,p[1]-dx*1.04]
  return clearPost(w,c,e,q,curb,blocks,reserved,1.2,walk)?q:p
}

function clearPost(w:World,c:Cell,e:Edge,q:Point,curb:Point,blocks:Blocker[],reserved:(x:number,z:number)=>boolean,clearance:number,walk?:Edge){
  const [x,z]=q
  if(w.near(x,z)!==c||reserved(x,z)||w.wall(x,z,.65)||w.wet(x,z))return false
  if(blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+clearance))return false
  if(c.covers.some(o=>distance(o.p[0],q)<2.5))return false
  if(c.walks.some(o=>distance(q,o.to?nearest(x,z,o.p,o.to):o.p)<1.5))return false
  for(const [u,v] of [q,curb]){
    if(c.crossings.some(k=>inCrossing(k,u,v,1.2))||crossingCut(c.edges,u,v)||railCrossingCut(c,e.r,u,v))return false
  }
  for(const o of c.edges){
    if(o===e||o===walk)continue
    if(o.wires?.some(span=>span.poles.some(k=>Math.hypot(x-k.x,z-k.z)<1.4)))return false
    if(!o.wires&&isDrive(o.r)&&o.r.w>=5.5)
      for(const lamp of roadsideLights(o))if(Math.hypot(x-lamp.x,z-lamp.z)<1.4)return false
    const gap=distance(q,nearest(x,z,o.a,o.b))-o.r.w/2
    if(gap<((isDrive(o.r)||isRail(o.r))?1.5:.45))return false
    if(gap<3&&sidewalkBands(w,o).some(b=>distance(q,nearest(x,z,b.a,b.b))<.65))return false
  }
  return true
}

// A first edge that ends at a zebra can put its name directly in
// the crossing. Follow the same way past the mapped transverse walk.
export function streetNameCorner(w:World,c:Cell,e:Edge,p:Point,blocks:Blocker[],reserved:(x:number,z:number)=>boolean){
  if(e.len>8||e.r.w>7)return
  const hits=c.crossings.filter(k=>k.paint==='zebra'&&distance(k.center,e.b)<.15&&inCrossing(k,...p,.84))
  if(hits.length!==1)return
  const k=hits[0]
  if(Math.abs(k.skew)>.1||k.dx*(e.b[0]-e.a[0])+k.dz*(e.b[1]-e.a[1])<.995*e.len)return
  if(!c.edges.some(o=>o.r.type==='footway'&&!o.r.bridge&&
    Math.abs(k.dx*(o.b[0]-o.a[0])+k.dz*(o.b[1]-o.a[1]))<.35*o.len&&
    distance(p,nearest(...p,o.a,o.b))<.32+.075))return
  const next=c.edges.find(o=>o.r===e.r&&o.start===e.len)
  if(!next)return
  const dx=(next.b[0]-next.a[0])/next.len,dz=(next.b[1]-next.a[1])/next.len
  if(dx*k.dx+dz*k.dz<.905)return

  // Reserve 1.65 m of paint, the 1.025 m half-plate and spare room.
  // Measure along the crossing normal even where the road turns.
  const nx=k.dx+k.dz*k.skew,nz=k.dz-k.dx*k.skew
  const offset=e.r.w/2+1.4
  const x=next.a[0]-dz*offset,z=next.a[1]+dx*offset
  const t=(2.9-(x-k.center[0])*nx-(z-k.center[1])*nz)/(dx*nx+dz*nz)
  const q:Point=[x+t*dx,z+t*dz]
  if(t<2||distance(p,q)>3.6||!sidewalkBands(w,next).some(b=>{
    const foot=nearest(...q,b.a,b.b)
    return distance(foot,b.a)>2&&distance(foot,b.b)>5&&distance(q,foot)<b.width/2-.15
  }))return
  const curb:Point=[q[0]+dz*1.29,q[1]-dx*1.29]
  if(!clearPost(w,c,next,q,curb,blocks,reserved,.9))return
  // Protect the whole face, including the end facing into the bend.
  const a:Point=[q[0]-1.025*dx,q[1]-1.025*dz],b:Point=[q[0]+1.025*dx,q[1]+1.025*dz]
  if(blocks.some(([u,v,r])=>distance([u,v],nearest(u,v,a,b))<r+.5))return
  return {q,dx,dz}
}

// A short first edge can end right on a track. Check both ends of the
// 2.05 m plate as well as the post, including a railway crossing at grade.
export function streetNameSite(w:World,c:Cell,e:Edge,p:Point,blocks:Blocker[],reserved:(x:number,z:number)=>boolean){
  const corner=streetNameCorner(w,c,e,p,blocks,reserved)
  if(corner)return {...corner,corner:true}
  const q=streetNamePost(w,c,e,p,blocks,reserved)
  const dx=(e.b[0]-e.a[0])/e.len,dz=(e.b[1]-e.a[1])/e.len
  if(!c.edges.some(o=>{
    if(!isRail(o.r)||o.r.bridge)return false
    const gap=o.r.w/2+.35
    return within(...q,o.a,o.b,gap)||within(q[0]-dx*1.025,q[1]-dz*1.025,o.a,o.b,gap)||
      within(q[0]+dx*1.025,q[1]+dz*1.025,o.a,o.b,gap)
  }))return {q,dx,dz,corner:false}

  // Follow the same side past both tracks, staying in the original
  // tile. Omit the sign if the next stretch of pavement is occupied.
  for(const edge of c.edges){
    if(edge.r!==e.r||edge.start>24)continue
    const dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
    const inset=edge.r.w>7?2:1.4,offset=edge.r.w/2+inset
    for(let t=Math.max(2,7-edge.start);t<edge.len-2&&t+edge.start<=24;t++){
      const x=edge.a[0]+dx*t-dz*offset,z=edge.a[1]+dz*t+dx*offset
      const q:Point=[x,z],curb:Point=[x+dz*(inset-.11),z-dx*(inset-.11)]
      if(!sidewalkBands(w,edge).some(b=>distance(q,nearest(x,z,b.a,b.b))<b.width/2-.15))continue
      if(clearPost(w,c,edge,q,curb,blocks,reserved,1.2))return {q,dx,dz,corner:false}
    }
  }
}
