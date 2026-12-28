import {lyceumPoint,lyceumTrees,lyceumVerge} from './lyceumCourt.ts'
import {lyceumGate} from './lyceumGate.ts'
import type {LowCover} from './treeSurvey.ts'
import {leafSpray} from './leafSpray.ts'
import {flaredTrunk} from './rootFlare.ts'
import {neighbourWalks} from './nearby.ts'
import {slabPoint,slabWalks} from './courtPlan.ts'
import {yardClearance,leftApproach} from './blockLayout.ts'
import {hash} from './masonry.ts'
import * as T from 'three'
import {texture} from './surface.ts'
import {distance,nearest,key,random,size,type World,type Cell,isDrive} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'
import {gateWalk,insideWalk,doorWalks,onGardenPath} from './paths.ts'
import {bounceShader} from './bounceLight.ts'
import willow from '../assets/bark_willow.webp'
import normal from '../assets/bark_willow_n.webp'
import {rootSoil} from './rootSoil.ts'

const bark=texture(willow),grain=texture(normal,false)
bark.repeat.set(1.2,2.6);grain.repeat.copy(bark.repeat)
export const wood=new T.MeshStandardMaterial({map:bark,normalMap:grain,normalScale:new T.Vector2(.72,.72),roughness:.94})
// The willow scan is red-brown. Street limes, chestnuts and elms have grey bark
// with a trace of brown, so keep the relief and most of the lightness only.
wood.customProgramCacheKey=()=>'bark'
wood.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.3)*vec3(1.42,1.42,1.38);`)
  bounceShader(s,'body')
}
const bough=new T.CylinderGeometry(.235,.5,1,5,1,true)
const trunk=new T.CylinderGeometry(.391,.5,1,10,1,true)
const cement=new T.CylinderGeometry(.336,.5,1,10)
const up=new T.Vector3(0,1,0)
const unit=new T.PlaneGeometry()
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
// Cropped crowns share the city lighting, with coverage adjusted only for
// their partial UV range. Reuse the material across page eviction.
const localLeaves=new WeakMap<T.Material,T.Material>()
const localSprays=new WeakMap<T.Material,T.Material>()
function crownMaterial(source:T.Material,shoots:boolean){
  const materials=shoots?localSprays:localLeaves
  const cached=materials.get(source)
  if(cached)return cached
  const m=source.clone()
  if(shoots&&m instanceof T.MeshStandardMaterial)m.map=leafSpray()
  // The lower sprays keep the centerline attached at the root. Do not let
  // shader caching reuse the rounded edge of the upper canopy here.
  m.customProgramCacheKey=()=>shoots?'leaf-spray':'leaf-crown'
  m.onBeforeCompile=(s,renderer)=>{
    source.onBeforeCompile(s,renderer)
    // A cutout seen edge-on can form a narrow blade above the silhouette.
    // Use the real face for coverage, separate from the upward lighting normal.
    s.vertexShader='varying vec2 leafCoord;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nleafCoord=vec2(position.x,step(.31,position.y));')
    s.fragmentShader='varying vec2 leafCoord;\n'+s.fragmentShader.replace(
      '#include <alphatest_fragment>',`
      vec3 surface=cross(dFdx(vViewPosition),dFdy(vViewPosition));
      float facing=abs(dot(normalize(surface),normalize(vViewPosition)));
      float rim=min(leafCoord.y,1.-leafCoord.y);
      float fringe=0.018*sin(66.*leafCoord.x)+0.023*cos(39.*leafCoord.x);
      float cutout=smoothstep(0.,0.15,rim-fringe);
      ${shoots?'cutout=max(cutout,1.-smoothstep(.01,.08,abs(leafCoord.x)));':''}
      float exposure=smoothstep(.125,.48,facing);
      diffuseColor.a*=cutout * exposure;
      #include <alphatest_fragment>`)
  }
  materials.set(source,m)
  return m
}

// The source sprites include a short, flat-bottomed trunk. Use just the crown,
// with a scalloped and cupped lower silhouette above the actual branch geometry.
function treetop(bottom:number,top:number){
  const g=new T.PlaneGeometry(1,1,bottom===0?6:5,1),uv=g.getAttribute('uv'),pos=g.getAttribute('position')
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),t=uv.getY(i),x=2*u-1
    uv.setY(i,bottom+t*(top-bottom))
    if(bottom===0){
      // The center of the lower UV edge must coincide with the modeled tip,
      // even when a spray leans over a sidewalk.
      pos.setY(i,t*.68-.124*x*x)
      pos.setZ(i,.29*t*(1-x*x))
      continue
    }
    pos.setY(i,t-.5+(1-t)*(.19*x*x+.042*Math.sin(u*18)))
    pos.setZ(i,.17*(1-x*x)-.1*t)
  }
  return g
}
const crowns=[treetop(0,1),treetop(.279,1),treetop(.21,.89)]

// A low height peak can cover several shoots. Keep the first five rooted
// fans identical across detail levels, without adding a collision trunk.
export function undergrowth(b:Batch,w:World,leaves:T.Material[],patch:LowCover,near:boolean){
  const [x,z,dm,density]=patch
  const rnd=random(Math.round(x*457+z*1297))
  const y=w.height(x,z),axis=rnd()*Math.PI
  const width=1.18+density*.054,h=Math.min(dm*.098,width*.92)
  const tint=new T.Color(.195+rnd()*.085,.265+rnd()*.1,.27+rnd()*.12)
  // Tall clumps have upright shoots around a dark core. Low, sparse
  // patches spread in a fan within the same surveyed footprint.
  const upright=Math.min(1,h/width)
  const mat=crownMaterial(leaves[0],true)
  for(let i=0;i<(near?13:5);i++){
    const a=axis+2.4*i
    const side=i===0?0:(i<5?.14:.26)*width
    const u=x+Math.sin(a)*side,v=z+Math.cos(a)*side*.79
    const height=h*(i===0?1:i<5?.62+rnd()*.29:.33+rnd()*.39)
    const rotation=new T.Quaternion().setFromEuler(new T.Euler(-(.49-.31*upright)*rnd(),a,(rnd()-.5)*.52,'YXZ'))
    const color=tint.clone().multiplyScalar(.54+.37*rnd()+.18*height/h)
    if(i>=5)color.multiplyScalar(.79)
    else{color.r*=1.09;color.b*=.86}
    b.stamp(crowns[0],mat,u,w.height(u,v)-.035,v,width*(i<5?.8:.54),height*1.6,.9,rotation,color)
  }
  if(near)rootSoil(b,w.height,x,z,.31,axis)
  b.shadow(x,y,z,width*1.33,width*1.16,axis)
}


// Street and school-lane axes are measured from the two outer corners of 6.
// Planting, trunk sizes and wire runs are estimates from the summer streetscape.
const street=(u:number,d:number):Point=>[.7825*u+.6226*d,-174.12+.6226*u-.7825*d]
const lane=(u:number,d:number):Point=>[-2.89+.624*u+.781*d,-114.88-.781*u+.624*d]
export const clusters:[number,number,number,number,number][]=[]
for(const u of [-82,-69,-58,-38,-25,-13,-1.5,9.3,35.4,42,56,67,79,87,103,115,124]){
  clusters.push([...street(u,u< -10?6.66:5.6),14.8+Math.sin(u)*2.6,.6226,-.7825])
}
for(const u of [-86,-61,-38,-28,-17,-4,7,28,37,57,72,86]){
  clusters.push([...street(u,26.9+Math.cos(u)*.55),9.2+Math.sin(u)*2.54,-.6226,.7825])
}
for(const u of [-89,-78,-65,-51,-33,-21,-11,1,10,24,39,48,63,75,89,102,117,125]){
  clusters.push([...street(u,18.2+Math.sin(u)*.61),15.9+Math.cos(u)*2.9,-.6226,.7825])
}
for(const u of [-59,-48,-39,-25,-16,34,43]){
  clusters.push([...lane(u,6.94),12.1+Math.sin(u)*2.3,.781,.624])
}
// Several separate crowns occlude the central grilles and the pink repair
// in the July panorama. Keep trunks on the verge, clear of the pavement.
for(const [u,d,h,a] of [[13.4,4.61,10.1,-.54],[18.1,4.85,12.9,.63],[22.46,4.54,9.1,.33],[28.76,5.3,14.7,-.44]]){
  clusters.push([...street(u,d),h,a,-.85])
}
clusters.push([...lane(-.87,4.58),12.3,.781,.624])
clusters.push(
  [-6.18,-176.2,13.36,-.91,.11],[-10.24,-170.11,10.93,-.37,.33],[-14.71,-178.28,11.12,.06,-.12],[-9.54,-164.27,11.21,-.67,-.12],[-11.74,-167.55,11.62,-.81,-.22],
  [-16.87,-169.67,12.1,-.31,.65],[-22.94,-171.36,12.74,.94,.51],[-15.8,-148.6,14.7,.45,.78],[-10.7,-132.6,9.8,-.78,-.624],
  [-18.5,-155.7,10.7,-.56,.84],[-19,-112.4,14.3,.81,.2],[-37,-112,15.1,.2,-.9],
  [-35.6,-120.9,16.5,-.55,.2],[-20.6,-129.9,14,-.2,.8],[-14.7,-101.3,10.7,-.4,-.72],
  [-26.5,-167,16.6,.65,.7],[-9,-118.2,11.3,-.77,.18],[-40,-95,16,1,.2],
  [1.4,-96,13.6,-.8,.5],[21.1,-94.5,14.6,-.62,-.8],[11,-85.9,15.7,-.5,.8],
  [22,-77,12.8,-.5,-.8],[42,-101,13.2,-.7,.7],[62,-139,14.4,.1,-.9]
)
// Canopy estimates use WRI/Meta CHM v1 and v2, imagery dated 2018-10-06.
// Foliage is fitted to groups of high cells. The stem positions are inferred.
clusters.push(
  // Projected from the three trunk centres in the low courtyard shot.
  // Keep the second door spur clear on the inside of the trellis.
  [-1.78,-141,12.71,-.36,.41],[1.29,-146.08,11.65,-.46,.6],[2.9,-147.96,13.82,-.08,-.53],
  [-26, -146.24, 14.6, -0.58, -0.72],
  [-32.23, -139.05, 9.5, 0.79, -0.54],
  [-37.26, -132.32, 14.3, -0.45, 0.7]
)
// The listing places a mature tree to the left of the landing. The
// other two positions are estimates, kept clear of all three paths.
for(const [at,h] of [[2.04,10.35],[16.94,13.71],[32.77,9.8],[44,12]])clusters.push([...slabPoint(at,5.01),h,-.8,-.52])
// The school corner in the listing has an open sight line across bare
// ground. Keep roadside trees on the far verge and off these door walks.
const behindFive=(x:number,z:number)=>Math.hypot(x+51,z+66)<35
export const tended=(x:number,z:number)=>Math.hypot(x-7,z+148)<86||behindFive(x,z)
const patriot=(u:number,d:number):Point=>[-48.43+.63786*u+.77015*d,-57.9-.77015*u+.63786*d]
clusters.push(
  [...patriot(15.27,2.81),8.45,-.2,.6],[...patriot(27.97,3.1),10.4,.67,.51],
  [...patriot(20.26,9.58),12.4,-.27,-.43],[...patriot(36.67,9.41),11.8,-.7,.28],
  [-69.56,-69.34,9.87,.25,.55],[-62.34,-61.91,8.62,-.51,.11],
  [-55.76,-89.57,8.83,-.52,.68],[-66.8,-92.62,10.5,-.52,-.24],
  [-37.67,-107.69,8.31,-.69,.52],[-46.17,-100.88,11.52,.65,-.17]
)

export function* canopy(w:World,c:Cell,lod:number,b:Batch,blocks:Blocker[],leaves:T.Material[],tufts:T.Material){
  if(lod>1||c.i< -1||c.i>0||c.j< -2||c.j> -1)return
  const near=lod===0,own=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  const walks=neighbourWalks(w)
  const footways=[leftApproach,insideWalk,...doorWalks(w),...slabWalks,...walks.map(walk=>walk.p)]
  const verge=(x:number,z:number,r:number)=>footways.every(line=>line.every((p,i)=>
    !i||distance([x,z],nearest(x,z,p,line[i-1]))>r))
  const onWalk=(x:number,z:number)=>gateWalk.some((p,i)=>i&&distance([x,z],nearest(x,z,p,gateWalk[i-1]))<1.83)
  const clear=(x:number,z:number,r:number)=>yardClearance(x,z,r)&&!w.wall(x,z,r)&&!onWalk(x,z)&&!c.edges.some(e=>
    distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+r+(isDrive(e.r)&&e.r.w>5?1.6:.1))
  const stem=(a:T.Vector3,d:T.Vector3,width:number,main:boolean,color:number,base=false)=>{
    const between=d.clone().sub(a)
    const q=new T.Quaternion().setFromUnitVectors(up,between.clone().normalize())
    b.stamp(base?flaredTrunk:main?trunk:bough,wood,(a.x+d.x)*.5,(a.y+d.y)*.5,(a.z+d.z)*.5,width,between.length()+width*.22,width,q,new T.Color(color).multiplyScalar(1.49))
  }
  const plant=(x:number,z:number,h:number,dx:number,dz:number)=>{
    if(walks.some(({p,width})=>p.some((point,i)=>i&&distance([x,z],nearest(x,z,point,p[i-1]))<Math.min(1.32,width*.5+.35))))return
    if(!own(x,z)||!clear(x,z,.34)||leftApproach.some((p,i)=>i&&distance([x,z],nearest(x,z,p,leftApproach[i-1]))<1.04))return
    const r=random(Math.round(x*3841+z*419))
    const y=w.height(x,z),girth=h*(.023+r()*.011),fork=2.42+r()*1.34
    const trunkPaint=[0xd4c5ae,0xe3d9cc,0xd9d1b8,0xbbafa0][Math.floor(r()*4)]
    const angle=Math.atan2(dz,dx)
    const base=v(x,y-.1,z),neck=v(x+dx*.35,y+fork,z+dz*.35)
    const joint=v(x+dx*.11+r()*.24-.12,y+fork*.41,z+dz*.11+r()*.24-.12)
    const tip=v(x+dx*2.1,y+h*.46,z+dz*2.1)
    stem(base,joint,girth,true,trunkPaint,near);stem(joint,neck,girth*.84,true,trunkPaint)
    stem(neck,tip,girth*.73,false,trunkPaint)
    blocks.push([x,z,girth*.57])
    if(near){
      // Keep the authored crown seed in sequence when varying the root angle.
      rootSoil(b,w.height,x,z,girth,angle+r()*Math.PI)
    }
    b.shadow(x,y,z,2.13)
    b.shadow(tip.x,w.height(tip.x,tip.z),tip.z,h*.62)
    const species=r()>.55?2:1
    // Every foliage card starts at a modeled branch tip. Limit its horizontal
    // radius against footprints so the foliage does not protrude through a wall.
    const crown=(p:T.Vector3,width:number,height:number,alpha:number,tint:number,top:boolean)=>{
      const frontage=z< -148&&x>0&&x<38
      if(frontage)height*=.845
      let radius=width*(frontage?.448:.51)
      while(radius>1.07&&w.wall(p.x,p.z,radius+.55))radius*=.78
      if(radius<=1.07)return
      const count=top?3:2
      for(let j=0;j<count;j++){
        const q=new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.41,alpha+j*Math.PI/count,(r()-.5)*.36,'YXZ'))
        const variation=r()
        const color=new T.Color(tint).multiplyScalar(top?.93+variation*.27:.52+variation*.59)
        const shape=top?species:0
        const offset=top&&j?radius*.098:0
        b.stamp(crowns[shape],crownMaterial(leaves[shape],!top),
          p.x+offset*Math.sin(alpha+j),p.y+(top?height*(frontage?.369:.242):0),p.z+offset*Math.cos(alpha+j),
          radius*1.92,height,Math.min(1.7,radius*.66),q,color)
        if(near&&j===1){
          const slant=new T.Quaternion().setFromEuler(new T.Euler(.81,alpha+1.75,-.59,'YXZ'))
          b.stamp(crowns[0],crownMaterial(leaves[0],true),p.x,p.y+(top?height*(frontage?.371:.294):0),p.z,radius*1.45,height*.63,1.4,slant,color)
        }
      }
    }
    crown(tip,h*.84,h*.64,angle,0xe8e6db,true)
    if(near)for(let j=0;j<5;j++){
      const a=angle+(j-2)*1.05+(r()-.5)*.64,radius=h*(.17+.105*r())
      const forked=neck.clone().lerp(tip,(j%3)*.135+r()*.12)
      const elbow=forked.clone().add(v(Math.cos(a)*radius*.58,.72+r()*1.45,Math.sin(a)*radius*.58))
      const limb=elbow.clone().add(v(radius*.57*Math.cos(a+.42),.82+r()*.93,radius*.57*Math.sin(a+.42)))
      if(w.wall(limb.x,limb.z,1.71)||w.wall(elbow.x,elbow.z,.8))continue
      stem(forked,elbow,girth*.54,false,trunkPaint)
      stem(elbow,limb,girth*.29,false,trunkPaint)
      crown(limb,h*(.405+.19*r()),h*(.315+.128*r()),a,0xd4dfbf,false)
      for(const sign of [-1,1]){
        const branch=elbow.clone().lerp(forked,.12+r()*.28)
        const t=a+sign*(.67+r()*.52)
        const bent=branch.clone().add(v(.96*Math.cos(t),.45+r()*.64,.96*Math.sin(t)))
        const end=bent.clone().add(v(1.1*Math.cos(t-.36),.84+r()*.59,1.1*Math.sin(t-.36)))
        if(w.wall(end.x,end.z,.67))continue
        stem(branch,bent,girth*.186,false,trunkPaint)
        stem(bent,end,girth*.092,false,trunkPaint)
        if(sign<0&&j%2===0)crown(end,3.2,2.4,t,0xc8d4b5,false)
      }
    }
  }
  // Preserve the seeded scatter sequence while letting the page builder
  // yield between clusters and dense patches on the home street.
  for(const args of clusters){plant(...args);yield}
  // This strip lies wholly in the tile behind the gate. Keep every rail
  // segment and its associated collision in one stream owner.
  if(own(...lyceumPoint(21,3.4))){
    for(const [u,d,h,dx,dz] of lyceumTrees){plant(...lyceumPoint(u,d),h,dx,dz);yield}
    lyceumVerge(w,b,blocks)
  }
  for(const [u,d,height] of [[28.9,1.22,4.4],[29,2.17,4.38],[28.3,2.28,3.41],[30.4,2.87,2.88],[31.75,2.12,4.52]]){
  const [shrubX,shrubZ]=lane(u,d)
  if(own(shrubX,shrubZ)){
    const base=w.height(shrubX,shrubZ)
    for(let k=0;k<6;k++){
      const t=k*2.4,h=height-.26*k
      const q=new T.Quaternion().setFromEuler(new T.Euler(.07,t,.15,'YXZ'))
      b.stamp(unit,leaves[1],shrubX+.51*Math.cos(t),base+h*.44,shrubZ+.51*Math.sin(t),2.38,h,1,q,k%2?0xb1bca5:0xbdccb5)
    }
    b.shadow(shrubX,base,shrubZ,2.85)
  }
  }
  if(near){
    const rand=random(key(c.i,c.j)+57484)
    const scatter=(x:number,z:number,h:number)=>{
      if(!own(x,z)||!clear(x,z,.37)||!verge(x,z,.72+h*.47))return
      // Keep the existing seeded plants outside these paths unchanged.
      // Consume each draw before discarding an obstructing shrub.
      const onPath=onGardenPath(x,z,h)
      const a=rand()*Math.PI
      const tint=[0xb7c39e,0xe1daa3,0xa3bf89,0xb2be8e,0xd4d3ae][Math.floor(rand()*5)]
      const y=w.height(x,z)
      const bush=h>.37
      const species=bush&&rand()<.44?1:0
      const stems=bush?3:2
      for(let k=0;k<stems;k++){
        const axis=a+k*2.4
        const q=new T.Quaternion().setFromEuler(new T.Euler((bush?.32:.74)*rand(),axis,(rand()-.5)*.32,'YXZ'))
        const ht=h*(.92+rand()*.28)
        if(onPath)continue
        const col=bush?tint:0xb4ba91
        const offset=(bush?.31:.48)*h
        b.stamp(unit,bush?leaves[species]:tufts,x+Math.sin(axis)*offset,y+ht*(bush?.283:.26),z+Math.cos(axis)*offset,ht*(bush?1.57:2.36),ht,1,q,col)
      }
      if(bush&&!onPath)b.shadow(x,y,z,h*1.38)
    }
    for(let j=0;j<119;j++){
      if(j%48===0)yield
      const along=1+hash(j+55)*32.6
      scatter(...street(along,1.32+hash(j+12)*2.33),.29+hash(20+j)*.51+(Math.abs(along-18.4)<1.4?1.23:0))
    }
    for(let j=0;j<700;j++){
      if(j%48===0)yield
      const u=rand()*46
      const inView=u>6&&u<28
      scatter(...lane(u,1+rand()*2.52),rand()<.12?(inView?.51:1.24)*rand()+.24:.13+rand()*.22)
    }
    // Dense groups at the south end of the lane, lower around the ivy arch.
    for(let j=0;j<260;j++){
      if(j%48===0)yield
      const u=rand()*15.8-.2,d=1.2+rand()*2.36
      const [x,z]=lane(u,d)
      if(Math.hypot(x-7.558,z+119.23)<2.1)continue
      const nearArch=u>8
      scatter(x,z,nearArch?.13+rand()*.25:.16+rand()*(rand()<.13?.87:.25))
    }
    for(let j=0;j<560;j++){
      if(j%48===0)yield
      scatter(...street(rand()*132-52,1.25+rand()*5.48),rand()<.085?.73*rand()+.41:.12+rand()*.25)
    }
    for(let j=0;j<635;j++){
      if(j%48===0)yield
      scatter(...street(rand()*133-55,16.5+rand()*12),rand()<.16?.92*rand()+.47:.13+rand()*.21)
    }
    for(const [x,z,extent] of [[-11.7,-173.66,4.1],[-6.17,-175.48,2.21],[-19.5,-114.25,2.1],[-18,-111,5],[-8,-115,2],[-21,-146,7],[-34,-117,6],[-10,-134,2.7],[-10,-96,5],[-2,-120,3],[20,-100,5],[-16,-149,3],[-8,-130,2]]){
      yield
      for(let j=0;j<82;j++){
        const dx=x+extent*(rand()*2-1),dz=z+extent*(rand()*2-1)
        if(Math.hypot(dx+5.5,dz+109)<3.2||Math.hypot(dx+11,dz+124)<2)continue
        scatter(dx,dz,rand()<.12?.3+rand()*1.12:.15+rand()*.22)
      }
    }
    for(const [x,z,r] of [[-3.37,-111.69,1.5],[-8.76,-105.33,2.3],[-11.43,-102.37,2.6],[-17.6,-116,2.3],
        [-13.52,-119.54,1.3],[-14.78,-148.7,2.15]]){
      yield
      for(let i=0;i<74;i++){
        const a=rand()*6.28,dr=rand()*r
        scatter(x+Math.sin(a)*dr,z+Math.cos(a)*dr,.24+rand()*(i<13?.712:.155))
      }
    }
    // Keep the exposed verge in front of the rusted loggia clear. The
    // hedge starts under the next bay in the photograph, beyond the car.
    if(c.i===-1&&c.j===-1){
      for(let j=0;j<240;j++){
        if(j%48===0)yield
        const d=.72+rand()*2.55,t=7.84+rand()*39.98
        const gap=Math.min(1,Math.abs(t-10.27)*.36)
        scatter(...patriot(t,d),.12+rand()**3*(1.03-.42*gap))
      }
      for(const [x,z,r] of [[-36,-112,3.52],[-57,-106,3.4],[-65,-97,2.85],[-45,-100,1.92]]){
        for(let j=0;j<43;j++){
          const a=rand()*6.28,t=rand()*r
          scatter(x+t*Math.sin(a),z+t*Math.cos(a),.16+rand()**2*.81)
        }
      }
    }
    for(const [u0,n] of [[-38,8],[-19,4],[.7,6],[17.4,7]]){
      let previous:T.Vector3|undefined
      for(let k=0;k<=n;k++){
        const [x,z]=street(u0+k*1.97,6.56)
        const h=w.height(x,z)
        const height=.425+.043*Math.sin(k*2.34)
        if(own(x,z)){
          b.block(x,h+height/2,z,.034,height+.08,.034,0x5b6355,-.67)
          if(previous){
            const middle=previous.clone().lerp(v(x,h+height,z),.5)
            middle.y-=.035
            b.rod(previous.x,previous.y,previous.z,middle.x,middle.y,middle.z,.013,0x505348)
            b.rod(middle.x,middle.y,middle.z,x,h+height,z,.013,0x505348)
          }
        }
        previous=v(x,h+height,z)
      }
    }
  }
  const line=[-86,-54,-22,6,38,68,100,124].map(u=>street(u,17.45))
  for(const [i,[x,z]] of line.entries()){
    if(!own(x,z))continue
    const y=w.height(x,z)
    b.block(x,y+4.12,z,.268,8.36,.268,0x83817b,0,cement)
    b.block(x,y+.365,z,.286,.845,.286,0xbbb8ac,0,cement)
    b.block(x,y+7.91,z,1.58,.08,.088,0x5c594e,.898)
    blocks.push([x,z,.147])
    for(const offset of [-.66,-.23,.23,.66]){
      b.block(x+.623*offset,y+8.032,z-.782*offset,.091,.18,.091,0x504f47,0,cement)
    }
    const next=line[i+1]
    if(!next)continue
    const dy=w.height(...next)-y
    for(const offset of [-.66,-.23,.23,.66]){
      const at=(t:number):[number,number,number]=>[
        x+(next[0]-x)*t+.623*offset,y+8.09+dy*t-(2+Math.abs(offset))*t*(1-t),z+(next[1]-z)*t-.782*offset]
      for(let n=0;n<9;n++)b.rod(...at(n/9),...at((n+1)/9),.018,0x363735)
    }
  }
  if(own(10.35,-108.17))lyceumGate(w,b,blocks,near)
}
