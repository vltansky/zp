import type {Site} from './landmarks.ts'
import {carvings,lifeBasin} from './lifePlan.ts'
import {CylinderGeometry,IcosahedronGeometry,SphereGeometry,type Material} from 'three'

const stone=new IcosahedronGeometry(.5,0)
const ball=new SphereGeometry(.5,28,20)
const ring=new CylinderGeometry(.5,.5,1,64)
export function lifeFountain(s:Site,water:Material){
  const d=lifeBasin*2
  s.put(0,-.34,0,d,1.18,d,0x655451,ring)
  s.put(0,.24,0,d-.22,.18,d-.22,0xb69a89,ring)
  s.put(0,.34,0,d-.96,.04,d-.96,0x47767c,ring,water)
  s.put(0,.86,0,3.26,1.08,3.26,0x74605e,ring)
  s.put(0,1.49,0,2.73,.19,2.73,0x483936,ring)
  s.put(0,2.33,0,1.52,1.52,1.52,0x614342,ball,water)
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,u=Math.sin(a),v=Math.cos(a)
    const at=(t:number):[number,number,number]=>{
      const r=5.86-t*4.02
      return [u*r,.36+t*(1-t)*(i%2?5.4:8.7),v*r]
    }
    for(let j=0;j<10;j++)s.bar(...at(j/10),...at((j+1)/10),.039,0xcbe8ee)
    s.put(1.94*u,.37,1.94*v,.49,.21,.52,0xe6f5f8,stone)
  }
  // The central column and the ring of upright jets on the 2013 and 2023
  // Commons photographs. Heights are estimates and the programme varies.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,r=.18+.1*(i%2),h=5.6+1.3*((i*5)%3)/2
    s.bar(Math.sin(a)*r,3,Math.cos(a)*r,Math.sin(a)*(r+.75),h,Math.cos(a)*(r+.75),.075,0xe1eef1)
  }
  for(let i=0;i<14;i++){
    const a=(i+.5)*Math.PI/7,r=lifeBasin-1.35
    s.bar(Math.sin(a)*r,.36,Math.cos(a)*r,Math.sin(a)*r,2.1+.35*(i%2),Math.cos(a)*r,.09,0xe6f3f5)
  }
  // Rough granite masses stand in for reliefs whose reverse faces are unknown.
  for(const [i,{x,z,a}] of carvings.entries()){
    const h=2.45+i%3*.6,tone=[0x86827c,0x7a7772,0x8f8b84][i%3]
    s.put(x,-.18,z,2.24,.91,1.64,0x6a6763,undefined,undefined,a)
    // A broad carved slab facing the bowl with boulders at its foot (2013 photo).
    const c=Math.cos(a),n=Math.sin(a)
    s.put(x,h*.46,z,2.9,h*.98,.86,tone,stone,undefined,a)
    s.put(x+.42*c,h*.66,z-.42*n,1.25,h*.62,.74,tone,stone,undefined,a+.18)
    for(const side of [-1,1]){
      s.put(x+side*1.08*c-.62*n,.34,z-side*1.08*n-.62*c,1.05,.74,.86,0x928e87,stone,undefined,a+side)
    }
    s.put(x-.46*n,h*.58,z-.46*c,.62,.66,.36,0x7d7a74,ring,undefined,a)
  }
}
