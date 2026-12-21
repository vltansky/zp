import * as T from 'three'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {ilyushin} from './labourParkMemory.ts'

// Il-18 display aircraft in Aeroflot colours, from the ZaBor 2021 archive
// photos. Principal dimensions follow the type (35.9 m long, 37.4 m span,
// 10.2 m tall); details are simplified. Board 75658, as identified by Roman Akbash.
// Local +X points to the nose, +Z to the right wing, +Y up.
const tube=new T.CylinderGeometry(.5,.5,1,28)
const cone=new T.CylinderGeometry(0,.5,1,28)
const ball=new T.SphereGeometry(.5,24,14)
const block=new T.BoxGeometry()
const white=0xe8eae6,silver=0xb4b8ba,blue=0x274d93,dark=0x23272b,tyre=0x1f1f1f,metal=0x8d9195
const axisX=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2)
const flat=new T.MeshStandardMaterial({roughness:.45,metalness:.25})

const along=(s:Site,x0:number,x1:number,y:number,z:number,d:number,color:number,geo:T.BufferGeometry=tube,sy=d)=>
  s.put((x0+x1)/2,y,z,d,Math.abs(x1-x0),sy,color,geo,flat,0,axisX)

// Tapered panels: planform (chord u, span w) extruded through thickness.
function panel(points:[number,number][],thickness:number){
  const shape=new T.Shape(points.map(([u,w])=>new T.Vector2(u,w)))
  const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false})
  geo.translate(0,0,-thickness/2)
  return geo
}
const up=new T.Vector3(1,0,0)
// Low wing, 37.4 m span, with a little sweep on the leading edge.
const wingPanel=(side:number)=>{
  const geo=panel([[3.8,0],[-1.6,0],[-.7,side*18.7],[1.3,side*18.7]],.36)
  geo.rotateX(Math.PI/2)
  return geo
}
const wings=[wingPanel(-1),wingPanel(1)]
const tailPanel=(side:number)=>{
  const geo=panel([[-12.9,0],[-16.4,0],[-17.2,side*5.9],[-15.6,side*5.9]],.2)
  geo.rotateX(Math.PI/2)
  return geo
}
const tails=[tailPanel(-1),tailPanel(1)]
// Fin from the rear fuselage to 10.2 m above the ground.
const fin=panel([[-11.6,0],[-17.6,0],[-18.6,5.4],[-16.6,5.6]],.34)

function wing(s:Site,side:number,y:number){
  s.put(0,y,0,1,1,1,silver,wings[side<0?0:1],flat,0,new T.Quaternion().setFromAxisAngle(up,-side*.055))
}

function engine(s:Site,z:number,y:number){
  along(s,-1.5,3.6,y-.25,z,1.18,silver)
  s.put(3.75,y-.25,z,.5,.6,.5,dark,cone,flat,0,axisX)
  s.put(3.95,y-.25,z,.55,.04,.55,metal,ball)
  // Four-blade AV-68 propellers, 4.5 m in diameter, feathered at rest.
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2+.4
    const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a)
    s.put(3.92,y-.25+Math.cos(a)*1.1,z+Math.sin(a)*1.1,.04,2.2,.13,0x70767a,block,flat,0,q)
  }
}

function gear(s:Site,x:number,z:number,top:number,pair:boolean){
  s.bar(x,0,z,x,top,z,.24,metal)
  for(const o of pair?[-.42,.42]:[-.2,.2])
    s.put(x,.5,z+o,1,.32,1,tyre,tube,flat,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
}

// The cockpit slopes into a rounded nose. A conical tip left the flight
// deck floating beyond the fuselage. Rotate this Y-axis profile onto +X.
const nose=new T.LatheGeometry([[1.72,0],[1.65,.65],[1.5,1.25],[1.19,1.94],
  [.78,2.52],[.42,2.85],[0,3.04]].map(([r,x])=>new T.Vector2(r,x)),32)

export function drawIlyushin(w:World,s:Site){
  const [x,z]=ilyushin.p
  s.at(x,w.ground(x,z),z,ilyushin.yaw)
  const axis=3.55,r=1.72
  // Fuselage: lower silver, upper white, blue cheatline over the windows.
  along(s,-12.5,13.6,axis,0,2*r,white)
  along(s,-12.5,13.6,axis-.42,0,2*r+.02,silver,tube,2*r-.9)
  s.put(13.6,axis,0,1,1,1,white,nose,flat,0,axisX)
  s.put(-16.1,axis+.55,0,2*r-.2,7.2,2*r-.6,white,cone,flat,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2-.08))
  for(const side of [-1,1]){
    along(s,-12.48,13.6,axis+.35,side*(r-.03),.47,blue,block,.075)
    // Closed front and rear doors, no boarding stairs in the remembered view.
    for(const u of [-11.64,11.94]){
      s.put(u,axis+.06,side*r,.94,1.86,.072,metal)
      s.put(u,axis+.06,side*(r+.04),.84,1.76,.04,white)
      s.put(u,axis+.35,side*(r+.066),.84,.47,.025,blue)
      s.put(u,axis+.35,side*(r+.08),.28,.28,.028,dark,ball)
      s.put(u-.29,axis-.08,side*(r+.08),.13,.038,.04,metal)
    }
    for(let i=0;i<22;i++)s.put(-10.8+i*1.02,axis+.37,side*(r+.028),.34,.29,.051,dark,ball)
    // Flight-deck glazing: a narrow band of panes over the nose.
    // Each pane faces out along the nose: angle from straight ahead.
    for(const [u,o,away] of [[16.13,.24,.28],[15.89,.68,.74],[15.51,1.01,1.08]] as const)
      s.put(u,axis+.62-o*.12,side*o,.49,.32,.13,0x273e52,block,flat,Math.atan2(Math.cos(away),side*Math.sin(away)))
    wing(s,side,axis-1.45)
    engine(s,side*4.6,axis-1.05)
    engine(s,side*9.6,axis-.75)
    // Tailplane on the rear fuselage.
    s.put(0,axis+.85,0,1,1,1,white,tails[side<0?0:1],flat)
    gear(s,.2,side*4.6,axis-1.55,true)
  }
  // Fin, swept and tall: the aircraft is 10.2 m to the fin tip.
  s.put(0,axis+1.1,0,1,1,1,white,fin,flat)
  s.put(-16.6,axis+4.6,0,3,.5,.36,blue)
  gear(s,12.4,0,axis-1.6,false)
}

