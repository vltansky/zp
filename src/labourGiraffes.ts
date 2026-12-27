import * as T from 'three'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {giraffeCentre,giraffeYaw} from './labourParkMemory.ts'
import {painted} from './playMaterials.ts'
import {fall} from './parkFinish.ts'

// 2DluqKg6tjc at 3:04.3 and 3:05.6. The tall yellow profile has a flat
// muzzle. A shorter blue pair faces the other way behind it.
function cheek(blue:boolean){
  const outline=new T.Shape()
  outline.moveTo(-.67,-.16)
  outline.lineTo(-.55,1.06)
  if(blue){
    outline.quadraticCurveTo(-.51,2.04,-.08,2.43)
    outline.lineTo(-.06,2.62)
    outline.lineTo(.04,2.46)
    outline.lineTo(.34,2.15)
    outline.lineTo(.29,2.04)
    outline.quadraticCurveTo(.03,2.24,-.08,2.03)
    outline.bezierCurveTo(-.4,1.25,-.12,.9,.64,1)
  }else{
    outline.quadraticCurveTo(-.55,2.02,-.29,2.97)
    outline.lineTo(-.57,3.06)
    outline.lineTo(-.59,3.18)
    outline.lineTo(-.26,3.17)
    outline.lineTo(-.14,3.26)
    outline.lineTo(-.13,3.12)
    outline.bezierCurveTo(-.39,1.31,-.05,.87,.64,1)
  }
  outline.lineTo(.69,-.16)
  outline.lineTo(.53,-.16)
  outline.bezierCurveTo(.44,.68,-.43,.68,-.52,-.16)
  outline.closePath()
  const geo=new T.ExtrudeGeometry(outline,{depth:.054,curveSegments:14,bevelEnabled:true,
    bevelThickness:.009,bevelSize:.008,bevelSegments:1}).translate(0,0,-.027)
  const {normal,position,uv}=geo.attributes,colors=[]
  for(let i=0;i<position.count;i++){
    const edge=Math.abs(normal.getZ(i))<.93
    if(!edge)uv.setXY(i,position.getX(i)*.76+.5,position.getY(i)*.47)
    const l=edge?.42:1
    colors.push(l,l,l)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}
const yellowCheek=cheek(false),blueCheek=cheek(true)
const worn=new T.MeshStandardMaterial({map:painted.map,vertexColors:true,roughness:.8})
const roller=new T.CylinderGeometry(.5,.5,1,28)
const axle=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
const iron=0x493d32

export function giraffes(s:Site,w:World){
  const [x,z]=giraffeCentre
  s.range=420
  s.coating=painted
  s.at(x,w.ground(x,z),z,giraffeYaw)
  for(const side of [-1,1]){
    const blue=side<0,centre=side*.49
    const colour=blue?0x5ca8b5:0xf3c565
    const top=blue?2.12:2.48,handle=blue?-.21:-.31
    s.bar(handle,top,centre-.45,handle,top,centre+.45,.052,iron)
    for(const d of [-1,1]){
      const u=centre+d*.41
      s.put(0,0,u,1,1,1,colour,blue?blueCheek:yellowCheek,worn)
      for(const [a,b] of [[0,.61],[handle,top]]){
        s.bar(a,b,u-.05,a,b,u+.05,.116,iron)
        s.bar(a,b,u-.061,a,b,u+.061,.057,0x938a75)
      }
    }
    // The video shows the side frames only. Drum size and tread are
    // inferred from the remembered function and the gap between supports.
    s.put(0,.61,centre,.58,.685,.58,0x64564d,roller,painted,0,axle)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      s.put(Math.sin(a)*.29,.61+Math.cos(a)*.29,centre,.099,.029,.68,
        i%4===0?colour:0xa79372,undefined,painted,0,
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-a))
    }
    s.bar(0,.61,centre-.42,0,.61,centre+.42,.064,iron)
  }
  fall(s,w,x,z,1.3,1.55,46)
}
