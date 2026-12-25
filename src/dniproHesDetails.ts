import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {XYZ} from './bridgePlan.ts'
import type {DamCrossing} from './dniproHesPlan.ts'
import {uploadOnce} from './uploadOnce.ts'
import {craneStations,damMastInset,damWalkRise,steleStation} from './dniproHesPlan.ts'
import type {Point} from './types.ts'
import type {Batch} from './street.ts'
import {lens} from './lampGlow.ts'

export interface HesMaterials {
  concrete:T.MeshStandardMaterial
  tuff:T.MeshStandardMaterial
  iron:T.MeshStandardMaterial
  galv:T.MeshStandardMaterial
  darkSteel:T.MeshStandardMaterial
  crane:T.MeshStandardMaterial
  glass:T.MeshStandardMaterial
  lampGlass:T.MeshStandardMaterial
  water:T.MeshStandardMaterial
  cascade:T.MeshStandardMaterial
}

const box=new T.BoxGeometry()
const cyl=new T.CylinderGeometry(.5,.5,1,12)
const up=new T.Vector3(0,1,0)

export function stampBox(
  batch:Batch,m:T.Material,x:number,y:number,z:number,
  sx:number,sy:number,sz:number,yaw:number,color:number,geo:T.BufferGeometry=box
){
  batch.stamp(geo,m,x,y,z,sx,sy,sz,new T.Quaternion().setFromAxisAngle(up,yaw),color)
}

export function stampBeam(
  batch:Batch,m:T.Material,p:XYZ,q:XYZ,h:number,w:number,color:number,lap=.03
){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],len=Math.hypot(dx,dy,dz)
  if(len<.005)return
  const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(dz,dx),Math.asin(dy/len),'YXZ'))
  batch.stamp(box,m,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,len+lap,h,w,rot,color)
}

function addFoamQuad(group:T.Group,mat:T.Material,a:XYZ,b:XYZ,c:XYZ,d:XYZ){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  geo.setIndex([0,1,2,0,2,3])
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  mesh.renderOrder=2
  group.add(mesh)
}

// Detailed Constructivist tapered steel street lamp & trolleybus mast mounted at
// the authored mast positions so trolleyStreet.ts catenary wires meet it cleanly.
export function addLampMast(batch:Batch,run:DamCrossing,s:number,mats:HesMaterials){
  const {half}=run.profile
  const t=-(half-damMastInset)
  const [x,y,z]=run.pos(s,t,damWalkRise)
  const [a,b,c]=run.bulb(s)
  const p0=run.pos(Math.max(0,s-1),0),p1=run.pos(Math.min(run.length,s+1),0)
  const yaw=-Math.atan2(p1[2]-p0[2],p1[0]-p0[0])
  // Stepped Constructivist concrete plinth & fluted cast-iron base sleeve.
  stampBox(batch,mats.concrete,x,y+.45,z,.52,.92,.46,yaw,0xbdb5a7)
  stampBox(batch,mats.concrete,x,y+.96,z,.58,.12,.52,yaw,0xcec6b8)
  stampBox(batch,mats.iron,x,y+1.65,z,.30,1.35,.30,yaw,0x3d4649,cyl)
  // Tapered stepped steel column rising to the curved luminaire arm.
  stampBox(batch,mats.iron,x,y+4.15,z,.21,3.9,.21,yaw,0x495356,cyl)
  stampBox(batch,mats.iron,x,y+6.75,z,.155,1.85,.155,yaw,0x525d60,cyl)
  // Decorative capital collar & finial.
  stampBox(batch,mats.iron,x,y+7.72,z,.24,.22,.24,yaw,0x3a4346,cyl)
  // Curved overhead luminaire arm + lower diagonal stay strut.
  const mid:XYZ=[(x+a)*.5,b+.08,(z+c)*.5]
  stampBeam(batch,mats.iron,[x,y+6.55,z],mid,.095,.095,0x4d575a)
  stampBeam(batch,mats.iron,mid,[a,b+.18,c],.085,.085,0x4d575a)
  stampBeam(batch,mats.iron,[x,y+5.75,z],[x+(a-x)*.58,b-.06,z+(c-z)*.58],.048,.048,0x3d4649)
  // Cobra luminaire housing + warm glowing emissive diffuser + night halo.
  stampBox(batch,mats.darkSteel,a,b+.16,c,.36,.15,.82,yaw,0x434a4d)
  stampBox(batch,mats.lampGlass,a,b+.08,c,.28,.07,.66,yaw,0xffffff)
  lens(batch,a,b,c,3.05)
}

// Upstream edge of the western abutment. The lower dedication and the
// two orders had already been taken down by the end of July 2016.
export function addSpillwayStele(batch:Batch,run:DamCrossing,water:number,mats:HesMaterials){
  const s=steleStation,t=run.profile.half+4.25
  const [x,y,z]=run.pos(s,t),[u,,v]=run.pos(s+1,t)
  const yaw=Math.atan2(u-x,v-z)
  const top=y+5.9,base=water-.8
  stampBox(batch,mats.concrete,x,(top+base)/2,z,8,top-base,3.4,yaw,0xbfb8aa)
  const a=x+Math.sin(yaw)*1.73,b=z+Math.cos(yaw)*1.73
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/768)
  canvas.width=Math.max(1,Math.round(768*scale));canvas.height=Math.max(1,Math.round(144*scale))
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(canvas.width/768,canvas.height/144)
  g.font='900 134px Arial';g.textAlign='center'
  g.fillStyle='#42372b';g.fillText('ДНЕПРОГЭС',389,131,750)
  g.fillStyle='#eee3c6';g.fillText('ДНЕПРОГЭС',383,116,750)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  const letters=new T.MeshStandardMaterial({map,alphaTest:.4,roughness:.85})
  stampBox(batch,letters,a,y+3.6,b,7.8,1.55,1,yaw,0xffffff,new T.PlaneGeometry())
}

// Estimated from the October 2016 trolleybus views. Heights follow the
// road grade so the girders, tracks and crane trucks share one datum.
const trackRise=6.1,trackCentre=6,halfGauge=4.8

export function addCraneRunway(batch:Batch,run:DamCrossing,sections:readonly {s:number}[],water:number,mats:HesMaterials){
  const centre=run.profile.half+trackCentre
  const line=(s:number,t:number,h:number)=>run.pos(s,centre+t,h)
  for(const [i,{s}] of sections.entries()){
    const [x,y,z]=line(s,0,0),[u,,v]=line(s+1,0,0)
    const yaw=-Math.atan2(v-z,u-x)
    const cap=y+4.05,base=water-.8
    stampBox(batch,mats.concrete,x,(base+cap)/2,z,3.32,cap-base,2*halfGauge+1.6,yaw,0xaba395)
    if(!i)continue
    const start=sections[i-1].s
    const beam=(t:number,h:number,depth:number,width:number,color:number,mat=mats.crane)=>
      stampBeam(batch,mat,line(start,t,h),line(s,t,h),depth,width,color,.12)
    for(const t of [-halfGauge,halfGauge]){
      beam(t,4.96,1.86,.48,0xe0e1dc)
      beam(t,trackRise-.09,.18,.19,0x45494a,mats.darkSteel)
    }
    // Light falls between the two beams, each carries its own catwalk.
    for(const t of [-halfGauge,halfGauge])beam(t,5.81,.18,1.5,0xbdb9ae)
    beam(-halfGauge,4.1,.14,.76,0x907e69)
    // The road-facing girder has vertical stiffeners and a fenced catwalk.
    for(const h of [6.36,7.02])beam(-halfGauge-.62,h,.055,.055,0xdfe1dd)
    for(let j=0;j<12;j++){
      const station=start+(s-start)*j/12
      const [a,b,c]=line(station,-halfGauge-.3,4.96)
      stampBox(batch,mats.crane,a,b,c,.085,1.8,.16,yaw,0xc9cac4)
      const [p,q,r]=line(station,-halfGauge-.62,6.46)
      stampBox(batch,mats.iron,p,q,r,.055,1.18,.055,yaw,0xdfe1dd)
    }
  }
  for(const s of craneStations)addGantryCrane(batch,run,s,centre,run.top(s)+trackRise,mats)
}

// The white lattice crane towers of the August 2016 panoramas. Heights read
// from three viewpoints agree on 33 to 34 m above the rail. The house hangs at
// two thirds of the height and a hoist trolley sits on the open crown.
function addGantryCrane(batch:Batch,run:DamCrossing,s:number,tCenter:number,railHeight:number,mats:HesMaterials){
  const [x,,z]=run.pos(s,tCenter,0)
  const p=run.pos(Math.max(0,s-1),0),q=run.pos(Math.min(run.length,s+1),0)
  const yaw=-Math.atan2(q[2]-p[2],q[0]-p[0])
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const at=(u:number,t:number,h:number):XYZ=>[x+cos*u+sin*t,railHeight+h,z-sin*u+cos*t]
  const half=5,white=0xe2e3df,shade=0xc3c7c8,trim=0x777f84,cab=0x6f7a84
  const levels=[.9,8.6,15.6,22.2,28,33]
  const bar=(a:XYZ,b:XYZ,size:number,tint=white)=>stampBeam(batch,mats.crane,a,b,size,size,tint)
  for(const side of [-1,1]){
    const t=side*halfGauge
    // Wheeled bogies ride the rails on both beams.
    stampBeam(batch,mats.darkSteel,at(-half-3.4,t,.39),at(half+3.4,t,.39),.78,.62,trim)
    for(const u of [-half,half]){
      bar(at(u,t,.8),at(u,t,33),.62)
      const [bx,by,bz]=at(u,t,.86)
      stampBox(batch,mats.darkSteel,bx,by,bz,2.2,.24,.74,yaw,0xc99c2c)
    }
  }
  const faces:readonly [[number,number],[number,number]][]=[
    [[-half,-halfGauge],[half,-halfGauge]],[[half,-halfGauge],[half,halfGauge]],
    [[half,halfGauge],[-half,halfGauge]],[[-half,halfGauge],[-half,-halfGauge]],
  ]
  for(const [a,b] of faces)for(let k=1;k<levels.length;k++){
    const low=levels[k-1],high=levels[k],mid:[number,number]=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    bar(at(...a,high),at(...b,high),.42)
    // Alternating chevrons and crosses, as in the near view from the footway.
    if(k%2){
      bar(at(...a,low),at(...mid,high),.26,shade)
      bar(at(...b,low),at(...mid,high),.26,shade)
    }else{
      bar(at(...a,low),at(...b,high),.24,shade)
      bar(at(...b,low),at(...a,high),.24,shade)
    }
  }
  // Crown rails, the hoist trolley and a zigzag stair on the road side.
  for(const u of [-half*.45,half*.45])bar(at(u,-halfGauge,33),at(u,halfGauge,33),.4)
  const [hx,hy,hz]=at(.4,.8,29.4)
  stampBox(batch,mats.darkSteel,hx,hy,hz,3.4,2.1,2.6,yaw,cab)
  bar(at(.4,.8,28.4),at(.4,.8,16),.12,trim)
  for(let k=1;k<4;k++){
    const flip=k%2?1:-1,t=-halfGauge+.7
    bar(at(-flip*3.6,t,levels[k-1]),at(flip*3.6,t,levels[k]),.2,shade)
  }
  // Machinery house overhanging the road side, glazed at the operator's end.
  const [mx,my,mz]=at(0,-2.4,23.9)
  stampBox(batch,mats.crane,mx,my,mz,7.4,3.2,10.4,yaw,cab)
  stampBox(batch,mats.darkSteel,mx,my+1.75,mz,7.9,.28,10.9,yaw,trim)
  const [cx,cy,cz]=at(1.2,-halfGauge-3.6,23.7)
  stampBox(batch,mats.crane,cx,cy,cz,3.4,2.4,2,yaw,cab)
  stampBox(batch,mats.glass,cx,cy+.2,cz,3.5,.95,2.1,yaw,0xffffff)
}

export function addPowerhouse(
  batch:Batch,
  foamGroup:T.Group,
  ring:Point[],
  tailwater:number,
  kind:'west'|'east',
  mats:HesMaterials
){
  const west=kind==='west'
  const wallMat=west?mats.tuff:mats.concrete
  const wallCol=west?0xffffff:0xc2bbb0
  const baseY=tailwater-2.4
  const deckY=tailwater+7.8
  const roofY=west?41.8:37.2
  // Compute polygon centroid so every edge's outward normal points strictly
  // away from the interior regardless of OSM ring winding order.
  const cx=ring.reduce((s,p)=>s+p[0],0)/ring.length
  const cz=ring.reduce((s,p)=>s+p[1],0)/ring.length

  // Solid roof slab spanning the entire building footprint.
  const pts=ring.map(([x,z])=>new T.Vector2(x,z))
  const roofPos:number[]=[],roofIdx:number[]=[]
  for(const [x,z] of ring)roofPos.push(x,roofY,z)
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[]))roofIdx.push(a,c,b)
  const roofGeo=new T.BufferGeometry()
  roofGeo.setAttribute('position',new T.Float32BufferAttribute(roofPos,3))
  roofGeo.setIndex(roofIdx)
  roofGeo.computeVertexNormals()
  const roofMesh=new T.Mesh(roofGeo,mats.concrete)
  roofMesh.receiveShadow=true
  roofMesh.castShadow=true
  foamGroup.add(roofMesh)

  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    if(len<2)continue
    const u=dx/len,v=dz/len,yaw=-Math.atan2(v,u)
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
    let nx=-v,nz=u
    if(nx*(mx-cx)+nz*(mz-cz)<0){nx=-nx;nz=-nz}
    // Major river-facing downstream facade faces south (+Z) or west-southwest (-X, +Z).
    const riverFace=len>30&&(nz>.22||nx<-.42)
    const thickness=2.6

    // Concrete draft-tube plinth rising cleanly out of the 14.5 m tailrace,
    // projecting slightly riverward to cover shoreline grass along the toe.
    const plinthOut=riverFace?1.8:0
    stampBox(batch,mats.concrete,mx+nx*(plinthOut-thickness*.35),(baseY+deckY)*.5,mz+nz*(plinthOut-thickness*.35),len+1.4,deckY-baseY,thickness+2.2+plinthOut,yaw,0x857f73)
    // Main upper machine hall facade wall (rose Armenian tuff on west, weathered concrete on east).
    stampBox(batch,wallMat,mx-nx*thickness*.5,(deckY+roofY)*.5,mz-nz*thickness*.5,len+1.0,roofY-deckY,thickness,yaw,wallCol)
    // Stepped Constructivist entablature & projecting roof parapet cornice.
    stampBox(batch,wallMat,mx+nx*.45,roofY-.55,mz+nz*.45,len+2.0,2.2,thickness+1.4,yaw,west?0xffffff:0xd0c9bc)
    stampBox(batch,mats.concrete,mx+nx*.75,roofY+.65,mz+nz*.75,len+2.2,.68,thickness+1.8,yaw,0x9b9488)

    if(len<16)continue
    const baySpan=west?18.5:11.6
    const nBays=Math.max(2,Math.round(len/baySpan))
    const actualBay=len/nBays
    // Tall industrial curtain-wall glazing band set proud of outer wall face (zero Z-fighting!).
    const glassBot=deckY+(west?2.6:2.2),glassTop=roofY-(west?3.2:2.6)
    stampBox(batch,mats.glass,mx+nx*.28,(glassBot+glassTop)*.5,mz+nz*.28,len-2.4,glassTop-glassBot,.48,yaw,0xffffff)
    // Horizontal spandrel & transom bands.
    stampBox(batch,wallMat,mx+nx*.55,deckY+1.15,mz+nz*.55,len+1.2,2.3,1.1,yaw,wallCol)
    if(!west){
      for(const hy of [deckY+6.6,deckY+11.2]){
        stampBox(batch,mats.concrete,mx+nx*.58,hy,mz+nz*.58,len+.6,.48,1.0,yaw,0xcac3b6)
      }
    }
    // Monumental vertical Constructivist pilasters & lower tailrace draft-tube piers.
    for(let k=0;k<=nBays;k++){
      const f=k/nBays,px=a[0]+dx*f,pz=a[1]+dz*f
      const endPier=k===0||k===nBays
      const pWidth=west?(endPier?5.2:2.8):(endPier?3.2:1.45)
      stampBox(batch,wallMat,px+nx*.85,(deckY+roofY+.4)*.5,pz+nz*.85,pWidth,roofY-deckY+1.4,2.1,yaw,west?0xffffff:0xd2cbbd)
      if(riverFace){
        stampBox(batch,mats.concrete,px+nx*(plinthOut+1.55),(baseY+deckY+.6)*.5,pz+nz*(plinthOut+1.55),pWidth*1.25,deckY-baseY+1.0,3.6,yaw,0x7d776c)
        if(k<nBays){
          const ox=a[0]+dx*(f+.5/nBays),oz=a[1]+dz*(f+.5/nBays)
          // Recessed dark tailrace draft-tube discharge portal at water level.
          stampBox(batch,mats.darkSteel,ox+nx*(plinthOut+1.2),tailwater+2.4,oz+nz*(plinthOut+1.2),actualBay-pWidth*1.3,5.4,1.2,yaw,0x172024)
        }
      }
    }
    // Animated foaming tailrace discharge apron in front of each river-facing turbine wall.
    if(riverFace){
      const reach=west?28:22
      addFoamQuad(
        foamGroup,mats.water,
        [a[0]+nx*(plinthOut+2.4),tailwater+.14,a[1]+nz*(plinthOut+2.4)],
        [b[0]+nx*(plinthOut+2.4),tailwater+.14,b[1]+nz*(plinthOut+2.4)],
        [b[0]+nx*(plinthOut+reach),tailwater+.08,b[1]+nz*(plinthOut+reach)],
        [a[0]+nx*(plinthOut+reach),tailwater+.08,a[1]+nz*(plinthOut+reach)]
      )
    }
  }
  // Glazed Constructivist monitor skylight along the west hall roof ridge.
  if(west&&ring.length>=6){
    const dx=ring[4][0]-ring[3][0],dz=ring[4][1]-ring[3][1]
    const yaw=-Math.atan2(dz,dx)
    stampBox(batch,mats.glass,cx,roofY+1.75,cz,158,2.8,8.8,yaw,0xffffff)
    stampBox(batch,mats.darkSteel,cx,roofY+3.3,cz,161,.5,9.6,yaw,0x494d4f)
  }
}

// Monumental concrete intake/penstock retaining terrace & high-voltage switchyard
// portals between the eastern dam crest (s = 38..392 m) and DniproHES-2 (building 475603736),
// concealing the raw DEM grass cliff behind the turbine hall.
export function addEastIntakeTerrace(batch:Batch,run:DamCrossing,tailwater:number,mats:HesMaterials){
  const s0=42,s1=394,step=16
  const n=Math.round((s1-s0)/step)
  const ds=(s1-s0)/n
  for(let i=0;i<=n;i++){
    const s=s0+i*ds
    const p=run.pos(Math.max(0,s-1),0),q=run.pos(Math.min(run.length,s+1),0)
    const yaw=-Math.atan2(q[2]-p[2],q[0]-p[0])
    const top=run.top(s)
    if(i<n){
      const mid=s+ds*.5
      const mp=run.pos(Math.max(0,mid-1),0),mq=run.pos(Math.min(run.length,mid+1),0)
      const myaw=-Math.atan2(mq[2]-mp[2],mq[0]-mp[0])
      const mTop=run.top(mid)
      // Upper stepped concrete intake block directly under the downstream edge of the dam.
      const [ix,,iz]=run.pos(mid,-23.5,0)
      stampBox(batch,mats.concrete,ix,(tailwater+2+mTop-1.0)*.5,iz,ds+1.4,mTop-tailwater-3.0,32,myaw,0xa7a093)
      // Lower penstock concrete apron sloping smoothly into the rear wall of DniproHES-2.
      const [px,,pz]=run.pos(mid,-43.5,0)
      stampBox(batch,mats.concrete,px,(tailwater+1+39.5)*.5,pz,ds+1.4,38.5-tailwater,15,myaw,0x999285)
    }
    // Rhythmic vertical concrete buttress ribs across the intake wall.
    const [bx,,bz]=run.pos(s,-37.5,0)
    stampBox(batch,mats.concrete,bx,(30+top-1.0)*.5,bz,2.2,top-31,8.5,yaw,0x8e877a)
    // High-voltage transformer pads & steel switchyard portal frames on the intake deck.
    if(i%2===1&&i>1&&i<n-1){
      const [tx,,tz]=run.pos(s,-23,0)
      stampBox(batch,mats.darkSteel,tx,top-2.4,tz,4.6,3.8,3.4,yaw,0x485053)
      for(const dt of [-18.5,-27.5]){
        const [gx,,gz]=run.pos(s,dt,0)
        stampBox(batch,mats.galv,gx,top+4.2,gz,.42,11.5,.42,yaw,0x6e767a)
      }
      stampBox(batch,mats.galv,tx,top+9.7,tz,.46,.56,9.8,yaw,0x6e767a)
    }
  }
}

// Concrete shipping lock chamber walls & heavy dark steel mitre lock gates visible
// beneath and beside the lock viaduct (lockWay = 368431593).
export function addLockCanalStructures(batch:Batch,run:DamCrossing,mats:HesMaterials){
  // In lockWay (368431593), s runs from spit (-1519,-1647, s=0) to left bank (-1472,-1341, s=355).
  // The lock canal crosses under s = 105..265 m.
  for(const wallS of [118,162,216,256]){
    if(wallS>=run.length)continue
    const [wx,,wz]=run.pos(wallS,0,0)
    const a=run.pos(wallS-1,0),b=run.pos(wallS+1,0)
    const yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    // Heavy weathered concrete lock chamber wall running along the shipping canal.
    stampBox(batch,mats.concrete,wx,34.5,wz,3.6,23,88,yaw,0x948d80)
    stampBox(batch,mats.concrete,wx,46.2,wz,4.1,.6,89,yaw,0xb5ada0)
  }
  // Massive steel mitre lock gates with service walkways spanning the main chamber.
  for(const tGate of [-26,26]){
    const [gx,,gz]=run.pos(140,tGate,0)
    const a=run.pos(139,0),b=run.pos(141,0)
    const yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    stampBox(batch,mats.darkSteel,gx,34.2,gz,40.5,16.5,1.3,yaw,0x2f373b)
    stampBox(batch,mats.iron,gx,42.8,gz,40.5,1.1,2.2,yaw,0x525a5d)
  }
}

// Monumental Constructivist entrance pylons at the left-bank and right-bank approaches.
export function addEntrancePylons(batch:Batch,run:DamCrossing,station:number,mats:HesMaterials){
  const {half}=run.profile
  const a=run.pos(Math.max(0,station-1),0),b=run.pos(Math.min(run.length,station+1),0)
  const yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
  for(const side of [-1,1]){
    const [x,y,z]=run.pos(station,side*(half+.85),0)
    stampBox(batch,mats.concrete,x,y+1.8,z,2.4,6.4,1.9,yaw,0xc5bdb0)
    stampBox(batch,mats.concrete,x,y+5.2,z,2.8,.65,2.3,yaw,0xd5cdbf)
    stampBox(batch,mats.iron,x,y+6.15,z,1.35,1.3,1.2,yaw,0x424a4d)
    stampBox(batch,mats.lampGlass,x,y+7.1,z,.78,.78,.78,yaw,0xffffff)
    lens(batch,x,y+7.1,z,3.4)
  }
}
