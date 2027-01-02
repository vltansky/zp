import {CylinderGeometry,MeshStandardMaterial} from 'three'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'
import {spot,type Plot} from '../parts/paving.ts'
import {statue} from '../parts/statue.ts'

// A bronze in a long coat before the maritime academy. The name and the plaque are left out on purpose.
// The plot has its zero at the figure and looks away from the academy front.
const plot:Plot={x:28464.16,z:-23177.23,u:.3754,v:.92686}
const along=Math.atan2(-plot.v,plot.u)
const polished=new MeshStandardMaterial({roughness:.45}),rough=new MeshStandardMaterial({roughness:.9})
const granite=0x635350,step=0xa3918b,kerb=0xada099,lawn=0x77904f,bronze=0x3b3c38,chain=0x2c2c2c
// A square shaft with sides of 1 at the foot and .8 at the top.
const shaft=new CylinderGeometry(.4*Math.SQRT2,.5*Math.SQRT2,1,4,1).rotateY(Math.PI/4).toNonIndexed()
shaft.computeVertexNormals()
const half=[6.6,5.6] as const

function surround(s:Site){
  const [a,b]=half
  s.put(0,-.1,0,2*a,.36,2*b,lawn)
  for(const k of [-1,1]){
    s.put(0,0,k*b,2*a+.3,.66,.3,kerb)
    s.put(k*a,0,0,.3,.66,2*b+.3,kerb)
  }
  const ring:[number,number][]=[[-a,-b],[-a/3,-b],[a/3,-b],[a,-b],[a,0],[a,b],[a/3,b],[-a/3,b],[-a,b],[-a,0]]
  for(const [i,[x,z]] of ring.entries()){
    s.put(x,.5,z,.34,.7,.34,kerb)
    const [p,q]=ring[(i+1)%ring.length],at=(t:number)=>[x+(p-x)*t,.72-.9*t*(1-t),z+(q-z)*t] as const
    for(let k=0;k<4;k++)s.bar(...at(k/4),...at((k+1)/4),.05,chain)
  }
}

export const scene:Scene={
  name:'kherson-academy-figure',points:[[plot.x,plot.z] as Point],margin:12,
  solids:[solidBox('scene/academy-figure',[plot.x,plot.z],7.2,6.2,plot.u,plot.v)],
  draw(w:World,s:Site){
    const [x,z]=spot(plot,0,0)
    s.at(x,w.ground(x,z),z,along)
    s.coating=rough
    surround(s)
    for(let i=0;i<4;i++)s.put(0,.05+i*.3,0,7.2-i*1.05,.5,6.2-i*.95,step)
    s.coating=polished
    s.put(0,1.55,0,2.9,.7,2.7,granite)
    s.put(0,3.75,0,2.5,3.9,2.3,granite,shaft)
    for(const y of [2.9,3.9,4.9])s.put(0,y,0,2.5-(y-1.8)*.128,.02,2.3-(y-1.8)*.118,0x3c2a27)
    s.put(0,5.72,0,1.5,.12,1.5,bronze)
    s.put(0,4.4,.99,.95,.55,.08,0x4a413a)
    statue(s,[0,5.76,0],{h:4,tint:bronze,dress:'coat'})
  }
}
