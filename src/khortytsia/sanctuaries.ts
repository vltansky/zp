import * as T from 'three'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import type {IslandSite} from './site.ts'
import {granite} from '../outcrops.ts'
import {chance,mokosh,settings,type Setting,type StoneKind} from './plans/sanctuaryStones.ts'
import {benches,helm,hull,idols,mast,ship,simargl,stern} from './plans/tryhlav.ts'

// Unit stones: a footprint of one metre and a top at y=1. The part below
// zero stays in the soil, so a stone never floats on a slope.
function rock(detail:number,power:number,rough:number,top:number,smooth:boolean){
  const g=new T.IcosahedronGeometry(1,detail),p=g.getAttribute('position'),v=new T.Vector3()
  const cut=(a:number)=>Math.sign(a)*Math.abs(a)**power
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    const {x,y,z}=v,r=1+rough*Math.sin(x*5-z*3.1+1)*Math.cos(y*4+z*2.3)
    p.setXYZ(i,.5*r*(cut(x)+y*.1),Math.min(top+.16*x-.12*z,.33+.72*cut(y)*r),.5*r*(cut(z)-y*.08))
  }
  if(!smooth){g.computeVertexNormals();return g}
  // Duplicated corners share one averaged normal.
  g.computeVertexNormals()
  const n=g.getAttribute('normal'),sums=new Map<string,T.Vector3>()
  const id=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(a=>a.toFixed(3)).join()
  for(let i=0;i<p.count;i++){
    const sum=sums.get(id(i))??new T.Vector3()
    sums.set(id(i),sum.add(v.fromBufferAttribute(n,i)))
  }
  for(let i=0;i<p.count;i++){
    v.copy(sums.get(id(i))!).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  return g
}
const shapes:Record<StoneKind,T.BufferGeometry>={
  0:rock(1,.8,.12,.97,true),1:rock(0,.62,.2,.92,false),2:rock(1,.55,.05,.9,false),3:rock(1,.6,.09,1,false)
}
// Grey granite with a few reddish pieces, as in the photographs. The shared
// scan is brown, so the tints lean blue to cancel it.
const tints=[0xe6ebf0,0xc2cad3,0xd6dce2,0xb0b9c4,0xeeddd0,0xcad0d2]

function stones(w:World,s:Site,setting:Setting){
  setting.stones.forEach(({x,z,w:width,d,h,yaw,kind},i)=>{
    s.at(x,w.height(x,z),z,yaw)
    const tilt=kind===3?.05:kind===1?.42:.14
    const q=new T.Quaternion().setFromEuler(new T.Euler((chance(i,7)-.5)*tilt,0,(chance(i,8)-.5)*tilt))
    s.put(0,0,0,width,h,d,tints[Math.floor(chance(i,9)*6)],shapes[kind],granite,0,q)
  })
}

function carving(){
  const c=document.createElement('canvas')
  c.width=256;c.height=512
  const g=c.getContext('2d')!
  g.fillStyle='#77583f';g.fillRect(0,0,256,512)
  for(let i=0;i<150;i++){
    const x=chance(i,501)*256
    g.strokeStyle=i%3?'rgba(43,22,13,.34)':'rgba(190,160,124,.32)'
    g.lineWidth=.6+2*chance(i,502)
    g.beginPath();g.moveTo(x,512*chance(i,503)*.6)
    g.bezierCurveTo(x+4,180,x-4,330,x+3,512);g.stroke()
  }
  // Pale new wood at the foot, dark cap above two carved bands.
  const foot=g.createLinearGradient(0,512,0,430)
  foot.addColorStop(0,'rgba(178,160,138,.8)');foot.addColorStop(1,'rgba(178,160,138,0)')
  g.fillStyle=foot;g.fillRect(0,430,256,82)
  g.fillStyle='rgba(38,24,18,.55)';g.fillRect(0,0,256,62)
  g.strokeStyle=g.fillStyle='#24120b';g.lineCap='round'
  g.lineWidth=6;for(const y of [66,100]){g.beginPath();g.moveTo(0,y);g.lineTo(256,y);g.stroke()}
  g.lineWidth=4
  for(let x=10;x<256;x+=26){g.beginPath();g.moveTo(x,90);g.lineTo(x+7,75);g.lineTo(x+14,90);g.stroke()}
  g.lineWidth=5
  for(const side of [-1,1]){
    const x=128+side*22
    g.beginPath();g.arc(x,146,13,0,7);g.stroke()
    g.beginPath();g.arc(x,146,4,0,7);g.fill()
    g.beginPath();g.moveTo(128+side*7,140);g.quadraticCurveTo(128+side*20,114,128+side*42,130);g.stroke()
    g.beginPath();g.moveTo(128+side*7,134);g.lineTo(128+side*10,204);g.lineTo(128,212);g.stroke()
    // Moustache and long beard.
    for(let k=0;k<4;k++){
      g.beginPath();g.moveTo(128+side*(6+k*7),232+k*2)
      g.quadraticCurveTo(128+side*(22+k*8),260+k*7,128+side*(4+k*4),322-k*14);g.stroke()
    }
    g.beginPath();g.moveTo(128+side*48,120);g.lineTo(128+side*46,250);g.stroke()
  }
  g.beginPath();g.ellipse(128,232,13,5,0,0,7);g.fill()
  g.lineWidth=4
  for(let k=0;k<3;k++){g.beginPath();g.moveTo(116,350+k*26);g.lineTo(128,338+k*26);g.lineTo(140,350+k*26);g.stroke()}
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.93})
}
let wood:T.MeshStandardMaterial|undefined
const lathe=(profile:number[][])=>{
  // The middle of the texture faces +z.
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),14,Math.PI,Math.PI*2)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setY(i,Math.max(0,Math.min(1,p.getY(i))))
  return g
}
const round=lathe([[.46,-.12],[.52,0],[.47,.1],[.44,.5],[.47,.79],[.42,.8],[.42,.812],[.5,.822],[.5,.87],[.46,.93],[.3,.98],[0,1]])
const pointed=lathe([[.46,-.12],[.5,0],[.46,.1],[.44,.5],[.47,.79],[.42,.8],[.42,.812],[.5,.822],[.46,.89],[.27,.95],[0,1]])
const log=new T.CylinderGeometry(.5,.5,1,9),block=new T.BoxGeometry()
const ear=new T.ConeGeometry(.5,1,5)
const oak=0x6f5844,dark=0x493a30

function idol(w:World,s:Site,{p:[x,z],h,d,yaw,pointed:point}:{p:Point;h:number;d:number;yaw:number;pointed?:true},tint=0xffffff){
  wood??=carving()
  // A figure turns its +z face; map yaw zero is north.
  s.at(x,w.height(x,z),z,Math.PI-yaw)
  s.put(0,0,0,d,h,d,tint,point?pointed:round,wood)
  s.put(0,h*.655,d*.49,d*.13,h*.13,d*.16,0x745540,block)
}

function tryhlav(w:World,s:Site){
  idols.forEach((figure,i)=>idol(w,s,figure,[0xffffff,0xf0ded0,0xe5cdbb,0xffefdc,0x8e7d74,0xe2d0c2,0xf3dfd0][i]))
  const ground=([x,z]:Point,yaw=0)=>s.at(x,w.height(x,z),z,yaw)
  ground(mast.p)
  s.put(0,mast.h/2-.1,0,mast.d,mast.h+.2,mast.d,oak,log)
  s.put(0,mast.h+.015,0,mast.d*.8,.05,mast.d*.8,0x33241c,log)
  ground(stern.p)
  const {along,across,h}=stern,d=h/5
  const turnX=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0)),turnZ=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2))
  for(let i=-1;i<5;i++)for(const side of [-1,1]){
    const tint=i%2?oak:0x62503f
    s.put(side*along/2,d*(i+.5),0,d,across+.3,d,tint,log,undefined,0,turnX)
    s.put(0,d*(i+1),side*across/2,d,along+.3,d,tint,log,undefined,0,turnZ)
  }
  for(let i=0;i<5;i++)s.put((i-2)*along/5,h+.05,0,along/5,.09,across,i%2?oak:0x7b644d,block)
  // A wolf mask on each of the four sides.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,out=(i%2?along:across)/2+.13,cx=Math.sin(a),cz=Math.cos(a)
    const wolf=(u:number,y:number,v:number,sx:number,sy:number,sz:number,tint:number,geo:T.BufferGeometry=block)=>
      s.put(cx*(out+v)+cz*u,y,cz*(out+v)-cx*u,sx,sy,sz,tint,geo,undefined,a)
    wolf(0,.62,0,.4,.36,.14,dark);wolf(0,.52,.13,.18,.17,.22,0x5e4b3b)
    for(const e of [-1,1]){wolf(e*.14,.87,0,.13,.2,.1,dark,ear);wolf(e*.1,.67,.075,.06,.035,.02,0xd8b577)}
  }
  ground(helm)
  s.put(0,.2,0,.46,.5,.46,oak,log);s.put(-.2,.62,0,.09,.7,.5,0x7b644d,block)
  // Simargl, the winged dog at the bow, faces east.
  ground(simargl)
  const soft=shapes[0]
  s.put(0,.04,0,1.05,.2,.5,dark,block)
  for(const u of [-.32,.26])for(const e of [-1,1])s.put(u,.3,e*.13,.12,.5,.12,oak,log)
  s.put(-.03,.56,0,1,.3,.4,oak,soft);s.put(.27,.68,0,.4,.42,.4,oak,soft)
  s.put(.42,.98,0,.38,.24,.3,oak,soft);s.put(.62,.98,0,.3,.12,.16,dark,soft)
  s.put(-.5,.72,0,.1,.5,.1,oak,log,undefined,0,new T.Quaternion().setFromEuler(new T.Euler(0,0,.6)))
  for(const e of [-1,1]){
    s.put(.36,1.27,e*.09,.1,.18,.08,dark,ear)
    s.put(-.1,.84,e*.2,.62,.26,.07,0x7d664f,soft,undefined,0,new T.Quaternion().setFromEuler(new T.Euler(e*.3,0,-.5)))
  }
  for(const [a,b] of benches){
    const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    ground(mid)
    s.put(0,.42,0,Math.hypot(b[0]-a[0],b[1]-a[1]),.1,.36,0x8d7558,block)
    for(const e of [-1,1])s.put(e*1.05,.18,0,.3,.42,.3,dark,log)
  }
  hull.forEach(([x,z],i)=>{
    ground([x,z],i)
    s.put(0,0,0,.42+.25*chance(i,601),.16+.14*chance(i,602),.38,tints[i%5],shapes[0],granite)
  })
  // Reddish offering stones at the feet of the three.
  for(const [i,[u,v,r]] of [[2.6,-.9,.75],[2.5,1.05,.85],[4.1,1.2,.6],[4,-1.1,.65],[.7,.5,.45]].entries()){
    ground([ship.x+u,ship.z+v],i)
    s.put(0,0,0,r,.25,r*.75,0xf2c9ae,shapes[0],granite)
  }
}

export const sites:IslandSite[]=[
  ...settings.map((setting):IslandSite=>({
    name:'sanctuary-'+setting.name,points:[setting.centre],margin:setting.name==='cromlechs'||setting.name==='braharnia'?18:8,
    draw(w,s){
      stones(w,s,setting)
      if(setting.name==='egg')idol(w,s,{p:[mokosh.x,mokosh.z],h:mokosh.h,d:.42,yaw:mokosh.yaw},0xd9d2c4)
    }
  })),
  {name:'sanctuary-tryhlav',points:[[ship.x,ship.z]],margin:10,draw:(w,s)=>tryhlav(w,s)}
]
