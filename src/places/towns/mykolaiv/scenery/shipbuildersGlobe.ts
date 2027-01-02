import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import {solidRound,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

const centre:Point=[25762,-13105]
const bronze=0x4a4038,dark=0x3b342e,granite=0xc9c2b4,pink=0xb99f92,gilt=0xc9a24a,grass=0x5c6632,steel=0xb4b8ba
const radius=3.5
const drum=new T.CylinderGeometry(1,1,1,40),flare=new T.CylinderGeometry(.72,1,1,40),mound=new T.CylinderGeometry(.83,1,1,40)
const limb=new T.CylinderGeometry(.5,.38,1,7),coat=new T.CylinderGeometry(.34,.5,1,9),orb=new T.SphereGeometry(.5,10,8)
const sphere=new T.SphereGeometry(1,40,26),ring=new T.TorusGeometry(1,.008,5,56)
const drumBody=new T.CylinderGeometry(.5,.42,1,9)
const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.45})

// Coarse outlines in degrees of longitude and latitude. The casting shows
// raised land, not exact shores.
const coasts:Point[][]=[
  [[-165,65],[-125,70],[-85,72],[-60,55],[-80,30],[-97,18],[-80,8],[-105,20],[-124,40],[-135,58]],
  [[-80,8],[-50,2],[-35,-7],[-48,-27],[-68,-53],[-74,-40],[-71,-18],[-81,-4]],
  [[-17,15],[-6,35],[32,31],[44,11],[51,11],[40,-15],[32,-29],[18,-34],[9,2],[-8,5]],
  [[-9,37],[0,48],[10,58],[28,71],[70,72],[110,76],[178,67],[160,58],[140,52],[122,38],[108,20],[103,2],[92,21],[78,8],[68,24],[48,28],[36,37],[15,40]],
  [[114,-22],[131,-12],[143,-11],[153,-27],[146,-39],[130,-32],[115,-34]]
]
const inside=(ring:Point[],x:number,y:number)=>{
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j]
    if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit
  }
  return hit
}
function continents(){
  const step=5,position:number[]=[]
  const land=(lon:number,lat:number)=>coasts.some(r=>inside(r,lon,lat))
  const at=(lon:number,lat:number)=>{
    const r=land(lon,lat)?1.035:.99,a=lon*Math.PI/180,b=lat*Math.PI/180
    return [Math.cos(b)*Math.cos(a)*r,Math.sin(b)*r,-Math.cos(b)*Math.sin(a)*r]
  }
  for(let lon=-180;lon<180;lon+=step)for(let lat=-55;lat<80;lat+=step){
    const quad:Point[]=[[lon,lat],[lon+step,lat],[lon+step,lat+step],[lon,lat+step]]
    if(!quad.some(p=>land(...p)))continue
    const [a,b,c,d]=quad.map(p=>at(...p))
    position.push(...a,...b,...c,...a,...c,...d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(position,3))
  geo.normalizeNormals()
  return geo
}
const relief=continents()

/** One anonymous shipwright, facing local +z. The pose comes from the seed. */
function figure(s:Site,k:number){
  const col=k%2?bronze:dark,sway=(k%3-1)*.14,long=k%3===0
  for(const u of [-.24,.24])s.bar(u+sway*.5,1.35,0,u*1.25,0,u*.5,.34,col,limb)
  s.put(sway*.5,long?1.1:1.45,0,1.05,long?1.5:.8,.8,col,coat)
  s.put(sway*.7,2.05,0,.86,1.05,.56,col,orb)
  s.put(sway*.7,1.8,0,.74,.8,.5,col,drumBody)
  s.put(sway,2.83,.03,.4,.5,.44,col,orb)
  s.put(sway,2.97,.03,.46,.16,.5,col,orb)
  const ship=k===0
  for(const u of [-1,1]){
    const raised=!ship&&(k+(u>0?1:0))%4===0
    const elbow:[number,number,number]=ship?[u*.62,1.75,.35]:raised?[u*.75,2.35,.3]:[u*.66,1.75,.12]
    const hand:[number,number,number]=ship?[u*.42,1.62,.85]:raised?[u*.62,2.95,.5]:[u*.45,1.35,.45]
    s.bar(u*.42+sway*.7,2.4,0,...elbow,.24,col,limb)
    s.bar(...elbow,...hand,.19,col,limb)
  }
  if(ship){
    s.put(0,1.78,.95,1.7,.3,.4,dark,orb)
    for(const u of [-.45,0,.45]){
      s.put(u,2.2,.95,.04,.95,.04,dark)
      for(const v of [2.1,2.42])s.put(u,v,1,.36,.26,.05,bronze)
    }
  }
}

const scene:Scene={name:'mykolaivShipbuildersGlobe',points:[centre],margin:22,solids:solidRound('scene/shipbuilders-globe',centre,8.8),draw(w,s){
  const [x,z]=centre
  const around=Array.from({length:16},(_,k)=>w.ground(x+9.2*Math.cos(k*Math.PI/8),z+9.2*Math.sin(k*Math.PI/8)))
  const y=Math.max(w.ground(x,z),...around),sink=y-Math.min(...around)+.3
  s.at(x,y,z)
  // The green mound ends inside the mapped inner ring walk.
  s.put(0,(1.2-sink)/2,0,9.2,1.2+sink,9.2,grass,mound)
  for(const [k,r] of [7.5,7.1,6.7].entries())s.put(0,1.2+k*.16,0,r,.24,r,k%2?pink:granite,drum)
  // The stair climbs from the west, where the map has it.
  for(let k=0;k<8;k++)s.put(-9.5+k*.34,(k+1)*.085-sink/2+.075,0,.36,(k+1)*.17+sink-.15,2.6,granite)
  for(const u of [-1.45,1.45])for(let k=0;k<4;k++)s.put(-9.15+k*.68,.2+k*.34-sink/2,u,.69,.5+sink,.3,pink)
  s.put(0,2.35,0,5.6,1.6,5.6,granite,flare)
  for(const a of [0,1,2,3]){
    s.at(x,y,z,a*Math.PI/2)
    s.put(0,2.2,4.72,1.7,1.15,.9,0x3a3633)
    s.put(0,2.85,4.8,2.2,.2,1.1,pink)
  }
  s.at(x,y,z)
  s.put(0,3.42,0,5.15,.56,5.15,0x4c4540,drum)
  s.put(0,3.42,0,5.19,.26,5.19,gilt,drum,metal)
  s.put(0,3.75,0,5.0,.12,5.0,0x3d3733,drum)
  const top=3.8,mid=top+radius
  s.put(0,mid,0,radius,radius,radius,dark,sphere,metal)
  // Europe and Africa look at the avenue on the west side.
  s.put(0,mid,0,radius,radius,radius,0x806a55,relief,metal,Math.PI-.35)
  for(let k=0;k<6;k++)s.put(0,mid,0,radius*1.012,radius*1.012,radius*1.012,bronze,ring,metal,k*Math.PI/6)
  const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
  for(const lat of [-30,0,30,60]){
    const a=lat*Math.PI/180,r=radius*1.012*Math.cos(a)
    s.put(0,mid+radius*Math.sin(a),0,r,r,radius,bronze,ring,metal,0,flat)
  }
  s.coating=metal
  for(let k=0;k<11;k++){
    const a=-Math.PI/2+k*2*Math.PI/11
    s.at(x+4.25*Math.sin(a),y+top,z+4.25*Math.cos(a),a)
    figure(s,k)
  }
  // Slim silver advertising pillars beside the western walk.
  for(const dz of [-4.5,4.5]){
    const px=x-24,pz=z+1+dz
    s.at(px,w.ground(px,pz),pz)
    s.put(0,1.45,0,.3,3.1,.3,steel,drumBody)
    s.put(0,3.05,0,.36,.12,.36,dark,drumBody)
  }
}}
export {scene}
