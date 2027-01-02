import {campus71} from './edu/threeSchoolPlans.ts'
import {lyceum79Campus} from './quarter20.ts'
import {railPattern} from './entryYards.ts'
import * as T from 'three'
import {barrierStyle,givesWay} from './barrierStyle.ts'
import {avenueRails} from './sobornyiMedian.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'
import {sharedTexture} from './textureCache.ts'
import brick from '../assets/brick_wall_diffuse.webp'
import hedge from '../assets/hedge_diffuse.png'
import mineral from '../assets/grey_plaster_02.webp'

const up=new T.Vector3(0,1,0),box=new T.BoxGeometry(),panel=new T.PlaneGeometry()
const leaves=new T.SphereGeometry(.5,10,8)
const masonry=new T.MeshStandardMaterial({map:sharedTexture(brick),roughness:.94})
const concrete=new T.MeshStandardMaterial({map:sharedTexture(mineral),roughness:.93})
// The plaster scan carries a brown colour cast. Retain mineral variation
// at a lower contrast for the poured panels rather than tinting them as brick.
concrete.customProgramCacheKey=()=>'barrier-concrete'
concrete.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 mineral=texture2D(map,vMapUv).rgb;
    diffuseColor.rgb*=.39+.39*dot(mineral,vec3(.213,.715,.072));
  `)
}
export const shrubs=new T.MeshLambertMaterial({map:sharedTexture(hedge)})
const urn=new T.LatheGeometry([[.16,0],[.16,.055],[.08,.09],[.08,.14],[.15,.18],
  [.21,.29],[.225,.36],[.225,.39],[.183,.39],[.16,.36]].map(([x,y])=>new T.Vector2(x,y)),10)
const rosette=new T.TorusGeometry(.065,.014,4,10)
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

// Yellow and blue bars under a wavy top rail with scrolls in between, as on
// the August 2016 panoramas. One cutout replaces dozens of rods per span.
let scrollMaterial:T.MeshStandardMaterial|undefined
const railBlue=0x2f5ea8,railYellow=0xe0b52c
function scrolls(){
  if(scrollMaterial)return scrollMaterial
  const c=document.createElement('canvas')
  c.width=512;c.height=192
  const g=c.getContext('2d')!,blue='#2f5ea8',yellow='#e0b52c',grey='#5d6d74'
  const top=(x:number)=>24-15*Math.sin(x/c.width*Math.PI*2)
  const line=(ink:string,width:number,draw:()=>void)=>{
    g.strokeStyle=ink;g.lineWidth=width
    g.beginPath();draw();g.stroke()
  }
  for(let i=1;i<12;i++){
    const x=i*c.width/12
    if(i%6===3){
      for(const s of [-1,1])line(grey,7,()=>{
        g.moveTo(x,96)
        g.bezierCurveTo(x+34*s,82,x+34*s,42,x+8*s,52)
        g.moveTo(x,96)
        g.bezierCurveTo(x-34*s,112,x-34*s,152,x-8*s,142)
      })
      continue
    }
    line(i%2?yellow:blue,7,()=>{g.moveTo(x,top(x));g.lineTo(x,178)})
  }
  line(yellow,10,()=>{for(let x=0;x<=c.width;x+=16)g.lineTo(x,top(x))})
  line(blue,10,()=>{g.moveTo(0,176);g.lineTo(c.width,176)})
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return scrollMaterial=new T.MeshStandardMaterial({map,alphaTest:.24,side:T.DoubleSide,metalness:.1,roughness:.7})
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

export function barrier(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  // The Sich palisade is drawn log by log in landmarks.ts.
  if(lod>1||r.id.startsWith('osm/w109161124#'))return
  const [[x,z],[u,v]]=r.p,dx=u-x,dz=v-z
  const length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx)
  const q=new T.Quaternion().setFromAxisAngle(up,angle)
  const style=barrierStyle(r),h=style.height
  const n=Math.ceil(length/(style.hedge?.54:2.65)),span=length/n
  // The avenue median keeps its structural collisions.
  const loose=givesWay(r)&&!avenueRails.has(r.id)
  const greenMesh=style.mesh&&r.material==='green'
  const pickets=r.material==='blue'?0x668eb2:r.material==='teal'?0x4e8178:undefined
  const iron=style.wood?pickets??0x76583b:greenMesh?0x45674f:0x56615d
  for(let i=0;i<n;i++){
    const ax=x+i*dx/n,az=z+i*dz/n,bx=x+(i+1)*dx/n,bz=z+(i+1)*dz/n
    const plinth=r.plinth??0
    const y=height(ax,az)+plinth,end=height(bx,bz)+plinth,base=(y+end)*.5
    const cx=(ax+bx)/2,cz=(az+bz)/2
    if(loose){
      if(i)batch.endProp?.()
      batch.beginProp?.(style.hedge?'hedge':'fence',cx,base,cz,{record:r,i,n})
    }
    if(r.fenceType==='corrugated'){
      const bare=r.material==='grey',wine=r.material==='wine'
      const sheet=wine?(i%3?0x863e37:0x793933):bare?(i%3?0x8a8f8f:0x7b8182):i%3?0x365850:0x425b51
      // Seat the bottom of the painted panels at the downhill end of each bay.
      const drop=wine?Math.abs(end-y)/2:0
      batch.block(cx,base+h*.49-drop/2,cz,span+.015,h+.04+drop,.053,sheet,angle)
      batch.block(ax,y+h*.5,az,.091,h+.09,.11,0x54493e,angle)
      if(!lod)for(let k=0;k<17;k++){
        const t=(k+.5)/17
        batch.block(ax+(bx-ax)*t,base+h*.5-drop/2,az+(bz-az)*t,.039,h+drop,.087,wine?0x67332d:bare?0x747a7b:0x304e49,angle)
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
    if(r.fenceType==='pipe_railing'){
      // Two faded yellow pipes joined by short rungs, one post to a span.
      const yellow=0xb99a35,rail=(rise:number)=>batch.rod(ax,y+rise,az,bx,end+rise,bz,.028,yellow)
      batch.block(ax,y+h*.5-.05,az,.08,h+.1,.08,yellow,angle)
      if(i===n-1)batch.block(bx,end+h*.5-.05,bz,.08,h+.1,.08,yellow,angle)
      rail(h);rail(h-.17)
      if(!lod)for(let k=1;k<6;k++){
        const t=k/6,ground=y+(end-y)*t
        batch.block(ax+(bx-ax)*t,ground+h-.085,az+(bz-az)*t,.022,.17,.022,yellow,angle)
      }
      continue
    }
    if(r.fenceType==='diamond_railing'){
      // Welded pipe panel with rounded corners, a diamond between two uprights.
      const yellow=0xe0ae1c,reach=span-.16
      const at=(t:number,rise:number):[number,number,number]=>{
        const s=(.08+reach*t)/span
        return [ax+(bx-ax)*s,y+(end-y)*s+h*rise,az+(bz-az)*s]
      }
      const bar=(a:[number,number],b:[number,number],size=.021)=>batch.rod(...at(...a),...at(...b),size,yellow)
      batch.block(ax,y+h*.54,az,.07,h*1.12,.07,yellow,angle)
      if(i===n-1)batch.block(bx,end+h*.54,bz,.07,h*1.12,.07,yellow,angle)
      const ring:[number,number][]=[[.05,.14],[.95,.14],[1,.28],[1,.82],[.95,.96],[.05,.96],[0,.82],[0,.28]]
      for(let k=0;k<ring.length;k++)bar(ring[k],ring[(k+1)%ring.length],.026)
      if(lod)continue
      for(const t of [.16,.34,.66,.84])bar([t,.14],[t,.96])
      const diamond:[number,number][]=[[.34,.55],[.5,.84],[.66,.55],[.5,.26]]
      for(let k=0;k<4;k++)bar(diamond[k],diamond[(k+1)%4])
      continue
    }
    if(r.fenceType==='garden'&&r.material==='stick'){
      // Thin grey poles lashed into a low border, after the y1 courtyard photo.
      const seed=Math.sin(ax*53+az*29+i*7),grey=seed>0?0x5c5245:0x4e463b
      const posts=lod?[0,1]:[0,.5,1]
      for(const [k,t] of posts.entries()){
        if(t===1&&i!==n-1)continue
        const tall=h*(1.02+.09*Math.sin(seed*13+k*5)),lean=.03*Math.sin(seed*7+k*3)
        const px=ax+(bx-ax)*t,py=y+(end-y)*t,pz=az+(bz-az)*t
        batch.rod(px,py-.03,pz,px-lean*dz/length,py+tall,pz+lean*dx/length,.034,grey)
      }
      for(const [k,dh] of (lod?[h*.84]:[h*.42,h*.84]).entries()){
        const pieces=lod?1:3
        for(let j=0;j<pieces;j++){
          const a=j/pieces,b=(j+1)/pieces
          const sag=(t:number)=>-.035*Math.sin(Math.PI*t)*(1+.6*Math.sin(seed*11+k))+.012*Math.sin(seed*17+j+k*4)
          batch.rod(ax+(bx-ax)*a,y+(end-y)*a+dh+sag(a),az+(bz-az)*a,
            ax+(bx-ax)*b,y+(end-y)*b+dh+sag(b),az+(bz-az)*b,k?.026:.023,j%2?grey:0x463e33)
        }
      }
      if(!lod)batch.shadow(cx,base,cz,span*1.2,.16,angle)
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
    if(r.id.startsWith('campus/'+campus71+'/mint')){
      batch.block(cx,base+h/2,cz,span,h,.42,0xb5d8c9,angle)
      batch.block(cx,base+h,cz,span+.025,.065,.45,0xd0e1d3,angle)
      continue
    }
    if(r.id==='campus/'+campus71+'/grille'){
      const green=0x285c3b
      for(const dy of [.18,.81,1.51])batch.block(cx,base+dy,cz,span,.056,.067,green,angle)
      batch.block(ax,base+.88,az,.068,1.7,.074,green,angle)
      for(let k=0;k<9;k++){
        const t=(k+.5)/9,px=ax+(bx-ax)*t,pz=az+(bz-az)*t
        batch.block(px,base+.94,pz,.026,1.64,.028,green,angle)
        if(!lod)batch.stamp(rosette,urnFinish,px,base+.92,pz,1,1,1,q,0xd2ad40)
      }
      continue
    }
    if(r.kind==='wall'||style.solid){
      const low=Math.min(y,end),rise=h+Math.abs(end-y),isBrick=r.material==='brick'
      batch.stamp(box,isBrick?masonry:concrete,cx,low+rise/2,cz,span+.016,rise,.265,q,
        isBrick?0xab7154:i%3===0?0xc9c8bb:0xd4d2cb)
      batch.block(cx,low+rise-.054,cz,span+.022,.108,.33,0x787870,angle)
      batch.block(ax,low+rise/2,az,.34,rise+.11,.34,0x868479,angle)
      if(r.id.startsWith(`campus/${lyceum79Campus}/pier`)){
        batch.block(cx,low+rise*.5,cz,.53,rise,.48,0xb4ab93,angle)
        batch.block(cx,low+rise,cz,.62,.13,.59,0x8c9680,angle)
        batch.stamp(urn,urnFinish,cx,low+rise+.065,cz,1.43,1.42,1.43,q,0x387650)
        batch.block(cx,low+rise+.6,cz,.49,.045,.49,0x584736,angle,leaves)
        if(!lod)for(let j=1;j<13;j++)batch.block(cx,low+j*.115,cz,.54,.011,.49,0x8e8776,angle)
      }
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
    const painted=avenueRails.has(r.id),post=(k:number)=>painted?k%2?railYellow:railBlue:iron
    batch.block(ax,y+h/2,az,.087,h,.087,post(i),angle)
    if(i===n-1)batch.block(bx,end+h/2,bz,.087,h,.087,post(n),angle)
    // The near cutout has its own rails.
    if(painted&&!lod){
      batch.stamp(panel,scrolls(),cx,base+h*.5,cz,span,h,1,q,0xffffff)
      continue
    }
    for(const [k,dh] of [Math.min(style.railing?.52:.28,h*.29),h-.09].entries())
      batch.rod(ax,y+dh,az,bx,end+dh,bz,style.wood?.065:.046,post(k))
    if(lod)continue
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
        style.wood?.04:.021,style.wood&&!pickets&&k%3===0?0x896749:iron,angle)
    }
  }
  if(loose)batch.endProp?.()
}
