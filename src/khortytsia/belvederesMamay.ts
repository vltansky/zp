import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random,type World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {granite} from '../outcrops.ts'
import {ball,blend,carve,cut,limb} from './belvederesCarve.ts'
import {lighthouse,mamay} from './plans/belvederes.ts'

// Cossack Mamay, 2009. Seven tonnes of granite are about 2.6 m3, which sets
// the height near 2.2 m. He faces +z, his left hand (+x) on the neck.
const body=blend(.16,
  ball([0,.92,-.16],[.58,.78,.44]),ball([0,1.22,-.14],[.7,.34,.38]),limb([0,.1,-.34],[0,.8,-.34],.36),
  limb([-.3,.3,.02],[-.74,.3,.34],.29),limb([.3,.3,.02],[.74,.3,.34],.29),
  limb([-.74,.23,.4],[.02,.17,.74],.21,.17),limb([.74,.23,.4],[.1,.17,.6],.21,.17),
  ball([0,.18,.2],[.8,.2,.5]),limb([0,1.4,-.06],[0,1.7,.02],.2))
const sleeves=blend(.09,
  limb([-.56,1.2,-.12],[-.76,.86,.14],.22,.19),limb([-.76,.86,.14],[-.24,.76,.52],.18,.12),
  limb([.56,1.2,-.12],[.76,.9,.18],.22,.18),limb([.76,.9,.18],[.6,1.12,.46],.16,.11),
  ball([.6,1.18,.48],[.13,.15,.12]),ball([-.14,.78,.6],[.19,.1,.09]))
const bandura=blend(.05,
  ball([-.02,.8,.44],[.42,.4,.14]),limb([.24,.98,.46],[.68,1.24,.44],.085,.07),ball([.76,1.3,.42],[.15,.1,.09]))
const collar=blend(.05,limb([-.2,1.52,-.1],[0,1.36,.2],.075),limb([.2,1.52,-.1],[0,1.36,.2],.075),
  ball([0,1.2,.31],[.05,.08,.05]))
const figure=blend(.035,body,sleeves,bandura,collar)
const head=blend(.035,
  blend(.12,ball([0,1.94,.03],[.215,.27,.24]),ball([0,1.77,.08],[.165,.18,.17])),limb([0,1.5,-.02],[0,1.72,.02],.17),
  limb([-.13,1.965,.215],[.13,1.965,.215],.028),limb([0,1.95,.255],[0,1.845,.315],.028,.042),
  limb([-.02,1.79,.27],[-.1,1.72,.255],.032),limb([.02,1.79,.27],[.1,1.72,.255],.032),
  limb([-.1,1.72,.255],[-.09,1.47,.24],.034,.022),limb([.1,1.72,.255],[.09,1.47,.24],.034,.022),
  ball([-.21,1.88,.02],[.035,.075,.05]),ball([.21,1.88,.02],[.035,.075,.05]),
  limb([0,2.2,.02],[.17,2.08,.1],.035,.025),ball([-.075,1.915,.225],[.035,.018,.02]),ball([.075,1.915,.225],[.035,.018,.02]))
const block=blend(.25,ball([0,.55,0],[.95,.85,.4]),ball([.35,.75,0],[.6,.8,.36]),limb([-.5,.1,0],[.6,.1,0],.42))

// Brown flagstones with pale joints. Horizontal axes give the texture place.
function flags(){
  const c=document.createElement('canvas');c.width=c.height=160
  const g=c.getContext('2d')!,cells:[number,number,number][]=[],rnd=random(2009)
  for(let i=0;i<30;i++)cells.push([rnd()*160,rnd()*160,i])
  const image=g.createImageData(160,160)
  for(let y=0;y<160;y++)for(let x=0;x<160;x++){
    let a=1e9,b=1e9,at=0
    for(const [u,v,i] of cells){
      const dx=Math.abs(x-u),dy=Math.abs(y-v),d=Math.hypot(Math.min(dx,160-dx),Math.min(dy,160-dy))
      if(d<a){b=a;a=d;at=i}else if(d<b)b=d
    }
    const joint=b-a<1.5,k=.93+.11*Math.sin(at*12.9)
    image.data.set(joint?[186,175,160,255]:[158*k,139*k,121*k,255],(y*160+x)*4)
  }
  g.putImageData(image,0,0)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.9})
}
// Fine salt-and-pepper grain. The shared cliff granite has metre-wide stains
// which would break up the face.
function speckle(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d')!,rnd=random(1509),image=g.createImageData(128,128)
  for(let i=0;i<image.data.length;i+=4){
    const r=rnd(),k=r<.1?150+rnd()*30:r<.3?198:216+rnd()*22
    image.data.set([k*.985,k,k*.99,255],i)
  }
  g.putImageData(image,0,0)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.4,1.4);map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.84})
}
let paving:T.Material|undefined
export const flagstones=()=>paving??=flags()

function dome(){
  const {mound,rise}=mamay,rows=[new T.Vector2(mound+.02,-.4)]
  for(let i=0;i<=8;i++){
    const r=mound*(1-i/8)
    rows.push(new T.Vector2(Math.max(.001,r),rise*(1-(r/mound)**2.2)))
  }
  const g=new T.LatheGeometry(rows,36),{position,uv}=g.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/1.7,position.getZ(i)/1.7)
  return g
}

export function* cossackMamay(w:World,s:Site):Generator<void>{
  const [x,z]=mamay.p,y=w.height(x,z)
  s.at(x,y,z,mamay.yaw)
  s.put(0,0,0,1,1,1,0xffffff,dome(),flagstones())
  const pale=speckle()
  const stone=(g:T.BufferGeometry,u:number,v:number,t:number,yaw=0)=>s.put(u,v,t,1,1,1,0xdcdedb,g,pale,yaw)
  stone(yield* carve(figure,[-1.12,-.12,-.8],[1.12,1.62,1.05],.06),0,mamay.rise-.03,0)
  stone(yield* carve(head,[-.3,1.48,-.26],[.3,2.28,.4],.028),0,mamay.rise-.03,0)
  const [a,b]=mamay.boulder
  s.at(x,w.height(x+a*Math.cos(mamay.yaw)+b*Math.sin(mamay.yaw),z-a*Math.sin(mamay.yaw)+b*Math.cos(mamay.yaw)),z,mamay.yaw)
  stone(yield* carve(block,[-1.2,-.3,-.6],[1.2,1.65,.6],.1),a,0,b,.5)
  // The dark plate with the inscription, left without letters.
  const q=new T.Quaternion().setFromEuler(new T.Euler(-.08,.5,0,'YXZ'))
  s.put(a+.39*Math.sin(.5),.8,b+.39*Math.cos(.5),1.15,.5,.07,0x6f6f63,undefined,undefined,0,q)
}

// Granite boulder with one bored hole. The guide gives the hole as 30 cm
// across; the photograph then makes the visible stone 3.4 m long, .8 m high.
const boulder=cut(blend(.35,ball([-.75,.05,0],[.95,.7,.7]),ball([.2,.12,0],[.95,.72,.8]),ball([.95,-.12,.05],[.85,.55,.65]),
  limb([-1.1,-.1,-.1],[.6,.35,-.25],.3)),limb([.02,.3,1.1],[.05,.24,.3],.15),.04)
export function* oldLighthouse(w:World,s:Site):Generator<void>{
  const [x,z]=lighthouse.p
  s.at(x,w.height(x,z),z,lighthouse.yaw)
  const g=yield* carve(boulder,[-1.9,-.6,-1],[1.95,1,1.05],.075)
  s.put(0,0,0,1,1,1,0xffe2d2,g,granite)
  // Shade at the bottom of the bore: too small for the shadow map.
  s.put(.045,.25,.33,.3,.3,.2,0x1c1613,new T.SphereGeometry(.5,12,8))
}
