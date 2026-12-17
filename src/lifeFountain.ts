import type {Site} from './landmarks.ts'
import {carvings,lifeBasin} from './lifePlan.ts'
import {BoxGeometry,type BufferGeometry,CylinderGeometry,Euler,ExtrudeGeometry,IcosahedronGeometry,Quaternion,Shape,SphereGeometry,Vector2,type Material} from 'three'

const stone=new IcosahedronGeometry(.5,0),boulder=new IcosahedronGeometry(.5,1),block=new BoxGeometry()
const ball=new SphereGeometry(.5,28,20)
const ring=new CylinderGeometry(.5,.5,1,64)
// Unit outline of a carved slab: a broad foot rising to an off-centre crest,
// extruded through its thickness and centred on the local z axis.
const crest=[[-.5,0],[.5,0],[.49,.16],[.46,.3],[.4,.42],[.34,.56],[.27,.66],[.16,.84],[.1,.9],[.04,1],[-.04,.97],
  [-.1,.94],[-.19,.84],[-.27,.72],[-.34,.6],[-.43,.46],[-.47,.33],[-.5,.2]]
// Split faces and chipped edges: a fixed jitter keeps every load identical.
const outline=new Shape(crest.map(([x,y],i)=>new Vector2(x+(y>0?.025*Math.sin(i*2.7):0),y>0?y+.02*Math.cos(i*1.9):0)))
const slab=new ExtrudeGeometry(outline,{depth:1,bevelEnabled:true,bevelSize:.05,bevelThickness:.09,bevelSegments:2}).translate(0,0,-.5)
export function lifeFountain(s:Site,water:Material){
  const d=lifeBasin*2
  s.put(0,-.34,0,d,1.18,d,0x9b9792,ring)
  s.put(0,.24,0,d-.22,.18,d-.22,0xaaa6a0,ring)
  s.put(0,.34,0,d-.96,.04,d-.96,0x47767c,ring,water)
  s.put(0,.86,0,3.26,1.08,3.26,0x8a5a50,ring)
  s.put(0,1.49,0,2.73,.19,2.73,0x3b3735,ring)
  // Polished granite sphere, 1.3 m across (plaque), on a short square pedestal.
  s.put(0,1.63,0,.9,.1,.9,0x4a3f3b)
  s.put(0,2.33,0,1.3,1.3,1.3,0x5a3530,ball,water)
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
    s.bar(Math.sin(a)*r,3,Math.cos(a)*r,Math.sin(a)*(r+.75),h,Math.cos(a)*(r+.75),.04,0xd3e6eb)
  }
  for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5,r=lifeBasin-1.35
    s.bar(Math.sin(a)*r,.36,Math.cos(a)*r,Math.sin(a)*r,2.2+.7*(i%2),Math.cos(a)*r,.05,0xd8e9ee)
  }
  // Eight compositions of rough grey granite on low polished plinths: split
  // Chornobyl slabs with an inlaid atom, a broad "mountain" with a carved boss,
  // meander and loose boulders, a pillar capped by a boulder, a reclining
  // stone and paired uprights. Smalt bands in red, blue and gold (photos
  // 2010–2015, plaque). Which composition stands where is not mapped.
  const smalt=[0xa03a2e,0x2f5a8f,0xc9a23a]
  for(const [i,{x,z,a}] of carvings.entries()){
    const c=Math.cos(a),n=Math.sin(a),tone=[0x88847d,0x7c7872,0x918d86][i%3]
    // Local frame: u along the plinth, t towards the bowl.
    const at=(u:number,t=0):[number,number]=>[x+u*c-n*t,z-u*n-c*t]
    const put=(u:number,t:number,y:number,sx:number,sy:number,sz:number,tint:number,geo:BufferGeometry=boulder,turn=0)=>{
      const [px,pz]=at(u,t)
      s.put(px,y,pz,sx,sy,sz,tint,geo,undefined,a+turn)
    }
    put(0,0,-.03,3.6,.56,1.6,0x6d6b68,block)
    // Smalt bands run round the stone; both faces carry them.
    const band=(u:number,y:number,w:number,k:number,t=.36)=>{for(const f of [t,-t])put(u,f,y,w,.16,.03,smalt[k%3],block)}
    const top=.25
    switch(i%4){
      case 0:{
        // Two split slabs, the atom inlaid across both.
        for(const side of [-1,1])put(side*.68,0,top,1.2,1.75,.5,tone,slab,side*.04)
        const tilt=new Quaternion().setFromEuler(new Euler(Math.PI/2,a,0,'YXZ'))
        const [ex,ez]=at(0,.27)
        for(const r of [.75,.5,.18])s.put(ex,top+1.05,ez,r,.03+r*.02,r*(r>.6?.42:1),0x8e3b2c,ring,undefined,0,tilt)
        break
      }
      case 1:{
        const w=i===5?3.2:3.9,h=i===5?2:2.2
        put(0,0,top,w,h,.62,tone,slab,.03)
        for(const u of [-1.35,-.2,1.25])put(u,.6,.42,.9,.66,.8,0x9e9a93,boulder,u)
        const tilt=new Quaternion().setFromEuler(new Euler(Math.PI/2,a,0,'YXZ'))
        const [ex,ez]=at(-w*.08,.33)
        s.put(ex,top+h*.58,ez,.7,.08,.7,0x77736d,ring,undefined,0,tilt)
        s.put(ex,top+h*.58,ez,.26,.12,.26,0x6b6863,ring,undefined,0,tilt)
        band(-w*.22,top+h*.22,w*.3,i)
        break
      }
      case 2:{
        put(0,0,top,.95,2.5,.85,tone,slab)
        put(.05,-.05,top+2.62,1,.78,.9,0x9e9a93)
        band(0,top+1.1,.7,i,.45)
        break
      }
      default:{
        if(i===3){
          // Reclining stone, about 3 m long and 1.2 m high.
          put(0,0,top+.6,3.1,1.2,1.35,tone)
          band(-.3,top+.75,1.2,i,.7)
        }else{
          put(-.7,0,top,1.05,2.25,.7,tone,slab,.1)
          put(.75,0,top,.9,1.6,.66,tone,slab,-.08)
          band(-.7,top+.9,.7,i,.37)
        }
      }
    }
  }
}
