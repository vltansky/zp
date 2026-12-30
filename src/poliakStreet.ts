import {plazaAdvertising} from './squareFixtures.ts'
import {westTrees,droopingTree} from './poliakCanopy.ts'
import * as T from 'three'
import {plantings,squareBeds,squarePosts} from './aprilPlan.ts'
import {squareSeats,seatBin} from './siteSeats.ts'
import type {Batch,Blocker} from './street.ts'
import {squareSpruce} from './squareSpruce.ts'
import {distance,random,type World,type Cell} from './geography.ts'
import {undergrowth,wood} from './canopy.ts'
import {leaves} from './foliage.ts'
import {drawKerb} from './kerbDetail.ts'

const noCut=()=>false
const up=new T.Vector3(0,1,0)
const timber=new T.BoxGeometry()
// The concrete scan spans metres of slab. On a half-metre stone all its cracks
// crowded together and looked inked on, so take the part that has none.
const scanUV=timber.attributes.uv
for(let i=0;i<scanUV.count;i++)scanUV.setXY(i,.045+scanUV.getX(i)*.12,.35+scanUV.getY(i)*.12)

// One continuous stone casting, including the reveals under both arches.
// Cutting the silhouette once keeps the near and middle pages identical.
function castBench(){
  const s=new T.Shape()
  s.moveTo(-1.115,.39)
  s.lineTo(-1.115,-.11)
  for(const centre of [-.47,.47]){
    s.lineTo(centre-.24,-.11)
    s.lineTo(centre-.24,.068)
    s.absarc(centre,.068,.24,Math.PI,0,true)
    s.lineTo(centre+.24,-.11)
  }
  s.lineTo(1.115,-.11)
  s.lineTo(1.115,.39)
  s.closePath()
  return new T.ExtrudeGeometry(s,{depth:.507,curveSegments:6,bevelSegments:1,bevelSize:.009,bevelThickness:.013}).translate(0,0,-.2535)
}
const masonrySeat=castBench()
const pail=new T.CylinderGeometry(.5,.435,1,12)
const metalRim=new T.CylinderGeometry(.5,.5,1,12)

function bench(w:World,b:Batch,x:number,z:number,a:number,blocks:Blocker[],lod:number,concrete:T.Material){
  const q=new T.Quaternion().setFromAxisAngle(up,a)
  const ca=Math.cos(a),sa=Math.sin(a)
  const point=(s:number,t:number)=>[x+s*ca+t*sa,z-s*sa+t*ca] as const
  const y=w.height(x,z)
  b.stamp(masonrySeat,concrete,x,y,z,1,1,1,q,0xed9887)
  for(const d of [-.91,-.455,0,.455,.91]){
    const [u,v]=point(d,0)
    blocks.push([u,v,.321])
  }
  b.stamp(timber,concrete,x,y+.36,z,2.266,.061,.562,q,0xc87b65)
  b.stamp(timber,concrete,x,y+.427,z,2.365,.091,.589,q,0xfa9986)
  b.block(x,y+.483,z,2.324,.023,.565,0xa55141,a)
  const [u,v]=seatBin(x,z,a),h=w.height(u,v)
  blocks.push([u,v,.265])
  b.beginProp?.('bin',u,h,v)
  b.block(u,h+.352,v,.392,.446,.392,0x5e4336,a,pail)
  b.block(u,h+.574,v,.419,.039,.419,0x3b3431,a,metalRim)
  b.block(u,h+.595,v,.354,.006,.354,0x201b19,a,metalRim)
  b.endProp?.(blocks,blocks.length-1)
  if(lod)return
  b.shadow(x,y,z,3.79,1.45,a)
  b.shadow(u,h,v,1.08,1.04,a)
  for(const sign of [-1,1]){
    const [j,k]=point(1.58+.237*sign,0)
    const [l,m]=point(1.58+.214*sign,-.139)
    b.block(j,h+.024,k,.051,.058,.58,0x383133,a)
    b.rod(j+sa*.173,h+.053,k+ca*.173,l,h+.696,m,.038,0x41372f,.047)
    b.block(j,h+.451,k,.032,.032,.032,0xb4a991,a,metalRim)
    b.block(j,h+.437,k,.149,.036,.032,0x504238,a)
  }
  const [l,m]=point(1.58,-.134)
  b.block(l,h+.696,m,.47,.04,.171,0x443731,a)
  b.block(u,h+.203,v,.373,.019,.373,0x372c26,a,metalRim)
}

const trunk=new T.CylinderGeometry(.389,.5,1,7)
const hangingLeaves=new T.PlaneGeometry(1,1,4,7)
const pos=hangingLeaves.attributes.position,uv=hangingLeaves.attributes.uv
for(let i=0;i<pos.count;i++){
  const u=pos.getX(i),v=pos.getY(i)+.5
  pos.setXYZ(i,u*(1-v*.21),v-.5+.119*Math.sin(u*8.3),.134-.18*u*u-.48*v*v)
  uv.setXY(i,.5+u,.25+.75*v)
}
hangingLeaves.computeVertexNormals()

// Looking east from the bridge, a low broken canopy sits below the firs.
// Use a crooked woody frame with drooping shoots, leaving the top exposed.
function weepingCrown(b:Batch,w:World,lod:number){
  const [x,z]=droopingTree,y=w.height(x,z),r=random(8114)
  const branch=(a:T.Vector3,d:T.Vector3,width:number)=>{
    const length=d.distanceTo(a),mid=a.clone().lerp(d,.5)
    const q=new T.Quaternion().setFromUnitVectors(up,d.clone().sub(a).normalize())
    b.stamp(trunk,wood,mid.x,mid.y,mid.z,width,length+.045,width,q,0xb7a699)
  }
  const base=new T.Vector3(x,y-.09,z),joint=new T.Vector3(x-.11,y+1.39,z+.08)
  branch(base,joint,.217)
  for(let i=0;i<9;i++){
    const a=(i+r()*.54)*Math.PI*2/9,u=Math.sin(a),v=Math.cos(a)
    const offset=1.13+.682*r()
    const elbow=new T.Vector3(x+u*.57,y+1.59+.45*r(),z+v*.57)
    const bend=new T.Vector3(x+u*offset*.8,y+1.4+.49*r(),z+v*offset*.8)
    const end=new T.Vector3(x+u*offset,y+.59,z+v*offset)
    if(lod<2){
      branch(joint,elbow,.112)
      branch(elbow,bend,.087)
      branch(bend,end,.047)
    }
    for(let j=0;j<(lod<1?4:2);j++){
      const t=.58+r()*.59
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(.08,a+.96*j,.27*(r()-.5),'YXZ'))
      const h=(bend.y-y)*(.76+r()*.19)
      const light=.34+r()*.24
      b.stamp(hangingLeaves,leaves[1],x+u*t*offset,y+.53*h,z+v*t*offset,1.37,h,1,rotation,
        new T.Color(light,light*.94,light*.71))
    }
  }
  if(lod<2)b.shadow(x,y,z,4.71,4.48)
}

// The square posts are grey granite, 0.45 m wide beside a 1.68 m car in the
// August 2016 panorama. Compensate for the brown aggregate
// in the cast-concrete scan while keeping its normal and wear detail.
const granite=new T.Color(1.22,1.6,2.36)
const joint=new T.Color(.85,1.12,1.7)
const topStone=new T.Color(1.36,1.78,2.6)

export function poliakStreet(w:World,c:Cell,b:Batch,lod:number,blocks:Blocker[],kerb:T.Material,concrete:T.Material){
  if(c.i<0||c.i>1||c.j< -4||c.j> -3)return
  plazaAdvertising(w,c,b,lod)
  const owns=(x:number,z:number)=>w.near(x,z)===c
  for(const trees of [plantings,westTrees])for(const [x,z,h] of trees)if(owns(x,z))squareSpruce(b,w,x,z,h,lod)
  if(owns(...droopingTree))weepingCrown(b,w,lod)
  if(lod===2)return
  for(const {p:[x,z],angle,cap} of squarePosts(w.city)){
    if(!owns(x,z))continue
    const y=w.height(x,z),q=new T.Quaternion().setFromAxisAngle(up,angle)
    b.stamp(timber,concrete,x,y+.155,z,.4,.46,.395,q,granite)
    if(cap){
      b.stamp(timber,concrete,x,y+.4,z,.366,.034,.365,q,joint)
      b.stamp(timber,concrete,x,y+.442,z,.462,.06,.456,q,topStone)
    }else b.stamp(timber,concrete,x,y+.387,z,.378,.022,.372,q,topStone)
    if(!lod)b.shadow(x,y,z,1.07,1.,angle)
  }
  for(const [x,z,a] of squareSeats)if(owns(x,z))bench(w,b,x,z,a,blocks,lod,concrete)
  for(const [j,p] of squareBeds.entries()){
    for(const [i,[x,z]] of p.entries()){
      const [u,v]=p[(i+1)%p.length],len=Math.hypot(u-x,v-z),count=Math.ceil(len/4.8)
      const dx=(u-x)/count,dz=(v-z)/count,angle=-Math.atan2(dz,dx)
      for(let k=0;k<count;k++){
        const cx=x+dx*(k+.5),cz=z+dz*(k+.5)
        if(!owns(cx,cz))continue
        drawKerb(b,kerb,w.height,{x:cx,z:cz,dx,dz,span:len/count,angle},!lod,true,noCut)
      }
    }
    const [a,d,e]=p,len=distance(d,e),u=(e[0]-d[0])/len,v=(e[1]-d[1])/len
    const r=random(j+331)
    // Sample before the ownership check. Both pages need the same random
    // sequence for the low branches where the longer beds straddle a seam.
    for(let t=1.7;t<len-1;t+=1.02+r()*1.68){
      const n=.21+r()*.55
      const x=d[0]+t*u+(a[0]-d[0])*n,z=d[1]+t*v+(a[1]-d[1])*n
      const h=3.21+r()*6.8
      if(!owns(x,z)||plantings.some(([px,pz])=>Math.hypot(x-px,z-pz)<1.05))continue
      undergrowth(b,w,leaves,[x,z,h,6],!lod)
    }
  }
}
