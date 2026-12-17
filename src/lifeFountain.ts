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
  // Rough stone masses stand in for reliefs whose reverse faces are unknown.
  for(const [i,{x,z,a}] of carvings.entries()){
    const h=2.45+i%3*.6,tone=[0xb09b85,0x9f8271,0x998a79][i%3]
    s.put(x,-.18,z,2.24,.91,1.64,0x645756,undefined,undefined,a)
    s.put(x,1.23,z,2.14,h*.87,1.65,tone,stone,undefined,a)
    s.put(x,h*.74,z,1.89,h*.76,1.43,tone,stone,undefined,a+.29)
    s.put(x-.54*Math.sin(a),h*.69,z-.54*Math.cos(a),.88,.91,.49,0x776759,ring,undefined,a)
  }
}
