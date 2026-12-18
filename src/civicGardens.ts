import * as T from 'three'
import {festivalHalf,festivalYaw,gardenCenter,gardenArcs,gardenRadius} from './civicGardenPlan.ts'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {bloom} from './flowerbeds.ts'

const drum=new T.CylinderGeometry(.5,.5,1,48)
const sprig=new T.PlaneGeometry()
const shrub=new T.IcosahedronGeometry(.5,1)

// Dry, weathered basin from the overhead view. Offset the floor above
// the highest terrain corner so the sloping plaza cannot break through it.
export function festivalBasin(b:Site,w:World,x:number,z:number){
  const h=festivalHalf,c=Math.cos(festivalYaw),s=Math.sin(festivalYaw)
  let top=w.height(x,z)
  for(const u of [-h,0,h])for(const v of [-h,0,h])
    top=Math.max(top,w.height(x+c*u+s*v,z-s*u+c*v))
  b.at(x,top+.04,z,festivalYaw)
  b.put(0,-.52,0,2*h,1.04,2*h,0x918981)
  for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    const step=(2*h-1.5)/12
    b.put((i-5.5)*step,.004,(j-5.5)*step,step-.024,.012,step-.024,
      [0xb1a594,0xb6ab9b,0xbaafa1,0xb4a99e][(i*17+j*11+i*j)%4])
  }
  for(const side of [-1,1]){
    b.put(side*(h-.35),.235,0,.69,.49,2*h,0x716860)
    b.put(0,.235,side*(h-.35),2*h-1.4,.49,.69,0x716860)
    for(let i=0;i<20;i++){
      const t=(i-9.5)*h/10
      b.put(side*(h-.35),.53,t,.82,.12,h/10-.018,0xc9beb1)
      b.put(t*.94,.53,side*(h-.35),h*.094-.018,.12,.82,0xc9beb1)
    }
  }
  // Raised circular islands and the central distributor are visible even
  // when the old light and music fountain is out of service.
  for(const u of [-7.7,7.7])for(const v of [-7.7,7.7]){
    b.put(u,.14,v,8.3,.28,8.3,0x837669,drum)
    b.put(u,.287,v,7.76,.024,7.76,0xa69b8c,drum)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      b.put(u+3.65*Math.cos(a),.36,v+3.65*Math.sin(a),.09,.15,.09,0x504d43,drum)
    }
  }
  b.put(0,.29,0,7.45,.58,7.45,0x74685b,drum)
  b.put(0,.62,0,7.64,.095,7.64,0xc2b5a5,drum)
  b.put(0,.68,0,6.8,.04,6.8,0x625e55,drum)
  b.put(0,.89,0,1.4,.45,1.4,0x464540,drum)
}

export function unionGarden(b:Site,w:World,leaves:T.MeshStandardMaterial){
  const [x,z]=gardenCenter
  b.at(x,w.height(x,z),z)
  const base=w.height(x,z)
  const plant=(u:number,v:number,i:number,scale:number)=>{
    scale*=.91+.12*Math.abs(Math.sin(u*11+v*3))
    const h=w.height(x+u,z+v)-base
    b.put(u,h+.27*scale,v,1.25*scale,scale,1.25*scale,
      [0xa8bd79,0xc2cf98,0x95a773,0xc9d695][i%4],shrub,leaves,i)
    for(let j=0;j<2;j++)b.put(u,h+.68*scale,v,1.06*scale,.43*scale,1,
      i%3?0xffeee1:0xc94754,sprig,bloom,i+j*1.57)
  }
  const kerb=(u:number,v:number,l:number,yaw:number)=>{
    b.put(u,w.height(x+u,z+v)-base+.04,v,l,.28,.18,0xbeb6a9,undefined,undefined,yaw)
  }
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32
    kerb(gardenRadius*Math.sin(a),gardenRadius*Math.cos(a),.68,a)
  }
  for(let ring=0;ring<=6;ring++){
    const n=Math.max(1,Math.round(6.28*ring))
    for(let i=0;i<n;i++){
      const angle=i*Math.PI*2/n+ring
      plant(ring*Math.cos(angle),ring*Math.sin(angle),i+ring,1.55-.105*ring)
    }
  }
  for(const arc of gardenArcs)for(const [i,[u,v]] of arc.entries()){
    const angle=Math.atan2(u-x,v-z)
    for(const d of [-.89,.89])kerb(u-x+d*Math.sin(angle),v-z+d*Math.cos(angle),1.03+.08*d,angle)
    if(i===0||i===arc.length-1)kerb(u-x,v-z,1.9,angle+Math.PI/2)
    plant(u-x,v-z,i,1.1)
  }
}
