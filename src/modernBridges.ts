import * as T from 'three'
import type {World} from './geography.ts'
import type {Point,Road} from './types.ts'
import type {XYZ} from './bridgePlan.ts'
import {Batch} from './street.ts'
import {lens} from './lampGlow.ts'
import {bridgePalette} from './bridgeMaterials.ts'

const box=new T.BoxGeometry()
const sides=[-1,1]
type Material=T.MeshStandardMaterial
type Seg={a:Point;u:number;v:number;start:number;len:number;end:number}

function beam(batch:Batch,p:XYZ,q:XYZ,h:number,w:number,color:number,m:Material,lap=.02){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],len=Math.hypot(dx,dy,dz)
  if(len<.001)return
  const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(dz,dx),Math.asin(Math.max(-1,Math.min(1,dy/len))),'YXZ'))
  batch.stamp(box,m,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,len+lap,h,w,rot,color)
}

class Spine{
  segments:Seg[]=[]
  length=0
  road:Road
  ends:Point
  constructor(road:Road,ends:Point){
    this.road=road;this.ends=ends
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
      if(len<.01)continue
      this.segments.push({a,u:dx/len,v:dz/len,len,start:this.length,end:this.length+len})
      this.length+=len
    }
  }
  top(s:number){return this.ends[0]+(this.ends[1]-this.ends[0])*Math.max(0,Math.min(1,s/this.length))+.15}
  segAt(s:number){
    const i=this.segments.findIndex(e=>s<=e.end)
    return i<0?this.segments.length-1:i
  }
  yaw(s:number){
    const e=this.segments[this.segAt(s)]
    return -Math.atan2(e.v,e.u)
  }
  pos(s:number,t:number,h=0):XYZ{
    const cs=Math.max(0,Math.min(this.length,s))
    const i=this.segAt(cs),e=this.segments[i],d=cs-e.start
    const shift=(o?:Seg)=>o?Math.max(-.45,Math.min(.45,(e.v*o.u-e.u*o.v)/(1+e.u*o.u+e.v*o.v))):0
    const a=shift(this.segments[i-1]),b=shift(this.segments[i+1])
    const along=d+t*(a+(b-a)*d/e.len)
    return [e.a[0]+along*e.u-t*e.v,this.top(cs)+h,e.a[1]+along*e.v+t*e.u]
  }
  distTo(x:number,z:number){
    let best=Infinity,bestS=0,bestT=0
    for(const e of this.segments){
      const dx=x-e.a[0],dz=z-e.a[1],a=dx*e.u+dz*e.v,b=dz*e.u-dx*e.v
      const d=b*b+Math.max(-a,0,a-e.len)**2
      if(d<best){best=d;bestS=e.start+Math.max(0,Math.min(e.len,a));bestT=b}
    }
    return {d:Math.sqrt(best),s:bestS,t:bestT}
  }
}

function buildModernSpan(sp:Spine,w:World,cableStayed:boolean){
  const pal=bridgePalette()
  const {concrete,granite,asphalt,sidewalk,steel,galvanized,paint,beacon}=pal
  const main=new Batch()
  const strips=Array.from({length:Math.ceil(sp.length/96)+1},()=>new Batch())
  const stripAt=(s:number)=>strips[Math.max(0,Math.min(strips.length-1,Math.floor(s/96)))]
  const curb=sp.road.w*.5
  const guardOff=curb+1.59
  const half=guardOff+.16
  const pos=sp.pos.bind(sp)
  const girderTone=cableStayed?0x586673:0x5d6770
  const girderDark=0x3c434a
  const concreteBright=0xdcd8cf
  const concretePier=0xc4bfb5
  const graniteBase=0x827b71
  const galv=0xc2c8ce

  const post=(b:Batch,s:number,t:number,base:number,cap:number,a:number,d:number,color:number,m:Material=concrete,extraYaw=0)=>{
    if(cap<=base)return
    const [x,y,z]=pos(s,t,(base+cap)*.5)
    const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),sp.yaw(s)+extraYaw)
    b.stamp(box,m,x,y,z,a,cap-base,d,rot,color)
  }
  const line=(b:Batch,s:number,e:number,t:number,h:number,d:number,width:number,color:number,m:Material=steel)=>
    beam(b,pos(s,t,h),pos(e,t,h),d,width,color,m,width>1.5?.16:.02)
  const cross=(b:Batch,s:number,t:number,h:number,d:number,width:number,color:number,m:Material=steel)=>
    beam(b,pos(s,-t,h),pos(s,t,h),d,width,color,m)
  const groundAt=(s:number,t:number)=>{
    const [x,y,z]=pos(s,t)
    return Math.min(-3.5,w.height(x,z)-y-2.2)
  }

  // 1. DECK, ORTHOTROPIC BOX GIRDER, BARRIERS & PAVEMENT
  const boxDepth=cableStayed?2.75:3.15
  for(const e of sp.segments){
    const n=Math.max(1,Math.ceil(e.len/6))
    for(let j=0;j<n;j++){
      const s=e.start+j*e.len/n,b=e.start+(j+1)*e.len/n,d=b-s
      const detail=stripAt(s)
      // Upper concrete/orthotropic deck slab + roadway asphalt
      line(main,s,b,0,-.34,.60,2*half,0x8c8a85,concrete)
      line(main,s,b,0,-.045,.10,curb*2,0xb6b6b2,asphalt)
      // Deep aerodynamic painted steel box girder beneath deck
      const boxW=curb*1.42
      line(main,s,b,0,-boxDepth*.5-.48,boxDepth,boxW,girderTone,steel)
      // Bottom flange plate
      line(main,s,b,0,-boxDepth-.52,.18,boxW*.86,girderDark,steel)
      // Crisp white highway markings
      line(main,s,b,0,.012,.014,.12,0xe6e2d5,paint)
      for(const sign of sides){
        line(main,s,b,sign*(curb-.22),.012,.014,.11,0xe2dfd4,paint)
        if(curb>=4.4)line(main,s,s+d*.48,sign*curb*.5,.012,.014,.10,0xe0dcd0,paint)
        // Raised concrete maintenance/pedestrian walkway + kerb
        const walkCenter=sign*(curb+guardOff)*.5
        line(main,s,b,walkCenter,.05,.24,guardOff-curb+.14,0xc4bfb6,sidewalk)
        line(main,s,b,sign*(curb+.12),.09,.18,.24,0xa5a096,concrete)
        // Sloped aerodynamic outer wind-fairing fascia skirt
        line(main,s,b,sign*(half-.25),-.72,.78,.42,girderTone,steel)
        // Cantilevered steel transverse rib every 6 m
        beam(main,pos(s,sign*boxW*.46,-boxDepth*.68),pos(s,sign*(half-.15),-.56),.24,.22,girderDark,steel)
        // Modern galvanized W-beam highway crash barrier at curb edge
        const barrierT=sign*(curb+.26)
        line(detail,s,b,barrierT,.68,.28,.07,galv,galvanized)
        line(detail,s,b,barrierT,.68,.10,.10,0x9aa2a8,galvanized)
        post(detail,s,barrierT,.14,.78,.09,.08,0x858d94,galvanized)
        // Outer galvanized pedestrian/service guardrail aligned to collision (r.w/2+1.59)
        const railT=sign*guardOff
        line(main,s,b,railT,1.16,.08,.085,0x7d868e,galvanized)
        line(main,s,b,railT,.68,.055,.06,0x89929a,galvanized)
        line(main,s,b,railT,.28,.055,.06,0x89929a,galvanized)
        post(main,s,railT,.14,1.18,.085,.085,0x6e777f,galvanized)
        for(let k=1;k<8;k++)post(detail,s+k*d/8,railT,.28,1.14,.026,.026,0x8f98a0,galvanized)
      }
    }
  }

  // Expansion joints at both abutments
  for(const js of [0,sp.length]){
    cross(main,js,curb,.014,.016,.32,galv,galvanized)
    cross(main,js,curb,.016,.014,.08,0x2a2c2e,steel)
  }

  // 2. HIGHWAY LIGHTING MASTS ALONG DECK
  const lampStep=cableStayed?32:36
  for(let s=18;s<sp.length-14;s+=lampStep){
    for(const sign of sides){
      const t=sign*(guardOff-.22)
      post(main,s,t,.14,8.6,.14,.14,galv,galvanized)
      post(main,s,t,.14,.85,.30,.30,0x7c8288,galvanized)
      beam(main,pos(s,t,8.45),pos(s,t-sign*2.2,9.35),.10,.10,galv,galvanized)
      post(main,s,t-sign*2.2,9.24,9.44,.26,.72,0x586068,steel)
      post(main,s,t-sign*2.2,9.18,9.25,.22,.60,0xf4ebd6,paint)
      lens(main,...pos(s,t-sign*2.2,9.15),1.8)
    }
  }

  // 3. CONCRETE PIERS & ABUTMENTS
  const addPier=(s:number,heavy=false)=>{
    const floor=groundAt(s,0)
    const deckDrop=-boxDepth-.55
    if(floor>deckDrop-1.2)return
    const colW=heavy?3.4:2.5,colL=heavy?3.0:2.2
    const spread=curb*.72
    // Heavy concrete pier cap / hammerhead cross-beam
    post(main,s,0,deckDrop-1.95,deckDrop-.15,colL+.9,spread*2+colW+1.4,concretePier,concrete)
    // Elastomeric steel bearing pads under the box girder
    for(const sign of sides){
      post(main,s,sign*spread*.85,deckDrop-.18,deckDrop+.22,1.35,1.45,girderDark,steel)
      // Tapered concrete pier columns (wider lower shaft + slender upper shaft)
      const midY=(floor+deckDrop-1.95)*.52
      post(main,s,sign*spread,floor,midY,colL+.45,colW+.5,concretePier,concrete)
      post(main,s,sign*spread,midY,deckDrop-1.9,colL,colW,concretePier,concrete)
    }
    // Lower tie-wall & granite-clad waterline caisson plinth with cutwater prows
    const waterY=14.5-sp.top(s)
    if(floor<waterY+1.5){
      const capY=Math.min(deckDrop-3,waterY+2.6)
      const fLen=colL+3.2,fSpan=spread*2+colW+3.4
      post(main,s,0,floor,capY,fLen,fSpan,graniteBase,granite)
      post(main,s,0,capY,capY+.45,fLen+.4,fSpan+.4,0x9d978c,granite)
      const prow=fLen*.7
      for(const sign of sides){
        post(main,s,sign*(fSpan*.5+.1),floor,capY,prow,prow,graniteBase,granite,Math.PI/4)
      }
    }else{
      // Land footing plinth
      post(main,s,0,floor,floor+2.6,colL+2.0,spread*2+colW+2.2,graniteBase,granite)
    }
  }

  // 4. ICONIC 166 m CABLE-STAYED PYLON & STAY CABLE FANS (ВАНТОВИЙ МІСТ)
  if(cableStayed){
    const pylonS=225
    const deckY=sp.top(pylonS)
    const waterBase=14.5-deckY
    const floor=groundAt(pylonS,0)
    // Real pylon rises ~166 m above riverbed / ~136 m above deck (water at 14.5 -> summit ~179 m)
    const pylonTop=136
    const footT=half+2.8
    const summitT=5.4

    // Massive granite-and-concrete river caisson foundation with pointed icebreakers
    post(main,pylonS,0,floor,waterBase+3.8,14.5,footT*2+9.5,graniteBase,granite)
    post(main,pylonS,0,waterBase+3.8,waterBase+4.8,15.2,footT*2+10.2,0xa29c90,granite)
    for(const sign of sides){
      post(main,pylonS,sign*(footT+4.8),floor,waterBase+3.8,10.2,10.2,graniteBase,granite,Math.PI/4)
    }
    // Lower horizontal deck-supporting portal strut under the box girder
    post(main,pylonS,0,-boxDepth-4.6,-boxDepth-.5,5.8,footT*2+1.2,concreteBright,concrete)
    for(const sign of sides){
      post(main,pylonS,sign*curb*.65,-boxDepth-.55,-boxDepth+.05,2.2,2.4,girderDark,steel)
    }

    // Twin inclined white architectural concrete pylon legs (segmented for authentic taper & curve)
    const legSteps=12
    const legT=(h:number)=>{
      if(h<=0)return footT+(h/waterBase)*.9
      const u=Math.max(0,Math.min(1,h/pylonTop))
      // Graceful inward lean above deck, converging toward an A/H-portal crown
      return footT-(footT-summitT)*(u*u*(3-2*u)*.82+u*.18)
    }
    for(let i=0;i<legSteps;i++){
      const h0=waterBase+3.6+(pylonTop-(waterBase+3.6))*i/legSteps
      const h1=waterBase+3.6+(pylonTop-(waterBase+3.6))*(i+1)/legSteps
      const u=(i+.5)/legSteps
      const wAlong=6.8-u*2.6
      const wAcross=4.4-u*1.5
      for(const sign of sides){
        beam(main,pos(pylonS,sign*legT(h0),h0),pos(pylonS,sign*legT(h1),h1),wAcross,wAlong,concreteBright,concrete,.35)
        // Architectural recessed dark shadow groove up outer face of each leg
        beam(main,pos(pylonS,sign*(legT(h0)+wAcross*.48),h0),pos(pylonS,sign*(legT(h1)+wAcross*.48),h1),
          .32,wAlong*.32,0x8d9298,concrete,.25)
      }
    }
    // Horizontal concrete portal cross-beams locking the twin legs together
    for(const [h,thick,depth] of [[52,3.6,3.4],[112,4.0,3.6],[132,3.4,3.2]] as const){
      const spanT=legT(h)
      cross(main,pylonS,spanT,h,thick,depth,concreteBright,concrete)
      cross(main,pylonS,spanT,h-thick*.5-.18,.35,depth+.35,0x9fa3a8,concrete)
    }
    // Pylon crown caps & glowing red aviation warning beacons
    for(const sign of sides){
      const topT=legT(pylonTop)
      post(main,pylonS,sign*topT,pylonTop,pylonTop+2.6,3.6,2.8,0xb8bcc2,concrete)
      post(main,pylonS,sign*topT,pylonTop+2.6,pylonTop+5.8,.22,.22,galv,galvanized)
      post(main,pylonS,sign*topT,pylonTop+5.8,pylonTop+6.8,.62,.62,0xff2820,beacon)
      lens(main,...pos(pylonS,sign*topT,pylonTop+6.4),3.5)
    }

    // Dual semi-fan planes of high-tensile steel stay cables (16 cables × 2 spans × 2 sides = 64 stays)
    const pairs=16
    for(let i=0;i<pairs;i++){
      const f=i/(pairs-1)
      const anchorH=76+f*52
      const anchorT=legT(anchorH)
      // East main navigation span (toward Left Bank) & West back-span (toward Khortytsia)
      const eastS=pylonS+36+f*218
      const westS=pylonS-30-f*172
      for(const sign of sides){
        const deckT=sign*(guardOff+.22)
        const topPt=pos(pylonS,sign*anchorT,anchorH)
        for(const targetS of [eastS,westS]){
          if(targetS<6||targetS>sp.length-6)continue
          const botPt=pos(targetS,deckT,.15)
          // White/galvanized HDPE-sheathed stay cable (0.26 m renders cleanly at long range)
          beam(main,botPt,topPt,.26,.26,0xe3e7ec,galvanized,.05)
          // Steel deck anchor blister & coaxial neoprene damper boot aligned to cable vector
          post(main,targetS,deckT,-.55,.42,.92,.58,girderDark,steel)
          const vx=topPt[0]-botPt[0],vy=topPt[1]-botPt[1],vz=topPt[2]-botPt[2]
          const vlen=Math.hypot(vx,vy,vz)
          const bootLen=2.4
          const bootTop:XYZ=[botPt[0]+vx*bootLen/vlen,botPt[1]+vy*bootLen/vlen,botPt[2]+vz*bootLen/vlen]
          beam(main,botPt,bootTop,.29,.29,0x2e3236,steel,.02)
        }
      }
    }

    // Approach river & bank piers outside the cable-stayed main span
    for(const ps of [10,65,120,495,555,612,sp.length-8]){
      addPier(ps,ps===495||ps===10)
    }
  }else{
    // Балковий міст: massive twin steel-concrete viaduct piers across Old Dnipro
    // (~89 m river spans leave clear navigation channel & unobstructed shore views).
    const pierCount=Math.max(4,Math.round(sp.length/89))
    for(let i=0;i<=pierCount;i++){
      const s=i===0?8:i===pierCount?sp.length-8:i*sp.length/pierCount
      addPier(s,i>=3&&i<=pierCount-3)
    }
    // Concrete bank abutments & wing walls at both ends of Beam Bridge
    for(const [endS,dir] of [[0,-1],[sp.length,1]] as const){
      const floor=groundAt(endS,0)
      post(main,endS+dir*2,0,floor,-.2,4.4,half*2+1.4,graniteBase,granite)
      for(const sign of sides){
        const a=pos(endS+dir*.5,sign*(half+.2),.1)
        const b=pos(endS+dir*9,sign*(half+3.5),-1.2)
        beam(main,[a[0],a[1]-2.4,a[2]],[b[0],b[1]-2.4,b[2]],4.8,.65,graniteBase,granite,.15)
      }
    }
  }

  const outer=main.finish(true)
  outer.name='modern-span-'+sp.road.id
  const fine=strips.map((b,i)=>{
    const g=b.finish(true)
    g.name='modern-detail-'+sp.road.id+'-'+i
    return g
  })
  return {outer,fine}
}

export function modernBridges(w:World,scene:T.Scene){
  const specs=[
    {id:890160610,cable:true,range:2800},
    {id:102420750,cable:false,range:1800},
    {id:102420751,cable:false,range:1800},
  ]
  const models=specs.map(spec=>{
    const road=w.city.roads.find(r=>r.id===spec.id&&r.bridge)
    const ends=road&&w.bridges.get(road)
    if(!road||!ends)return undefined
    return {spec,spine:new Spine(road,ends),group:undefined as ReturnType<typeof buildModernSpan>|undefined}
  }).filter((m):m is NonNullable<typeof m>=>!!m)

  // The 166 m cable-stayed pylon is a major Dnipro skyline landmark; keep it
  // loaded out to 2.8 km so views from Preobrazhensky and waterfront never pop.
  return (x:number,z:number,quality:number)=>{
    for(const model of models){
      const {d,s,t}=model.spine.distTo(x,z)
      const vis=d<model.spec.range
      if(!model.group&&vis){
        model.group=buildModernSpan(model.spine,w,model.spec.cable)
        scene.add(model.group.outer,...model.group.fine)
      }
      if(!model.group)continue
      model.group.outer.visible=vis
      model.group.fine.forEach((group,i)=>{
        const gap=Math.max(i*96-s,s-(i+1)*96,0)
        group.visible=vis&&Math.hypot(t,gap)<[85,140,210][quality]
      })
    }
  }
}
