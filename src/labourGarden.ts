import {labourAlley} from './labourAlley.ts'
import {device} from './deviceProfile.ts'
import {jumpingJets} from './sprayPlan.ts'
import {fountainSpray} from './fountainSpray.ts'
import {jumpingCentre,grateWidth,grateDepth,roundGarden,gardenRadius} from './labourParkPlan.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {labourBeds} from './monumentPlan.ts'

const leaf=new T.SphereGeometry(.5,10,7)
const bloom=new T.IcosahedronGeometry(.5,0)
const bed=new T.CylinderGeometry(.5,.5,1,32)
const pot=new T.CylinderGeometry(.5,.33,1,10)
const tau=Math.PI*2

// A metre-square steel panel. Mipmaps let the fine perforations resolve
// to a single grey surface at the far end of the promenade.
function grateMaterial(){
  const size=256,texels=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const edge=Math.min(x,y,size-1-x,size-1-y)
    const hole=Math.hypot(x%8-3.5,y%8-3.5)
    const v=edge<1?56:edge<3?231:edge<9?184:edge<11?94:
      hole<2.8?48:hole<3.5?126:212
    texels.set([v-9,v,v+3,255],4*(x+y*size))
  }
  const map=new T.DataTexture(texels,size,size)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(grateWidth,grateDepth)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=Math.min(4,device.anisotropy)
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.36,metalness:.18})
}

export function labourGarden(w:World,s:Site,group:T.Group,plant:T.Material){
  labourAlley(w,s,plant)
  // Walk-through fountain. Each drain follows the pitch of the paving.
  const [fx,fz]=jumpingCentre,level=w.ground(fx,fz)
  const deck=new T.PlaneGeometry(grateWidth,grateDepth,grateWidth,grateDepth).rotateX(-Math.PI/2)
  const pos=deck.attributes.position
  for(let i=0;i<pos.count;i++){
    pos.setY(i,w.ground(fx+pos.getX(i),fz+pos.getZ(i))-level+.015)
  }
  deck.computeVertexNormals()
  const grate=new T.Mesh(deck,grateMaterial())
  grate.position.set(fx,level,fz)
  grate.receiveShadow=true
  group.add(grate)
  const jets=jumpingJets()
  for(const j of jets){
    const x=fx+j.x,z=fz+j.z,y=w.ground(x,z)
    j.floor=y-level+.015
    j.height+=j.floor
    j.crest+=j.floor
    s.at(x,y,z)
    s.put(0,.016,0,.16,.012,.16,0x92999d,bed)
    s.put(0,.023,0,.089,.008,.089,0x283335,bed)
  }
  group.add(fountainSpray(fx,level,fz,jets))

  // The planted circle beside the junction has three crescent beds.
  // Step the border with the slope instead of levelling the whole lawn.
  for(let i=0;i<128;i++){
    const a=i*tau/128,x=roundGarden[0]+gardenRadius*Math.sin(a),z=roundGarden[1]+gardenRadius*Math.cos(a)
    s.at(x,w.ground(x,z),z,a)
    s.put(0,-.03,0,.68,.19,.2,0xb4aa9a)
  }
  for(let k=0;k<3;k++)for(let i=-12;i<=12;i++){
    const a=k*tau/3+i*.054+.33,r=8.75+.4*Math.cos(i*.22)
    const x=roundGarden[0]+r*Math.sin(a),z=roundGarden[1]+r*Math.cos(a)
    const breadth=.42+2.2*Math.cos(i*.118)
    s.at(x,w.ground(x,z),z,a)
    s.put(0,.16,0,.81,.59,breadth,0x517241,leaf,plant)
    for(let j=-1;j<=1;j++)s.put(.13*j,.42-.07*Math.abs(j),breadth*.29*j,.36,.26,.37,
      j===0?0xf5e6bc:k===1?0xe39335:0xc5444b,bloom)
  }
  function soil(index:number,width:number,depth:number){
    const {p:[x,z],yaw}=labourBeds[index]
    s.at(x,w.ground(x,z),z,yaw)
    s.put(0,-.03,0,width,.17,depth,0x52382c,bed)
  }
  function clip(x:number,y:number,z:number,a:number,b:number,c:number,tint=0x88ad55){
    s.put(x,y,z,a,b,c,tint,leaf,plant)
  }
  soil(0,8,3.2)
  for(let i=0;i<18;i++){
    const a=i*tau/18
    s.put(3.95*Math.cos(a),.21,1.58*Math.sin(a),.033,.42,.033,0x6590ad)
  }
  function elephant(cx:number,k:number){
    const part=(x:number,y:number,z:number,a:number,b:number,c:number,tint?:number)=>
      clip(cx+x*k,y*k,z*k,a*k,b*k,c*k,tint)
    part(0,1.3,0,2.27,1.55,1.33)
    for(const side of [-1,1]){
      for(const x of [-.62,.58])part(x,.62,.36*side,.48,1.47,.48,0x719449)
      part(.81,1.53,side*.57,.76,1.05,.31,0x739d47)
    }
    part(1.03,1.59,0,1.02,1.13,1.01)
    for(let i=0;i<=9;i++){
      const u=i/9,d=.42-.21*u
      part(1.36+.31*u+.14*u*u,1.53-1.98*u+.94*u**4,0,d,d+.14,d)
    }
    part(-1.07,1.1,0,.14,.88,.13)
  }
  elephant(1.06,1.12)
  elephant(-1.12,.63)
  elephant(-2.62,.48)

  soil(1,4,2.45)
  for(const side of [-1,1]){
    clip(.92*side,.4,0,1.32,.67,.79,0x749552)
    for(const z of [-.25,.25])clip(1.12*side,.59,z,.98,.48,.29)
    for(let i=0;i<=12;i++){
      const t=i/12
      clip(side*(.53-.27*t+.17*Math.sin(t*4.4)),.52+t*.92,0,.18,.25,.18)
    }
    clip(.16*side,1.45,0,.3,.23,.21)
  }

  soil(2,3.5,3.5)
  const green=0x355c42
  s.bar(0,0,0,0,2.74,0,.1,green)
  for(let i=0;i<6;i++){
    const angle=tau*i/6,dx=Math.cos(angle),dz=Math.sin(angle)
    const height=i%2?2.12:2.72
    const y=(u:number)=>height-1.48*(1-u)**2
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6
      s.bar(a*dx,y(a),a*dz,b*dx,y(b),b*dz,.05,green)
    }
    s.put(dx,height,dz,.54,.31,.54,green,pot)
    clip(dx,height+.2,dz,.91,.52,.91)
    for(let j=0;j<23;j++){
      const a=j*2.4,r=.43*Math.sqrt(j/23)
      s.put(dx+r*Math.cos(a),height+.46-2.8*r*r,dz+r*Math.sin(a),
        .16,.16,.16,j%5?0xcf1940:0xff918f,bloom)
    }
  }
  for(let i=0;i<60;i++){
    const a=i*tau/60
    s.put(1.47*Math.cos(a),.14,1.47*Math.sin(a),.22,.23,.22,i%6<3?0xf3bf26:0xad1c23,bloom)
  }
  s.finish(group)
}
