import * as T from 'three'
import type {World} from './geography.ts'
import type {RiverBridge,XYZ} from './bridgePlan.ts'
import {Batch} from './street.ts'
import {lens} from './lampGlow.ts'
import {bridgePalette} from './bridgeMaterials.ts'
import {modernBridges} from './modernBridges.ts'

const box=new T.BoxGeometry()
const sides=[-1,1]
type Material=T.MeshStandardMaterial

function beam(batch:Batch,p:XYZ,q:XYZ,h:number,w:number,color:number,m:Material,lap=.018){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],len=Math.hypot(dx,dy,dz)
  if(len<.001)return
  const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(dz,dx),Math.asin(Math.max(-1,Math.min(1,dy/len))),'YXZ'))
  batch.stamp(box,m,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,len+lap,h,w,rot,color)
}

function build(c:RiverBridge,w:World){
  const pal=bridgePalette()
  const {concrete,granite,asphalt,sidewalk,steel:steelMat,galvanized,ballast,paint}=pal
  const {span,count,first,half,curb}=c.profile
  const {steel,length}=c
  const pos=c.pos.bind(c)
  const main=new Batch()
  // Cull fine bars, sleepers, medallions and fasteners by 88 m strip so far
  // ends of a 680 m bridge never spend vertex work on sub-pixel pickets.
  const strips=Array.from({length:Math.ceil(length/88)+1},()=>new Batch())
  const stripAt=(s:number)=>strips[Math.max(0,Math.min(strips.length-1,Math.floor(s/88)))]
  const edge=half-.09,web=steel?5.36:3.98
  const warmStone=0xc7b9a2,pierStone=0xb5a790,darkGranite=0x787066,graniteTone=0x91887c
  const archRed=0x8c4736,darkSteel=0x3f3e40,oxideRust=0x6f4034,galvTone=0xb7bec4
  // Arch bridge uses 16 bays (~12.8 m) across its 205 m steel span;
  // Preobrazhensky portals keep the exact collision stations from RiverBridge.
  const bay=span/(steel?16:span===140?12:20)

  const yawAt=(s:number)=>{
    const e=c.segments.find(seg=>s<=seg.end)??c.segments.at(-1)!
    return -Math.atan2(e.v,e.u)
  }
  const post=(b:Batch,s:number,t:number,base:number,cap:number,a:number,d:number,color:number,m:Material=steelMat,extraYaw=0)=>{
    if(cap<=base)return
    const [x,y,z]=pos(s,t,(base+cap)*.5)
    const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yawAt(s)+extraYaw)
    b.stamp(box,m,x,y,z,a,cap-base,d,rot,color)
  }
  const cross=(b:Batch,s:number,t:number,h:number,d:number,width:number,color:number,m:Material=steelMat)=>
    beam(b,pos(s,-t,h),pos(s,t,h),d,width,color,m)
  const line=(b:Batch,s:number,end:number,t:number,h:number,d:number,width:number,color:number,m:Material=steelMat)=>
    beam(b,pos(s,t,h),pos(end,t,h),d,width,color,m,
      width>1.4&&c.segments.some(e=>s===e.start||end===e.end)?.11*width:.018)
  const fromLand=(s:number,t:number)=>{
    const [x,y,z]=pos(s,t)
    return Math.min(-2,w.height(x,z)-y-1.8)
  }

  // 1. ARCH RIBS, WIND BRACING & SPANDREL COLUMNS
  const ribHeight=steel?1.58:span>200?3.28:2.76
  const end=first+count*span
  for(let k=0;k<count;k++){
    const a=first+k*span
    const at=(u:number)=>a+span*u
    const rise=(u:number)=>{
      const foot=c.top(at(u))-(steel?19.6:19.1)
      const depth=steel?3.04:3.32
      // Circular steel profile normalized to retained terrain anchors.
      const d=2*u-1
      const sag=steel?(190-Math.sqrt(190**2-(d*span/2)**2))/(190-Math.sqrt(190**2-(span/2)**2)):d*d
      return -depth-(foot-depth)*sag
    }
    const n=steel?48:span>150?44:32
    for(let j=0;j<n;j++){
      const l=j/n,r=(j+1)/n
      for(const sign of sides){
        const t=web*sign
        const low=pos(at(l),t,rise(l)),high=pos(at(r),t,rise(r))
        // Main arch web
        beam(main,low,high,ribHeight,steel?.52:1.72,steel?archRed:0xd2c4ac,steel?steelMat:concrete,.16)
        // Upper & lower arch chord flanges (plus recessed architectural panel effect on concrete)
        for(const f of sides){
          const lip=(.48*ribHeight)*f
          beam(main,pos(at(l),t,rise(l)+lip),pos(at(r),t,rise(r)+lip),steel?.15:.26,
            steel?1.24:1.98,steel?darkSteel:0xb9ab94,steel?steelMat:concrete,.15)
        }
        // Subtle recessed darker shadow reveal on concrete arch side faces
        if(!steel&&j%2===0){
          beam(main,pos(at(l),t+sign*.88,rise(l)),pos(at(r),t+sign*.88,rise(r)),ribHeight*.44,.08,0x9d907c,concrete,.06)
        }
        // Transverse K/X wind bracing between twin arch ribs
        if(steel||j%2===0){
          const nextU=Math.min(1,l+(steel?1:2)/n)
          beam(main,low,pos(at(nextU),-t,rise(nextU)),steel?.24:.44,steel?.22:.42,steel?darkSteel:0x9f927e,steel?steelMat:concrete)
        }
      }
      if(steel){
        // Inner arch rib stiffening lattice & vertical web stiffeners
        for(const sign of sides){
          const offset=sign*(web-.48)
          beam(main,pos(at(l),offset,rise(l)-.68),pos(at(r),offset,rise(r)+.68),.14,.13,darkSteel,steelMat)
          post(main,at(l),offset,rise(l)-.70,rise(l)+.72,.12,.14,0x4a3d37,steelMat)
          // Outer web stiffener ribs
          if(j%2===0)post(main,at(l),sign*(web+.46),rise(l)-.72,rise(l)+.72,.11,.16,oxideRust,steelMat)
        }
      }
      if(j%2===0){
        cross(main,at(l),web,rise(l),steel?.48:1.12,steel?.58:.78,steel?darkSteel:pierStone,steel?steelMat:concrete)
      }
    }
    // Spandrel columns connecting arch ribs up to deck girders
    for(let i=1;i<span/bay-.01;i++){
      const u=i*bay/span,s=at(u),h=rise(u)
      for(const sign of sides){
        const t=sign*web
        // Preserve exact Arch Bridge column width (.58) and cap (-1.12) audited by qa/bridgeTrip.mjs.
        post(main,s,t,h,-1.12,steel?.51:.97,steel?.58:1.04,steel?oxideRust:warmStone,steel?steelMat:concrete)
        // Column capital / top gusset collar
        post(main,s,t,-2.06,-1.21,steel?.78:1.42,steel?.86:1.36,steel?darkSteel:0x9b8e7b,steel?steelMat:concrete)
        // Base saddle / node gusset collar where column lands on the arch rib
        post(main,s,t,h-.15,h+.52,steel?.92:1.48,steel?.92:1.46,steel?darkSteel:0x9a8d7a,steel?steelMat:concrete)
        if(!steel&&h<-4.2){
          // Molded arched haunches under the deck beam on Preobrazhensky spandrels
          for(const dir of sides)beam(main,pos(s,t,-2.35),pos(s+dir*1.45,t,-1.18),.44,.82,pierStone,concrete)
        }
        if(steel&&h<-5){
          // Steel portal cross-bracing between paired spandrel columns
          beam(main,pos(s,t,h+.25),pos(s,-t,-1.68),.21,.22,darkSteel,steelMat)
          if(h<-10)cross(main,s,web,(h-1.68)*.5,.36,.38,darkSteel,steelMat)
        }
      }
      cross(main,s,web,-1.41,.68,.84,steel?darkSteel:0x8f8373,steel?steelMat:concrete)
    }
  }

  // 2. RIVER PIERS, POINTED GRANITE CUTWATERS & STALINIST EMPIRE TOWERS
  for(let k=0;k<=count;k++){
    const s=first+k*span,floor=fromLand(s,0)
    const toe=(steel?19.6:19.1)-c.top(s)
    // Main granite-clad pier shaft & stepped submerged caisson plinth
    const pierLen=steel?5.6:9.8,pierSpan=web*2+4.2
    post(main,s,0,floor,toe+.24,pierLen,pierSpan,graniteTone,granite)
    // Heavy molded granite cornice cap right below the arch springings
    post(main,s,0,toe-.52,toe+.42,pierLen+.75,pierSpan+.65,darkGranite,granite)
    post(main,s,0,toe+.42,toe+.62,pierLen+.35,pierSpan+.30,0xa99e8e,granite)
    if(floor<toe-1.15){
      // Stepped waterline footing
      post(main,s,0,floor,toe-1.14,pierLen+1.2,pierSpan+1.1,0x6e675d,granite)
      if(!steel){
        // Pointed upstream & downstream triangular granite icebreaker cutwaters (льодорізи)
        const prowDiag=pierLen*.72
        for(const sign of sides){
          const prowT=sign*(pierSpan*.5+.2)
          post(main,s,prowT,floor,toe-.65,prowDiag,prowDiag,graniteTone,granite,Math.PI/4)
          post(main,s,prowT,floor,toe-1.35,prowDiag+.65,prowDiag+.65,darkGranite,granite,Math.PI/4)
          // Sloped stone ice-deflector cap atop each cutwater prow
          post(main,s,prowT,toe-.68,toe-.28,prowDiag*.82,prowDiag*.82,0x9d9384,granite,Math.PI/4)
          post(main,s,prowT,toe-.30,toe+.05,prowDiag*.52,prowDiag*.52,0xaba090,granite,Math.PI/4)
        }
      }
    }
    for(const sign of sides){
      const t=sign*web
      post(main,s,t,toe,-.8,steel?.75:4.14,steel?.84:2.54,steel?oxideRust:pierStone,steel?steelMat:concrete)
      if(steel){
        // Heavy bolted steel arch thrust shoe bearings & hinge knuckles
        post(main,s,t,toe+.35,toe+.88,3.1,1.88,darkSteel,steelMat)
        post(main,s,t,toe+.88,toe+1.28,1.92,1.54,oxideRust,steelMat)
        post(main,s,t,toe+1.28,toe+1.52,1.25,1.62,galvTone,galvanized)
        continue
      }
      // Preobrazhensky Stalinist Empire portal piers & cantilevered pier towers.
      // Tower shafts are cantilevered beyond the railway so both tracks clear masonry.
      const tower=sign*6.96
      post(main,s,t,-2.68,6.44,4.22,1.09,0xb9aa92,concrete)
      // Granite base pedestal on the lower portal pier
      post(main,s,t,-.62,.55,4.96,1.62,darkGranite,granite)
      post(main,s,t,.55,.82,4.68,1.42,0x9b8f7e,granite)
      // Cantilevered shoulder box (exact width 4.55 & bottom 6.32 audited by qa/bridgeTrip.mjs)
      post(main,s,sign*5.73,6.32,7.50,4.65,4.55,0xc4b59c,concrete)
      for(const side of sides){
        const at=s+side*1.62
        // Haunched cantilever support brackets
        beam(main,pos(at,t,4.45),pos(at,tower,6.62),.72,.88,pierStone,concrete)
        // Twin upper tower piers (exact dy=4.05, width=1.79 audited by qa/bridgeTrip.mjs)
        post(main,at,tower,7.47,11.52,.98,1.79,0xcbbba0,concrete)
        // Vertical classical pilasters on lower portal faces
        post(main,s+side*1.97,t+sign*.53,-2.2,6.35,.40,.52,0xa2937d,concrete)
        // Classical pilasters on outer tower faces (narrower than 1.0 m so audit counts exact shafts)
        post(main,s+side*2.18,tower+sign*.86,7.45,11.42,.38,.36,0xb2a38a,concrete)
      }
      // Recessed blind arch niche & classical crown between the twin tower piers
      post(main,s,tower,7.55,10.72,2.28,.88,0x8c7f6d,concrete)
      post(main,s,tower,10.72,11.38,2.32,.95,0xbba98e,concrete)
      // Stepped dentiled classical cornices
      for(const h of [6.32,7.32,11.42]){
        post(main,s,tower,h,h+.28,5.08,2.46,darkGranite,granite)
        post(main,s,tower,h+.28,h+.52,4.78,2.24,0xd1c1a7,concrete)
      }
      // Stepped classical attic & stone finial cap atop each tower
      post(main,s,tower,11.94,12.34,4.28,2.04,0x6e655a,granite)
      post(main,s,tower,12.34,12.72,2.85,1.48,0xb8a990,concrete)
      for(const side of sides){
        post(main,s+side*1.75,tower,12.34,12.92,.54,.54,0xc9b99e,concrete)
        post(main,s+side*1.75,tower,12.92,13.18,.34,.34,0x857b6d,granite)
      }
    }
  }

  // 3. BANK APPROACH PIERS, LOWER COLONNADE & COFFERED UPPER DECK CEILING
  for(let i=Math.ceil(-first/bay);first+i*bay<length;i++){
    const s=first+i*bay,outside=s<first-.2||s>end+.2
    const portal=Math.abs((s-first)/span-Math.round((s-first)/span))<.01
    for(const sign of sides){
      const t=sign*web
      if(outside){
        const floor=fromLand(s,t)
        post(main,s,t,floor,-1,steel?.70:1.62,steel?.79:1.38,steel?oxideRust:pierStone,steel?steelMat:concrete)
        if(steel){
          // Stepped granite pedestal under each steel approach column, clamped
          // strictly below the deck girder so shallow banks never poke through asphalt.
          const pedTop=Math.min(-1.85,floor+2.1)
          post(main,s,t,floor,pedTop,2.42,2.26,graniteTone,granite)
          if(pedTop<-2.2)post(main,s,t,pedTop,pedTop+.35,2.62,2.46,darkGranite,granite)
        }else{
          // Stepped granite plinth on Preobrazhensky approach piers
          post(main,s,t,floor,Math.min(-1.85,floor+2.4),2.45,2.15,graniteTone,granite)
        }
      }
      if(steel||portal)continue
      // Regular lower-deck colonnade pier (exact collision footprint .78 x .68)
      post(main,s,t,-.65,6.56,.78,.68,0xc4b7a3,concrete)
      // Chamfered granite pedestal base
      post(main,s,t,.08,.62,1.04,.82,darkGranite,granite)
      post(main,s,t,.62,.76,.92,.76,0x9d9180,granite)
      // Molded column capital collar
      post(main,s,t,4.52,4.78,1.08,.92,0xb3a58e,concrete)
      post(main,s,t,4.78,4.92,1.22,1.04,darkGranite,granite)
      // Longitudinal & transverse chamfered knee haunches (вути)
      for(const side of sides)beam(main,pos(s,t,4.82),pos(s+1.42*side,t,6.33),.50,.64,warmStone,concrete)
      beam(main,pos(s,t,4.85),pos(s,t*.56,6.32),.56,.58,warmStone,concrete)
    }
    if(!steel){
      // Heavy transverse coffer cross-beam overhead
      cross(main,s,web,6.24,.62,.88,0x9f9482,concrete)
      // Secondary mid-bay ceiling rib for authentic coffered gallery soffit
      if(s+bay*.5<length-2)cross(main,s+bay*.5,web,6.32,.40,.46,0x988d7c,concrete)
    }
  }

  // 4. ROAD DECK, SIDEWALKS, CRASH BARRIERS, RAILINGS & EXPANSION JOINTS
  const jointStations=[0,first,end,length]
  for(const js of jointStations){
    if(js<0||js>length)continue
    // Metallic expansion joint comb strip & dark rubber seal across the carriageway
    cross(main,js,curb,.010,.014,.28,galvTone,galvanized)
    cross(main,js,curb,.012,.012,.07,0x2b2b2c,steelMat)
  }

  for(const e of c.segments){
    const n=Math.ceil(e.len/4)
    for(let j=0;j<n;j++){
      const s=e.start+j*e.len/n,b=e.start+(j+1)*e.len/n,d=b-s
      const detail=stripAt(s)
      // Concrete deck slab & fascia
      line(main,s,b,0,-.50,.88,2*half,steel?0x7e7a72:0x9c9282,concrete)
      // Crisp bridge asphalt roadway
      line(main,s,b,0,-.054,.11,curb*2,steel?0xb8b8b4:0xb4b4b0,asphalt)
      // Road markings (weathered paint, separate from iron)
      if(steel){
        line(main,s,b,.078,.010,.012,.096,0xd8d3c3,paint)
        line(main,s,b,-.078,.010,.012,.096,0xd8d3c3,paint)
      }else{
        line(main,s,b,0,.010,.012,.125,0xd8d3c3,paint)
      }
      if(j===0||j%8===0){
        // Transverse asphalt deck construction seam & subtle cast-iron drainage grates at curb
        cross(detail,s,curb,.006,.009,.055,0x3f3d3a,steelMat)
        for(const sign of sides){
          post(detail,s,sign*(curb-.32),-.01,.014,.55,.34,0x323436,steelMat)
        }
      }
      if(!steel){
        // Upper railway concrete deck box & longitudinal soffit girders
        line(main,s,b,0,6.97,1.16,11.96,0xb5a995,concrete)
        for(const offset of [-2.2,2.2])line(main,s,b,offset,6.28,.40,.42,0x918673,concrete)
      }
      for(const sign of sides){
        const t=edge*sign
        // Clean broom-finished poured concrete sidewalk (no mud cracks!)
        line(main,s,b,sign*(half+curb)/2,.033,.223,half-curb,0xc2bcb0,sidewalk)
        // Main longitudinal girder under outer web
        line(main,s,b,sign*web,-1.18,1.16,steel?.68:1.32,steel?archRed:0x978c7c,steel?steelMat:concrete)
        // Outer fascia edge beam & drip cornice
        line(main,s,b,t,-.38,.20,.36,steel?oxideRust:0x867b6d,steel?steelMat:concrete)
        line(main,s,b,t,.14,.14,.28,steel?0x7b7871:0x9a9080,concrete)
        // Outer pedestrian parapet railing (molded top handrail, upper frieze rail, bottom rail)
        line(main,s,b,t,1.24,.10,.11,0x525a5f,steelMat)
        line(main,s,b,t,1.06,.042,.055,0x60696e,steelMat)
        line(main,s,b,t,.34,.065,.075,0x626b70,steelMat)
        // Main parapet post every 4 m with stepped base & cap finial
        post(main,s,t,.14,1.26,.095,.095,0x596166,steelMat)
        post(detail,s,t,.145,.29,.19,.18,0x495054,steelMat)
        post(detail,s,t,1.26,1.35,.13,.13,0x666f74,steelMat)
        // Dense vertical balusters + decorative mid-panel medallions on Preobrazhensky
        for(let k=1;k<15;k++)post(detail,s+k*d/15,t,.34,1.22,.032,.032,0x60696e,steelMat)
        if(!steel){
          // Stalinist Empire cast-iron framed diamond accent centered in each 4 m railing bay
          post(detail,s+d*.5,t,.66,.92,.22,.048,0x737c80,steelMat)
          post(detail,s+d*.5,t,.72,.86,.34,.055,0x586166,steelMat)
        }
        // Edge lane stripe
        line(main,s,b,sign*(curb-.21),.011,.012,.106,0xd0ccc0,paint)
        if(steel){
          // Arch Bridge: black-and-white curb blocks, dashed lane lines, galvanized W-beam crash barrier,
          // vertical plate-girder web stiffeners & cantilevered deck brackets.
          for(let k=0;k<4;k++){
            line(detail,s+d*k/4,s+d*(k+1)/4,sign*(curb+.133),.109,.18,.311,k%2?0xdedad0:0x3e403d,concrete)
          }
          line(main,s,s+d*.53,sign*curb*.5,.012,.012,.108,0xd4d0c2,paint)
          // Galvanized highway W-beam guardrail separating cars from the wide sidewalk
          const guardT=sign*(curb+.34)
          line(detail,s,b,guardT,.66,.26,.065,galvTone,galvanized)
          line(detail,s,b,guardT,.66,.09,.095,0x8f969c,galvanized)
          post(detail,s,guardT,.14,.76,.09,.08,0x73797e,galvanized)
          if(d>2.4)post(detail,s+d*.5,guardT,.14,.76,.09,.08,0x73797e,galvanized)
          // Cantilevered steel deck bracket & stiffening girder web rib
          beam(main,pos(s,sign*web,-1.56),pos(s,t,-.58),.24,.19,darkSteel,steelMat)
          post(detail,s,sign*(web+.38),-1.74,-.62,.09,.14,darkSteel,steelMat)
        }else{
          // Preobrazhensky: granite curb, upper deck rail fascia & catwalk handrail
          line(main,s,b,sign*(curb+.12),.085,.17,.24,0x958c7e,granite)
          line(main,s,b,sign*4.19,6.33,.68,1.14,0x7f7568,concrete)
          line(main,s,b,sign*5.86,7.56,.34,.30,0x9c8f7a,concrete)
          line(main,s,b,sign*5.84,8.58,.075,.076,0x3c4041,steelMat)
          line(main,s,b,sign*5.84,8.06,.045,.046,0x494d4e,steelMat)
          post(main,s,sign*5.84,7.38,8.58,.078,.080,0x4a4d4c,steelMat)
        }
      }
    }
  }

  // 5. BANK ABUTMENTS, FLARED GRANITE WING WALLS & PORTAL END-POSTS (FIXING APPROACHES)
  for(const [endS,dir] of [[0,-1],[length,1]] as const){
    const floor=fromLand(endS,0)
    // Solid granite abutment headwall kept strictly below road surface (h <= -0.18)
    // so masonry anchors the deck into the bank without poking through asphalt.
    post(main,endS+dir*1.4,0,floor,-.22,3.4,2*half+.9,graniteTone,granite)
    post(main,endS+dir*1.4,0,-.58,-.18,3.9,2*half+1.25,darkGranite,granite)
    for(const sign of sides){
      // Portal termination pillar where the bridge parapet meets the bank
      const endT=sign*edge
      post(main,endS,endT,.10,steel?1.32:1.58,.52,.52,steel?0x9b978d:0xb9ab94,steel?concrete:granite)
      post(main,endS,endT,steel?1.32:1.58,steel?1.44:1.74,.62,.62,darkGranite,granite)
      if(steel){
        // Flared W-beam crash-barrier end terminal curving slightly away from traffic
        beam(main,pos(endS,sign*(curb+.34),.64),pos(endS+dir*4.2,sign*(curb+.95),.42),.24,.08,galvTone,galvanized)
        post(main,endS+dir*4.2,sign*(curb+.95),.0,.58,.12,.12,0x73797e,galvanized)
      }
      // Splayed granite retaining wing wall stepping down smoothly outside the sidewalk
      const wStart=pos(endS+dir*.6,sign*(half+.25),.15)
      const wEnd=pos(endS+dir*9.5,sign*(half+4.1),-1.2)
      const wallDepth=Math.max(3.6,Math.min(7.5,-fromLand(endS+dir*4,sign*(half+2))))
      beam(main,[wStart[0],wStart[1]-wallDepth*.5,wStart[2]],[wEnd[0],wEnd[1]-wallDepth*.5,wEnd[2]],
        wallDepth,.62,graniteTone,granite,.15)
      beam(main,[wStart[0],wStart[1]+.12,wStart[2]],[wEnd[0],wEnd[1]+.12,wEnd[2]],
        .20,.78,darkGranite,granite,.15)
    }
  }

  // 6. LIGHTING MASTS, TUNNEL LUMINAIRES & RAILWAY CATENARY GANTRIES
  for(let s=6;s<length;s+=steel?16:46){
    if(steel)for(const sign of sides){
      const t=sign*(curb+.68)
      // Chamfered concrete lamp plinth & bolted flange collar
      post(main,s,t,.12,1.16,.34,.34,0x7d7b74,concrete)
      post(main,s,t,1.16,1.28,.40,.40,darkSteel,steelMat)
      // Galvanized tapered lamp mast
      post(main,s,t,1.28,7.14,.138,.138,0xd0d4d6,galvanized)
      // Angled cantilever arm + diagonal tension strut
      beam(main,pos(s,t,7.06),pos(s,t-sign*2.68,9.02),.112,.110,0xd8dce0,galvanized)
      beam(main,pos(s,t,6.18),pos(s,t-sign*1.25,7.96),.058,.058,0xc4c8cc,galvanized)
      // Cobra-head luminaire housing & warm glowing lens
      post(main,s,t-sign*2.68,8.86,9.16,.31,.82,0x6e7377,steelMat)
      post(main,s,t-sign*2.68,8.79,8.87,.26,.69,0xf1e8cf,paint)
      lens(main,...pos(s,t-sign*2.68,8.76))
    }else{
      // Steel catenary gantry mast & twin cross-arms over the railway deck
      post(main,s,0,7.45,14.72,.20,.24,0x4a4d4c,steelMat)
      post(main,s,0,7.45,8.35,.36,.38,darkSteel,steelMat)
      for(const sign of sides){
        beam(main,pos(s,0,13.72),pos(s,sign*4.55,13.20),.092,.090,0x454849,steelMat)
        beam(main,pos(s,0,12.32),pos(s,sign*3.22,13.38),.066,.062,0x525556,steelMat)
        // Ceramic insulator stack & contact/messenger wires
        post(main,s,sign*3.16,13.14,13.48,.11,.11,0xd8d4ca,paint)
        line(main,s,Math.min(length,s+46),sign*3.16,13.12,.042,.038,0x343638,steelMat)
        line(main,s,Math.min(length,s+46),sign*3.16,14.15,.030,.028,0x3d4042,steelMat)
        // Lower-deck tunnel luminaire kept below girder soffit (5.99 m) for depth test
        const fixture=Math.abs(s-first-Math.round((s-first)/bay)*bay)<2.75?s+3.6:s
        if(fixture>=length)continue
        post(main,fixture,sign*4.19,5.82,6.01,1.12,.50,darkSteel,steelMat)
        post(main,fixture,sign*4.19,5.76,5.83,.98,.40,0xf2e6c6,paint)
        lens(main,...pos(fixture,sign*4.19,5.73),2.12)
      }
    }
  }

  // 7. UPPER RAILWAY TRACKS & FIXED MONUMENTAL APPROACH VIADUCT PORTALS
  // Smoothly grade the overhanging rail approach tails from the upper bridge
  // deck onto their bank abutments (no abrupt 45-degree ski-ramp drop!). The
  // approach concrete rail deck slopes cleanly underneath the ballast bed so
  // the tracks ride flush on top all the way onto the natural rail embankment.
  if(!steel){
    for(const [endS,dir] of [[0,-1],[length,1]] as const){
      const spanLen=16
      const farS=endS+dir*spanLen
      const trackFarY=c.tracks.length?c.tracks.reduce((acc,tr)=>{
        const pt=dir<0?(c.locate(...tr.p[0]).s<c.locate(...tr.p.at(-1)!).s?tr.p[0]:tr.p.at(-1)!):
          (c.locate(...tr.p[0]).s>c.locate(...tr.p.at(-1)!).s?tr.p[0]:tr.p.at(-1)!)
        const tail=Math.max(spanLen,Math.abs(c.locate(...pt).s-endS))
        const u=Math.min(1,spanLen/tail),sm=u*u*(3-2*u)
        const baseDeck=c.top(endS)+7.54
        return acc+baseDeck+(w.height(...pt)-baseDeck)*sm
      },0)/c.tracks.length:c.top(farS)+7.54
      const farDeckH=trackFarY-c.top(farS)-.58
      // Concrete upper rail deck & fascia sloping neatly beneath the ballast bed
      beam(main,pos(endS,0,6.97),pos(farS,0,farDeckH),1.14,11.96,0xb5a995,concrete,.12)
      for(const offset of [-2.2,2.2])beam(main,pos(endS,offset,6.28),pos(farS,offset,farDeckH-.66),.40,.42,0x918673,concrete,.08)
      for(const sign of sides){
        beam(main,pos(endS,sign*4.19,6.33),pos(farS,sign*4.19,farDeckH-.62),.68,1.14,0x7f7568,concrete,.08)
        beam(main,pos(endS,sign*5.86,7.56),pos(farS,sign*5.86,farDeckH+.58),.34,.30,0x9c8f7a,concrete,.08)
        beam(main,pos(endS,sign*5.84,8.58),pos(farS,sign*5.84,farDeckH+1.60),.075,.076,0x3c4041,steelMat,.04)
        beam(main,pos(endS,sign*5.84,8.06),pos(farS,sign*5.84,farDeckH+1.08),.045,.046,0x494d4e,steelMat,.04)
        for(let step=4;step<=spanLen;step+=4){
          const hPost=6.97+(farDeckH-6.97)*(step/spanLen)
          post(main,endS+dir*step,sign*5.84,hPost+.41,hPost+1.60,.08,.08,0x4a4d4c,steelMat)
        }
        // Portal piers right at the bridge mouth on the column line (leaves sidewalk at ±5.11 m clear)
        const floor=fromLand(endS,sign*web)
        post(main,endS,sign*web,floor,6.46,1.85,1.08,graniteTone,granite)
        post(main,endS,sign*web,5.85,6.46,2.15,1.32,darkGranite,granite)
      }
      // Molded stone lintel framing the portal entrance overhead
      cross(main,endS+dir*.4,5.95,6.28,.76,1.35,darkGranite,granite)
      // Solid granite railway embankment abutment past the diverging road fork
      const abutS=endS+dir*(spanLen+3.2)
      const abutFloor=fromLand(abutS,0)
      const capH=farDeckH-.52
      post(main,abutS,0,abutFloor,capH,6.8,8.6,graniteTone,granite)
      post(main,abutS,0,capH-.52,capH+.04,7.3,9.2,darkGranite,granite)
      for(const sign of sides){
        post(main,farS,sign*3.98,abutFloor,farDeckH-.5,2.1,1.4,darkGranite,granite)
      }
    }
  }

  for(const track of c.tracks){
    const pts=track.p
    const cum=[0]
    for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))
    const total=cum.at(-1)!
    const sStart=c.locate(...pts[0]).s,sEnd=c.locate(...pts.at(-1)!).s
    // Span distance along each overhanging rail tail outside the road bridge ends
    const tail0=Math.max(1,sStart<0?-sStart:sStart>length?sStart-length:0)
    const tail1=Math.max(1,sEnd<0?-sEnd:sEnd>length?sEnd-length:0)
    // Match the exact terrain height where street.ts starts drawing the land
    // railway tracks so the rails weld flush with zero floating step.
    const land0=w.height(...pts[0]),land1=w.height(...pts.at(-1)!)
    const smooth=(u:number)=>{const k=Math.max(0,Math.min(1,u));return k*k*(3-2*k)}

    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[x1,z1]=pts[i],len=Math.hypot(x1-x,z1-z)
      if(len<.01)continue
      const at=(f:number,d:number,h:number):XYZ=>{
        const a=x+(x1-x)*f,b=z+(z1-z)*f
        const s=c.locate(a,b).s
        const dist0=cum[i-1]+len*f,dist1=total-dist0
        const deckY=c.top(Math.max(0,Math.min(length,s)))+7.54
        let y=deckY
        // Ease smoothly across the overhanging rail tail outside the bridge mouth
        // from deckY down to the exact terrain elevation of the land rail track.
        if(dist0<tail0&&tail0>1.5){
          const blend=smooth(1-dist0/tail0)
          y=deckY+(land0-deckY)*blend
        }else if(dist1<tail1&&tail1>1.5){
          const blend=smooth(1-dist1/tail1)
          y=deckY+(land1-deckY)*blend
        }
        return [a-d*(z1-z)/len,y+h,b+d*(x1-x)/len]
      }
      const pieces=Math.ceil(len/8)
      for(let j=0;j<pieces;j++){
        const a=j/pieces,b=(j+1)/pieces
        // Crushed-granite ballast bed (textured!)
        beam(main,at(a,0,-.17),at(b,0,-.17),.40,3.82,0x857c70,ballast)
        // Metallic twin steel rails
        for(const t of [-.762,.762]){
          beam(main,at(a,t,.088),at(b,t,.088),.145,.085,0x7c8084,galvanized)
        }
        // Concrete/timber sleepers inside near-detail strip batches
        const midPt=at((a+b)*.5,0,0)
        const midS=c.locate(midPt[0],midPt[2]).s
        const detail=stripAt(midS)
        const ties=Math.max(2,Math.round((b-a)*len/1.05))
        for(let m=0;m<ties;m++){
          const f=a+(b-a)*(m+.5)/ties
          beam(detail,at(f,-1.28,.012),at(f,1.28,.012),.08,.22,0x574d44,concrete)
        }
      }
    }
  }

  const outer=main.finish(true),fine=strips.map((batch,i)=>{
    const group=batch.finish(true)
    group.name='parapet-'+c.road.id+'-'+i
    group.updateMatrixWorld(true)
    group.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
    return group
  })
  outer.name='span-'+c.road.id
  outer.updateMatrixWorld(true)
  outer.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
  return {outer,fine}
}

export function riverSpans(w:World,scene:T.Scene){
  const models=[...new Set(w.riverBridges.values())].map(run=>({run,group:undefined as ReturnType<typeof build>|undefined}))
  const showModern=modernBridges(w,scene)
  // A span can cross six pages. Load it once on approach and share it
  // between all visible pages so the far end never vanishes mid-crossing.
  return (x:number,z:number,quality:number)=>{
    for(const model of models){
      const {run}=model
      const {s,t}=run.locate(x,z),d=Math.hypot(t,Math.max(0,-s,s-run.length))
      if(!model.group&&d<1050){
        model.group=build(run,w);scene.add(model.group.outer,...model.group.fine)
      }
      if(!model.group)continue
      model.group.outer.visible=d<1050
      model.group.fine.forEach((group,i)=>{
        const gap=Math.max(i*88-s,s-(i+1)*88,0)
        group.visible=Math.hypot(t,gap)<[70,118,178][quality]
      })
    }
    showModern(x,z,quality)
  }
}
