import * as T from 'three'
import {bloom} from './flowerbeds.ts'
import type {Site} from './landmarks.ts'
import {random,type World} from './geography.ts'
import {backedCards,crownStem,crownWood,crownSprays,staysPlain} from './crownGeometry.ts'
import {poolSurface} from './fountainSpray.ts'
import {sheet,splashRings} from './fountainWater.ts'
import {upright} from './sprayPlan.ts'
import {wood} from './canopy.ts'
import {leaves,shootLeaves} from './foliage.ts'
import {texture} from './surface.ts'
import paving from '../assets/pavement_diffuse.png'
import {bay,bridgeLength,bridgePoint,bridgeYaw,cascadeLevels,catchDepth,slope,stepCount,stepTop,terrace,tread} from './parkPlan.ts'

const tau=2*Math.PI
const stone=0xcac6b6,granite=0x747275,steel=0x425054
const drum=new T.CylinderGeometry(.5,.5,1,24)
const bead=new T.IcosahedronGeometry(.5)
const slabs=new T.MeshStandardMaterial({map:texture(paving)})
const block=new T.BoxGeometry(),flowers=new T.PlaneGeometry()
const globe=new T.SphereGeometry(.5,10,8)
const fall=new T.PlaneGeometry()
// The terrace trees belong to a landmark, not to a page that lists its crowns.
const parkCard=staysPlain(backedCards[1]),parkSprays=staysPlain(crownSprays)

export function rainbow(w:World,s:Site,out:T.Group){
  const rnd=random(582)
  const foot:ReturnType<typeof upright>[]=[]
  s.at(517.68,0,1606.5,slope)
  const height=(u:number,v:number)=>w.height(...terrace(u,v))
  const head=height(0,-bay/2)
  s.put(0,head+.62,-bay/2,18,2.7,1.2,granite)
  for(let i=-8;i<=8;i++)s.put(i,head+.85,-bay/2+.62,.984,2.1,.08,i%2?0x919299:0x888992,block,slabs)
  s.put(0,head+2,-bay/2,18.35,.16,1.35,stone)
  // The upstream face is visible from the approach at the top.
  for(let j=0;j<20;j++){
    s.put((j-9.5)*.895,head+.81,-bay/2-.618,.88,2.18,.092,j%3?0x898388:0x9b938e,block,slabs)
  }
  // Abutting radial segments preserve the individual bands on both faces.
  const colors=[0x60267d,0x1c4caa,0x24a8ca,0x559541,0xffdf32,0xe87521,0xc43133]
  colors.forEach((color,i)=>{
    const radius=5.3+i*.248
    for(let j=0;j<64;j++){
      const a=(j+.5)*Math.PI/64
      s.put(Math.cos(a)*radius,head+Math.sin(a)*radius,-bay/2,.25,radius*.051,.73,color,block,undefined,0,
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a))
    }
  })
  const levels=cascadeLevels(w.height)
  for(let j=0;j<6;j++){
    const v=bay*j,h=levels[j],next=levels[j+1]
    s.put(0,h-1.52,v,17.9,3,bay,granite)
    s.put(0,h,v,16.8,.06,bay-.07,0x438993,block,poolSurface)
    for(const side of [-1,1]){
      s.put(side*8.65,h+.08,v,.63,.28,bay,stone)
      s.put(side*7.3,h+.09,v+bay/2-.5,2.5,.21,1,stone)
    }
    s.put(0,h-.12,v+bay/2,12.25,.29,.28,0x507d84)
    const drop=h-next
    if(j===5){
      s.put(0,next-.52,v+bay/2+catchDepth/2,17.9,1.04,catchDepth,granite)
      s.put(0,next,v+bay/2+catchDepth/2,16.8,.06,catchDepth-.19,0x438993,block,poolSurface)
      for(const side of [-1,1])s.put(side*8.65,next+.08,v+bay/2+catchDepth/2,.63,.28,catchDepth,stone)
      s.put(0,next+.07,v+bay/2+catchDepth-.05,17.9,.28,.28,stone)
    }
    // One 12 m sheet over each weir lip, leaning out as it falls, and a
    // row of churning rings where it lands.
    const dz=v+bay/2+.18,lean=-Math.atan2(.42,drop+.02)
    s.put(0,h+.01-drop/2,dz+.07,12,Math.hypot(drop+.02,.42),1,0xffffff,fall,sheet,0,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),lean))
    for(let k=0;k<12;k++)foot.push({...upright((k-5.5),dz+.3,0,.05,0),floor:next+.04,spread:.9})
    // The old bead row drew two numbers per strand. Keep the trees below in place.
    for(let k=0;k<192;k++)rnd()
  }
  for(const side of [-1,1]){
    for(let j=0;j<stepCount;j++){
      const v=(j+.5)*tread-bay/2,h=stepTop(side,j,w.height)
      s.put(15*side,h-.31,v,8,.62,tread+.01,j%3?0xb7b3ae:0xbfb9b3,block,slabs)
      s.put(15*side,h-.016,v+tread*.46,8,.033,.08,stone)
      for(const u of [10.82,19.18])s.put(side*u,h-.12,v,.36,.64,tread+.01,stone)
      s.put(side*9.91,h-.22,v,1.48,.65,tread,0x657933)
      // The narrow strip follows the treads. Do not spill the flower
      // clusters over the inside coping into the stair route.
      for(let k=0;k<3;k++){
        const x=side*(9.9+(k-1)*.304),z=v+(k-1)*.31
        const hue=[0xdc2544,0xffcd45,0xffeee1][Math.floor(j/5)%3]
        s.put(x,h+.235,z,1.11,.49,1,hue,flowers,bloom,k*1.26+j%3)
      }
    }
    for(let j=0;j<9;j++){
      const u=21*side,v=j*10-2,h=height(u,v)
      const span=9+rnd()*3
      s.put(u,h+2.85,v,.43,6.1,.43,0x806b57,crownStem)
      for(let k=0;k<2;k++){
        s.put(u,h+3+span*.48,v,6.9+rnd(),span,1,0xd5d4b8,parkCard,leaves[1],k*Math.PI/3+j*.62)
      }
      // Reuse the third width draw to keep the rest of the park deterministic.
      const width=6.9+rnd(),yaw=2*Math.PI/3+j*.62
      s.put(u,h+3+span*.48,v,width,span,width,0x806b57,crownWood,wood,yaw)
      s.put(u,h+3+span*.48,v,width,span,width,0xd5d4b8,parkSprays,shootLeaves,yaw)
      if(j%2===0){
        s.put(u-side,h+2.36,v,.106,4.72,.106,steel,drum)
        for(const d of [-1,1]){
          s.bar(u-side,h+4.1,v,u-side,h+4.9,v+d*.53,.074,steel)
          s.put(u-side,h+5,v+d*.53,.4,.46,.4,0xf6edd1,bead)
        }
      }
    }
  }
  // Splash rings in the cascade's own frame, one instanced draw.
  const rings=splashRings(foot)
  rings.position.set(517.68,0,1606.5)
  rings.rotation.y=slope
  out.add(rings)
}

export function lakeside(w:World,s:Site){
  const rnd=random(278)
  // Align the planks to the pedestrian bridge deck already in street.ts.
  // Its rails remain visible beyond the pavilion.
  const half=bridgeLength/2,left=w.height(...bridgePoint(-half,0)),right=w.height(...bridgePoint(half,0))
  const [cx,cz]=bridgePoint(0,0)
  s.at(cx,(left+right)/2+.17,cz,bridgeYaw)
  for(let j=0;j<116;j++){
    const u=((j+.5)/116-.5)*bridgeLength,y=u*(right-left)/bridgeLength
    s.put(u,y,0,bridgeLength/116-.01,.07,4.91,j%3?0x997657:0x886b53)
    for(const side of [-1,1]){
      const z=side*2.49
      s.put(u,y+.49,z,.032,.88,.032,0x606b68)
      if(j%24===10){
        s.put(u,y+1.36,z,.115,2.72,.115,0xe6e4da,drum)
        s.put(u,y+2.81,z,.48,.48,.48,0xf6f3df,globe)
      }
    }
  }
  for(const side of [-1,1]){
    const z=side*2.49,rail=0x354958
    const y=(u:number)=>u*(right-left)/bridgeLength
    for(const h of [.12,.93])s.bar(-half,y(-half)+h,z,half,y(half)+h,z,.068,rail,block)
    for(let k=0;k<29;k++){
      const u=bridgeLength*((k+.5)/29-.5)
      for(const d of [-1,1]){
        s.bar(u,y(u)+.84,z,u+.293*d,y(u)+.51,z,.029,rail,block)
        s.bar(u,y(u)+.18,z,u+.293*d,y(u)+.51,z,.029,rail,block)
      }
    }
  }
  s.put(0,-.29,0,6,.62,6,stone,drum)
  s.put(0,3.67,0,6.28,.34,6.28,0xf7f3e5,drum)
  s.put(0,3.83,0,6.38,2.63,6.38,0x605952,new T.SphereGeometry(.5,32,12,0,tau,0,Math.PI/2))
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const point=(t:number):[number,number,number]=>[Math.sin(a)*3.21*Math.cos(t),3.83+1.33*Math.sin(t),Math.cos(a)*3.21*Math.cos(t)]
    for(let j=0;j<9;j++)s.bar(...point(j*Math.PI/18),...point((j+1)*Math.PI/18),.069,0xecebe5)
  }
  for(const side of [-1,1])for(const x of [-1.67,0,1.67]){
    const z=side*(x?1.7:2.31)
    s.put(x,1.8,z,.35,3.52,.35,0xf7f5ef,drum)
    for(const y of [.37,3.16]){
      s.put(x,y,z,.438,.086,.438,0xddd9cd,drum)
      s.put(x,y+.065,z,.404,.05,.404,0xf9f3e6,drum)
    }
    s.put(x,3.45,z,.58,.12,.58,0xf4efde)
    for(const y of [.18,3.36])s.put(x,y,z,.51,.32,.51,stone,drum)
  }
  s.at(0,0,0)
  for(const area of w.city.areas){
    if(area.type!=='water'||!area.p.some(([x,z])=>Math.hypot(x-570,z-1824)<50))continue
    area.p.forEach(([x,z],i)=>{
      const [u,v]=area.p[(i+1)%area.p.length],len=Math.hypot(x-u,z-v)
      for(let j=0;j<len;j++){
        const a=x+(u-x)*j/len,b=z+(v-z)*j/len,h=w.height(a,b)
        if(Math.abs(b-1824-(a-537)*.39)<3)continue
        s.put(a,h-.12,b,1.45,.48,1.19,i%3?0x868072:0x645c51,bead)
        if(j%6<3)continue
        for(let k=0;k<6;k++){
          const d=rnd()-.5
          s.bar(a+d,h,b,a+1.3*d,h+.49+rnd()*.79,b+rnd()*.35,.047,0x80843e)
        }
      }
    })
  }
}
