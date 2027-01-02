import * as T from 'three'
import {bronze,figure} from '../parts/figure.ts'
import {Paving,redPavers} from '../parts/paving.ts'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// A paved oblong left open by the mapped park, at the end of a double alley.
const middle:Point=[26177.5,-13997.7],along:Point=[.9102,.4142],front:Point=[-.4142,.9102]
const spot=(u:number,v:number):Point=>[middle[0]+along[0]*u+front[0]*v,middle[1]+along[1]*u+front[1]*v]
const centre=spot(0,4.8),yaw=Math.atan2(front[0],front[1])
const granite=0x85604f,block=0x9c7669,joint=0x6b4c42,footing=0x9d9a94,cast=0x3a3836,fire=0xe8862c
const rod=new T.CylinderGeometry(.5,.5,1,9),wheel=new T.TorusGeometry(.5,.07,6,16),orb=new T.SphereGeometry(.5,10,8)
const flame=new T.ConeGeometry(.5,1,7),burning=new T.MeshBasicMaterial()

// The banner leans from its pole in soft folds: a strip with real thickness.
function cloth(){
  const nx=14,ny=8,position:number[]=[],index:number[]=[]
  for(const side of [0,1])for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const t=i/nx,v=j/ny
    position.push(t*3.1+v*.25,v*(2.9-t*.9)-t*.55+Math.sin(t*3)*.12,.22*Math.sin(t*9+v*1.5)+(side?-.07:.07))
  }
  const row=nx+1,back=row*(ny+1)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=j*row+i,b=a+1,c=a+row,d=c+1
    index.push(a,b,d,a,d,c,a+back,d+back,b+back,a+back,c+back,d+back)
  }
  const seam=(a:number,b:number)=>index.push(a,a+back,b,b,a+back,b+back,a,b,a+back,b,b+back,a+back)
  for(let i=0;i<nx;i++){seam(i,i+1);seam(ny*row+i,ny*row+i+1)}
  for(let j=0;j<ny;j++)seam(j*row+nx,(j+1)*row+nx)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
const banner=cloth()

const scene:Scene={name:'mykolaivOlshantsiMemorial',points:[spot(-17,-10.5),spot(17,-10.5),spot(17,10.5),spot(-17,10.5)],margin:4,
  solids:[solidBox('scene/olshantsi-memorial',centre,13.6,9.4,along[0],along[1])],draw(w,s,o){
  const paving=new Paving(w)
  for(let i=-6;i<6;i++)for(let j=-4;j<4;j++){
    const a=17.1/6,b=10.55/4
    paving.quad(spot(i*a,j*b),spot((i+1)*a,j*b),spot((i+1)*a,(j+1)*b),spot(i*a,(j+1)*b))
  }
  o.add(paving.mesh(redPavers))
  const [x,z]=centre,grounds=[-6.8,0,6.8].flatMap(u=>[.1,4.8,9.5].map(v=>w.ground(...spot(u,v))))
  const y=Math.max(...grounds),sink=y-Math.min(...grounds)+.3
  s.at(x,y,z,yaw)
  s.put(0,-sink/2,0,13.7,sink,9.5,footing)
  s.put(0,.225,0,13.6,.45,9.4,granite)
  s.put(0,.66,-.3,10.8,.42,7.4,granite)
  for(const k of [0,1]){
    s.put(0,1.58+k*1.42,-.5,6.3-k*.08,1.4,4.6-k*.08,block)
    for(const u of [-1,0,1])s.put(u*2.05,1.58+k*1.42,-.5,.03,1.36,4.63-k*.08,joint)
    for(const v of [-.75,.75])s.put(0,1.58+k*1.42,-.5+v,6.33-k*.08,1.36,.03,joint)
  }
  s.put(0,2.29,-.5,6.1,.04,4.4,joint)
  s.coating=bronze
  const top=3.71
  // Rough ground under the group.
  for(const [a,c,d,e,h] of [[0,-.6,5.4,3.8,.5],[-1.6,.3,2.4,2.2,.4],[1.9,-.5,1.9,2.6,.7]])s.put(a,top+.05,c,d,h,e,cast,orb)
  // Anonymous fighters, packed shoulder to shoulder.
  figure(s,-1.75,top+.1,.35,2.15,cast,{coat:.3,head:'cap',kneel:true,turn:-.95,arms:[[[-.38,1,.25],[-.3,1.08,.62]],[[.3,.95,.3],[-.1,1.1,.5]]]})
  s.bar(-3.25,top+2.45,1.35,-1.55,top+2.3,.75,.13,cast,rod)
  figure(s,-.5,top+.2,.1,2.45,cast,{coat:.5,head:'bare',cape:true,arms:[[[-.5,1.62,.2],[-.98,1.66,.38]],[[.36,1.25,.05],[.3,1.02,.28]]]})
  figure(s,.65,top+.15,.35,2.3,cast,{coat:.42,head:'cap',arms:[[[-.34,1.3,.14],[.04,1.4,.3]],[[.36,1.28,.12],[.08,1.2,.3]]]})
  figure(s,1.6,top+.2,-.1,2.3,cast,{coat:.62,head:'hood',cape:true,arms:[[[-.33,1.25,.1],[-.1,1.1,.3]],[[.36,1.3,.1],[.22,1.55,.25]]]})
  figure(s,.3,top+.35,-1.2,2.35,cast,{coat:.5,head:'cap',cape:true,arms:[[[-.35,1.5,.1],[-.3,1.9,.1]],[[.36,1.3,.1],[.2,1.5,.2]]]})
  s.bar(2.05,top+1.2,.2,2.25,top+4.7,-.2,.11,cast,rod)
  // A light field gun at their feet.
  s.bar(.15,top+.75,.9,.9,top+.95,2,.2,cast,rod)
  for(const u of [-.25,.75])s.put(u,top+.55,1,.95,.95,.95,cast,wheel,bronze,.9)
  s.put(.25,top+.85,1,1.25,.75,.09,cast,undefined,undefined,-.55)
  // The pole rises behind the leader and the cloth streams away from his arm.
  s.bar(-1.42,top+.4,-1.12,-.84,top+7.15,-1.12,.13,cast,rod)
  s.put(-1.12,top+3.9,-1.12,1,1.02,1,cast,banner)
  s.at(...((p:Point):[number,number,number]=>[p[0],w.ground(...p),p[1]])(spot(-4.9,9.9)),yaw)
  s.put(0,.08,0,1.5,.3,1.5,granite)
  s.put(0,.27,0,.7,.1,.7,cast,rod,bronze)
  for(const [a,c,h] of [[0,0,.75],[.12,.06,.5],[-.1,-.08,.45]])s.put(a,.3+h/2,c,.2,h,.2,fire,flame,burning)
}}
export {scene}
