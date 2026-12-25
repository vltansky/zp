import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random,type World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {granite} from '../outcrops.ts'
import type {IslandSite} from './site.ts'
import {amulets,anvil,barrels,cannons,carts,courtBenches,flagstones,hitchRails,kolo,koloBenches,koloBins,koloCross,lanterns,
  logSeats,millstones,pots,souvenirTables,stelae,stoneBanks,tavernTables,trailBenches,trough,vendorCart,woodpiles,type Prop} from './plans/museumGreen.ts'

const tau=Math.PI*2,quarter=Math.PI/2
const drum=new T.CylinderGeometry(.5,.5,1,10)
const lying=drum.clone().rotateZ(quarter)
// Eight spokes, hub and rim. The axle runs along x.
const wheel=mergeGeometries([
  new T.TorusGeometry(.46,.045,4,16).toNonIndexed(),
  new T.CylinderGeometry(.09,.09,.2,8).rotateX(quarter).toNonIndexed(),
  ...[0,1,2,3].map(i=>new T.BoxGeometry(.05,.88,.05).rotateZ(i*Math.PI/4).toNonIndexed()),
])!.rotateY(quarter)
const turned=(profile:[number,number][],segments=10)=>new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),segments)
const cask=turned([[0,0],[.25,0],[.31,.42],[.25,.84],[0,.84]])
const jug=turned([[0,0],[.1,0],[.17,.15],[.15,.27],[.07,.36],[.1,.42],[.07,.41]])
const gun=turned([[0,-.86],[.05,-.84],[.03,-.76],[.15,-.72],[.15,-.3],[.125,-.28],[.1,.72],[.13,.75],[.125,.84],[.06,.84],[.055,.7]]).rotateX(quarter)
const pebble=new T.IcosahedronGeometry(.5,0)
const flag=new T.CircleGeometry(.5,6).rotateX(-quarter)
// Fresh light stone of the sculptures and stelae, paler than the cliffs.
const pale=new T.MeshStandardMaterial({roughness:.95,flatShading:true})
const oak=[0x625d54,0x6d675d,0x59544b,0x777066]
const iron=0x2f3233

function cart(s:Site,w:World,[x,z,yaw]:Prop){
  s.at(x,w.height(x,z),z,yaw)
  for(const [u,r] of [[-.78,.52],[.72,.42]] as const){
    for(const side of [-1,1])s.put(u,r,side*.55,2*r,2*r,2*r,oak[2],wheel,undefined,quarter)
    s.put(u,r,0,.11,.11,1.2,oak[2])
  }
  s.put(0,.62,0,2.1,.07,.62,oak[1])
  // Flared plank sides on ribs, as in the winter photo.
  for(const side of [-1,1]){
    const lean=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),side*.42)
    for(const [k,h] of [.74,.9,1.06].entries())s.put(0,h,side*(.36+k*.072),2.3+k*.1,.145,.045,oak[(k+1)%4],undefined,undefined,0,lean)
    for(const u of [-1,-.33,.33,1])s.put(u,.89,side*.45,.06,.56,.06,oak[2],undefined,undefined,0,lean)
  }
  for(const u of [-1.06,1.06])s.put(u,.88,0,.05,.42,.86,oak[3])
  s.bar(.8,.5,0,2.5,.12,0,.08,oak[1])
}

function cannon(s:Site,w:World,[x,z,yaw]:Prop){
  s.at(x,w.height(x,z),z,yaw)
  for(const side of [-1,1]){
    s.put(side*.42,.44,.2,.88,.88,.88,oak[2],wheel)
    s.bar(side*.16,.66,.45,side*.13,.1,-1.05,.13,oak[0])
  }
  s.put(0,.44,.2,.98,.1,.1,iron)
  s.put(0,.1,-1,.4,.12,.14,oak[0])
  s.put(0,.76,.28,1,1,1,0x3c3f3a,gun,undefined,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.09))
}

function table(s:Site,w:World,[x,z,yaw]:Prop,cloth?:number){
  s.at(x,w.height(x,z),z,yaw)
  const top=cloth??oak[3]
  s.put(0,.76,0,1.6,.06,.7,top)
  if(cloth)s.put(0,.44,0,1.5,.62,.62,0x8d1f22)
  else for(const u of [-.62,.62]){
    s.put(u,.37,0,.09,.74,.56,oak[2])
    for(const side of [-1,1])s.put(u,.21,side*.72,.09,.42,.24,oak[2])
  }
  if(cloth){
    for(let i=0;i<9;i++)s.put(-.64+i*.16,.83,(i%3-1)*.2,.1,.09+i%3*.03,.1,[0xd8c49a,0x8d5f36,0xe3b64a][i%3])
  }else for(const side of [-1,1])s.put(0,.44,side*.72,1.6,.06,.28,oak[1])
}

function bench(s:Site,w:World,[x,z,yaw]:Prop){
  s.at(x,w.height(x,z),z,yaw)
  for(let i=0;i<5;i++)s.put(0,.46,-.18+i*.09,1.6,.05,.08,0x715b49)
  for(const u of [-.82,.82]){
    for(const v of [-.2,.2])s.put(u,.3,v,.05,.66,.05,iron)
    s.put(u,.63,0,.05,.05,.46,iron)
  }
}

function woodpile(s:Site,w:World,[x,z,yaw]:Prop,rnd:()=>number){
  s.at(x,w.height(x,z),z,yaw)
  for(let row=0;row<5;row++)for(let i=0;i<10-row%2;i++){
    const d=.17+rnd()*.05
    s.put(-.9+(i+row%2/2)*.2,.09+row*.17,0,d,d,.46,[0x9b815f,0x7d6952,0x8c7458,0x6b5a48][Math.floor(rnd()*4)],log)
  }
}
const log=new T.CylinderGeometry(.5,.5,1,6).rotateX(quarter)

function sichYard(w:World,s:Site){
  const rnd=random(9307)
  for(const p of carts)cart(s,w,p)
  for(const p of cannons)cannon(s,w,p)
  for(const p of souvenirTables)table(s,w,p,0xb3262a)
  for(const p of tavernTables)table(s,w,p)
  for(const p of woodpiles)woodpile(s,w,p,rnd)
  for(const [x,z] of barrels){
    s.at(x,w.height(x,z),z)
    s.put(0,0,0,1,1,1,oak[1],cask)
    for(const h of [.2,.64])s.put(0,h,0,.6,.04,.6,iron,drum)
  }
  for(const [x,z,yaw] of logSeats){
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,.36,0,1.9,.3,.32,oak[1],lying)
    for(const u of [-.6,.6])s.put(u,.12,0,.22,.3,.34,oak[2])
  }
  for(const [x,z,yaw] of lanterns){
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,1.1,0,.1,2.2,.1,oak[2])
    s.put(0,2.32,0,.2,.26,.2,0xb49a63)
    s.put(0,2.49,0,.3,.07,.3,iron)
  }
  {
    const [x,z,yaw]=millstones
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,.14,0,1.05,.28,1.05,0x9d9a90,drum)
    s.put(.03,.4,.02,.98,.22,.98,0x8b8980,drum)
    s.put(.03,.515,.02,.17,.012,.17,0x2b2a27,drum)
    const lean=new T.Quaternion().setFromEuler(new T.Euler(1.15,0,.1))
    s.put(-.08,.42,.68,.96,.2,.96,0x96938a,drum,undefined,0,lean)
  }
  for(const [x,z,yaw] of hitchRails){
    s.at(x,w.height(x,z),z,yaw)
    for(const u of [-1.2,0,1.2])s.put(u,.5,0,.13,1.12,.13,oak[2],drum)
    s.bar(-1.45,.98,0,1.45,.98,0,.11,oak[0])
  }
  {
    const [x,z,yaw]=pots
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,.42,0,1.8,.06,.4,oak[1])
    for(const u of [-.75,.75])s.put(u,.2,0,.08,.42,.36,oak[2])
    for(let i=0;i<13;i++){
      const up=i<7,k=up?1:1.35,c=[0x9a5433,0xb06a41,0x5b4033,0x7d4a30][i%4]
      s.put(up?-.75+i*.25:-.9+(i-7)*.34,up?.45:0,up?0:.42,k,k*(.8+rnd()*.4),k,c,jug)
    }
  }
  {
    const [x,z,yaw]=anvil
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,.27,0,.46,.56,.46,oak[1],drum)
    s.put(0,.6,0,.2,.12,.16,iron)
    s.put(0,.72,0,.52,.13,.17,iron)
    s.bar(-.1,.82,-.02,.3,.82,.06,.035,oak[3])
    s.put(-.12,.83,-.02,.09,.09,.16,iron)
    // A wheel waiting for its tyre leans on the wall.
    s.put(1.25,.5,-.62,1,1,1,oak[1],wheel,undefined,0,new T.Quaternion().setFromEuler(new T.Euler(-.18,quarter,0,'XYZ')))
  }
  {
    const [x,z,yaw]=trough
    s.at(x,w.height(x,z),z,yaw)
    s.put(0,.24,0,1.5,.08,.46,oak[2])
    for(const side of [-1,1])s.put(0,.36,side*.21,1.5,.28,.06,oak[0])
    for(const u of [-.72,.72])s.put(u,.24,0,.07,.48,.46,oak[1])
    s.put(0,.4,0,1.38,.02,.37,0x3d4c4e)
  }
  // The rubble foot of the long log houses is loose and uneven.
  s.at(0,0,0)
  for(const [[x,z],[u,v]] of stoneBanks){
    const length=Math.hypot(u-x,v-z),a=(u-x)/length,b=(v-z)/length
    for(let i=0;i<length*5;i++){
      const at=rnd()*length,out=.04+rnd()**1.6*.62,size=.17+rnd()*.25
      const px=x+a*at-b*out,pz=z+b*at+a*out,shade=.62+rnd()*.42
      const tint=new T.Color(shade,shade*.98,shade*.94).getHex()
      s.put(px,w.height(px,pz)+size*.16+Math.max(0,.3-out)*.5,pz,size*1.25,size*.8,size,tint,pebble,granite,rnd()*tau)
    }
  }
}

function forecourt(w:World,s:Site){
  const rnd=random(1983)
  const [x,z,yaw]=vendorCart
  s.at(x,w.height(x,z),z,yaw)
  const red=0x7d3522,dark=0x5f2a1c
  // Two spoked wheels under one end, wooden props under the other.
  for(const side of [-1,1]){
    s.put(-.82,.36,side*.5,.72,.72,.72,0x4a2f24,wheel,undefined,quarter)
    s.put(.72,.2,side*.42,.17,.44,.17,0x96835f)
    s.put(.72,.03,side*.42,.34,.1,.3,0x8b8574)
    for(let k=0;k<4;k++)s.put(0,.5+k*.13,side*(.46+k*.022),1.78+k*.08,.12,.04,k%2?red:0x88402a)
    for(const u of [-.86,.86])s.put(u,1.48,side*.46,.08,1.2,.08,dark)
    for(let k=0;k<6;k++){
      const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),side*.66)
      s.put(0,2.5-k*.085,side*(.06+k*.112),2.3,.026,.15,k%2?red:0x6f2f1f,undefined,undefined,0,slope)
    }
  }
  for(const u of [-.9,.9]){
    s.put(u,.7,0,.04,.52,.94,red)
    s.put(u,2.08,0,.07,.07,1.02,dark)
    s.put(u,2.28,0,.05,.4,.07,dark)
  }
  s.put(0,.46,0,1.8,.06,.9,dark)
  s.put(0,.98,0,1.86,.04,1,0xa65a35)
  for(const p of courtBenches)bench(s,w,p)
  // Irregular flags break up the paving near the doors.
  const xs=flagstones.map(p=>p[0]),zs=flagstones.map(p=>p[1])
  const left=Math.min(...xs),top=Math.min(...zs),wide=Math.max(...xs)-left,deep=Math.max(...zs)-top
  s.at(0,0,0)
  for(let i=0,n=0;i<1400&&n<640;i++){
    const px=left+rnd()*wide,pz=top+rnd()*deep
    if(!within(px,pz))continue
    n++
    const size=.4+rnd()*.7,shade=.14+rnd()*.1
    const tint=new T.Color(shade,shade*1.02,shade*1.01).getHex()
    const e=.4,dx=(w.height(px+e,pz)-w.height(px-e,pz))/(2*e),dz=(w.height(px,pz+e)-w.height(px,pz-e))/(2*e)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-dx,1,-dz).normalize())
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rnd()*tau))
    s.put(px,w.height(px,pz)+.022+n%7*.001,pz,size,1,size*(.55+rnd()*.4),tint,flag,undefined,0,q)
  }
}
function within(x:number,z:number){
  let hit=false
  flagstones.forEach(([a,b],i)=>{
    const [u,v]=flagstones[(i+1)%flagstones.length]
    if(b>z!==v>z&&x<a+(z-b)*(u-a)/(v-b))hit=!hit
  })
  return hit
}

// Rough stone totems about two metres tall. `shape` widens the shaft by
// height; the front keeps a shallow carved relief.
function totem(shape:(h:number)=>number,relief:(u:number,h:number)=>number){
  const g=new T.CylinderGeometry(1,1,1,16,22)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)+.5,a=Math.atan2(p.getX(i),p.getZ(i)),u=Math.sin(a),face=Math.max(0,Math.cos(a))
    const flat=Math.hypot(p.getX(i),p.getZ(i))
    const r=flat*(shape(h)+.018*Math.sin(a*3+h*11)+.012*Math.sin(a*7-h*23)+face*relief(u,h))
    p.setXYZ(i,u*r,h,Math.cos(a)*r*.68)
  }
  g.computeVertexNormals()
  return g
}
const bump=(v:number,at:number,wide:number)=>Math.exp(-(((v-at)/wide)**2))
const guardian=totem(h=>.2-.03*bump(h,.72,.06)+.035*bump(h,.35,.2)-.09*Math.max(0,h-.86)/.14,
  (u,h)=>.05*bump(h,.84,.05)*bump(u,0,.18)-.03*bump(h,.88,.018)*bump(Math.abs(u),.3,.12)+.045*bump(h,.48+.12*Math.abs(u),.028))
const pillar=totem(h=>.23-.05*h+.03*Math.sin(h*9),
  (u,h)=>.05*bump(Math.hypot(u*.7,(h-.7)*2.2),.24,.05)-.03*bump(u,0,.07)*bump(h,.36,.2))
const mother=totem(h=>.25-.1*bump(h,.7,.07)-.05*bump(h,.88,.1)-.12*Math.max(0,h-.92)/.08,
  (u,h)=>.06*bump(h,.44,.09)*bump(u,0,.3)+.03*bump(h,.84,.05)*bump(u,0,.14))
const carved=[guardian,pillar,mother]

function circle(w:World,s:Site){
  for(const [i,[x,z,yaw]] of amulets.entries()){
    s.at(x,w.height(x,z),z,yaw)
    const height=1.95+(i*5%7)*.09,tint=[0xa39f92,0x978f7f,0x8f8c84,0x9e937d][i%4]
    s.put(0,.02,0,1.15,.24,.9,0xa7a396)
    s.put(0,.1,0,1.5+i%3*.13,height,1.5,tint,carved[i%3],pale)
  }
  for(const p of koloBenches)bench(s,w,p)
  for(const [x,z] of koloBins){
    s.at(x,w.height(x,z),z)
    s.put(0,.38,0,.44,.78,.44,0x5b3a2c,drum)
    s.put(0,.77,0,.36,.02,.36,0x231e1b,drum)
  }
  // Short-armed stone cross on a low plinth, beside the circle.
  const [x,z,yaw]=koloCross,stone=0x9d998e
  s.at(x,w.height(x,z),z,yaw)
  s.put(0,.08,0,1.4,.5,1.1,stone,undefined,pale)
  s.put(0,.52,0,.85,.5,.6,stone,undefined,pale)
  s.put(0,1.55,0,.42,1.7,.34,stone,undefined,pale)
  s.put(0,1.95,0,1.35,.4,.34,stone,undefined,pale)
  s.put(0,2.32,0,.52,.2,.36,stone,undefined,pale)
  for(const side of [-1,1])s.put(side*.64,1.95,0,.18,.54,.36,stone,undefined,pale)
  s.put(0,.55,.31,.5,.3,.03,0x35332f)
}

// Flat-faced boulder with a rounded head, 1.7 m tall.
const stele=(()=>{
  const g=new T.BoxGeometry(1,1,1,6,10,2)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),h=p.getY(i)+.5,d=p.getZ(i)
    const head=Math.sqrt(Math.max(.12,1-Math.max(0,(h-.72)/.28)**2))
    const chip=.024*Math.sin(h*17+u*5)+.016*Math.sin(h*31+d*9)
    const edge=Math.abs(u)>.45?chip:chip*.12
    p.setXYZ(i,u*(1.02-.14*h)*head+Math.sign(u)*edge,h-.05*u*u*Math.max(0,h-.6)*4,d*(1.05-.35*h)*(1-.35*Math.max(0,Math.abs(u)-.33)*4*.5))
  }
  g.computeVertexNormals()
  return g
})()
function inscription(){
  const c=document.createElement('canvas')
  c.width=256;c.height=128
  const g=c.getContext('2d')!
  g.font='bold 38px Georgia';g.textAlign='center';g.fillStyle='#37342f'
  g.fillText('Тарас',128,52,240);g.fillText('Шевченко',128,98,240)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,transparent:true,roughness:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
}
const plate=new T.PlaneGeometry()

function shevchenkoPath(w:World,s:Site){
  const label=inscription()
  for(const [i,[x,z,yaw]] of stelae.entries()){
    const height=1.5+(i*3%5)*.08,width=.74+(i%3)*.05
    s.at(x,Math.min(w.height(x-.3,z),w.height(x+.3,z),w.height(x,z))-.08,z,yaw)
    s.put(0,0,0,width,height,.42,0xb9b7b0,stele,pale)
    s.put(0,height*.56,.2,.6,.3,1,0xffffff,plate,label,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.045))
  }
  for(const p of trailBenches)bench(s,w,p)
}

const points=(...lists:(readonly Prop[])[])=>lists.flat().map(([x,z]):[number,number]=>[x,z])
export const sites:IslandSite[]=[
  {name:'sich-yard-props',margin:6,draw:sichYard,
    points:points(carts,cannons,barrels,logSeats,lanterns,[millstones,pots,anvil],woodpiles)},
  {name:'museum-forecourt',margin:3,draw:forecourt,points:[...points([vendorCart],courtBenches),...flagstones]},
  {name:'cossack-circle',margin:16,draw:circle,points:points(amulets,[koloCross])},
  {name:'shevchenko-path',margin:3,draw:shevchenkoPath,points:points(stelae,trailBenches)},
]
