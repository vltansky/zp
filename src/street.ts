import {drawDetails} from "./detailStreet.ts"
import {forecourt} from './culturePlan.ts'
import {frontCourt} from './civicPlan.ts'
import {along,across,midline,damName} from './damba.ts'
import {plantings} from './aprilPlan.ts'
import {canopy,tended} from './canopy.ts'
import {cars,type Parked} from './vehicle.ts'
import * as T from 'three'
import {World,random,size,key,distance,inArea,isRail,isDrive,nearest,type Cell} from './geography.ts'
import type {Point} from './types.ts'
import {texture,paved} from './surface.ts'
import oak from '../assets/oak_diffuse.png'
import linden from '../assets/linden1_diffuse.png'
import maple from '../assets/linden0_diffuse.png'
import beech from '../assets/beech_diffuse.png'
import fir from '../assets/fir_diffuse.png'
const up=new T.Vector3(0,1,0)
const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,10),plane=new T.PlaneGeometry()
const metal=new T.MeshStandardMaterial({roughness:.71,metalness:.14})
const leaves=[oak,linden,maple,beech,fir].map(src=>{
  const m=new T.MeshLambertMaterial({map:texture(src),side:T.DoubleSide,alphaTest:.36})
  m.onBeforeCompile=s=>{
    // Point leaf normals upwards so crossed cards keep consistent hemispheric lighting.
    s.vertexShader=s.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\ntransformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);')
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=mat3(viewMatrix)*vec3(0.,1.,0.);')
  }
  return m
})
function contact(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d')!,grad=g.createRadialGradient(64,64,1,64,64,64)
  grad.addColorStop(0,'#191305bb');grad.addColorStop(.45,'#231e1160');grad.addColorStop(1,'#201b0800')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.69,polygonOffset:true,polygonOffsetFactor:-2})
}

function verge(){
  const c=document.createElement('canvas');c.width=256;c.height=128
  const g=c.getContext('2d')!,r=random(635)
  // Narrow roots and tapered margins keep a tuft legible from overhead.
  for(let j=0;j<12;j++){
    const root=53+154*r(),height=(.79+r()*.21)*(1.16-Math.abs(root-128)/105)
    for(let i=0;i<11;i++){
      const x=root+r()*8-4,y=126-(34+r()*68)*height,lean=(x-128)*.45+(r()-.5)*44
      const grad=g.createLinearGradient(0,126,0,y)
      grad.addColorStop(0,'#484b31');grad.addColorStop(.58,['#85914b','#a5ab62','#92a04c','#758248'][j%4]);grad.addColorStop(1,'#c4c680')
      g.fillStyle=grad;g.beginPath();g.moveTo(x,128);g.quadraticCurveTo(x+lean*.15,y+10,x+lean,y)
      g.quadraticCurveTo(x+lean*.15+3,y+17,x+3,128);g.fill()
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  const m=new T.MeshLambertMaterial({map:t,alphaTest:.32,side:T.DoubleSide})
  m.onBeforeCompile=leaves[0].onBeforeCompile
  return m
}
const tufts=verge()
const ao=contact()
type Stamp=[T.Matrix4,T.Color]
export class Batch {
  bins=new Map<T.Material,Map<T.BufferGeometry,Stamp[]>>()
  group=new T.Group()
  stamp(geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,q:T.Quaternion,color:T.ColorRepresentation){
    if(!this.bins.has(m))this.bins.set(m,new Map())
    const bin=this.bins.get(m)!
    if(!bin.has(geo))bin.set(geo,[])
    bin.get(geo)!.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(sx,sy,sz)),new T.Color(color)])
  }
  block(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,a=0,geo:T.BufferGeometry=box){
    this.stamp(geo,metal,x,y,z,sx,sy,sz,new T.Quaternion().setFromAxisAngle(up,a),color)
  }
  rod(x:number,y:number,z:number,x2:number,y2:number,z2:number,d:number,color:number,width=d){
    const v=new T.Vector3(x2-x,y2-y,z2-z)
    this.stamp(box,metal,(x+x2)/2,(y+y2)/2,(z+z2)/2,width,v.length(),d,new T.Quaternion().setFromUnitVectors(up,v.normalize()),color)
  }
  shadow(x:number,y:number,z:number,d:number,b=d,a=0){
    this.stamp(plane,ao,x,y+.036,z,d,b,1,new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,a,0,'YXZ')),0xffffff)
  }
  finish(near:boolean){
    for(const [m,types] of this.bins)for(const [geo,stamps] of types){
      const mesh=new T.InstancedMesh(geo,m,stamps.length)
      stamps.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
      mesh.castShadow=near&&m!==ao;mesh.receiveShadow=near&&m!==ao
      this.group.add(mesh)
    }
    return this.group
  }
}
const signs=new Map<string,T.Material>()
function sign(text:string,style='street'){
  const k=style+text
  if(!signs.has(k)){
    const c=document.createElement('canvas');c.width=512;c.height=128
    const g=c.getContext('2d')!
    g.fillStyle='#f4f1dd';g.fillRect(0,0,512,128);g.fillStyle=style==='bus'?'#167c87':'#16466c';g.fillRect(6,6,500,116)
    g.fillStyle='white';g.font='bold 54px Arial';g.textAlign='center'
    g.fillText(text.replace('вулиця ','вул. '),256,82,474)
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
    signs.set(k,new T.MeshStandardMaterial({map:t,side:T.DoubleSide}))
  }
  return signs.get(k)!
}
export type Blocker=[number,number,number]
export function street(w:World,c:Cell,lod:number,blocks:Blocker[],lamps:T.Vector3[]) {
  const batch=new Batch(),near=lod===0
  const x0=c.i*size,z0=c.j*size
  const rnd=random(key(c.i,c.j)),inside=(x:number,z:number)=>x>=x0&&x<x0+size&&z>=z0&&z<z0+size
  const avoid=(x:number,z:number,margin:number)=>w.city.places.some(p=>distance([x,z],nearest(x,z,p.p,p.target))<margin)
  const roadway=(x:number,z:number,margin:number)=>c.edges.some(e=>isDrive(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+margin)
  const tree=(x:number,z:number,h:number,species:number,clearance=0)=>{
    if(roadway(x,z,.65))return
    const y=w.height(x,z)-(h<3?h*.16:0),a=rnd()*3.14,brightness=.62+rnd()*.47
    const tint=new T.Color(brightness,brightness*.95,brightness*(.72+rnd()*.23))
    const crown=h-clearance
    const width=crown*(species===4?.69:species===1?.86:.98)
    if(h>4&&near){
      const trunk=h*.35+clearance*.79
      batch.block(x,y+trunk*.44,z,.03*h,trunk,.03*h,0x534537,0,pole)
      blocks.push([x,z,h*.014])
      if(clearance>0)for(let j=0;j<4;j++){
        const k=a+j*2.399
        batch.rod(x,y+trunk*(.58+.06*j),z,x+width*.21*Math.cos(k),y+trunk+.76,z+width*.21*Math.sin(k),h*.008,0x4c3c32)
      }
    }
    for(let i=0;i<(near?3:2);i++){
      const q=new T.Quaternion().setFromAxisAngle(up,a+i*Math.PI/(near?3:2))
      batch.stamp(plane,leaves[species],x,y+clearance+crown*.48,z,width,crown,1,q,tint)
    }
    if(lod<2)batch.shadow(x,y,z,width*.96)
  }
  const addTree=(x:number,z:number,h:number,species:number)=>{
    // A row of low firs borders each fountain. Avoid broadleaf crowns
    // generated on the approaches or on the median between the towers.
    if(c.covers.some(r=>{
      if(r.kind==='pitch'||r.kind==='playground')return inArea(x,z,{type:r.kind,p:r.p})
      return distance([x,z],r.p[0])<(r.kind==='signal'?5.7:r.kind==='gate'?3.2:3.55)
    }))return
    const u=along(x,z)
    if(u> -13&&u<890&&Math.abs(across(x,z)-midline(u))<22)return
    if(u>565&&u<635&&Math.abs(across(x,z))<65)return
    if(forecourt(x,z))return
    if(x>12&&x<87&&z> -476&&z< -423)return
    if(x>50&&x<265&&z> -513&&z< -332&&Math.abs(.776*(z+462)-.632*(x-98))<21)return
    if(frontCourt(x,z)||tended(x,z)||paved(x,z)||Math.hypot(x-474,z+111)<13||Math.hypot(x-376,z-923)<12||avoid(x,z,h*.47)||w.wall(x,z,h*.22)||w.wet(x,z))return
    if(c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+.85))return
    if(c.areas.some(a=>['pitch','parking','pedestrian','sand'].includes(a.type)&&inArea(x,z,a)))return
    tree(x,z,h,species)
  }
  for(let i=0;i<178;i++){
    const x=x0+size*rnd(),z=z0+size*rnd()
    const wild=c.areas.some(a=>(a.type==='park'||a.type==='wood')&&inArea(x,z,a))
    if(!wild&&i>31)continue
    addTree(x,z,6+9*rnd(),Math.floor(rnd()*4.11))
  }

  function grass(x:number,z:number,d:number){

    // The home block uses separately surveyed planting. Generic tufts
    // can sprout from paved entrances and the school lane.
    if(Math.hypot(x+9,z+148)<43)return
    if(forecourt(x,z)||frontCourt(x,z)||paved(x,z)||Math.hypot(x-376,z-923)<12||c.edges.some(o=>distance([x,z],nearest(x,z,o.a,o.b))<o.r.w/2+1.1))return
    batch.stamp(plane,tufts,x,w.height(x,z)+.13*d,z,d,.37*d,1,new T.Quaternion().setFromAxisAngle(up,rnd()*3.14),0xffffff)
  }
  if(near){
    for(let i=0;i<320;i++){
      const x=x0+size*rnd(),z=z0+size*rnd()
      if(w.wall(x,z,.4)||w.wet(x,z)||Math.hypot(x-474,z+111)<32)continue
      if(c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+2.8))continue
      if(c.areas.some(a=>['parking','pitch','pedestrian'].includes(a.type)&&inArea(x,z,a)))continue
      grass(x,z,.7+rnd()*.85)
    }
  }
  canopy(w,c,lod,batch,blocks,leaves,tufts)
  const lamp=(x:number,z:number,dx:number,dz:number,h=7.7)=>{
    if(roadway(x,z,.55)||avoid(x,z,1)||w.wall(x,z,.5)||Math.hypot(x-18,z+161)<8)return
    if(c.edges.some(e=>!isDrive(e.r)&&distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+.19))return
    const y=w.ground(x,z)
    batch.block(x,y+h/2,z,.17,h,.17,0x757675,0,pole)
    batch.block(x,y+.45,z,.29,1,.29,0xe6e1cc,0,pole)
    batch.rod(x,y+h-.65,z,x+dx*1.5,y+h+.25,z+dz*1.5,.075,0x565d64)
    batch.block(x+dx*1.64,y+h+.22,z+dz*1.64,.74,.17,.33,0x484c50,-Math.atan2(dz,dx))
    batch.block(x+dx*1.64,y+h+.13,z+dz*1.64,.64,.07,.28,0xffefd1,-Math.atan2(dz,dx))
    if(near)lamps.push(new T.Vector3(x+dx*1.64,y+h,z+dz*1.64))
    blocks.push([x,z,.13])
  }
  function bench(x:number,z:number,a:number){
    if(roadway(x,z,.52))return
    const y=w.ground(x,z)
    const beam=(dx:number,dy:number,dz:number,sx:number,sy:number,sz:number,col:number)=>{
      batch.block(x+dx*Math.cos(a)+dz*Math.sin(a),y+dy,z-dx*Math.sin(a)+dz*Math.cos(a),sx,sy,sz,col,a)
    }
    for(const side of [-.78,.78]){
      beam(side,.39,-.24,.07,.98,.065,0x292b29);beam(side,.18,.21,.07,.55,.065,0x292b29)
      beam(side,.415,0,.07,.065,.56,0x333438)
    }
    for(let j=0;j<5;j++)beam(0,.475,j*.105-.2,1.98,.054,.095,0x885337)
    for(let j=0;j<3;j++)beam(0,.64+j*.12,-.2,1.98,.10,.045,0x985f39)
    batch.shadow(x,y,z,2.9,1.25,a);blocks.push([x,z,.57])
  }

  if(lod<2){
    // From the institute steps the benches face the lawn, with another at the path turn.
    const seats=[
      [-3165,-2458,.37],[-3157.26,-2442.71,-.16],[-3162.82,-2440.02,.947],
      [-3161.64,-2432.28,.947],[-3156.76,-2426.34,.947],
      [945,194,-.68],[970,213,-.68],[969,1012,-.92],[5753,6085,-1.36],[5761,6119,-1.36]]
    for(const [x,z,a] of seats){
      if(inside(x,z)&&!w.wall(x,z,1.1))bench(x,z,a)
    }
    for(const [x,z,h] of plantings)if(inside(x,z))tree(x,z,h*1.27,4)
    for(const [x,z,a] of [[94,-406,-.39],[112,-398,-.39],[133,-390,-.39],[142,-480,-.94],[153,-465,-.94],[166,-447,-.94]]){
      if(inside(x,z))bench(x,z,a)
    }
    for(const side of [-1,1])for(let j=0;j<15;j++){
      const offset=side*15.1,u=15+j*3.23
      const x=98+u*.776-offset*.632,z=-462+u*.632+offset*.776
      if(!inside(x,z)||roadway(x,z,1.35)||avoid(x,z,1))continue
      const y=w.height(x,z)
      batch.block(x,y+.218,z,.513,.491,.524,0xa59c91,-.684)
      batch.block(x,y+.461,z,.55,.062,.561,0xcebea3,-.684)
      batch.shadow(x,y,z,1.21)
      blocks.push([x,z,.288])
    }
    // Estimated trunks from the campus compositions. Keep the paths and steps walkable.
    const groves=[
      [-3163,-2459,9,1],[-3155.3,-2438.8,12,1],[-3160.44,-2432.4,8.8,1],
      [-3161,-2437.8,6.9,2,1.45],[-3163.83,-2442.84,12.7,1,3.17],
      [952,1036,11,1],[966,1006,7.8,0],[948,1031.6,12.1,1,4.91],[952.85,1027,12.9,1,4.06],
      [960,1019,13.1,1,5.2],[962.64,1016.3,12,1,4.9],
      [938,191,8,4],[975,216,6,4],[942.4,182.4,9,1],[947.7,188,7.8,1],
      [952.34,189.16,10.4,1],[967.6,205.45,10.2,1],[978,208.7,8.6,1],[979.9,212.8,7.6,1],
      [363,915,12,0],[385,911,9,1],[392,927,12,3],[361,927,11,1]]
    for(const [x,z,h,s,clearance] of groves){
      if(inside(x,z)&&!w.wall(x,z,1)&&!w.wet(x,z))tree(x,z,h,s,clearance)
    }
  }
  if(lod<2&&x0>=-128&&x0<=0&&z0>=-256&&z0<=-128){
    // The courtyard is inferred. Keep furniture clear of the service lane and entrance walks.
    for(const [x,z,a] of [[-16.85,-145.2,-.66]]){
      if(inside(x,z)&&!w.wall(x,z,1))bench(x,z,a)
    }
  }
  for(const o of c.items){
    const [x,z]=o.p
    if(o.type==='tree')tree(x,z,10,1)
    if(lod===2)continue
    const {edge,d}=w.street(x,z,false,true)
    const a=edge?Math.atan2(edge.a[1]-edge.b[1],edge.b[0]-edge.a[0]):0
    if(o.type==='bench')bench(x,z,a)
    if(o.type==='street_lamp')lamp(x,z,Math.sin(a),Math.cos(a))
    if(o.type==='bus_stop'&&edge&&d>=edge.r.w*.5+.47&&!avoid(x,z,2.2)){
      const y=w.height(x,z)
      batch.block(x,y+2.63,z,4.35,.17,1.61,0x306a72,a)
      for(const i of [-1.9,1.9])batch.block(x+i*Math.cos(a),y+1.25,z-i*Math.sin(a),.12,2.7,.12,0x555855,a)
      bench(x,z,a)
      batch.stamp(plane,sign(o.name||'Зупинка','bus'),x+Math.sin(a)*.8,y+2.44,z+Math.cos(a)*.8,2.65,.45,1,new T.Quaternion().setFromAxisAngle(up,a),0xffffff)
    }
  }

  const parked:Parked[]=[]
  for(const e of c.edges){
    const {a,b,len,r,start}=e
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx)
    const at=(d:number,offset:number):Point=>[a[0]+dx*d-dz*offset,a[1]+dz*d+dx*offset]
    if(r.name===damName||r.bridge&&Math.abs(across(...a))<18&&along(...a)>219&&along(...a)<650)continue
    const blockRoad=r.id===31960621||r.id===36577543
    if(isDrive(r)&&r.w>=5.5&&!r.bridge&&r.id!==163288101&&r.id!==362227739){
      for(let n=Math.ceil(start/13);n*13<start+len;n++){
        for(const side of [-1,1]){
          const [x,z]=at(n*13-start,side*(r.w/2+(n%3===0?2.3:3.65)))
          if(!inside(x,z)||blockRoad&&Math.hypot(x,z+156)<138)continue
          if(n%3===0&&side===1&&lod<2)lamp(x,z,dz,-dx)
          else if((n+side+Math.abs(r.id))%6!==0)addTree(x,z,7.1+((n+32+side)%6),((n+22+side)%4))
        }
      }
      if(near&&start===0&&r.name&&e.total>55&&!blockRoad){
        const [x,z]=at(Math.min(len,7),r.w*.5+1.15)
        if(inside(x,z)&&!roadway(x,z,.46)&&!avoid(x,z,2)){
          const y=w.ground(x,z)
          batch.block(x,y+1.48,z,.062,3.1,.062,0x666765,0,pole)
          for(const side of [1,-1])batch.stamp(plane,sign(r.name),x-dz*side*.03,y+2.78,z+dx*side*.03,2.05,.48,1,new T.Quaternion().setFromAxisAngle(up,ang+(side<0?Math.PI:0)),0xffffff)
        }
      }
    }

    if(lod<2&&isDrive(r)&&!r.bridge&&r.w>=5.4){
      const major=r.w>7,curb=r.w/2+.11
      // Break the curb wherever another carriageway cuts across this street.
      for(let n=Math.ceil(start/2.5);n*2.5<start+len;n++){
        const d=n*2.5-start
        for(const side of [-1,1]){
          const [x,z]=at(d,side*curb)
          if(!inside(x,z)||c.edges.some(o=>o.r!==r&&isDrive(o.r)&&distance(nearest(x,z,o.a,o.b),[x,z])<o.r.w*.5+.55))continue
          const y=w.height(x,z)
          const grade=(w.height(x+dx,z+dz)-w.height(x-dx,z-dz))/2
          const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,ang,grade,'YXZ'))
          const aged=blockRoad&&Math.hypot(x,z+156)<155
          batch.stamp(box,metal,x,y,z,2.495,aged?.16:.23,.19,rotation,aged?(n%5?0x777267:0x625f55):n%5===0?0x898177:0xa59e93)
          if(near){
            const extent=major?2.48:1.59
            for(const p of [-1,1]){
              const [u,v]=at(d+p*.625,side*(r.w/2+extent+.3+rnd()*.32))
              if(!w.wall(u,v,.3))grass(u,v,rnd()*.58+.38)
            }
          }
          if(r.w<6.9||r.type==='tertiary'||r.type==='secondary'||d<3.7||d>len-3.7||n%4!==0||((Math.abs(r.id)+n/4+side*2)%7)>(major?1:3))continue
          const [cx,cz]=at(d,(curb-1.07)*side)
          if(avoid(cx,cz,3.8)||w.wall(cx,cz,2)||w.wet(cx,cz)||c.edges.some(o=>o.r!==r&&isDrive(o.r)&&distance(nearest(cx,cz,o.a,o.b),[cx,cz])<o.r.w*.5+3))continue
          if(major&&r.type==='primary'||avoid(cx,cz,5.3))continue
          const ay=w.height(cx,cz)
          const facing=side<0&&!r.oneway?-1:1
          parked.push([cx,ay+.025,cz,ang+(facing===1?0:Math.PI),grade*facing,rnd()])
          for(const gap of [-1.37,0,1.37])blocks.push([cx+dx*gap,cz+dz*gap,.92])
          batch.shadow(cx,ay,cz,6,3.15,ang)
        }
      }
    }
    if(isRail(r)||r.bridge||r.type==='primary'){
      const n=Math.ceil(len/6)
      for(let j=0;j<n;j++){
        if(!inside(...at((j+.5)*len/n,0)))continue
        const pos=(side:number,i:number)=>{
          const [x,z]=at(i*len/n,side)
          const y=r.bridge?Math.max(w.height(x,z),w.deck(e,i/n)+.14):w.height(x,z)
          return new T.Vector3(x,y,z)
        }
        const bar=(offset:number,h:number,d:number,col:number,width=d)=>{
          const l=pos(offset,j),t=pos(offset,j+1)
          const v=t.clone().sub(l)
          const q=new T.Quaternion().setFromEuler(new T.Euler(0,ang,Math.asin(v.y/v.length()),'YXZ'))
          batch.stamp(box,metal,(l.x+t.x)/2,(l.y+t.y)/2+h,(l.z+t.z)/2,v.length()+.04,d,width,q,col)
        }
        if(r.bridge){
          bar(0,-.38,.75,0x575657,r.w+(isDrive(r)?3.5:.15))
          for(const sign of [-1,1]){
            const o=sign*(r.w*.5+1.59),p=pos(o,j)
            bar(o,.91,.095,0x536377);bar(o,.36,.065,0x536377)
            batch.block(p.x,p.y+.43,p.z,.11,1,.11,0x536377,ang)
          }
          if(isDrive(r))bar(0,.01,.025,0xede8d7,.12)
          if(r.name?.includes('Преображенського')&&isDrive(r)){
            // The stacked road and railway ways need a common visual envelope.
            const m=pos(0,j)
            batch.block(m.x,m.y+6.73,m.z,.49,.63,r.w+3.13,0xb0ad9d,ang)
            bar(0,7.09,.31,0x716e66,r.w+2.6)
            for(const sign of [-1,1]){
              const o=sign*(r.w*.5+.82),p=pos(o,j)
              if(j%2===0){
                batch.block(p.x,p.y+3.15,p.z,.57,7.09,.46,0xa8a49b,ang)
                batch.rod(p.x,p.y+4.76,p.z,p.x+dz*sign*1.53,p.y+6.7,p.z-dx*sign*1.53,.3,0x99968d)
              }
              if(j%6===0&&p.y-w.height(p.x,p.z)>2){
                const floor=w.height(p.x,p.z)-1
                batch.block(p.x,(p.y+floor)/2,p.z,1.25,p.y-floor,1.18,0x9a907e,ang)
              }
              bar(sign*(r.w*.5+.32),.025,.17,0x969089,.61)
              bar(o,6.53,.6,0x918e83,.55)
            }
          }
        }
        if(isRail(r))for(const o of [-.76,.76])bar(o,.085,.12,0x665950,.093)
        if(lod<2&&(r.type==='tram'||r.type==='primary'))for(const o of [-.37,.37])bar(o,6.2,.019,0x34332e)
      }
    }
  }
  if(parked.length)batch.group.add(cars(parked))
  drawDetails(batch,c,w,lod,blocks)
  return batch.finish(near)
}
