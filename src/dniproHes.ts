import * as T from 'three'
import type {XYZ} from './bridgePlan.ts'
import {damMastInset,damRailInset,damWalkRise,eastPowerhouseId,forebayPavement,forebayWay,spillwaySections,spillwayWay,type DamCrossing} from './dniproHesPlan.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import type {Point} from './types.ts'
import type {World} from './geography.ts'
import {lens} from './lampGlow.ts'
import {Batch} from './street.ts'

const concrete=0xada69b,wetConcrete=0x7b766d,rail=0x4f5e61
const asphalt=0x555553,pavement=0x99968c
const masonry=new T.MeshStandardMaterial({roughness:.92,vertexColors:true,side:T.DoubleSide})
type Strip=[station:number,offset:number,height:number]
class Shell {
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
  // Cross-sections share their endpoints. Separate boxes would reveal
  // daylight at the outside of every bend in the crest.
  strip(run:DamCrossing,a:Strip,b:Strip,c:Strip,d:Strip,tint:number){
    this.quad(run.pos(...a),run.pos(...b),run.pos(...d),run.pos(...c),tint)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,masonry)
    mesh.receiveShadow=true
    return mesh
  }
}

const detailLength=88
function deck(run:DamCrossing,shell:Shell,fixtures:Batch,details:Batch[]){
  const {curb,half}=run.profile
  for(const e of run.segments){
    const divisions=Math.ceil(e.len/9)
    for(let i=0;i<divisions;i++){
      const s=e.start+i*e.len/divisions,u=e.start+(i+1)*e.len/divisions
      const detail=details[Math.floor(s/detailLength)]
      const face=(a:number,h:number,b:number,k:number,color:number)=>
        shell.strip(run,[s,a,h],[u,a,h],[s,b,k],[u,b,k],color)
      face(-curb,0,curb,0,i%7===3?0x515150:asphalt)
      const paint=(a:number,b:number)=>face(a,.008,b,.008,0xc6c3ab)
      paint(-.062,.062)
      for(const side of [-1,1])paint(side*(curb-.22),side*(curb-.31))
      for(const side of [-1,1]){
        const a=side*curb,b=side*half,edge=b-side*damRailInset
        face(a,0,a,damWalkRise,0x9d9d93)
        face(a,damWalkRise,b,damWalkRise,i%5===0?0xa19d94:pavement)
        face(b,damWalkRise,b,-.21,concrete)
        face(b,-.21,b-side*.38,-1.14,0x969083)
        face(b-side*.38,-1.14,0,-1.14,wetConcrete)
        const picket=(station:number)=>{
          const [x,y,z]=run.pos(station,edge,.66)
          detail.block(x,y,z,.055,1.02,.055,rail)
        }
        for(let n=0;n<8;n++)picket(s+(u-s)*n/8)
        for(const h of [.32,.68,1.18]){
          const [x,y,z]=run.pos(s,edge,h),[q,v,w]=run.pos(u,edge,h)
          fixtures.rod(x,y,z,q,v,w,.075,rail,.075)
        }
      }
    }
  }
  for(const s of run.masts()){
    const t=-(half-damMastInset)
    const [x,y,z]=run.pos(s,t,damWalkRise)
    const [a,b,c]=run.bulb(s)
    fixtures.block(x,y+.42,z,.24,.84,.24,0xa5a296)
    fixtures.block(x,y+3.35,z,.145,6.7,.145,0x6e736f)
    fixtures.rod(x,y+6.16,z,a,b+.11,c,.094,0x7d807b,.094)
    fixtures.block(a,b+.11,c,.25,.16,.58,0x737875)
    lens(fixtures,a,b,c)
  }
}

function forebayJoint(shell:Shell,fixtures:Batch,spillway:DamCrossing,forebay:DamCrossing){
  const s=spillway.length
  // Join the outside slab face and railing as well as the exposed pavement.
  for(const side of [-1,1]){
    const a=side*spillway.profile.curb,b=side*forebay.profile.curb
    const outA=side*spillway.profile.half,outB=side*forebay.profile.half
    shell.triangle(spillway.pos(s,0),spillway.pos(s,a),forebay.pos(0,b),asphalt)
    shell.quad(...forebayPavement(spillway,forebay,side),pavement)
    shell.quad(spillway.pos(s,outA,damWalkRise),forebay.pos(0,outB,damWalkRise),
      forebay.pos(0,outB-side*.38,-1.14),spillway.pos(s,outA-side*.38,-1.14),concrete)
    for(const h of [.32,.68,1.18])fixtures.rod(
      ...spillway.pos(s,outA-side*damRailInset,h),...forebay.pos(0,outB-side*damRailInset,h),.075,rail)
  }
}

function approachSpans(run:DamCrossing,shell:Shell,fixtures:Batch,w:World){
  const {half}=run.profile
  // The period aerial shows a thinner girder deck outside the spillway.
  // Space the supports by span length and sink the feet through water.
  const forebay=run.road.id===forebayWay
  const spans=forebay?5:9
  for(const e of run.segments)for(const side of [-1,1]){
    const t=side*(half-1.34),edge=t-side*.36
    shell.strip(run,[e.start,t,-1.14],[e.end,t,-1.14],[e.start,t,-2.28],[e.end,t,-2.28],0x7d7b74)
    shell.strip(run,[e.start,t,-2.28],[e.end,t,-2.28],[e.start,edge,-2.28],[e.end,edge,-2.28],wetConcrete)
    shell.strip(run,[e.start,edge,-2.28],[e.end,edge,-2.28],[e.start,edge,-1.14],[e.end,edge,-1.14],0x88837a)
  }
  for(let i=0;i<=spans;i++){
    const s=2+(run.length-4)*i/spans
    const [x,y,z]=run.pos(s,0,-2.28)
    const a=run.pos(s-1,0),b=run.pos(s+1,0)
    const yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    const abutment=i===0||i===spans
    fixtures.block(x,y+.16,z,abutment?3.9:2.8,.85,half*1.86,concrete,yaw)
    for(const t of abutment?[0]:[-half*.49,half*.49]){
      const [u,,v]=run.pos(s,t)
      const floor=Math.min(y-1,w.height(u,v)-(forebay?3:1))
      fixtures.block(u,(y+floor)/2,v,abutment?3.5:1.85,y-floor,abutment?half*1.77:2.3,0x928a7e,yaw)
    }
  }
}

function spillway(run:DamCrossing,shell:Shell,fixtures:Batch,w:World){
  const sections=spillwaySections(run)
  const tailwater=w.city.river?.levels[0]??14.5
  const headwater=w.city.river?.levels[1]??48.5
  const crestHeight=42.25
  const profile=(section:typeof sections[number])=>{
    const {s,toe,head}=section,deck=run.top(s)
    return [[s,toe,tailwater-deck-1],[s,toe*.77,24-deck],[s,-7,38-deck],
      [s,1,crestHeight-deck],[s,head*.58,crestHeight-deck],[s,head,tailwater-deck-1]] satisfies Strip[]
  }
  for(let i=1;i<sections.length;i++){
    const left=sections[i-1],right=sections[i]
    const a=profile(left),b=profile(right)
    for(let j=1;j<a.length;j++){
      const color=j===1||j===5?wetConcrete:i%3===0?0xa0988a:0xa79f91
      shell.strip(run,a[j-1],b[j-1],a[j],b[j],color)
    }
    // OSM ends the upper pool at the outside of the dam body; the
    // DEM fills the strip between that edge and the road. Face it with
    // concrete at the local surface so it reads as the service apron.
    const apron=({s,head}:typeof left,k:number):Strip=>{
      const t=run.profile.half-.4+(head-run.profile.half+.4)*k/5
      const [x,y,z]=run.pos(s,t)
      return [s,t,Math.max(headwater+.06,w.height(x,z)+.1)-y]
    }
    for(let k=0;k<5;k++)shell.strip(run,apron(left,k),apron(right,k),
      apron(left,k+1),apron(right,k+1),k===4?0x817b70:i%5===0?0x8f887a:0x958e81)
    const s=(left.s+right.s)/2
    const gateTop=Math.min(crestHeight+8,run.top(s)-1.16)
    const [x,y,z]=run.pos(s,2,(crestHeight+gateTop)/2-run.top(s))
    const yaw=-Math.atan2(run.pos(s+1,0)[2]-run.pos(s-1,0)[2],run.pos(s+1,0)[0]-run.pos(s-1,0)[0])
    fixtures.block(x,y,z,13,gateTop-crestHeight,.36,0x5a6563,yaw)
    for(const h of [-1.6,0,1.6])fixtures.block(x,y+h,z,13.05,.16,.58,0x6b7370,yaw)
  }
  for(const {s,toe,head} of sections){
    const top=run.top(s)
    // Keep the rib proud of the same profile used by the spillway face.
    // Matching the breakpoints avoids disappearing halfway down the slope.
    const lip:[number,number][]=[[toe-.45,tailwater-1],[toe*.77-.65,24],[-7.65,38],
      [-2.8,crestHeight],[-4.1,top-1.14]]
    for(let i=1;i<lip.length;i++){
      const [a,h]=lip[i-1],[b,k]=lip[i]
      shell.strip(run,[s-1.62,a,h-top],[s+1.62,a,h-top],
        [s-1.62,b,k-top],[s+1.62,b,k-top],i===1?wetConcrete:concrete)
      for(const station of [s-1.62,s+1.62])shell.strip(run,[station,a,h-top],[station,b,k-top],
        [station,a+4.2,h-top],[station,b+4.2,k-top],0x8e877d)
    }
    const [x,y,z]=run.pos(s,Math.min(head-1,run.profile.half+.84))
    const a=run.pos(s-1,0),b=run.pos(s+1,0),yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    const bottom=headwater-.5,cap=y-1.14
    fixtures.block(x,(bottom+cap)/2,z,3.24,cap-bottom,2.25,concrete,yaw)
  }
  for(const s of [sections[0].s-4,sections.at(-1)!.s+4]){
    const [x,y,z]=run.pos(s,0)
    const a=run.pos(s-1,0),b=run.pos(s+1,0),yaw=-Math.atan2(b[2]-a[2],b[0]-a[0])
    fixtures.block(x,(tailwater+y)/2-1,z,10,y-tailwater,18,concrete,yaw)
  }
}

function serviceBridge(run:DamCrossing){
  const group=new T.Group(),shell=new Shell(),steel=new Batch()
  group.name='DniproHES service bridge'
  const pearl=0xbfc0b6,flange=0x9a9e97,oxide=0x83796c
  const inside=run.profile.half+.48,outside=inside+5.8
  const deck=5.65,soffit=4.04
  const tracks=[inside+1.02,outside-1.02]
  const supports=spillwaySections(run).map(p=>p.s)
  const [first,last]=[supports[0],supports.at(-1)!]
  const stations=[...supports,...run.segments.map(e=>e.end).filter(s=>s>first&&s<last)].sort((a,b)=>a-b)
  const line=(s:number,a:number,h:number,u:number,b:number,k:number,d:number,c=pearl)=>
    steel.rod(...run.pos(s,a,h),...run.pos(u,b,k),d,c)
  const plate=(s:number,u:number,a:number,h:number,b:number,k:number,c:number)=>
    shell.strip(run,[s,a,h],[u,a,h],[s,b,k],[u,b,k],c)
  // Break the girders at the carriageway vertices and spillway bays so
  // both edges follow the curve while the crane rails share every joint.
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i]
    plate(a,b,inside,deck,outside,deck,0x99978a)
    plate(a,b,inside,soffit,outside,soffit,0x787870)
    for(const t of [inside,outside]){
      plate(a,b,t,soffit,t,deck,pearl)
      for(const h of [soffit+.08,deck-.07])line(a,t,h,b,t,h,.158,flange)
      for(const h of [deck+.14,deck+1.08])line(a,t,h,b,t,h,.072,pearl)
    }
    for(const t of tracks)line(a,t,deck+.12,b,t,deck+.12,.105,0x666963)
  }
  for(let s=first;s<=last;s+=1.48)for(const side of [-1,1]){
    const t=side<0?inside:outside
    line(s,t+side*.053,soffit+.1,s,t+side*.053,deck-.08,.085,flange)
    line(s,t,deck+.09,s,t,deck+1.08,.058,pearl)
    for(const u of [s+.36,s+.74,s+1.12])if(u<last)line(u,t,deck+.14,u,t,deck+1.08,.034,pearl)
  }
  for(const s of [first,last]){
    shell.quad(run.pos(s,inside,soffit),run.pos(s,outside,soffit),
      run.pos(s,outside,deck),run.pos(s,inside,deck),flange)
    for(const h of [deck+.14,deck+1.08])line(s,inside,h,s,outside,h,.072)
  }
  for(const s of supports){
    for(const t of [inside+1.1,outside-1.1]){
      const a=run.pos(s-1.36,t),b=run.pos(s+1.36,t)
      const angle=-Math.atan2(b[2]-a[2],b[0]-a[0])
      const [x,y,z]=run.pos(s,t)
      steel.block(x,y+1.22,z,2.9,5.62,2.06,0x9a958a,angle)
      steel.block(x,y+soffit-.12,z,3.04,.4,2.29,0x87857a,angle)
      steel.block(x,y+soffit+.13,z,1.15,.22,1.48,oxide,angle)
    }
  }
  for(const s of [233,754])crane(run,steel,s,tracks,deck+.16)
  group.add(shell.finish(),steel.finish(false))
  return group
}

function crane(run:DamCrossing,steel:Batch,s:number,tracks:number[],base:number){
  const [inner,outer]=tracks,c=(inner+outer)/2
  const ivory=0xc4c4b2,shadow=0x858980,cabin=0xa5aa9f
  const p=run.pos(s-1,0),q=run.pos(s+1,0),yaw=-Math.atan2(q[2]-p[2],q[0]-p[0])
  const at=(u:number,t:number,h:number)=>run.pos(s+u,t,base+h)
  const beam=(a:XYZ,b:XYZ,width=.2,color=ivory)=>steel.rod(...a,...b,width,color)
  const box=(u:number,t:number,h:number,x:number,y:number,z:number,color:number)=>
    steel.block(...at(u,t,h),x,y,z,color,yaw)
  const ends=[-3.55,3.55]
  for(const t of tracks){
    for(const u of ends){
      beam(at(u,t,.46),at(u,t,15.4),.32)
      box(u,t,.23,1.48,.46,.76,shadow)
    }
    for(const [lo,hi] of [[.54,4.8],[4.8,9.1],[9.1,12.65],[12.65,15.4]]){
      beam(at(ends[0],t,lo),at(ends[1],t,hi),.18)
      beam(at(ends[1],t,lo),at(ends[0],t,hi),.18)
      beam(at(ends[0],t,hi),at(ends[1],t,hi),.25)
    }
  }
  for(const u of ends)for(const [lo,hi] of [[.65,4.8],[4.8,9.1],[12.65,15.4]]){
    beam(at(u,inner,lo),at(u,outer,hi),.19)
    beam(at(u,outer,lo),at(u,inner,hi),.19)
    beam(at(u,inner,hi),at(u,outer,hi),.26)
  }
  box(0,c,9.14,7.54,1.14,4.16,ivory)
  box(.9,c,13.04,5.05,.44,3.92,ivory)
  box(1.12,c,14.02,3.6,1.66,2.43,cabin)
  box(1.12,c,14.92,3.83,.2,2.55,shadow)
  for(const t of [c-1.225,c+1.225])for(const u of [1.56,2.23])
    box(u,t,14.23,.5,.65,.07,0x475354)
  for(const h of [5.2,9.82]){
    const t=inner-.4
    box(0,t,h-.09,7.45,.18,.65,shadow)
    beam(at(-3.65,t-.29,h+.89),at(3.65,t-.29,h+.89),.062)
    for(const u of [-3.5,-1.75,0,1.75,3.5])beam(at(u,t-.29,h),at(u,t-.29,h+.9),.055)
  }
  const ladder=inner-.29
  for(const u of [2.51,2.96])beam(at(u,ladder,.35),at(u,ladder,13.82),.054)
  for(let h=.65;h<13.8;h+=.34)beam(at(2.51,ladder,h),at(2.96,ladder,h),.041)
  // The lattice jib and suspended line use the service-side clearance.
  // Keep the hooked load above the upper tier and outside the road.
  for(const t of [inner+.19,inner+.91]){
    for(let i=0;i<7;i++){
      const u=1.9-i*1.17,h=5.3+i*1.69
      beam(at(u,t,h),at(u-1.17,t,h+1.69),.15)
      beam(at(u+.42,t,h+.34),at(u-.87,t,h+1.9),.11)
      beam(at(u,t,h),at(u-.87,t,h+1.9),.082)
    }
  }
  beam(at(-6.29,inner+.19,17.13),at(-6.29,inner+.91,17.13),.15)
  beam(at(-6.29,inner+.55,17.13),at(.45,c,15.14),.045,shadow)
  beam(at(-6.29,inner+.55,17.13),at(-6.29,inner+.55,4.1),.038,shadow)
  box(-6.29,inner+.55,4.04,.28,.52,.3,0x8e8871)
}

function machineHall(shell:Shell,ring:Point[],tailwater:number,roof:number,upperColor:number){
  const at=([x,z]:Point,y:number):XYZ=>[x,y,z]
  const windowTop=roof-6.3,windowFloor=windowTop-2.1
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    for(const [lo,hi,color] of [[tailwater-1,windowFloor,0x918477],
      [windowFloor,windowTop,upperColor],[windowTop,roof-.36,upperColor],[roof-.36,roof,0x8c8479]]){
      shell.quad(at(a,lo),at(b,lo),at(b,hi),at(a,hi),color)
    }
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
    if(length<4)continue
    const divisions=Math.round(length/5.8)
    const window=(t:number,y:number,side:number):XYZ=>
      [a[0]+dx*t+side*dz/length*.035,y,a[1]+dz*t-side*dx/length*.035]
    // The ring may wind either way in the source. The exterior glazing
    // must survive on both halls without imposing a winding on the roof.
    for(const side of [-1,1])for(let j=0;j<divisions;j++){
      const l=(j+.12)/divisions,r=(j+.88)/divisions
      shell.quad(window(l,windowFloor,side),window(r,windowFloor,side),
        window(r,windowTop,side),window(l,windowTop,side),j%4===0?0x555c5a:0x656d6a)
    }
  }
  const points=ring.map(([x,z])=>new T.Vector2(x,z))
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[])){
    shell.triangle(at(ring[a],roof),at(ring[b],roof),at(ring[c],roof),0x756f66)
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
      for(const run of runs){
        const shell=new Shell(),fixtures=new Batch()
        const details=Array.from({length:Math.ceil(run.length/detailLength)},()=>new Batch())
        deck(run,shell,fixtures,details)
        if(run.road.id===spillwayWay){
          spillway(run,shell,fixtures,w)
          landmark.add(serviceBridge(run))
          const forebay=w.damCrossings.get(forebayWay)
          if(forebay)forebayJoint(shell,fixtures,run,forebay)
          const tailwater=w.city.river?.levels[0]??14.5
          // The west hall is the rectangular branch of the plant outline.
          // The newer east hall has its own surveyed building footprint.
          machineHall(shell,damFootprint.slice(44,50),tailwater,36.8,0x986f5d)
          const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
          if(east)machineHall(shell,east.p,tailwater,29.4,0xbcb4a0)
        }else approachSpans(run,shell,fixtures,w)
        const fine=details.map(batch=>batch.finish(false))
        pickets.push(fine)
        landmark.add(shell.finish(),fixtures.finish(false),...fine)
      }
      scene.add(landmark)
    }
    if(!landmark)return
    landmark.visible=distance<2200
    // Cull pickets along the crest independently of the concrete silhouette.
    pickets.forEach((groups,i)=>{
      const {s,t}=spots[i]
      groups.forEach((group,j)=>{
        const gap=Math.max(j*detailLength-s,0,s-(j+1)*detailLength)
        group.visible=Math.hypot(t,gap)<[65,125,185][quality]
      })
    })
  }
}
