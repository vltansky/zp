import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Site} from './landmarks.ts'
import {granite,slabs} from './outcrops.ts'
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
const white=0xe8eae6,silver=0xb4b8ba,dark=0x23272b,tyre=0x1f1f1f,metal=0x8d9195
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
  along(s,-1.7,3.1,y-.25,z,1.3,silver)
  s.put(3.35,y-.25,z,1.12,.5,1.12,0xc3c6c6,tube,flat,0,axisX)
  s.put(3.62,y-.25,z,.98,.12,.98,dark,tube,flat,0,axisX)
  s.put(3.92,y-.25,z,1.05,.62,.62,0xd9d9d2,ball)
  // Four-blade AV-68 propellers, 4.5 m in diameter, feathered at rest.
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2+.4
    const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a)
    s.put(3.92,y-.25+Math.cos(a)*1.1,z+Math.sin(a)*1.1,.04,2.2,.13,0x1c2c5a,block,flat,0,q)
    s.put(3.93,y-.25+Math.cos(a)*2.12,z+Math.sin(a)*2.12,.043,.2,.14,0xd98a2b,block,flat,0,q)
  }
}

function gear(s:Site,x:number,z:number,top:number,pair:boolean){
  s.bar(x,0,z,x,top,z,.24,metal)
  for(const o of pair?[-.42,.42]:[-.2,.2])
    s.put(x,.5,z+o,1,.32,1,tyre,tube,flat,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
}

// One skin from the tail cone to the radome: station, radius, height of the
// middle over the cabin axis. The nose droops, the tail sweeps up.
const skin=[[-18.4,.14,1.08],[-17.2,.42,.95],[-15.5,.79,.71],[-13.6,1.18,.42],[-11.6,1.5,.18],[-9.4,1.69,.05],[-7,1.75,0],
  [10.8,1.75,0],[12.2,1.7,-.01],[13.4,1.58,-.05],[14.4,1.39,-.12],[15.2,1.16,-.2],[15.55,1.03,-.25],[15.95,.94,-.28],[16.5,.72,-.31],[16.9,.44,-.33],[17.1,.2,-.34],[17.16,0,-.34]] as const
const from=skin[0][0],length=skin.at(-1)![0]-from,sides=40
const fuselage=(()=>{
  const g=new T.BufferGeometry(),p:number[]=[],uv:number[]=[],index:number[]=[]
  for(const [i,[x,r,y]] of skin.entries())for(let k=0;k<=sides;k++){
    // Round from the crown over the right side (+Z) and the belly.
    const a=k/sides*Math.PI*2
    p.push(x,y+r*Math.cos(a),r*Math.sin(a));uv.push((x-from)/length,1-k/sides)
    if(i&&k<sides){const n=i*(sides+1)+k,m=n-sides-1;index.push(m,m+1,n,n,m+1,n+1)}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
  g.computeVertexNormals()
  return g
})()

// Paint of the archive photographs: white crown, a dark blue band through the
// windows, bare metal below, «АЭРОФЛОТ» with the winged badge, «ИЛ-18» at the
// nose. The board number differs between sources, so it is not shown.
function livery(){
  const W=2048,H=512,scale=Math.min(1,device.textureSize/W)
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(W*scale));canvas.height=Math.max(1,Math.round(H*scale))
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(canvas.width/W,canvas.height/H)
  const X=(x:number)=>(x-from)/length*W,Y=(degrees:number)=>degrees/360*H
  g.fillStyle='#f0efe6';g.fillRect(0,0,W,H)
  const navy='#1d2b57'
  for(const turned of [false,true]){
    g.save()
    if(turned){g.translate(W,H);g.rotate(Math.PI)}
    // On the left side the nose lies to the left, so stations are mirrored.
    const at=(x:number)=>turned?W-X(x):X(x),span=(a:number,b:number)=>[Math.min(at(a),at(b)),Math.abs(at(b)-at(a))] as const
    const strip=(a:number,b:number,top:number,low:number,color:string)=>{const [x,w]=span(a,b);g.fillStyle=color;g.fillRect(x,Y(top),w,Y(low)-Y(top))}
    strip(from,15.6,101,180,'#b9bcbb')
    strip(from,15.6,66,91,navy);strip(from,15.6,95,98.5,navy)
    // Skin joints and rivet lines on the metal belly.
    g.fillStyle='#8f9493'
    for(let x=-17;x<15;x+=1.6)g.fillRect(at(x),Y(101),1.4,Y(79))
    g.fillRect(...[0,Y(122),W,1.4] as const);g.fillRect(...[0,Y(146),W,1.4] as const)
    for(let i=0;i<21;i++){
      const x=-10.2+i*1.02
      g.fillStyle='#cfd2d2';g.beginPath();g.ellipse(at(x),Y(78),13,11.5,0,0,7);g.fill()
      g.fillStyle='#20262d';g.beginPath();g.ellipse(at(x),Y(78),9.5,8.4,0,0,7);g.fill()
    }
    // Closed doors, ahead of the wing and behind it.
    g.strokeStyle='#6f7678';g.lineWidth=2.4
    for(const x of [-11.4,11.5]){const [l,w]=span(x-.42,x+.42);g.strokeRect(l,Y(63),w,Y(112)-Y(63))}
    // Flight deck glazing wraps over the nose.
    g.fillStyle='#1b242c'
    for(const [a,b,top,low] of [[13.25,13.8,50,68],[13.88,14.4,42,67],[14.46,14.95,25,66],[14.5,15,2,22]]){const [x,w]=span(a,b);g.fillRect(x,Y(top),w,Y(low)-Y(top))}
    g.fillStyle=navy;g.textAlign='center';g.textBaseline='middle'
    g.font='italic bold 52px Arial, sans-serif'
    g.fillText('АЭРОФЛОТ',at(5.4),Y(46),390)
    g.font='bold 23px Arial, sans-serif';g.fillStyle='#f0efe6';g.fillText('ИЛ-18',at(12.65),Y(79))
    // Winged badge.
    const c=at(10.1),y=Y(46)
    g.strokeStyle=navy;g.lineWidth=3.4
    for(const s of [-1,1])for(let k=0;k<4;k++){g.beginPath();g.moveTo(c+s*5,y+k*2);g.lineTo(c+s*(36-k*6),y-10+k*5);g.stroke()}
    g.beginPath();g.arc(c,y,7,0,7);g.stroke()
    g.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.42,metalness:.12})
}

export function drawIlyushin(w:World,s:Site){
  const [x,z]=ilyushin.p
  s.at(x,w.ground(x,z),z,ilyushin.yaw)
  const axis=3.55,r=1.72
  s.put(0,axis,0,1,1,1,0xffffff,fuselage,livery())
  for(const side of [-1,1]){
    wing(s,side,axis-1.45)
    engine(s,side*4.6,axis-1.05)
    engine(s,side*9.6,axis-.75)
    // Tailplane on the rear fuselage.
    s.put(0,axis+.85,0,1,1,1,white,tails[side<0?0:1],flat)
    gear(s,.2,side*4.6,axis-1.55,true)
  }
  // Fin, swept and tall: the aircraft is 10.2 m to the fin tip.
  s.put(0,axis+1.1,0,1,1,1,white,fin,flat)
  s.put(-17.1,axis+5,0,1.3,.8,.37,0xc23a30)
  gear(s,12.4,0,axis-1.6,false)
  // Boulders and long green benches of the photographs, around the apron.
  for(const [u,v,r] of [[13.5,8.6,2.1],[16.2,7.4,1.3],[18.4,8,1.15],[17.3,-9.4,1.6]]){
    const a=ilyushin.yaw,wx=x+u*Math.cos(a)+v*Math.sin(a),wz=z-u*Math.sin(a)+v*Math.cos(a)
    s.at(wx,w.ground(wx,wz),wz,u+v);s.put(0,r*.27,0,r*.66,r*.66,r*.7,0xf6efe4,slabs,granite)
  }
}
