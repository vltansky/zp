import * as T from 'three'
import {cloth,stripes} from './plazaFurniture.ts'
import type {Site} from '../../../../landmarks.ts'

const post=new T.CylinderGeometry(.5,.5,1,20),bulb=new T.SphereGeometry(.5,10,6)
const tent=[[6.7,4.9],[4.6,5.9],[2.4,7.3],[.35,8.9]] as const
const tents=[stripes(24,0,tent),stripes(24,1,tent)]
const pink=0xc98a9c,cream=0xeadfba,brown=0x6d2d26,gold=0xc79a3c,ivory=0xeee6d2
export const carouselRadius=8.4

/** The striped carousel: a turntable with horses under a gilded crown of cartouches. */
export function carousel(s:Site){
  s.put(0,.3,0,12.6,.6,12.6,brown,post)
  s.put(0,.62,0,12.2,.05,12.2,0x8d6a45,post)
  for(const [i,g] of tents.entries())s.put(0,0,0,1,1,1,i?cream:pink,g,cloth)
  s.put(0,9.05,0,.5,.5,.5,gold,bulb);s.put(0,9.5,0,.16,.6,.16,gold,post)
  s.put(0,2.6,0,3,4,3,ivory,post)
  s.put(0,4.75,0,12.4,.12,12.4,0x8b4a3a,post)
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6,c=Math.cos(a),n=Math.sin(a)
    s.put(c*1.52,2.7,n*1.52,.1,3,.55,k%2?0x9fb6ba:gold,undefined,undefined,-a)
    s.put(c*5.9,2.75,n*5.9,.2,4.3,.2,brown,post)
  }
  const panels=18
  for(let k=0;k<panels;k++){
    const a=(k+.5)*2*Math.PI/panels,c=Math.cos(a),n=Math.sin(a),wide=2*6.5*Math.tan(Math.PI/panels)
    s.put(c*6.5,4.75,n*6.5,.16,.95,wide+.05,brown,undefined,undefined,-a)
    s.put(c*6.6,4.78,n*6.6,.1,.72,1.6,gold,bulb,undefined,-a)
    s.put(c*6.64,4.78,n*6.64,.08,.5,1.2,0xe8c9a0,bulb,undefined,-a)
    const e=k*2*Math.PI/panels
    s.put(Math.cos(e)*6.62,4.85,Math.sin(e)*6.62,.3,1.2,.3,gold,bulb)
  }
  // Two rings of horses, each on its brass pole, heading the same way round.
  for(const [r,n] of [[4.9,10],[3.3,7]] as const)for(let k=0;k<n;k++){
    const a=(k+(r>4?0:.5))*2*Math.PI/n,x=Math.cos(a)*r,z=Math.sin(a)*r,u=-Math.sin(a),v=Math.cos(a),yaw=-a-Math.PI/2
    const y=1.5+(k*3%4)*.16,coat=[ivory,0xb98a5a,0xd9d3c6,0x8a5a3c][k%4]
    s.put(x,2.7,z,.06,4.1,.06,gold,post)
    s.put(x,y,z,1.25,.5,.42,coat,bulb,undefined,yaw)
    s.put(x,y+.18,z,.42,.2,.46,k%2?0xb23a3a:0x35679a,undefined,undefined,yaw)
    s.bar(x+u*.45,y+.05,z+v*.45,x+u*.72,y+.6,z+v*.72,.24,coat)
    s.put(x+u*.84,y+.62,z+v*.84,.46,.22,.2,coat,bulb,undefined,yaw)
    for(const d of [-.42,.4])s.bar(x+u*d,y-.1,z+v*d,x+u*(d+.18),y-.62,z+v*(d+.18),.11,coat)
  }
  // The round fence, closed but for its gate.
  const bars=40
  for(let k=1;k<bars;k++){
    const a=k*2*Math.PI/bars,b=a+2*Math.PI/bars,r=carouselRadius-.2
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    s.put(x,.55,z,.06,1.1,.06,0x6a6e70)
    if(k<bars-1)for(const y of [.3,.72,1.08])s.bar(x,y,z,Math.cos(b)*r,y,Math.sin(b)*r,.045,0x8d9294)
  }
}
