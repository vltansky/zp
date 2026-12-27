import {flagCloth,flagGeometry} from './flagCloth.ts'
import {windYaw} from './breeze.ts'
import {slope} from './groundShade.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import {sites,bedAngle,wallAngle,flagField,motif} from './memorySites.ts'
import {beacon} from './beacon.ts'
import {uploadOnce} from './uploadOnce.ts'

const plane=new T.PlaneGeometry()
const flags=flagField(),small=flagGeometry(.19,.142,[0x1263b6,0xf2c632],5)
const axis=new T.Vector3(0,1,0)
const finishes=new Map<string,T.MeshStandardMaterial>()
function surface(kind:'bed'|'wall'){
  const saved=finishes.get(kind)
  if(saved)return saved
  const c=document.createElement('canvas')
  const w=1536,h=kind==='bed'?1152:512,scale=Math.min(1,device.textureSize/Math.max(w,h))
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  const g=c.getContext('2d')!
  if(scale<1)g.scale(c.width/w,c.height/h)
  if(kind==='bed'){
    g.fillStyle='#c9bdac';g.fillRect(0,0,w,h)
    g.beginPath()
    for(const [x,z] of motif)g.lineTo(768+x*186,576+z*186)
    g.closePath()
    g.clip()
    g.fillStyle='#2364a6';g.fillRect(0,0,1536,576)
    g.fillStyle='#dab32e';g.fillRect(0,576,1536,576)
    g.strokeStyle='#9b9078';g.lineWidth=6;g.stroke()
    // Keep the gravel pattern stable when a streamed page is rebuilt.
    for(let i=0;i<42000;i++){
      g.fillStyle=i%2?'#ffffff30':'#30231026'
      g.fillRect(768+620*Math.sin(i*17.9),581+435*Math.sin(i*1.31),4,4)
    }
  }else{
    g.fillStyle='#373939';g.fillRect(0,0,w,h)
    g.font='35px sans-serif';g.fillStyle='#dad6c6';g.textAlign='left'
    g.fillText('МЕМОРІАЛЬНИЙ ПРОСТІР «ПРАПОРЕЦЬ ПАМ’ЯТІ»',70,53)
    for(let i=0;i<32;i++)for(let j=0;j<4;j++){
      const x=78+i*44,y=90+j*91
      g.fillStyle=['#a39680','#757c7f','#9b9d92'][(i*5+j*7+i*j)%3]
      g.fillRect(x,y,39,53)
      g.fillStyle='#4c504d';g.beginPath();g.arc(x+19,y+20,10,0,Math.PI*2);g.fill()
      g.beginPath();g.ellipse(x+19,y+51,18,20,0,Math.PI,Math.PI*2);g.fill()
      g.fillStyle='#d5c7a7';g.fillRect(x+3,y+59,31,2)
    }
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide})
  finishes.set(kind,mat)
  return mat
}

export function fieldMemorials(batch:Batch,w:World,c:Cell,near:boolean,blocks:Blocker[]){
  for(const {x,z,kind} of sites){
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    if(kind==='beacon'){beacon(batch,w,blocks,near,x,z);continue}
    const y=w.height(x,z)
    if(kind==='flags'){
      const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,bedAngle,0,'YXZ'))
      // Plane local Y points opposite the box depth. Give both surfaces
      // the same grade or the uphill half disappears into the lawn.
      const [du,dv]=slope(w.height,x,z,bedAngle,8.25,6.18)
      const edge=batch.block(x,y-.081,z,8.35,.28,6.28,0x928b7e,bedAngle)
      edge.elements[1]=du*8.35/8.25
      edge.elements[9]=-dv*6.28/6.18
      const gravel=batch.stamp(plane,surface('bed'),x,y+.065,z,8.25,6.18,1,q,0xffffff)
      gravel.elements[1]=du
      gravel.elements[5]=dv
      for(const [i,f] of flags.entries()){
        if(!near&&i%3)continue
        const base=w.height(f.x,f.z)+.065
        batch.block(f.x,base+f.h*.5,f.z,.016,f.h,.016,0x8d714c)
        batch.stamp(small,flagCloth,f.x,base+f.h,f.z,1,1,1,new T.Quaternion().setFromAxisAngle(axis,windYaw+f.a*.4),0xffffff)
        if(near)blocks.push([f.x,f.z,.025])
      }
      continue
    }
    if(kind==='wall'){
      const a=wallAngle,dx=Math.cos(a),dz=-Math.sin(a)
      batch.block(x,y+1.14,z,7.45,2.23,.22,0x282b2b,a)
      batch.block(x,y+.075,z,7.79,.28,.67,0x585552,a)
      for(const s of [-1,1])batch.stamp(plane,surface('wall'),x-s*dz*.116,y+1.21,z+s*dx*.116,7.37,2.03,1,new T.Quaternion().setFromAxisAngle(axis,a+(s<0?Math.PI:0)),0xffffff)
      if(near){
        for(let i=-15;i<=15;i++)blocks.push([x+dx*i*.25,z+dz*i*.25,.31])
        for(const sign of [-1,1]){
          const px=x+dx*3.1*sign-dz*.53,pz=z+dz*3.1*sign+dx*.53
          const base=w.height(px,pz)
          batch.block(px,base+.22,pz,.26,.44,.26,0x4b5250,a)
          blocks.push([px,pz,.16])
          for(let i=0;i<12;i++){
            const u=px+.19*Math.cos(i*2.4),v=pz+.19*Math.sin(i*2.4),h=base+.62+.11*(i%3)
            batch.rod(px,base+.42,pz,u,h,v,.026,0x466436)
            batch.block(u,h,v,.123,.097,.12,[0xe4bd2e,0xcc3234,0xe5e0db,0x397bb2][i%4],i)
          }
        }
      }
      continue
    }
    // Both mapped groups flank the same path. Use a double-sided
    // mounting and neutral engraved lines, without invented names.
    const a=.87
    for(let i=-3;i<=3;i++){
      const u=x+i*.64*Math.cos(a),v=z-i*.64*Math.sin(a),h=w.height(u,v)
      batch.block(u,h+.4,v,.057,.86,.057,0x37393a,a)
      batch.block(u,h+.92,v,.48,.38,.065,0x383934,a)
      batch.block(u,h+.92,v,.43,.33,.07,0x9b8057,a)
      if(near){
        for(let j=-1;j<=1;j++)batch.block(u,h+.91+j*.065,v,j?.22:.32,.019,.08,0x413d37,a)
        blocks.push([u,v,.08])
      }
    }
  }
}
