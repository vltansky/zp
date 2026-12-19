import {zelinskohoFence,zelinskohoOwnsPier} from './damYards17Plan.ts'
import {lyceum79Campus} from './quarter20.ts'
import {railPattern} from './entryYards.ts'
import * as T from 'three'
import {barrierStyle} from './barrierStyle.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'
import {texture} from './surface.ts'
import brick from '../assets/brick_wall_diffuse.png'
import hedge from '../assets/hedge_diffuse.png'
import mineral from '../assets/grey_plaster_02.webp'

const up=new T.Vector3(0,1,0),box=new T.BoxGeometry(),panel=new T.PlaneGeometry()
const leaves=new T.SphereGeometry(.5,10,8)
const masonry=new T.MeshStandardMaterial({map:texture(brick),roughness:.94})
const concrete=new T.MeshStandardMaterial({map:texture(mineral),roughness:.93})
// The plaster scan carries a brown colour cast. Retain mineral variation
// at a lower contrast for the poured panels rather than tinting them as brick.
concrete.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 mineral=texture2D(map,vMapUv).rgb;
    diffuseColor.rgb*=.39+.39*dot(mineral,vec3(.213,.715,.072));
  `)
}
const shrubs=new T.MeshLambertMaterial({map:texture(hedge)})
const urn=new T.LatheGeometry([[.16,0],[.16,.055],[.08,.09],[.08,.14],[.15,.18],
  [.21,.29],[.225,.36],[.225,.39],[.183,.39],[.16,.36]].map(([x,y])=>new T.Vector2(x,y)),10)
const urnFinish=new T.MeshLambertMaterial()

// A single alpha-tested diamond lattice replaces hundreds of individual wires.
// Alpha coverage also drives the depth pass for the matching perforated shadow.
function chainLink(){
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')!
  g.strokeStyle='#64645f';g.lineWidth=3.4
  g.moveTo(-2,-2);g.lineTo(66,66);g.moveTo(66,-2);g.lineTo(-2,66);g.stroke()
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.repeat.set(23,16)
  return new T.MeshStandardMaterial({map,alphaTest:.29,side:T.DoubleSide,metalness:.32,roughness:.63})
}
const mesh=chainLink()

// A single cutout replaces 72 tiny rods per span. The posts and horizontal
// rails stay three-dimensional at oblique angles and at lower detail.
let scrollMaterial:T.MeshStandardMaterial|undefined
function scrolls(){
  if(scrollMaterial)return scrollMaterial
  const c=document.createElement('canvas')
  c.width=512;c.height=192
  const g=c.getContext('2d')!
  g.lineWidth=4;g.strokeStyle='#45504a'
  for(let i=1;i<5;i++){
    const x=i*c.width/5
    g.moveTo(x,19);g.lineTo(x,164)
    for(const s of [-1,1]){
      g.moveTo(x,137)
      g.bezierCurveTo(x,91,x+41*s,91,x+41*s,64)
      g.bezierCurveTo(x+41*s,38,x+8*s,36,x+8*s,59)
      g.bezierCurveTo(x+8*s,76,x+26*s,72,x+26*s,62)
    }
  }
  g.stroke()
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return scrollMaterial=new T.MeshStandardMaterial({map,alphaTest:.24,side:T.DoubleSide,metalness:.26,roughness:.75})
}

// School and hospital grounds: welded steel bars as one cutout per span,
// 20 bars between the posts. Thin bars skip the shadow pass (street.ts).
let barMaterial:T.MeshStandardMaterial|undefined
function bars(){
  if(barMaterial)return barMaterial
  const c=document.createElement('canvas')
  c.width=320;c.height=64
  const g=c.getContext('2d')!
  g.fillStyle='#4f5753'
  for(let i=0;i<20;i++)g.fillRect(i*16+6,0,4,64)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  barMaterial=new T.MeshStandardMaterial({map,alphaTest:.4,side:T.DoubleSide,metalness:.3,roughness:.7})
  barMaterial.userData.thin=true
  return barMaterial
}

const pierCap=new T.ConeGeometry(Math.SQRT1_2,1,4)
const pierFinial=new T.OctahedronGeometry(.5)
pierCap.name='zelinskoho-pier-cap'

function zelinskohoRail(batch:Batch,r:MapDetail,posts:MapDetail['p'],height:Elevation,lod:number){
  const [a,b]=r.p,angle=-Math.atan2(b[1]-a[1],b[0]-a[0])
  const stone=0xc4c0b2,iron=0x333930
  for(const [i,[x,z]] of posts.entries()){
    const y=height(x,z)
    if(zelinskohoOwnsPier(r.id,i,posts.length)){
      batch.block(x,y+.088,z,.50,.176,.50,stone,angle)
      batch.block(x,y+.893,z,.42,1.52,.42,stone,angle)
      batch.block(x,y+1.66,z,.56,.09,.56,0xd4d0c4,angle)
      batch.block(x,y+1.78,z,.62,.17,.62,0xd9d5c9,angle+Math.PI/4,pierCap)
      batch.block(x,y+1.885,z,.10,.17,.10,stone,angle,pierFinial)
      if(lod===0)for(const h of [.43,.76,1.08,1.40])batch.block(x,y+h,z,.433,.027,.433,0x999788,angle)
    }
    const next=posts[i+1]
    if(!next)continue
    const [u,v]=next,end=height(u,v),len=Math.hypot(u-x,v-z)
    const span=len-.43,cx=(x+u)*.5,cz=(z+v)*.5,base=(y+end)*.5
    batch.block(cx,base+.045,cz,len,.09,.19,0x8d887a,angle)
    for(const h of [.18,1.43])batch.rod(x,y+h,z,u,end+h,v,.036,iron)
    if(lod===0){
      const count=Math.round(span/.136)
      for(let j=0;j<count;j++){
        const t=(.215+span*(j+.5)/count)/len
        batch.block(x+(u-x)*t,y+(end-y)*t+.80,z+(v-z)*t,.024,1.28,.024,iron,angle)
      }
    }else{
      const q=new T.Quaternion().setFromAxisAngle(up,angle)
      const slope=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.atan2(end-y,len)))
      batch.stamp(panel,bars(),cx,base+.805,cz,span,1.25,1,q.multiply(slope),0x91938a)
    }
  }
}

export function barrier(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const posts=zelinskohoFence(r.id,r.p)
  if(posts){zelinskohoRail(batch,r,posts,height,lod);return}
  if(lod>1)return
  const [[x,z],[u,v]]=r.p,dx=u-x,dz=v-z
  const length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx)
  const q=new T.Quaternion().setFromAxisAngle(up,angle)
  const style=barrierStyle(r),h=style.height
  const n=Math.ceil(length/(style.hedge?.54:2.65)),span=length/n
  const greenMesh=style.mesh&&r.material==='green'
  const iron=style.wood?0x76583b:greenMesh?0x45674f:0x56615d
  for(let i=0;i<n;i++){
    const ax=x+i*dx/n,az=z+i*dz/n,bx=x+(i+1)*dx/n,bz=z+(i+1)*dz/n
    const plinth=r.plinth??0
    const y=height(ax,az)+plinth,end=height(bx,bz)+plinth,base=(y+end)*.5
    const cx=(ax+bx)/2,cz=(az+bz)/2
    if(r.fenceType==='corrugated'){
      batch.block(cx,base+h*.49,cz,span+.015,h+.04,.053,i%3?0x365850:0x425b51,angle)
      batch.block(ax,y+h*.5,az,.091,h+.09,.11,0x54493e,angle)
      if(!lod)for(let k=0;k<17;k++){
        const t=(k+.5)/17
        batch.block(ax+(bx-ax)*t,base+h*.5,az+(bz-az)*t,.039,h,.087,0x304e49,angle)
      }
      continue
    }
    if(r.fenceType==='arched_railing'){
      const dark=r.material==='orange'?0xa54d28:0x343b35,pieces=lod?4:10
      const post=r.material==='orange'?0xbf542a:dark
      const top=(t:number)=>y+(end-y)*t+h*(.73+.27*4*t*(1-t))
      batch.block(ax,y+h*.38,az,.047,h*.78,.047,post,angle)
      if(i===n-1)batch.block(bx,end+h*.38,bz,.047,h*.78,.047,post,angle)
      for(let k=0;k<pieces;k++){
        const a=k/pieces,b=(k+1)/pieces
        const px=ax+(bx-ax)*a,pz=az+(bz-az)*a
        batch.rod(px,top(a),pz,ax+(bx-ax)*b,top(b),az+(bz-az)*b,.019,dark)
        if(lod||!k)continue
        const bottom=y+(end-y)*a+.025
        batch.block(px,(bottom+top(a))*.5,pz,.019,top(a)-bottom,.019,dark,angle)
      }
      continue
    }
    if(r.fenceType==='garden'){
      const wear=Math.sin(x*71+z*47+i*19)
      const paint=r.material==='green'?(wear>0?0x40574b:0x364839):(wear>0?0x694736:0x573e31)
      batch.block(ax,y+h*.47,az,.047,h+.08,.045,paint,angle)
      if(i===n-1)batch.block(bx,end+h*.47,bz,.047,h+.08,.045,paint,angle)
      batch.rod(ax,y+h-.023,az,bx,end+h-.023,bz,.033,paint)
      if(!lod){
        batch.rod(ax,y+.115,az,bx,end+.115,bz,.022,0x624d3c)
        const pattern=railPattern(r.id)
        if(pattern===1){
          for(let j=0;j<7;j++){
            const t=(j+.5)/7
            batch.block(ax+(bx-ax)*t,y+(end-y)*t+h*.54,az+(bz-az)*t,.081,h*(.91+.08*Math.sin(31*j+i)),.038,
              j===3?0x947557:paint,angle)
          }
        }else if(pattern){
          const count=pattern===2?2:4
          for(let j=0;j<count;j++){
            const left=j/count,right=(j+1)/count
            for(const side of [-1,1]){
              const high=pattern===2?(side===1?right:left):(left+right)/2
              const low=side===1?left:right
              batch.rod(ax+(bx-ax)*low,y+(end-y)*low+.115,az+(bz-az)*low,
                ax+(bx-ax)*high,y+(end-y)*high+h-.023,az+(bz-az)*high,.026,paint)
            }
          }
        }
        const t=.1+.23*Math.abs(wear)
        batch.rod(ax+(bx-ax)*t,y+(end-y)*t+h-.023,az+(bz-az)*t,
          ax+(bx-ax)*(t+.09),y+(end-y)*(t+.09)+h-.023,az+(bz-az)*(t+.09),.035,0x6f4c36)
        batch.block(ax,y+.055,az,.059,.148,.056,0x594133,angle)
        batch.shadow(cx,base,cz,span*1.39,.28,angle)
      }
      continue
    }
    if(style.hedge){
      const rise=h*(.95+.053*Math.sin(cx*2.37+cz*1.93)+.031*Math.sin(cz*7.4))
      batch.stamp(leaves,shrubs,cx,base+rise*.48,cz,span*2.16,rise*1.08,.87,q,i%2?0xb3b697:0x939a79)
      if(!lod){
        const crown=.26*Math.sin(ax*31+az*17)
        batch.stamp(leaves,shrubs,cx+.1*Math.cos(ax),base+rise*.75,cz+.09*Math.sin(az),
          span*1.66,rise*.49,.62+crown*.5,q,0xb9ba8c)
        batch.shadow(cx,base,cz,span*2,1.35,angle)
      }
      continue
    }
    if(r.kind==='wall'||style.solid){
      const low=Math.min(y,end),rise=h+Math.abs(end-y),isBrick=r.material==='brick'
      batch.stamp(box,isBrick?masonry:concrete,cx,low+rise/2,cz,span+.016,rise,.265,q,
        isBrick?0xab7154:i%3===0?0xc9c8bb:0xd4d2cb)
      batch.block(cx,low+rise-.054,cz,span+.022,.108,.33,0x787870,angle)
      batch.block(ax,low+rise/2,az,.34,rise+.11,.34,0x868479,angle)
      if(r.id.startsWith(`campus/${lyceum79Campus}/pier`))
        batch.stamp(urn,urnFinish,cx,low+rise,cz,1,1,1,q,0x387650)
      if(!lod&&!isBrick)for(let dy=.33;dy<h-.15;dy+=.46)
        batch.block(cx,low+dy,cz,span,.021,.28,0x77776b,angle)
      continue
    }
    if(plinth){
      // The stone base and its cap share the same wall span at both LODs.
      batch.block(cx,base-plinth*.55,cz,span+.016,plinth*1.1+Math.abs(y-end),.34,0x77746b,angle)
      batch.block(cx,base-.029,cz,span+.018,.057,.36,0x918b7e,angle)
    }
    if(greenMesh)batch.block(cx,base+.108,cz,span,.216,.235,0x8e8b7d,angle)
    batch.block(ax,y+h/2,az,.087,h,.087,iron,angle)
    if(i===n-1)batch.block(bx,end+h/2,bz,.087,h,.087,iron,angle)
    for(const dh of [Math.min(style.railing?.52:.28,h*.29),h-.09])
      batch.rod(ax,y+dh,az,bx,end+dh,bz,style.wood?.065:.046,iron)
    if(lod)continue
    if(r.id==='190/rail'){
      batch.stamp(panel,scrolls(),cx,base+h*.5,cz,span,h,1,q,0xffffff)
      continue
    }
    if(r.fenceType==='metal_bars'){
      const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(end-y,span))
      batch.stamp(panel,bars(),cx,base+h*.5,cz,Math.hypot(span,end-y),h-.1,1,q.clone().multiply(slope),0xffffff)
      continue
    }
    if(style.mesh){
      const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(end-y,span))
      batch.stamp(panel,mesh,cx,base+h*.5,cz,Math.hypot(span,end-y),h-.16,1,q.clone().multiply(slope),greenMesh?0x83bd8a:0xc6ccc3)
      continue
    }
    const count=Math.ceil(span/(style.wood?.132:.197))
    for(let k=1;k<count;k++){
      const f=k/count,top=h-(style.wood?.04:.1)
      batch.block(ax+dx*f/n,y+top/2+(end-y)*f,az+dz*f/n,style.wood?.107:.021,top,
        style.wood?.04:.021,style.wood&&k%3===0?0x896749:iron,angle)
    }
  }
}
