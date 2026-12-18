import * as T from 'three'
import {festivalHalf,festivalYaw,gardenCenter,gardenArcs,gardenRadius} from './civicGardenPlan.ts'
import type {Site} from './landmarks.ts'
import type {Point} from './types.ts'
import {distance,type World} from './geography.ts'
import {bloom} from './flowerbeds.ts'

const drum=new T.CylinderGeometry(.5,.5,1,48)
const sprig=new T.PlaneGeometry()
const shrub=new T.IcosahedronGeometry(.5,1)

// Fit the working summer fountain to the aerial footprint. Keep water above
// the highest terrain corner so the sloping plaza cannot break through it.
export function festivalBasin(b:Site,w:World,x:number,z:number,water:T.Material,stone:T.Material,ring?:Point[]){
  const h=ring?distance(ring[0],ring[1])/2:festivalHalf
  const depth=ring?distance(ring[1],ring[2])/2:festivalHalf
  const c=Math.cos(festivalYaw),s=Math.sin(festivalYaw)
  let top=w.height(x,z)
  for(const u of [-h,0,h])for(const v of [-depth,0,depth])
    top=Math.max(top,w.height(x+c*u+s*v,z-s*u+c*v))
  b.at(x,top+.04,z,festivalYaw)
  b.put(0,-.52,0,2*h,1.04,2*depth,0x918981,undefined,stone)
  const level=.375
  b.put(0,level-.015,0,h*2-1.34,.03,depth*2-1.34,0x416c70,undefined,water)
  for(const side of [-1,1]){
    b.put(side*(h-.35),.305,0,.69,.63,2*depth,0x51494a,undefined,stone)
    b.put(0,.305,side*(depth-.35),2*h-1.4,.63,.69,0x51494a,undefined,stone)
    for(let i=0;i<20;i++){
      const t=(i-9.5)*depth/10,u=(i-9.5)*h/10
      const shade=[0x736968,0x6f6765,0x776d68,0x7a716d][i%4]
      b.put(side*h,.29,t,.022,.61,depth/10-.017,shade,undefined,stone)
      b.put(u*.99,.29,side*depth,h*.099-.017,.61,.022,shade,undefined,stone)
      b.put(side*(h-.35),.68,t,.82,.12,depth/10-.018,0x998f84,undefined,stone)
      b.put(u*.95,.68,side*(depth-.35),h*.095-.018,.12,.82,0x998f84,undefined,stone)
    }
  }
  // Keep the four island rings just above the operating waterline.
  for(const u of [-7.7,7.7])for(const v of [-7.7,7.7]){
    b.put(u,.2,v,8.3,.4,8.3,0x625955,drum,stone)
    b.put(u,.406,v,7.78,.022,7.78,0x71868a,drum,water)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      b.put(u+3.65*Math.cos(a),.406,v+3.65*Math.sin(a),.09,.15,.09,0x504d43,drum)
    }
  }
  b.put(0,.29,0,7.45,.58,7.45,0x74685b,drum,stone)
  b.put(0,.62,0,7.64,.095,7.64,0xc2b5a5,drum,stone)
  b.put(0,.68,0,6.8,.04,6.8,0x625e55,drum,stone)
  b.put(0,.89,0,1.4,.45,1.4,0x464540,drum,stone)
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18
    b.put(2.94*Math.cos(a),.74,2.94*Math.sin(a),.13,.14,.13,0x967758,drum)
  }
  return top+.04+level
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
