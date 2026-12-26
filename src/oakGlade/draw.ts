import * as T from 'three'
import {wood} from '../canopy.ts'
import {cloth,horse as horseBody,horseHip,horseLeg} from '../khortytsia/cossackLook.ts'
import {thatch} from '../khortytsia/horseTheatreParts.ts'
import {device} from '../deviceProfile.ts'
import {leaves} from '../foliage.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {PaintedKit} from '../paintedKit.ts'
import type {Point} from '../types.ts'
import {uploadOnce} from '../uploadOnce.ts'
import {bandura,board,brook,church,figures,gateway,horse,masts,oak,oakRegions,railPosts,rail,stones,table} from './plan.ts'
import {crownLimbs,leafClusters,oakWood} from './tree.ts'

const card=new T.PlaneGeometry(),ball=new T.SphereGeometry(.5,10,7),drum=new T.CylinderGeometry(.5,.5,1,18)
const boulder=new T.SphereGeometry(.5,14,10)
{
  const p=boulder.attributes.position
  for(let i=0;i<p.count;i++){
    const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)],k=1+.13*Math.sin(x*7+y*5)+.1*Math.sin(z*8-y*6)+.05*Math.sin(x*17+z*13)
    p.setXYZ(i,x*k,y*k,z*k)
  }
  boulder.computeVertexNormals()
}
const bark=wood.clone()
bark.vertexColors=true
bark.normalScale.set(1.7,1.7)
bark.customProgramCacheKey=()=>'oak-wood'
// The scan is of brown living bark. Bare oak that has stood for years is pale
// grey, so take the relief from the scan and the colour from the vertices.
bark.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb=vec3(clamp(.1+dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*19.,0.,1.2));`)
}
const bronze=new T.MeshStandardMaterial({color:0x27221f,roughness:.42,metalness:.55})
const granite=new T.MeshStandardMaterial({color:0xa79b91,roughness:.95})
const water=new T.MeshStandardMaterial({color:0x39463b,roughness:.16,metalness:.1})
const plain=(g:T.BufferGeometry)=>{g.deleteAttribute('color');return g}
const solid=(g:T.BufferGeometry,m:T.Material,shadow=true)=>{const mesh=new T.Mesh(g,m);mesh.castShadow=shadow;mesh.receiveShadow=true;return mesh}
const pole=0x6d5a45,white=0xe9e9e4

function tree(w:World,s:Site,out:T.Group){
  const [x,z]=oak,y=w.height(x,z)
  const body=solid(oakWood(device.mobile?.7:1),bark)
  body.position.set(x,y,z);out.add(body)
  s.at(x,y,z)
  // The whole crown image as a cluster gives leaves of about the right size.
  for(const {x:u,y:v,z:t,size,turn,tilt} of leafClusters)for(const k of [0,1])
    s.put(u,v,t,size*1.35,size,1,0xb9c48a,card,leaves[0],0,new T.Quaternion().setFromEuler(new T.Euler(tilt,turn+k*Math.PI/2,0,'YXZ')))
}

/** White steel masts and the thin ropes that hold the limbs. */
function stays(w:World,s:Site){
  const [x,z]=oak
  s.at(x,w.height(x,z),z)
  const ends=crownLimbs.map(l=>l.path[Math.max(1,l.path.length-2)]).filter(p=>p[1]>1.8)
  for(const {foot:[u,v],top:[p,q],h} of masts){
    const at=(k:number)=>[u+(p-u)*k,h*k,v+(q-v)*k] as const
    s.bar(...at(-.01),...at(.46),.27,white,drum);s.bar(...at(.46),...at(1),.21,white,drum)
    s.bar(...at(.445),...at(.462),.3,0x8a5a3c,drum);s.put(u,.05,v,.62,.1,.62,0x9a958a,drum)
    s.put(...at(1.004),.24,.16,.24,0x8a5a3c,ball)
  }
  s.shadows=false;s.range=160
  ends.forEach((end,i)=>{
    for(const k of [0,1]){
      const m=masts[(i+k*(1+i%2))%3],reach=.985-.17*((i+k)%3)
      s.bar(m.foot[0]+(m.top[0]-m.foot[0])*reach,m.h*reach,m.foot[1]+(m.top[1]-m.foot[1])*reach,...end,.024,0x7b7975)
    }
  })
  // Guys to the ground and between the tops.
  masts.forEach((m,i)=>{
    const next=masts[(i+1)%3],l=Math.hypot(...m.foot)
    s.bar(m.top[0],m.h*.98,m.top[1],next.top[0],next.h*.98,next.top[1],.024,0x7b7975)
    s.bar(m.top[0],m.h*.98,m.top[1],m.foot[0]/l*10.6,.1,m.foot[1]/l*10.6,.026,0x54524e)
  })
}

function fence(s:Site){
  railPosts.forEach(([x,z],i)=>{
    const lean=.05*Math.sin(i*5.1),h=rail.height+.08*Math.sin(i*3.3)
    s.bar(x,-.2,z,x+lean,h,z-lean,.13,pole)
    if(!i)return
    const [u,v]=railPosts[i-1],a=rail.height+.08*Math.sin(i*3.3-3.3)
    s.bar(u,a,v,x,h,z,.095,i%3?pole:0x7d6a52)
  })
  // The picket gate closes the gap.
  const [a,b]=[railPosts.at(-1)!,railPosts[0]],n=7
  for(let i=1;i<n;i++){
    const k=i/n,x=a[0]+(b[0]-a[0])*k,z=a[1]+(b[1]-a[1])*k
    s.put(x,.47,z,.11,.82,.03,0x5d4a38,undefined,undefined,Math.atan2(a[1]-b[1],b[0]-a[0]))
  }
  for(const h of [.28,.7])s.bar(a[0],h,a[1],b[0],h,b[1],.05,0x5d4a38)
}

function sign(){
  const k=Math.min(1,device.textureSize/2048),c=document.createElement('canvas')
  c.width=Math.round(768*k);c.height=Math.round(512*k)
  const g=c.getContext('2d')!
  g.scale(k,k);g.fillStyle='#e4e1d6';g.fillRect(0,0,768,512)
  g.strokeStyle='#6a5234';g.lineWidth=10;g.strokeRect(16,16,736,480)
  g.fillStyle='#2e2a24';g.textAlign='center'
  g.font='bold 74px Georgia,serif';g.fillText('700-РІЧНИЙ',384,140,690);g.fillText('ЗАПОРІЗЬКИЙ ДУБ',384,230,690)
  g.font='40px Georgia,serif';g.fillText('Ботанічна пам’ятка природи',384,330,690);g.fillText('Верхня Хортиця',384,395,690)
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.8})
}

function yard(w:World,s:Site,out:T.Group){
  const [x,z]=oak,y=w.height(x,z)
  s.at(x,y,z);fence(s)
  // The Cossack's horse, dark bronze, on two granite slabs.
  const steed=new T.Group(),coat=solid(plain(horseBody()),bronze)
  steed.add(coat)
  for(const [u,v,back] of [[.15,.42,false],[-.15,.42,false],[.16,-.52,true],[-.16,-.52,true]] as const){
    const leg=solid(plain(horseLeg(back)),bronze)
    leg.position.set(u,horseHip,v);steed.add(leg)
  }
  steed.position.set(x+horse.x,y+.2,z+horse.z);steed.rotation.y=horse.yaw
  out.add(steed)
  s.at(x+horse.x,y,z+horse.z,horse.yaw)
  for(const v of [.46,-.5])s.put(0,.06,v,.95,.34,.62,0xffffff,boulder,granite,v)
  // The bandura on red granite, with a carved bird at the end of its neck.
  s.at(x+bandura.x,y,z+bandura.z,bandura.yaw)
  s.put(-.25,.32,0,1.5,.95,1.1,0xffffff,boulder,granite,.3);s.put(.75,.16,.2,1,.62,.9,0xe8dcd4,boulder,granite,1.2)
  s.put(-.1,1.04,.05,.6,.7,.17,0xffffff,ball,bronze)
  s.put(-.1,1.62,.05,.09,1,.07,0xffffff,undefined,bronze);s.put(-.1,2.16,.06,.2,.24,.16,0xffffff,ball,bronze);s.put(-.02,2.14,.16,.05,.05,.2,0xffffff,undefined,bronze)
  s.at(x,y,z)
  // Boulders on the lawn, field stones with carved words, worn stone figures.
  for(const [u,v,k] of [[5.3,3.4,1.25],[2.4,6.3,.7],[-6.2,6.9,.8],[-15.2,20.6,.6],[22,-14.2,.9],[24,4.6,.7]])s.put(u,k*.12,v,k,k*.5,k*.72,0xb9ada0,boulder,granite,u)
  for(const {x:u,z:v,r,h} of stones){s.put(u,h*.45,v,r*1.7,h*1.05,r*.8,0xcfc8c0,undefined,granite,u*.7);s.put(u,h*.9,v,r*1.72,h*.32,r*.82,0xc4bcb3,boulder,granite,u*.7);s.put(u,.05,v,r*2.8,.3,r*2,0xb5aca2,boulder,granite,u)}
  for(const {x:u,z:v,h} of figures){
    s.put(u,h*.36,v,.46,h*.8,.34,0x9a9184,drum);s.put(u,h*.84,v,.32,h*.3,.3,0x9a9184,ball);s.put(u,h*.5,v+.14,.4,h*.2,.16,0x938a7d,ball)
  }
  // Round stone table with stumps for seats.
  s.put(table.x,.38,table.z,.5,.76,.5,0x8d877c,drum);s.put(table.x,.8,table.z,1.45,.13,1.45,0xa59e92,drum)
  for(let i=0;i<5;i++){const a=i*1.257;s.put(table.x+1.35*Math.sin(a),.23,table.z+1.35*Math.cos(a),.42,.46,.42,0x77654f,drum)}
  // Benches round the path, facing the tree.
  for(const a of [1.1,2.4,5]){
    const u=18.3*Math.sin(a),v=-18.3*Math.cos(a),t=new T.Vector2(Math.cos(a),Math.sin(a))
    s.put(u,.45,v,1.9,.09,.42,0x8a6c4b,undefined,undefined,-a)
    for(const k of [-.7,.7])s.put(u+t.x*k,.2,v+t.y*k,.16,.42,.36,0x6b5540,undefined,undefined,-a)
  }
  // The thatched wattle gate from the street and the board beside it.
  s.at(x+gateway.x,y,z+gateway.z,gateway.yaw)
  for(const k of [-1.35,1.35]){s.put(k,1.15,0,.2,2.5,.2,0x5d4a38,drum);s.bar(k,1.75,0,k*.5,2.3,0,.1,0x5d4a38)}
  s.put(0,2.36,0,3.1,.14,.16,0x5d4a38)
  for(const k of [-1,1])s.put(0,2.72,k*.42,3.5,.14,1.05,0xffffff,undefined,thatch,0,new T.Quaternion().setFromEuler(new T.Euler(k*.72,0,0)))
  // Withies woven round upright stakes.
  for(const k of [-1,1]){
    for(let i=0;i<4;i++)s.put(k*(1.55+i*.5),.6,0,.07,1.35,.07,0x5f4c38,drum)
    for(let j=0;j<11;j++)for(let i=0;i<3;i++)s.bar(k*(1.55+i*.5),.12+j*.1,(i+j)%2?.05:-.05,k*(2.05+i*.5),.12+j*.1,(i+j)%2?-.05:.05,.075,j%2?0x7a644a:0x66533d)
  }
  s.at(x+board.x,y,z+board.z,board.yaw)
  for(const k of [-.78,.78])s.put(k,.85,0,.1,1.8,.1,0x5d4a38)
  const face=solid(new T.PlaneGeometry(1.5,1),sign(),false)
  face.position.set(x+board.x+Math.sin(board.yaw)*.055,y+1.35,z+board.z+Math.cos(board.yaw)*.055);face.rotation.y=board.yaw
  s.put(0,1.35,0,1.56,1.06,.08,0x5d4a38)
  out.add(face)
}

/** The small brick church of the Protection, beside the alley. Its look is estimated. */
function chapel(w:World,s:Site,out:T.Group){
  const [x,z]=[oak[0]+church.x,oak[1]+church.z],y=w.height(x,z),k=new PaintedKit()
  const brick=0x8d4b3a,trim=0xe6e0d2,tin=0x5f6a66,gold=0xc79a35,{length:l,width:b}=church
  k.box(0,.22,0,l+.4,.5,b+.4,0x8d877c);k.box(0,2.2,0,l,3.7,b,brick);k.box(0,4.02,0,l+.36,.22,b+.36,trim)
  const roof=new T.CylinderGeometry(.01,1,1,4,1).rotateY(Math.PI/4)
  k.add(roof.clone().scale((l+.7)*.7071,1.9,(b+.7)*.7071),0,5.05,0,tin)
  k.turn([[1.15,5],[1.15,6.6],[1.28,6.62],[1.28,6.78],[1.1,6.8]],.4,0,trim,1,8)
  k.turn([[1.05,6.8],[1.34,7.15],[1.36,7.55],[1.05,8.05],[.5,8.5],[.16,8.85],[.05,9.3]],.4,0,gold,1,20)
  // Bell tower over the west door.
  k.box(-l/2+.9,5.2,0,2.1,3,2.1,brick);k.box(-l/2+.9,6.75,0,2.35,.18,2.35,trim)
  for(const t of [0,Math.PI/2])k.box(-l/2+.9,5.75,0,2.14,1.3,.8,0x2a2320,new T.Euler(0,t,0))
  k.turn([[.8,6.8],[.98,7.1],[.86,7.55],[.4,7.95],[.05,8.6]],-l/2+.9,0,gold,1,16)
  for(const [u,h] of [[.4,9.7],[-l/2+.9,8.95]]){k.box(u,h,0,.06,.95,.06,gold);k.box(u,h+.13,0,.06,.06,.5,gold)}
  for(const v of [-1,1])for(const u of [-2.2,-.2,1.8,3.6]){k.box(u,2.35,v*(b/2+.02),.95,1.9,.08,trim);k.box(u,2.35,v*(b/2+.05),.66,1.6,.06,0x2b3339)}
  k.box(-l/2-.03,1.5,0,.1,2.5,1.5,trim);k.box(-l/2-.07,1.4,0,.08,2.2,1.15,0x553823)
  const mesh=solid(k.finish(),cloth)
  mesh.position.set(x,y,z);mesh.rotation.y=church.yaw;out.add(mesh)
  s.at(x,y,z)
}

/** Хортичанка is a step wide here: a strip of dark water between reeds. */
function stream(w:World,s:Site,out:T.Group){
  s.shadows=false;s.range=140;s.at(0,0,0)
  for(const line of brook){
    const verts:number[]=[],index:number[]=[]
    line.forEach((p,i)=>{
      const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n:Point=[-(b[1]-a[1])/l,(b[0]-a[0])/l]
      for(const k of [-1,1]){const x=oak[0]+p[0]+n[0]*k*.75,z=oak[1]+p[1]+n[1]*k*.75;verts.push(x,w.height(x,z)+.045,z)}
      if(!i)return
      const o=i*2;index.push(o-2,o-1,o,o-1,o+1,o)
      const q=line[i-1],long=Math.hypot(p[0]-q[0],p[1]-q[1])
      for(let d=.3;d<long;d+=.8)for(const k of [-1,1]){
        const t=d/long,off=k*(1+.35*Math.sin(d*7+i)),x=oak[0]+q[0]+(p[0]-q[0])*t+n[0]*off,z=oak[1]+q[1]+(p[1]-q[1])*t+n[1]*off
        s.put(x,w.height(x,z)+.34,z,.75,.75,.45,d%1.6<.8?0x7f8a4c:0x6a7a3e,boulder)
      }
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(index);g.computeVertexNormals()
    if(g.attributes.normal.getY(0)<0){for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];g.setIndex(index);g.computeVertexNormals()}
    out.add(solid(g,water,false))
  }
}

export const oakSites:Record<typeof oakRegions[number]['id'],(w:World,s:Site,out:T.Group)=>void>={
  'zaporizhzhia-oak':tree,'zaporizhzhia-oak-stays':stays,'zaporizhzhia-oak-yard':yard,'zaporizhzhia-oak-church':chapel,'zaporizhzhia-oak-brook':stream}
