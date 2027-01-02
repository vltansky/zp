import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {spot} from '../parts/paving.ts'
import {poolSurface} from '../../../../fountainSpray.ts'

const white=0xf1efe9,shade=0xdedbd3,dark=0x4a4a4e,coping=0x77767a
// Faces west to вул. Сумська; local z runs towards the street.
const plan={p:[28337.09,11812.79] as Point,yaw:-1.797}
const column=new T.CylinderGeometry(.5,.5,1,14),ball=new T.SphereGeometry(.5,14,9),spire=new T.ConeGeometry(.5,1,12)
const baluster=new T.LatheGeometry([[.3,-.5],[.3,-.42],[.16,-.36],[.44,-.12],[.2,.3],[.3,.38],[.3,.5]].map(([x,y])=>new T.Vector2(x,y)),8)
const cascade=new T.MeshStandardMaterial({color:0xb9d6de,roughness:.25,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide})
cascade.userData.noShadow=true

const plate=(shape:T.Shape,depth:number)=>new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:14}).translate(0,0,-depth/2)
const ring=(outer:number,inner:number,depth:number)=>{
  const shape=new T.Shape().absarc(0,0,outer,0,Math.PI*2,false)
  shape.holes.push(new T.Path().absarc(0,0,inner,0,Math.PI*2,true))
  return plate(shape,depth)
}
// Street face above the capitals: an arch under three rounded gables, each
// with a small open roundel.
const face=(()=>{
  const shape=new T.Shape().moveTo(-1.98,0).lineTo(-1.2,0)
  shape.absarc(0,0,1.2,Math.PI,0,true)
  shape.lineTo(1.98,0).lineTo(1.98,1.55).absarc(1.18,1.75,.8,-.2,Math.PI*.72,false)
  shape.absarc(0,2.85,.86,-.1,Math.PI+.1,false)
  shape.absarc(-1.18,1.75,.8,Math.PI*.28,Math.PI+.2,false)
  shape.lineTo(-1.98,0)
  for(const [x,y,r] of [[1.2,1.8,.34],[-1.2,1.8,.34],[0,2.9,.36]])shape.holes.push(new T.Path().absarc(x,y,r,0,Math.PI*2,true))
  return plate(shape,.5)
})()
const flank=(()=>{
  const shape=new T.Shape().moveTo(-1.5,0).lineTo(-.85,0)
  shape.absarc(0,0,.85,Math.PI,0,true)
  shape.lineTo(1.5,0).lineTo(1.5,1.5).absarc(0,1.5,1.5,0,Math.PI,false)
  return plate(shape,.4)
})()
const archivolt=(()=>{
  const shape=new T.Shape().absarc(0,0,1.5,0,Math.PI,false)
  shape.absarc(0,0,1.18,Math.PI,0,true)
  return plate(shape,.66)
})()
const roundel=ring(.5,.33,.62)

function balustrade(s:Site,x:number,x2:number,y:number,z:number){
  const middle=(x+x2)/2,length=Math.abs(x2-x)
  s.put(middle,y+.09,z,length,.18,.34,white)
  s.put(middle,y+.93,z,length,.15,.36,white)
  for(const u of [x,middle,x2])s.put(u,y+.52,z,.42,1.04,.42,white)
  const count=Math.round(length/.3)
  for(let i=1;i<count;i++){
    const u=x+(x2-x)*i/count
    if(Math.abs(u-middle)>.3)s.put(u,y+.52,z,.3,.72,.3,shade,baluster)
  }
}

function pavilion(s:Site,y:number){
  for(const x of [-1,1])for(const z of [-1,1]){
    s.put(x*1.55,y+.4,z*1.25,.9,.8,.9,white)
    for(const [u,v] of [[0,0],[.28,0],[0,.28]])s.bar(x*(1.55+u),y+.8,z*(1.25+v),x*(1.55+u),y+4,z*(1.25+v),.36,white,column)
    s.put(x*1.55,y+4.1,z*1.25,1,.24,1,shade)
    s.put(x*1.55,y+4.33,z*1.25,.9,.28,.9,white)
  }
  const spring=y+4.4
  for(const z of [-1,1]){
    s.put(0,spring,z*1.3,1,1,1,white,face)
    s.put(0,spring,z*1.3,1,1,1,shade,archivolt)
    for(const [u,v] of [[1.2,1.8],[-1.2,1.8],[0,2.9]])s.put(u,spring+v,z*1.3,1,1,1,shade,roundel)
    s.put(z*1.62,spring,0,1,1,1,white,flank,undefined,Math.PI/2)
  }
  s.put(0,spring+1.95,0,1.3,.5,2.2,white)
  s.put(0,spring+3.42,0,1.3,.2,2.9,white)
  s.bar(0,spring+3.4,0,0,spring+4,0,1,white,column)
  s.put(0,spring+4.05,0,1.2,.14,1.2,shade,column)
  s.put(0,spring+4.3,0,.86,.62,.86,0x8fa79a,ball)
  s.put(0,spring+5.1,0,.2,1.3,.2,white,spire)
}

// The deck, the two stairs and the three widening basins, in the drawing's own axes.
const solid=(name:string,x:number,z:number,width:number,depth:number)=>solidBox(`scene/mirror-stream/${name}`,spot(plan,x,z),width,depth,Math.cos(plan.yaw),-Math.sin(plan.yaw))
const solids=[solid('deck',0,-.4,17,7.2),solid('stair-w',-7.5,4.6,1.9,2.5),solid('stair-e',7.5,4.6,1.9,2.5),
  ...([[3.4,4.3],[4.9,6.4],[6.2,8.5]] as const).map(([half,z])=>solid(`basin-${z}`,0,z,2*half,2.3))]

export const scene:Scene={
  name:'kharkiv-mirror-stream',
  points:[plan.p,[28322,11821],[28326,11800],[28346,11822],[28349,11805]],
  margin:12,
  fountains:[plan.p],
  solids,
  draw(w,s){
    const y=w.ground(...plan.p)
    s.at(plan.p[0],y,plan.p[1],plan.yaw)
    const deck=1.5
    s.put(0,(deck-1)/2,-.4,17,deck+1,7.2,dark)
    s.put(0,deck-.05,-.4,17.2,.14,7.4,coping)
    pavilion(s,deck)
    for(const side of [-1,1]){
      balustrade(s,side*2.35,side*8.2,deck,2.85)
      for(let i=0;i<8;i++)s.put(side*7.5,deck-.19*(i+1)-.5,3.35+i*.36,1.9,1,.38,i%2?0x6a696d:coping)
    }
    // Water falls through the arch and over three basins to the street.
    s.put(0,deck+.1,1.2,2.5,.03,2.6,0x5f7f80,undefined,poolSurface)
    s.put(0,deck+2.7,.2,2.3,5.2,.05,0xffffff,undefined,cascade)
    for(const [i,half] of [3.4,4.9,6.2].entries()){
      const level=1.2-i*.4,z=4.3+i*2.1,rim=half*2
      s.put(0,(level-1)/2,z,rim,level+1,2.3,dark)
      s.put(0,level+.02,z,rim-.5,.03,1.9,0x5f7f80,undefined,poolSurface)
      for(const side of [-1,1])s.put(side*(half-.12),level+.05,z,.26,.14,2.3,coping)
      s.put(0,level+.03,z+1.08,rim,.1,.16,coping)
      s.put(0,level-.17,z+1.18,rim-.6,.4,.03,0xffffff,undefined,cascade)
    }
  }
}
