import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {Batch} from '../streetBatch.ts'
import {stampTree} from '../streetTree.ts'
import {Species} from '../treeSurvey.ts'
import {banners,beds,buses,island,portals,priceBoards,ruinWalls,spruces,switchgear,transformers,yard} from './worksPlan.ts'

const round=new T.CylinderGeometry(.5,.5,1,10),bush=new T.IcosahedronGeometry(.5,1)
const axle=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0))
const steel=0x8b8f8c,ceramic=0x5d3b2e
const cloth=new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide})
const sheet=new T.PlaneGeometry()

const soil=new T.MeshStandardMaterial({color:0x4b4a2c,roughness:1})

export function navigator(w:World,s:Site,out:T.Group){
  s.at(0,0,0)
  // White kerbs around the beds, clipped yellow-green bushes inside.
  for(const [n,bed] of beds.entries()){
    for(const [i,a] of bed.entries()){
      const b=bed[(i+1)%bed.length],y=w.ground(...a)+.08,e=w.ground(...b)+.08
      s.bar(a[0],y,a[1],b[0],e,b[1],.2,0xd5d2c8)
    }
    const g=new T.ShapeGeometry(new T.Shape(bed.map(([x,z])=>new T.Vector2(x,z)))),p=g.attributes.position
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getY(i);p.setXYZ(i,x,w.ground(x,z)+.1,z)}
    // Either ring direction must face up.
    const index=g.index!
    g.computeVertexNormals()
    if(g.attributes.normal.getY(0)<0){
      for(let i=0;i<index.count;i+=3){const a=index.getX(i);index.setX(i,index.getX(i+1));index.setX(i+1,a)}
      g.computeVertexNormals()
    }
    const ground=new T.Mesh(g,soil)
    ground.receiveShadow=true
    out.add(ground)
    const c=[bed.reduce((q,p)=>q+p[0],0)/bed.length,bed.reduce((q,p)=>q+p[1],0)/bed.length]
    for(let i=0;i<(n?6:14);i++){
      const p=bed[i%bed.length],t=.25+(i*.37%1)*.45,x=c[0]+(p[0]-c[0])*t,z=c[1]+(p[1]-c[1])*t,k=.8+(i%3)*.25
      s.put(x,w.ground(x,z)+.3*k,z,k*1.25,k*.85,k*1.15,i%3?0x66772f:0x4a662f,bush,undefined,i)
    }
  }
  const batch=new Batch(w.height)
  for(const [i,[x,z]] of spruces.entries())stampTree(batch,w,[],0,{x,y:w.height(x,z),z,h:9+i*1.3,a:i*2,clearance:.6,column:0,diameter:4.6,
    scenery:false,species:Species.fir,tint:new T.Color(.78,.95,1.05),width:4.6,spread:1})
  out.add(batch.finish(true))
  // Bare flagpoles, two with banners, as in August 2016.
  for(const [i,[x,z]] of banners.entries()){
    const y=w.ground(x,z)
    s.put(x,y+3.7,z,.09,7.4,.09,0xdcdfe0,round)
    if(i>3)s.put(x+.35,y+5.6,z,.62,2.9,1,i%2?0xb8433c:0xe2ded6,sheet,cloth,.4)
  }
  for(const [i,[x,z]] of priceBoards.entries()){
    const y=w.ground(x,z)
    s.at(x,y,z,.9)
    s.put(0,2.3,0,1.5,4.6,.34,i?0x2f77b0:0x8f979c)
    s.put(0,3.9,0,1.54,1.2,.38,0x24457c)
    if(i)for(let k=0;k<4;k++)s.put(0,1.2+k*.55,0,1.2,.34,.4,0x1d2730)
  }
  s.at(0,0,0)
}

/** A plain parked bus. The long side runs along local x, the nose looks to +x. */
function bus(s:Site,kind:'white'|'yellow'|'coach'){
  const long=kind==='coach',l=long?11.4:7,h=long?3.05:2.65,b=long?2.5:2.15
  const body=kind==='yellow'?0xd9a81e:0xe4e6e5,dark=0x22292e
  s.put(0,.95,0,l,1.1,b,body);s.put(-.05,h-.32,0,l-.25,.34,b-.1,body)
  s.put(0,(1.5+h-.49)/2,0,l-.12,h-.49-1.5+.04,b-.07,dark)
  s.put(0,h-.12,0,l-.7,.1,b-.4,0xc9cccb)
  if(long)s.put(0,.95,0,l+.01,.3,b+.02,0x3f7fb4)
  const posts=long?8:5
  for(let i=0;i<=posts;i++)for(const d of [-1,1])s.put(-l/2+.12+i*(l-.24)/posts,(1.5+h-.49)/2,d*(b/2-.03),.13,h-.49-1.5,.05,body)
  // Doors on the kerb side, lamps, bumpers, mirrors.
  for(const x of long?[l/2-1.1,0]:[l/2-1])s.put(x,1.25,b/2+.005,.95,1.95,.03,0x39434a)
  for(const e of [-1,1]){
    s.put(e*(l/2),.55,0,.16,.32,b-.05,0x3a3d3f)
    for(const d of [-1,1])s.put(e*(l/2+.02),.95,d*(b/2-.32),.05,.2,.34,e>0?0xf2efe0:0xa3221c)
  }
  for(const d of [-1,1]){
    s.put(l/2+.12,1.95,d*(b/2+.12),.1,.4,.2,dark)
    for(const x of [l/2-(long?2.6:1.35),-l/2+(long?3:1.5)]){
      const r=long?1:.82
      s.put(x,r/2,d*(b/2-.12),r,.28,r,0x17191b,round,undefined,0,axle)
      s.put(x,r/2,d*(b/2-.115),r*.55,.3,r*.55,0x9da2a4,round,undefined,0,axle)
    }
  }
}

export function busStation(w:World,s:Site){
  const {from,to,near,far}=island,yaw=Math.atan2(-.643,.766),m=(from+to)/2,[x,z]=yard(m,(near+far)/2)
  // White kerb of the boarding island with short yellow rails and blue bins.
  s.at(x,w.ground(x,z),z,yaw)
  s.put(0,.03,0,to-from,.24,near-far,0xa5a199)
  for(const d of [-1,1])s.put(0,.04,d*(near-far)/2,to-from+.2,.26,.2,0xe1ded4)
  for(const u of [7,15,23,31]){
    const c=u-m,yellow=0xd8a51c
    for(const e of [-2,2])s.put(c+e,.62,.05,.12,1,.12,yellow)
    s.put(c,.98,.05,4,.09,.09,yellow);s.put(c,.62,.05,4,.06,.06,yellow)
    s.put(c+3,.5,.3,.42,.6,.42,0x2c5a9c,round)
    // Stop post. The board is left without text: no photo shows the routes.
    s.put(c-3.2,1.4,.4,.07,2.6,.07,0x8d9294,round);s.put(c-3.2,2.45,.4,.62,.62,.05,0x2560a8)
  }
  for(const b of buses){
    s.at(b.p[0],w.ground(...b.p),b.p[1],b.yaw)
    bus(s,b.kind)
  }
  s.at(0,0,0)
}

export function substation(w:World,s:Site){
  const wires:number[][]=[]
  for(const [x,z,yaw,span,h] of portals){
    const y=w.ground(x,z)
    s.at(x,y,z,yaw)
    for(const d of [-1,1]){
      const e=d*span/2
      s.put(e,h/2,0,.3,h,.3,0xa3a19a,round);s.put(e,.1,0,.8,.3,.8,0x9a978f)
    }
    // Lattice crossbeam: two chords and the zigzag between them.
    for(const v of [-.18,.18]){s.put(0,h,v,span+.5,.07,.07,steel);s.put(0,h-.45,v,span+.5,.07,.07,steel)}
    const n=Math.round(span/.9)
    for(let i=0;i<n;i++){
      const a=-span/2+i*span/n,b=a+span/n
      s.bar(a,i%2?h:h-.45,.18,b,i%2?h-.45:h,.18,.05,steel);s.bar(a,i%2?h:h-.45,-.18,b,i%2?h-.45:h,-.18,.05,steel)
    }
    for(const t of [-.32,0,.32]){
      s.put(t*span,h-.95,0,.17,.9,.17,ceramic,round)
      const c=Math.cos(yaw),q=Math.sin(yaw)
      wires.push([x+t*span*c,y+h-1.4,z-t*span*q])
    }
  }
  s.at(0,0,0)
  // Conductors to the next portal in the same row.
  for(let i=0;i+3<wires.length;i++){
    const a=wires[i],b=wires[i+3],l=Math.hypot(a[0]-b[0],a[2]-b[2])
    if(l>26)continue
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2-l*.03,(a[2]+b[2])/2]
    s.bar(a[0],a[1],a[2],m[0],m[1],m[2],.035,0x3c3f40);s.bar(m[0],m[1],m[2],b[0],b[1],b[2],.035,0x3c3f40)
  }
  for(const [x,z] of transformers){
    s.at(x,w.ground(x,z),z,.8)
    s.put(0,.15,0,6.4,.4,4.4,0x96938b);s.put(0,1.9,0,3.9,3,1.9,0x73807f)
    for(const d of [-1,1])for(let i=0;i<7;i++)s.put(-1.65+i*.55,1.8,d*1.4,.12,2.4,.75,0x66726f)
    s.put(.2,3.95,0,3.2,.75,.75,0x7d8a88,round,undefined,0,new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2)))
    for(const i of [-1,0,1])s.put(i*1.05,4.3,.55,.2,1.5,.2,ceramic,round)
  }
  for(const [i,[x,z]] of switchgear.entries()){
    s.at(x,w.ground(x,z),z,i<21?0:.8)
    for(const d of [-.8,.8])s.put(d,.95,0,.12,1.9,.12,steel)
    s.put(0,1.95,0,2.1,.14,.3,steel)
    for(const d of [-.75,0,.75])s.put(d,2.55,0,.19,1.1,.19,i%4?ceramic:0xc9c4b8,round)
  }
  s.at(0,0,0)
}

// White silicate brick, broken along the top. Only the pieces that read as
// straight light lines from above are placed; heights come from ground photos.
export function ruins(w:World,s:Site){
  const tints=[0xc8c3b6,0xb9b4a8,0xd3cec2,0xaba698]
  for(const [n,[a,b,h]] of ruinWalls.entries()){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(a[1]-b[1],b[0]-a[0]),count=Math.ceil(l/.55),rows=Math.round(h/.21)
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=w.ground(x,z)-.1
      const top=Math.max(1,rows-Math.floor(Math.abs(Math.sin(i*1.7+n*2.1))*rows*.45))
      s.at(x,y,z,yaw)
      for(let k=0;k<top;k++)s.put(k%2?.13:-.02,(k+.5)*.21,0,l/count-.02,.195,.5-(k*7+i)%3*.012,tints[(i*5+k*3+n)%4])
    }
    for(let i=0;i<5;i++){
      const t=(i*.618)%1,x=a[0]+(b[0]-a[0])*t+Math.sin(i*5+n)*1.4,z=a[1]+(b[1]-a[1])*t+Math.cos(i*4+n)*1.4
      s.at(x,w.ground(x,z),z,i*1.3)
      s.put(0,.07,0,.5,.19,.26,tints[i%4])
    }
  }
  // Concrete steps by the tallest piece.
  const [a,b]=ruinWalls[1],yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  for(let i=0;i<4;i++){
    const x=b[0]+.4+i*.36,z=b[1]-2.4-i*.36
    s.at(x,w.ground(x,z),z,yaw+Math.PI/2)
    s.put(0,.06+i*.05,0,2.8,.16,.42,0x9b978e)
  }
  s.at(0,0,0)
}
