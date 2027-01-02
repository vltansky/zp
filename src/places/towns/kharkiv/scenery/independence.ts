import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import {solidBox,solidRound,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {pave,spot} from '../parts/paving.ts'
import {taperedPrism} from '../parts/taperedPrism.ts'

// Unveiled on 22 August 2012. The place is the map's monument point; sizes and
// the eastward front are read from one street photograph.
// Local z runs east to the open square, local x north.
const plan={p:[28047.49,12535.34] as Point,yaw:Math.PI/2}
const BRONZE=0x3a3f3a,STONE=0xd8d4cc,STEP=0xbdb8ae,STEEL=0x9a9fa2,LEAF=0x53585b
const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.35})
const leafSkin=new T.MeshStandardMaterial({roughness:.55,metalness:.3,side:T.DoubleSide})
const square:Point[]=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
const taper=(from:number,to:number)=>taperedPrism(square,to/from)
// Side of the square pedestal at each height, from the plinth to the cap.
const profile=[[1.3,4.3],[1.9,4.2],[2.4,3.5],[3,3],[3.8,2.72],[7.4,2.4]] as const
const shaft=profile.slice(1).map(([top,side],i)=>({y:profile[i][0],h:top-profile[i][0],side:profile[i][1],geo:taper(profile[i][1],side)}))
const ball=new T.SphereGeometry(.5,16,10)
const skirt=new T.CylinderGeometry(.3,.5,1,12),chest=new T.CylinderGeometry(.5,.34,1,12)
const limb=new T.CylinderGeometry(.4,.5,1,8)
const wreath=new T.TorusGeometry(.42,.09,6,14)

const blade=(outline:readonly [number,number,number,number][],start:Point)=>{
  const shape=new T.Shape().moveTo(...start)
  for(const c of outline)shape.quadraticCurveTo(...c)
  return new T.ShapeGeometry(shape,6)
}
// A leaf-shaped screen, tilted back from the head of its pole.
const leaf=blade([[1.05,.55,0,1.9],[-1.05,.55,0,0]],[0,0]).rotateX(-.75)
const wing=blade([[.5,1.5,1.9,1.75],[1.75,.6,.9,.1],[.5,-.5,0,-.7]],[0,0])
const wings=[wing.clone().rotateY(.45),wing.clone().scale(-1,1,1).rotateY(-.45)]

// Poles south of the axis by local x and z; the photograph shows the same rows
// on the north side. Good to a few metres.
const rows:readonly Point[]=[[-15,39],[-15.7,35],[-15,16.5],[-20,17],[-24,-4]]
const lamps=rows.flatMap(([x,z]):Point[]=>[[x,z],[-x,z]])
const corners:readonly Point[]=[[-6,-6],[6,-6],[6,6],[-6,6]]
const id='scene/independence-kharkiv'

function victory(s:Site,y:number){
  const put=(x:number,h:number,z:number,sx:number,sy:number,sz:number,geo:T.BufferGeometry)=>s.put(x,y+h,z,sx,sy,sz,BRONZE,geo,metal)
  put(0,1.35,-.05,1.2,2.5,1.1,skirt)
  put(.02,2.95,.05,.95,1,.62,chest)
  put(.04,3.9,.1,.44,.56,.48,ball)
  // Drapery blown back behind the legs.
  s.bar(0,y+2.3,-.2,-.35,y+.4,-.95,.55,BRONZE,limb)
  s.bar(-.4,y+3.3,.05,-.85,y+2.6,.15,.24,BRONZE,limb);s.bar(-.85,y+2.6,.15,-1.15,y+1.95,.3,.2,BRONZE,limb)
  s.bar(.4,y+3.3,.05,.75,y+4.1,.15,.24,BRONZE,limb);s.bar(.75,y+4.1,.15,.9,y+5,.25,.2,BRONZE,limb)
  put(.95,5.4,.28,1,1,1,wreath)
  for(const [i,geo] of wings.entries())s.put(i?-.2:.2,y+3,-.3,1,1,1,BRONZE,geo,leafSkin)
}

export const scene:Scene={
  name:'kharkiv-independence-monument',
  points:[[28021,12535],[28047,12509],[28096,12509],[28096,12567],[28047,12562]],
  solids:[
    solidBox(`${id}/steps`,plan.p,12,12),
    ...corners.map(([x,z],i)=>solidBox(`${id}/block-${i}`,spot(plan,x,z),2.4,2.4)),
    ...lamps.flatMap(([x,z],i)=>solidRound(`${id}/lamp-${i}`,spot(plan,x,z),.18))
  ],
  margin:20,
  *draw(w,s){
    pave(w,s,{...plan,x:[-31.5,27],z:[-27,48],cell:1.5,tint:(x,z,i,j)=>{
      if(z<0?Math.hypot(x,z)>26.5:x>26.5||x<-26.5-Math.min(5,z*.4))return undefined
      if(Math.abs(x)<2.2&&z>0)return 0x85868a
      return (Math.floor(i/5)+Math.floor(j/5))%2?0x7a7b7d:0x6d6e71
    }})
    yield
    const y=w.ground(...plan.p)
    s.at(plan.p[0],y,plan.p[1],plan.yaw)
    for(const [side,top] of [[12,.24],[10.6,.44],[9.2,.64]])s.put(0,top/2-.5,0,side,top+1,side,STEP)
    s.put(0,.9,0,5.2,.9,5.2,STONE)
    for(const [x,z] of corners){
      s.put(x,.2,z,2.3,1.9,2.3,STONE)
      s.put(x,1.2,z,2,.2,2,STONE)
    }
    for(const part of shaft)s.put(0,part.y,0,part.side,part.h,part.side,STONE,part.geo)
    s.put(0,7.5,0,2.75,.25,2.75,STONE)
    s.put(0,7.72,0,2.3,.24,2.3,STONE)
    // The coat of arms and its lettering are not legible in the source, so the plaque stays plain.
    s.put(0,5.6,1.3,1,1.55,.14,BRONZE,undefined,metal)
    s.put(0,8.95,0,2.4,2.4,2.4,BRONZE,ball,metal)
    victory(s,10)
    yield
    for(const [i,[x,z]] of lamps.entries()){
      const p=spot(plan,x,z)
      s.at(p[0],w.ground(...p),p[1],(i*2.4)%6.28)
      s.put(0,1.5,0,.24,3.6,.24,STEEL,limb)
      s.put(0,4.1,0,.15,2.4,.15,STEEL,limb)
      s.put(0,5.1,0,1,1,1,LEAF,leaf,leafSkin)
    }
  }
}
