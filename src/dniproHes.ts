import * as T from 'three'
import type {XYZ} from './bridgePlan.ts'
import {damRailPaint,damRailInset,damWalkRise,eastPowerhouseId,forebayPavement,forebayWay,lockWay,spillwayFlow,spillwaySections,spillwayWay,type DamCrossing} from './dniproHesPlan.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import type {World} from './geography.ts'
import {Batch} from './street.ts'
import {
  createDamConcreteMaterial,
  createIndustrialGlassMaterial,
  createLampGlassMaterial,
  createRoadMaterial,
  createSidewalkMaterial,
  createSpillwayWaterMaterial,
  createTuffMaterial,
} from './dniprohesMaterials.ts'
import {
  addEastIntakeTerrace,
  addEntrancePylons,
  addGantryCrane,
  addLampMast,
  addLockCanalStructures,
  addPowerhouse,
  addSpillwayStele,
  stampBeam,
  stampBox,
  type HesMaterials,
} from './dniproHesDetails.ts'

const concrete=0xada69b,wetConcrete=0x7b766d,railCol=0x374347
type Strip=[station:number,offset:number,height:number]

class ConcreteShell {
  vertices:number[]=[]
  colors:number[]=[]
  triangle(a:XYZ,b:XYZ,c:XYZ,tint:number){
    const color=new T.Color(tint)
    for(const p of [a,b,c]){
      this.vertices.push(...p)
      this.colors.push(color.r,color.g,color.b)
    }
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,tint:number){
    this.triangle(a,b,c,tint)
    this.triangle(a,c,d,tint)
  }
  // Cross-sections share their endpoints so bends never show cracks or daylight.
  strip(run:DamCrossing,a:Strip,b:Strip,c:Strip,d:Strip,tint:number){
    this.quad(run.pos(...a),run.pos(...b),run.pos(...d),run.pos(...c),tint)
  }
  finish(mat:T.Material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat)
    mesh.receiveShadow=true
    mesh.castShadow=true
    return mesh
  }
}

// Build a continuous textured ribbon along a DamCrossing with exact (s, t) UVs
// in metres and guaranteed +Y upward normals.
function buildDeckRibbon(
  run:DamCrossing,
  cuts:number[],
  height:(s:number,t:number)=>number,
  mat:T.Material
){
  const stations:number[]=[0]
  for(const e of run.segments){
    const n=Math.max(1,Math.ceil(e.len/6))
    for(let k=1;k<=n;k++)stations.push(e.start+e.len*k/n)
  }
  const cols=cuts.length
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let j=0;j<stations.length;j++){
    const s=stations[j]
    for(let k=0;k<cols;k++){
      const t=cuts[k]
      const [x,,z]=run.pos(s,t,0)
      pos.push(x,height(s,t),z)
      uv.push(s,t)
      if(j>0&&k>0){
        const q=j*cols+k
        idx.push(q-cols-1,q-cols,q,q-cols-1,q,q-1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  mesh.receiveShadow=true
  return mesh
}

// Active animated foaming whitewater cascade draped down an open spillway bay.
function buildCascade(run:DamCrossing,sCenter:number,width:number,toe:number,tailwater:number,mat:T.Material){
  const profile:[t:number,y:number,v:number][]=[
    [2.6,45.8,0],
    [-2.5,41.2,.16],
    [-7.4,37.8,.30],
    [toe*.77-.4,24.4,.58],
    [toe-.6,tailwater+1.4,.78],
    [toe-16,tailwater+.13,1.0],
  ]
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  const cols=4
  for(let j=0;j<profile.length;j++){
    const [t,y,vc]=profile[j]
    for(let k=0;k<cols;k++){
      const uf=k/(cols-1),s=sCenter+(uf-.5)*width
      const [x,,z]=run.pos(s,t,0)
      pos.push(x,y,z)
      uv.push(uf,vc)
      if(j>0&&k>0){
        const q=j*cols+k
        idx.push(q-cols-1,q-cols,q,q-cols-1,q,q-1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  mesh.renderOrder=2
  return mesh
}

const detailLength=88
function buildDeck(
  run:DamCrossing,
  group:T.Group,
  shell:ConcreteShell,
  fixtures:Batch,
  details:Batch[],
  mats:HesMaterials,
  roadMat:T.Material,
  walkMat:T.Material
){
  const {curb,half}=run.profile
  // 1. Photorealistic asphalt roadway ribbon with continuous (s, t) UVs.
  group.add(buildDeckRibbon(run,[-curb,-curb*.5,0,curb*.5,curb],s=>run.top(s)+.004,roadMat))
  // 2. Weathered concrete raised sidewalks on both sides.
  for(const side of [-1,1]){
    const cuts=side>0?[curb,curb+.2,half]:[-half,-curb-.2,-curb]
    group.add(buildDeckRibbon(run,cuts,s=>run.top(s)+damWalkRise+.004,walkMat))
  }
  // 3. Structural concrete fascia, beveled granite curbstone face, galvanized
  // curb-edge crash barrier, storm grates and Constructivist balustrade.
  for(const e of run.segments){
    const divisions=Math.max(1,Math.ceil(e.len/8.08))
    const ds=e.len/divisions
    for(let i=0;i<divisions;i++){
      const s=e.start+i*ds,u=s+ds
      const detail=details[Math.min(details.length-1,Math.floor(s/detailLength))]
      const face=(a:number,h:number,b:number,k:number,color:number)=>
        shell.strip(run,[s,a,h],[u,a,h],[s,b,k],[u,b,k],color)
      const p0=run.pos(s,0),p1=run.pos(u,0)
      const yaw=-Math.atan2(p1[2]-p0[2],p1[0]-p0[0])
      for(const side of [-1,1]){
        const a=side*curb,b=side*half,edge=b-side*damRailInset
        // Granite curb riser + sculpted concrete fascia cornice & soffit underside.
        face(a,0,a,damWalkRise,0x948e84)
        face(b,damWalkRise,b,-.22,0xbbb3a4)
        face(b,-.22,b-side*.38,-1.14,0x969083)
        face(b-side*.38,-1.14,0,-1.14,wetConcrete)
        // Slim weathered galvanized highway crash rail hugging the curb edge (keeps sidewalk wide open).
        const guardT=side*(curb+.075)
        stampBeam(fixtures,mats.galv,run.pos(s,guardT,.56),run.pos(u,guardT,.56),.19,.062,0x8b9296)
        for(let p=0;p<2;p++){
          const ps=s+(p+.5)*ds*.5
          const [gx,gy,gz]=run.pos(ps,guardT,.36)
          stampBox(detail,mats.galv,gx,gy,gz,.07,.44,.07,yaw,0x6e757a)
        }
        // Subtle roadside reflector tab on guardrail every ~16 m.
        if(i%2===0){
          const [rx,ry,rz]=run.pos(s,side*(curb+.03),.58)
          stampBox(detail,mats.lampGlass,rx,ry,rz,.08,.07,.04,yaw,side>0?0xffd28a:0xff6644)
        }
        // Recessed cast-iron storm drain grate in the asphalt curb gutter every ~16 m.
        if(i%2===0){
          const [dx,dy,dz]=run.pos(s+ds*.5,side*(curb-.22),.012)
          stampBox(detail,mats.darkSteel,dx,dy,dz,.72,.024,.34,yaw,0x2a2e30)
        }
        // Outer Constructivist balustrade: concrete base plinth + cast-iron rails.
        const paint=damRailPaint(run,side,(s+u)/2)
        stampBeam(fixtures,mats.concrete,run.pos(s,edge,.24),run.pos(u,edge,.24),.21,.22,0xb3aba0)
        for(const [h,thick,col] of [[.40,.048,0x3c474a],[.98,.048,0x3c474a],[1.18,.082,railCol]] as const){
          stampBeam(fixtures,mats.iron,run.pos(s,edge,h),run.pos(u,edge,h),thick,thick*1.3,paint??col)
        }
        // Intermediate concrete balustrade post every ~8 m; heavier Constructivist pier
        // pedestal every ~16 m aligned with structural bays.
        const heavy=i%2===0
        const [px,py,pz]=run.pos(s,edge,heavy?.78:.70)
        stampBox(fixtures,mats.concrete,px,py,pz,heavy?.64:.24,heavy?1.26:1.08,heavy?.38:.24,yaw,heavy?0xc6beb0:0xb9b1a3)
        if(heavy){
          const [cx,cy,cz]=run.pos(s,edge,1.43)
          stampBox(fixtures,mats.concrete,cx,cy,cz,.74,.10,.44,yaw,0xd4ccbe)
        }
        // Fine cast-iron vertical pickets & geometric Constructivist medallions (distance-culled).
        const pickets=Math.max(8,Math.round(ds/(paint?.15:.42)))
        for(let n=1;n<pickets;n++){
          const ps=s+n*ds/pickets
          const [kx,ky,kz]=run.pos(ps,edge,.69)
          stampBox(detail,mats.iron,kx,ky,kz,paint?.055:.028,.56,.028,yaw,paint??0x3c474a)
          if(!paint&&n%4===2){
            const [mx,my,mz]=run.pos(ps,edge,1.08)
            stampBox(detail,mats.iron,mx,my,mz,.11,.13,.042,yaw,0x49565a)
          }
        }
      }
    }
  }
  for(const s of run.masts())addLampMast(fixtures,run,s,mats)
}

// Seamless photorealistic transition where the curved spillway deck meets the wider forebay bridge.
function buildForebayJoint(
  group:T.Group,
  shell:ConcreteShell,
  fixtures:Batch,
  spillway:DamCrossing,
  forebay:DamCrossing,
  mats:HesMaterials,
  roadMat:T.Material,
  walkMat:T.Material
){
  const s=spillway.length
  const roadPos:number[]=[],roadUv:number[]=[],roadIdx:number[]=[]
  const walkPos:number[]=[],walkUv:number[]=[],walkIdx:number[]=[]
  const addTri=(pos:number[],uv:number[],idx:number[],p:XYZ,up:Point,q:XYZ,uq:Point,r:XYZ,ur:Point)=>{
    const i=pos.length/3
    pos.push(...p,...q,...r)
    uv.push(...up,...uq,...ur)
    // Guarantee upward +Y winding.
    const ax=q[0]-p[0],az=q[2]-p[2],bx=r[0]-p[0],bz=r[2]-p[2]
    if(az*bx-ax*bz>=0)idx.push(i,i+1,i+2)
    else idx.push(i,i+2,i+1)
  }
  for(const side of [-1,1]){
    const a=side*spillway.profile.curb,b=side*forebay.profile.curb
    const outA=side*spillway.profile.half,outB=side*forebay.profile.half
    // Keep the road miter UV in the gap phase of the 9 m lane-dash cycle so no
    // stray dashed marking smears diagonally across the angled transition wedge.
    const sGap=Math.floor(s/9)*9+6.0
    const p0=spillway.pos(s,0,.005),pA=spillway.pos(s,a,.005),pB=forebay.pos(0,b,.005)
    addTri(roadPos,roadUv,roadIdx,p0,[sGap,0],pA,[sGap,a],pB,[sGap+1.6,a])
    const [w0,w1,w2,w3]=forebayPavement(spillway,forebay,side).map(([x,y,z]):XYZ=>[x,y+.005,z])
    addTri(walkPos,walkUv,walkIdx,w0,[s,a],w1,[s+2,b],w2,[s+2,outB])
    addTri(walkPos,walkUv,walkIdx,w0,[s,a],w2,[s+2,outB],w3,[s,outA])
    shell.quad(spillway.pos(s,outA,damWalkRise),forebay.pos(0,outB,damWalkRise),
      forebay.pos(0,outB-side*.38,-1.14),spillway.pos(s,outA-side*.38,-1.14),concrete)
    stampBeam(fixtures,mats.galv,spillway.pos(s,side*(spillway.profile.curb+.075),.56),
      forebay.pos(0,side*(forebay.profile.curb+.075),.56),.19,.062,0x8b9296)
    stampBeam(fixtures,mats.concrete,spillway.pos(s,outA-side*damRailInset,.24),
      forebay.pos(0,outB-side*damRailInset,.24),.21,.22,0xb3aba0)
    for(const h of [.40,.98,1.18]){
      stampBeam(fixtures,mats.iron,spillway.pos(s,outA-side*damRailInset,h),
        forebay.pos(0,outB-side*damRailInset,h),h>1?.082:.048,h>1?.11:.065,damRailPaint(spillway,side,s)??railCol)
    }
  }
  for(const [pos,uv,idx,mat] of [[roadPos,roadUv,roadIdx,roadMat],[walkPos,walkUv,walkIdx,walkMat]] as const){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,mat)
    mesh.receiveShadow=true
    group.add(mesh)
  }
}

type Point=[number,number]

function buildApproachSpans(run:DamCrossing,shell:ConcreteShell,fixtures:Batch,w:World,mats:HesMaterials){
  const {half}=run.profile
  const forebay=run.road.id===forebayWay
  const spans=forebay?7:10
  for(const e of run.segments)for(const side of [-1,1]){
    const t=side*(half-1.34),edge=t-side*.36
    shell.strip(run,[e.start,t,-1.14],[e.end,t,-1.14],[e.start,t,-2.28],[e.end,t,-2.28],0x848078)
    shell.strip(run,[e.start,t,-2.28],[e.end,t,-2.28],[e.start,edge,-2.28],[e.end,edge,-2.28],wetConcrete)
    shell.strip(run,[e.start,edge,-2.28],[e.end,edge,-2.28],[e.start,edge,-1.14],[e.end,edge,-1.14],0x908a80)
  }
  const spanLen=(run.length-4)/spans
  for(let i=0;i<=spans;i++){
    const s=2+spanLen*i
    const [x,y,z]=run.pos(s,0,-2.28)
    const a=run.pos(Math.max(0,s-1),0),b=run.pos(Math.min(run.length,s+1),0)
    const yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    const abutment=i===0||i===spans
    stampBox(fixtures,mats.concrete,x,y+.22,z,abutment?4.2:3.1,1.1,half*1.92,yaw,0xb5ada0)
    for(const t of abutment?[0]:[-half*.52,half*.52]){
      const [u,,v]=run.pos(s,t)
      const floor=Math.min(y-1,w.height(u,v)-(forebay?4.5:1.5))
      stampBox(fixtures,mats.concrete,u,(y+floor)/2,v,abutment?3.8:2.4,y-floor,abutment?half*1.82:2.8,yaw,0x999184)
      // Rounded concrete icebreaker cutwater piers in the forebay reservoir.
      if(forebay&&!abutment){
        const [ix,,iz]=run.pos(s,t+Math.sign(t)*1.8)
        stampBox(fixtures,mats.concrete,ix,(y-2+floor)/2,iz,2.6,y-floor-1.5,2.6,yaw,0x8b8478)
      }
    }
    // Segmental concrete arch ribs spanning between viaduct piers.
    if(i<spans){
      const segs=6
      for(let k=0;k<segs;k++){
        const f0=k/segs,f1=(k+1)/segs
        const sa=s+1.2+(spanLen-2.4)*f0,sb=s+1.2+(spanLen-2.4)*f1
        const ha=-1.1-2.8*(2*f0-1)**2,hb=-1.1-2.8*(2*f1-1)**2
        for(const side of [-1,1]){
          stampBeam(fixtures,mats.concrete,run.pos(sa,side*(half-1.5),ha),run.pos(sb,side*(half-1.5),hb),1.25,1.8,0xb4ac9e,.18)
        }
      }
    }
  }
  if(run.road.id===lockWay){
    addLockCanalStructures(fixtures,run,mats)
    addEntrancePylons(fixtures,run,run.length-3,mats)
  }else if(forebay){
    addEntrancePylons(fixtures,run,run.length-3,mats)
  }
}

function buildSpillway(
  run:DamCrossing,
  group:T.Group,
  shell:ConcreteShell,
  fixtures:Batch,
  w:World,
  mats:HesMaterials
){
  const sections=spillwaySections(run)
  const tailwater=w.city.river?.levels[0]??14.5
  const headwater=w.city.river?.levels[1]??48.5
  const crestHeight=42.25
  const profile=(section:typeof sections[number])=>{
    const {s,toe,head}=section,deck=run.top(s)
    return [[s,toe,tailwater-deck-1.2],[s,toe*.77,24-deck],[s,-7,38-deck],
      [s,1,crestHeight-deck],[s,head*.58,crestHeight-deck],[s,head,tailwater-deck-1.2]] satisfies Strip[]
  }
  const foamPos:number[]=[],foamUv:number[]=[],foamIdx:number[]=[]
  for(let i=1;i<sections.length;i++){
    const left=sections[i-1],right=sections[i]
    const a=profile(left),b=profile(right)
    for(let j=1;j<a.length;j++){
      const color=j===1||j===5?wetConcrete:i%3===0?0xa69e90:0xb0a89a
      shell.strip(run,a[j-1],b[j-1],a[j],b[j],color)
    }
    // Weathered concrete upstream service apron & crane track deck.
    const apron=({s,head}:typeof left,k:number):Strip=>{
      const t=run.profile.half-.4+(head-run.profile.half+.4)*k/5
      const [x,y,z]=run.pos(s,t)
      return [s,t,Math.max(headwater+.12,w.height(x,z)+.12)-y]
    }
    for(let k=0;k<5;k++)shell.strip(run,apron(left,k),apron(right,k),
      apron(left,k+1),apron(right,k+1),k===4?0x847e73:i%5===0?0x999284:0xa19a8c)

    // Twin steel gantry crane rails + sleeper pads running continuously along the
    // upstream service apron (clearly visible from the pedestrian walkway).
    for(const railOff of [1.2,5.6]){
      const tRail=run.profile.half+railOff
      const [lx,,lz]=run.pos(left.s,tRail), [rx,,rz]=run.pos(right.s,tRail)
      const ly=Math.max(headwater+.24,w.height(lx,lz)+.24)
      const ry=Math.max(headwater+.24,w.height(rx,rz)+.24)
      stampBeam(fixtures,mats.darkSteel,[lx,ly,lz],[rx,ry,rz],.22,.20,0x3c4347)
    }
    // Reservoir-edge steel safety rail & service bollards along the outer crane apron.
    const edgeT=Math.max(run.profile.half+6.8,Math.min(left.head-.6,right.head-.6))
    const [elx,,elz]=run.pos(left.s,edgeT), [erx,,erz]=run.pos(right.s,edgeT)
    const ely=Math.max(headwater+.18,w.height(elx,elz)+.18),ery=Math.max(headwater+.18,w.height(erx,erz)+.18)
    stampBeam(fixtures,mats.iron,[elx,ely+.92,elz],[erx,ery+.92,erz],.07,.07,0x454f52)
    stampBeam(fixtures,mats.iron,[elx,ely+.48,elz],[erx,ery+.48,erz],.05,.05,0x454f52)
    stampBox(fixtures,mats.iron,elx,ely+.46,elz,.10,.96,.10,0,0x3c4548)

    const s=(left.s+right.s)/2
    const bayWidth=right.s-left.s
    // Open water cascades on 7 central river spillway bays (past East Powerhouse at s > 395).
    const flow=spillwayFlow(i)
    const openGate=!!flow
    const gateLift=openGate?2.1:0
    const gateTop=Math.min(crestHeight+8.2,run.top(s)-1.16)
    const [x,y,z]=run.pos(s,2,(crestHeight+gateLift+gateTop)/2-run.top(s))
    const pA=run.pos(s-1,0),pB=run.pos(s+1,0)
    const yaw=-Math.atan2(pB[2]-pA[2],pB[0]-pA[0])
    // Massive dark riveted steel sluice gate + horizontal stiffening girders + hoist rods.
    stampBox(fixtures,mats.darkSteel,x,y,z,bayWidth-2.4,gateTop-(crestHeight+gateLift)+1.0,.62,yaw,0x333c40)
    // Concrete spandrel wall behind the far-west abutment arch bays so no DEM slope peeks through.
    if(i>=42){
      const [bx,,bz]=run.pos(s,-4.6,0)
      stampBox(fixtures,mats.concrete,bx,(38+run.top(s)-1.1)*.5,bz,bayWidth+.6,run.top(s)-39.0,5.2,yaw,0x8f887b)
    }
    for(const h of [-2.4,-.8,.8,2.4]){
      if(y+h>crestHeight+gateLift+.3&&y+h<gateTop-.2)
        stampBox(fixtures,mats.darkSteel,x,y+h,z,bayWidth-2.9,.22,.68,yaw,0x465156)
    }
    for(const off of [-3.6,3.6]){
      const [hx,,hz]=run.pos(s+off,2,0)
      stampBox(fixtures,mats.iron,hx,(gateTop+run.top(s)-1.0)*.5,hz,.16,run.top(s)-1.0-gateTop,.16,yaw,0x444b4e)
    }

    // Iconic Constructivist segmental concrete bridge arches spanning between every pair of piers.
    const archSegs=6
    for(let k=0;k<archSegs;k++){
      const f0=k/archSegs,f1=(k+1)/archSegs
      const sa=left.s+1.6+(bayWidth-3.2)*f0,sb=left.s+1.6+(bayWidth-3.2)*f1
      const ha=-1.05-2.9*(2*f0-1)**2,hb=-1.05-2.9*(2*f1-1)**2
      stampBeam(fixtures,mats.concrete,run.pos(sa,-(run.profile.half-.9),ha),run.pos(sb,-(run.profile.half-.9),hb),1.25,2.2,0xb9b1a2,.18)
      stampBeam(fixtures,mats.concrete,run.pos(sa,run.profile.half-.9,ha),run.pos(sb,run.profile.half-.9,hb),1.25,2.0,0xa8a092,.18)
    }

    // Active foaming whitewater cascade pouring down the open central river bays.
    if(flow){
      group.add(buildCascade(run,s,bayWidth-3.4,(left.toe+right.toe)*.5,tailwater,mats.cascade))
      const baseIdx=foamPos.length/3
      const l0=run.pos(left.s,left.toe-.5,0),r0=run.pos(right.s,right.toe-.5,0)
      const l1=run.pos(left.s,left.toe-19,0),r1=run.pos(right.s,right.toe-19,0)
      foamPos.push(l0[0],tailwater+.11,l0[2], r0[0],tailwater+.11,r0[2], r1[0],tailwater+.08,r1[2], l1[0],tailwater+.08,l1[2])
      foamUv.push(flow[0],0, flow[1],0, flow[1],1, flow[0],1)
      foamIdx.push(baseIdx,baseIdx+1,baseIdx+2, baseIdx,baseIdx+2,baseIdx+3)
    }
  }
  if(foamPos.length){
    const fg=new T.BufferGeometry()
    fg.setAttribute('position',new T.Float32BufferAttribute(foamPos,3))
    fg.setAttribute('uv',new T.Float32BufferAttribute(foamUv,2))
    fg.setIndex(foamIdx)
    fg.computeVertexNormals()
    const fm=new T.Mesh(fg,mats.water)
    fm.renderOrder=2
    group.add(fm)
  }

  for(const {s,toe,head} of sections){
    const top=run.top(s)
    // Tapered spillway piers proud of the curved concrete face + cantilevered deck corbels.
    const lip:[number,number][]=[[toe-.55,tailwater-1.2],[toe*.77-.75,24],[-7.75,38],
      [-2.8,crestHeight],[-4.2,top-1.14]]
    for(let i=1;i<lip.length;i++){
      const [a,h]=lip[i-1],[b,k]=lip[i]
      shell.strip(run,[s-1.68,a,h-top],[s+1.68,a,h-top],
        [s-1.68,b,k-top],[s+1.68,b,k-top],i===1?wetConcrete:0xb8b0a2)
      for(const station of [s-1.68,s+1.68])shell.strip(run,[station,a,h-top],[station,b,k-top],
        [station,a+4.4,h-top],[station,b+4.4,k-top],0x928b7f)
    }
    const pA=run.pos(s-1,0),pB=run.pos(s+1,0),yaw=-Math.atan2(pB[2]-pA[2],pB[0]-pA[0])
    // Cantilevered Constructivist architectural corbel under the downstream sidewalk.
    const [cx,,cz]=run.pos(s,-(run.profile.half-.2),0)
    stampBox(fixtures,mats.concrete,cx,top-2.3,cz,3.36,2.4,2.6,yaw,0xc0b8aa)
    // Upstream icebreaker concrete pier projecting into the reservoir.
    const [ux,uy,uz]=run.pos(s,Math.min(head-1,run.profile.half+.9))
    const bottom=headwater-.8,cap=uy-1.14
    stampBox(fixtures,mats.concrete,ux,(bottom+cap)/2,uz,3.32,cap-bottom,2.6,yaw,0xaba395)
  }

  addSpillwayStele(fixtures,run,headwater,mats)
  // Two richly detailed industrial portal gantry cranes straddling the upstream crane rails.
  for(const s of [233,754]){
    addGantryCrane(fixtures,run,s,run.profile.half+3.4,headwater+.24,mats)
  }
  // Monumental concrete dam abutment monoliths framing the curved spillway ends.
  for(const s of [sections[0].s-4,sections.at(-1)!.s+4]){
    const [x,y,z]=run.pos(s,0)
    const a=run.pos(s-1,0),b=run.pos(s+1,0),yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    stampBox(fixtures,mats.concrete,x,(tailwater+y)/2-1,z,11,y-tailwater+1.5,20,yaw,0xb2aa9c)
  }
}

export function dniproHes(w:World,scene:T.Scene){
  const runs=[...w.damCrossings.values()]
  let landmark:T.Group|undefined
  const pickets:T.Group[][]=[]
  return (x:number,z:number,quality:number)=>{
    if(!runs.length)return
    const spots=runs.map(run=>run.locate(x,z))
    const distances=spots.map(({s,t},i)=>Math.hypot(t,Math.max(-s,0,s-runs[i].length)))
    const distance=Math.min(...distances)
    if(!landmark&&distance<2200){
      landmark=new T.Group()
      landmark.name='DniproHES'
      const tailwater=w.city.river?.levels[0]??14.5
      const headwater=w.city.river?.levels[1]??48.5
      const shellConc=createDamConcreteMaterial(tailwater,headwater,true)
      const mats:HesMaterials={
        concrete:createDamConcreteMaterial(tailwater,headwater,false),
        tuff:createTuffMaterial(),
        iron:new T.MeshStandardMaterial({roughness:.62,metalness:.38}),
        galv:new T.MeshStandardMaterial({roughness:.54,metalness:.46}),
        darkSteel:new T.MeshStandardMaterial({roughness:.66,metalness:.42}),
        crane:new T.MeshStandardMaterial({roughness:.56,metalness:.34}),
        glass:createIndustrialGlassMaterial(),
        lampGlass:createLampGlassMaterial(),
        water:createSpillwayWaterMaterial('wake'),
        cascade:createSpillwayWaterMaterial('cascade'),
      }
      const roadCache=new Map<number,T.Material>()
      const walkCache=new Map<number,T.Material>()
      const roadFor=(curb:number)=>{
        if(!roadCache.has(curb))roadCache.set(curb,createRoadMaterial(curb,curb>6?24:16.17))
        return roadCache.get(curb)!
      }
      const walkFor=(curb:number,half:number)=>{
        if(!walkCache.has(curb))walkCache.set(curb,createSidewalkMaterial(curb,half))
        return walkCache.get(curb)!
      }

      for(const run of runs){
        const shell=new ConcreteShell(),fixtures=new Batch()
        const details=Array.from({length:Math.ceil(run.length/detailLength)},()=>new Batch())
        const roadMat=roadFor(run.profile.curb),walkMat=walkFor(run.profile.curb,run.profile.half)
        buildDeck(run,landmark,shell,fixtures,details,mats,roadMat,walkMat)
        if(run.road.id===spillwayWay){
          buildSpillway(run,landmark,shell,fixtures,w,mats)
          addEastIntakeTerrace(fixtures,run,tailwater,mats)
          const forebay=w.damCrossings.get(forebayWay)
          if(forebay)buildForebayJoint(landmark,shell,fixtures,run,forebay,mats,roadMat,walkMat)
          // West hall: Viktor Vesnin's 1932 pink Armenian tuff Constructivist DniproHES-1.
          addPowerhouse(fixtures,landmark,damFootprint.slice(44,50),tailwater,'west',mats)
          // East hall: 1970s concrete & glass DniproHES-2 on surveyed OSM building 475603736.
          const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
          if(east)addPowerhouse(fixtures,landmark,east.p,tailwater,'east',mats)
        }else buildApproachSpans(run,shell,fixtures,w,mats)
        const fine=details.map(batch=>batch.finish(false))
        pickets.push(fine)
        landmark.add(shell.finish(shellConc),fixtures.finish(true),...fine)
      }
      scene.add(landmark)
    }
    if(!landmark)return
    landmark.visible=distance<2200
    pickets.forEach((groups,i)=>{
      const {s,t}=spots[i]
      groups.forEach((group,j)=>{
        const gap=Math.max(j*detailLength-s,0,s-(j+1)*detailLength)
        group.visible=Math.hypot(t,gap)<[65,125,185][quality]
      })
    })
  }
}
