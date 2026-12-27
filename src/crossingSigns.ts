import type {Batch,Blocker} from './streetBatch.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {distance,nearest,isDrive,isRail,type Cell,type World} from './geography.ts'
import {inCrossing,type Crossing} from './crossings.ts'
import type {Point} from './types.ts'

interface Post {x:number;z:number;yaw:number;id?:number}

// An aligned zebra on a separate carriageway is evidence for a refuge.
// Require three metres for the two kerb setbacks and a clear gap.
function wideIsland(c:Crossing,w:World){
  return w.near(...c.center).crossings.some(o=>{
    if(!o.oneway||!o.signs||c.dx*o.dx+c.dz*o.dz>-.96)return false
    const x=o.center[0]-c.center[0],z=o.center[1]-c.center[1]
    const across=x*c.dz-z*c.dx,gap=across-c.half-o.half
    return gap>=3&&gap<7&&Math.abs(x*c.dx+z*c.dz+across*c.skew)<1.6
  })
}

export function signSites(cell:Cell,w:World){
  const posts:Post[]=[]
  for(const c of cell.crossings){
    if(!c.signs)continue
    // One estimate on the driver's right per approach. Only the tile under
    // the post owns its mesh and collision, even if paint overlaps four tiles.
    for(const side of [1,-1]){
      if(c.oneway&&side<0&&!wideIsland(c,w))continue
      const direction=c.oneway?1:side
      const v=side*(c.half+.95),u=v*c.skew-direction*2.55
      const x=c.center[0]+u*c.dx-v*c.dz,z=c.center[1]+u*c.dz+v*c.dx
      if(w.near(x,z)!==cell)continue
      const p:Point=[x,z]
      if(cell.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+((isDrive(e.r)||isRail(e.r)) ? .55 : .15)))continue
      if(cell.crossings.some(other=>inCrossing(other,x,z,.3)))continue
      if(cell.covers.some(r=>distance(p,r.p[0])<(r.kind==='signal'?7:2)))continue
      if(posts.some(o=>Math.hypot(x-o.x,z-o.z)<1.6))continue
      if(w.wall(x,z,.55)||w.wet(x,z))continue
      posts.push({x,z,yaw:Math.atan2(-direction*c.dx,-direction*c.dz),id:c.id})
    }
  }
  return posts
}

let enamel:T.MeshStandardMaterial|undefined
// All tiles share the same enamel and pictogram, including after streaming.
function pedestrianSign(){
  if(enamel)return enamel
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const g=canvas.getContext('2d')!
  g.fillStyle='#f1f2e9';g.fillRect(0,0,256,256)
  g.fillStyle='#1256a4';g.fillRect(5,5,246,246)
  g.fillStyle='#f5f5ea';g.beginPath()
  g.moveTo(128,22);g.lineTo(239,222);g.lineTo(17,222);g.fill()
  g.fillStyle=g.strokeStyle='#181d20'
  g.beginPath();g.arc(117,94,11,0,2*Math.PI);g.fill()
  g.lineCap='round';g.lineJoin='round'
  for(const [weight,x,y,m,n,u,v] of [[19,124,115,133,132,136,146],[11,87,148,109,137,124,115],
    [11,124,115,151,127,157,148],[13,135,145,113,159,106,190],[13,133,146,150,174,177,190]]){
    g.lineWidth=weight;g.beginPath();g.moveTo(x,y);g.lineTo(m,n);g.lineTo(u,v);g.stroke()
  }
  for(let i=-2;i<=2;i++){
    g.beginPath();g.moveTo(119+31*i,199);g.lineTo(137+31*i,199)
    g.lineTo(139+37*i,214);g.lineTo(117+37*i,214);g.fill()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  enamel=new T.MeshStandardMaterial({map,roughness:.39})
  return enamel
}

const up=new T.Vector3(0,1,0)
export function drawCrossingSigns(batch:Batch,c:Cell,w:World,blocks:Blocker[],pole:T.BufferGeometry,
  plane:T.BufferGeometry,reserved:(x:number,z:number)=>boolean){
  for(const {x,z,yaw} of signSites(c,w)){
    if(reserved(x,z)||blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.44))continue
    const y=w.height(x,z),dx=Math.sin(yaw),dz=Math.cos(yaw)
    batch.beginProp?.('sign',x,y,z)
    batch.block(x,y+1.46,z,.074,2.96,.074,0x858780,0,pole)
    batch.block(x,y+.14,z,.15,.3,.15,0x6e6e65,0,pole)
    batch.block(x+.06*dx,y+2.62,z+.06*dz,.787,.787,.04,0x727a78,yaw)
    batch.stamp(plane,pedestrianSign(),x+.084*dx,y+2.62,z+.084*dz,.78,.78,1,new T.Quaternion().setFromAxisAngle(up,yaw),0xffffff)
    blocks.push([x,z,.085])
    batch.endProp?.(blocks,blocks.length-1)
  }
}
