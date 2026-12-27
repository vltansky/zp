import {windYaw} from './breeze.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {displays,pole,unityRim,ring,ringYaw} from './unityPlan.ts'

const bronze=0x41443b,iron=0x323739,stone=0x99968b
const disc=new T.CylinderGeometry(.5,.5,1,36)
const globe=new T.SphereGeometry(.5,16,10)
const rail=new T.TorusGeometry(.49,.016,7,32)
const alongZ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.86})

function stripe(){
  const geometry=new T.PlaneGeometry(10,3.25,36,6)
  const {position,normal}=geometry.attributes
  for(const attribute of [position,normal]){
    if(attribute instanceof T.BufferAttribute)attribute.setUsage(T.DynamicDrawUsage)
  }
  // Keep the entire ripple inside the culling bounds, including at the tip.
  geometry.boundingBox=new T.Box3(new T.Vector3(-10,-4.39,-1.41),new T.Vector3(0,3.25,1.41))
  geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new T.Sphere())
  // Its shadow is redrawn with the leaves, see shadowCache.ts.
  geometry.userData.sway=true
  return geometry
}
const yellow=stripe(),blue=stripe()
// These stripes fly along -x.
const downwind=windYaw+Math.PI

export function updateUnityFlag(seconds:number){
  // One phase for both stripes keeps their seam closed and their hoists fixed.
  const phase=seconds*3.6
  for(const [geometry,row] of [[yellow,-1],[blue,1]] as const){
    const {position,uv}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const t=uv.getX(i),v=(uv.getY(i)-.5)*3.25+row*1.625
      const wave=10*t-phase
      position.setXYZ(i,-10*t,v-.86*t+.28*t*Math.sin(wave+v*.15),
        t*(1.06*Math.sin(wave+v*.19)+.35*Math.sin(17*t-phase*1.25)))
    }
    position.needsUpdate=true
    geometry.computeVertexNormals()
  }
}
updateUnityFlag(0)

function flag(s:Site){
  s.put(0,-.11,0,1.46,.66,1.46,stone,disc)
  s.put(0,.51,0,.66,.77,.66,iron,disc)
  s.put(0,20,0,1,40,1,0xc5c7c1,new T.CylinderGeometry(.083,.24,1,16))
  s.put(0,40.06,0,.27,.27,.27,0xcdb769,globe)
  for(const h of [1,8,17,26,35])s.put(0,h,0,.56-h*.008,.1,.56-h*.008,iron,disc)
  s.put(0,36.4,0,1,1,1,0x156ac7,blue,cloth,downwind)
  s.put(0,36.4,0,1,1,1,0xffd532,yellow,cloth,downwind)
}

function unityRing(s:Site){
  const shape=new T.Shape()
  shape.absarc(0,0,3.5,0,Math.PI*2,false)
  const opening=new T.Path()
  opening.absarc(0,0,2.97,0,Math.PI*2,true)
  shape.holes.push(opening)
  const rib=new T.ExtrudeGeometry(shape,{depth:.135,curveSegments:42,bevelSize:.014,bevelThickness:.013,bevelSegments:1})
  // Sink the lower chord into the terrace, leaving a clear passage
  // between the two points where the frame meets the paving.
  for(let i=0;i<6;i++)s.put(0,2.61,-.51+i*.177,1,1,1,i%2?0x92452b:0xa45232,rib)
  for(const sign of [-1,1])s.put(sign*1.91,.048,0,1.06,.14,1.25,0x523f36)
}

export function khmelnytsky(s:Site){
  s.put(0,-.22,0,1.91,.74,1.44,0x6d6963)
  s.put(0,.87,0,1.13,1.46,.88,stone)
  s.put(.08,.98,.453,.82,1.08,.04,0x888880)
  // Shallow cuts suggest the lines of lettering without inventing a dedication.
  for(const [i,width] of [.37,.58,.64,.39,.56,.48,.54].entries()){
    s.put(.08,1.32-i*.108,.479,width,.023,.012,0xcccabb)
  }
  s.put(0,1.55,0,1.33,.12,1.05,0x56514b)
  // Rolled bronze banner and portrait in low relief. No speculative text.
  const scroll=new T.Shape()
  scroll.moveTo(-.84,-.51);scroll.lineTo(-.78,.35)
  scroll.bezierCurveTo(-.57,.95,.34,.42,.88,.66)
  scroll.lineTo(.7,-.27);scroll.lineTo(.87,-.48)
  scroll.bezierCurveTo(.28,-.61,-.38,-.33,-.84,-.51)
  s.put(0,2.1,-.13,1,1,1,bronze,new T.ExtrudeGeometry(scroll,{depth:.18,bevelSize:.025,bevelThickness:.02,bevelSegments:2}))
  s.bar(.88,2.77,.06,.69,1.82,.06,.155,bronze)
  s.bar(-.57,1.45,.08,-.97,3.25,.08,.105,bronze)
  s.put(-.97,3.28,.08,.18,.24,.18,bronze,globe)
  s.put(-.72,3.14,.08,.6,.18,.17,bronze,globe)
  s.put(-.21,1.99,.13,.68,.32,.19,bronze,globe)
  s.put(-.12,2.29,.15,.38,.52,.24,0x555445,globe)
  s.put(-.15,2.5,.16,.5,.21,.26,bronze,globe)
  s.put(.066,2.3,.22,.13,.1,.11,bronze,globe)
  s.bar(-.07,2.21,.28,.14,2.13,.23,.052,bronze)
  s.bar(-.69,2.26,.2,-.23,1.56,.22,.063,bronze)
  s.bar(-.72,1.84,.21,-.29,2.08,.21,.055,bronze)
}

function exhibit(s:Site){
  s.put(0,-.21,0,1.39,.61,2.43,0x817d70)
  s.put(0,.11,0,1.47,.1,2.51,stone)
  for(const side of [-1,1]){
    s.put(side*.28,.48,-.14,.16,.39,1.71,0x67513e)
    s.bar(side*.28,.61,.26,side*.28,.25,-1,.2,0x745a41)
    s.put(side*.56,.62,.2,.96,.96,.96,iron,rail,undefined,Math.PI/2)
    for(let i=0;i<5;i++){
      const a=i*Math.PI/5,y=Math.cos(a)*.47,z=Math.sin(a)*.47
      s.bar(side*.56,.62-y,.2-z,side*.56,.62+y,.2+z,.046,0x493e31)
    }
  }
  s.bar(-.67,.62,.2,.67,.62,.2,.15,iron)
  s.bar(0,.81,-.77,0,1.02,1.07,.39,iron)
  s.put(0,.8,-.75,.41,.4,.45,iron,globe)
  for(const z of [-.64,-.51,.06,.95]){
    s.put(0,.898+.114*z,z,.45,.08,.45,0x424740,disc,undefined,0,alongZ)
  }
  s.put(0,1.02,1.075,.23,.018,.23,0x111213,disc,undefined,0,alongZ)
}

export function unityHill(w:World,s:Site,out:T.Group){
  s.at(ring[0],w.ground(...ring),ring[1],ringYaw)
  unityRing(s)
  s.at(pole[0],w.ground(...pole),pole[1])
  flag(s)
  s.at(0,0,0)
  const posts=new Set<string>()
  for(const [a,b] of unityRim(w.city.roads)){
    const y=w.ground(...a),end=w.ground(...b)
    for(const [x,z] of [a,b]){
      const key=x+','+z
      if(posts.has(key))continue
      posts.add(key)
      const h=w.ground(x,z)
      s.bar(x,h-.12,z,x,h+1.1,z,.065,iron)
    }
    for(const h of [.29,.68,1.07])s.bar(a[0],y+h,a[1],b[0],end+h,b[1],h>1?.085:.047,iron)
  }
  for(const {p,yaw} of displays){
    s.at(p[0],w.ground(...p),p[1],yaw)
    exhibit(s)
  }
  s.finish(out)
}
