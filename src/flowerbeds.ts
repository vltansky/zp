import {school18Flowers} from './edu/school18Flowers.ts'
import {untilSpring} from './snowCover.ts'
import {planterCenters} from './civicPlan.ts'
import * as T from 'three'
import {distance,inArea,nearest,random,size,type Cell,type World} from './geography.ts'
import {festivalXY,gardenType,plants} from './plantingPlan.ts'
import {leaves,upright} from './foliage.ts'
import type {Batch,Blocker} from './street.ts'

const quad=new T.PlaneGeometry(),up=new T.Vector3(0,1,0)
const orb=new T.SphereGeometry(.5,9,6)
const globe=new T.MeshLambertMaterial({emissive:0x37352e})
const axis=new T.CylinderGeometry(.5,.57,1,7)
const cap=new T.BoxGeometry()
const trim=new T.MeshStandardMaterial({roughness:.93})

function annuals(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const g=c.getContext('2d')!,rnd=random(709991)
  function oval(x:number,y:number,w:number,h:number,a:number,tint:string){
    g.fillStyle=tint
    g.beginPath();g.ellipse(x,y,w,h,a,0,2*Math.PI);g.fill()
  }
  for(let j=0;j<82;j++){
    const x=30+452*rnd(),f=Math.abs(x-256)/237
    const y=25+80*f*f+109*rnd()
    const root=(x-256)*.72+256
    const tone=['#304100','#657100','#496200','#879300'][j%4]
    g.strokeStyle=tone;g.lineWidth=2.6
    g.beginPath();g.moveTo(root,256);g.lineTo(x,y);g.stroke()
    for(let k=0;k<11;k++){
      const t=rnd(),dir=k%2?1:-1
      oval(x+(root-x)*t+dir*7,y+(250-y)*t,9+12*rnd(),3+5*rnd(),-dir*rnd(),tone)
    }
    if(rnd()<.5)continue
    const d=5+5*rnd()
    for(let k=0;k<8;k++){
      const a=k*.785+rnd()*.2
      oval(x+Math.cos(a)*d*.77,y+Math.sin(a)*d*.62,d,d*.61,a,k%3?'#0000fa':'#0000c9')
    }
    oval(x,y,d*.54,d*.39,0,'#efab00')
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const m=untilSpring(new T.MeshLambertMaterial({map,alphaTest:.31,side:T.DoubleSide,alphaToCoverage:true}))
  // Blue stores petal intensity alone. Mipmaps average it linearly with
  // the foliage, so small blooms retain their tint along the road.
  // The original leaf palette has about 20% as much linear blue as green.
  m.customProgramCacheKey=()=>'flowerbed-annuals'
  m.onBeforeCompile=(s,r)=>{
    upright(s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      diffuseColor.rgb=vec3(diffuseColor.rg,.2*diffuseColor.g)+diffuseColor.b*vColor.rgb;
    `)
  }
  return m
}
export const bloom=annuals()

export function annualPatch(batch:Batch,x:number,y:number,z:number,angle:number,s:number,tint:number,near:boolean){
  for(let k=0;k<(near?2:1);k++){
    const q=new T.Quaternion().setFromAxisAngle(up,angle+k*1.57)
    batch.stamp(quad,bloom,x,y+.169*s,z,(near?1.14:1.78)*s,.46*s,1,q,tint)
  }
}


// The lamp owns both the collar and the flowers. They stream out together
// and share its existing ground clearance and collision footprint.
export function hangingPetunias(batch:Batch,x:number,y:number,z:number,a:number,near:boolean){
  const bowl=2.64
  batch.block(x,y+bowl-.13,z,.29,.12,.29,0x383533,0,axis)
  batch.block(x,y+bowl,z,.72,.22,.72,0xb3542c,0,axis)
  batch.block(x,y+bowl+.11,z,.84,.06,.84,0xd77e49,0,axis)
  for(let k=0;k<4;k++){
    const t=a+k*Math.PI/2
    const tint=k%2?0xb33b8d:0xee497c
    annualPatch(batch,x+.23*Math.cos(t),y+bowl+.09,z-.23*Math.sin(t),t+Math.PI/2,near?.63:.45,tint,near)
    if(near){
      const q=new T.Quaternion().setFromEuler(new T.Euler(0,t+Math.PI/2,Math.PI,'YXZ'))
      batch.stamp(quad,bloom,x+.42*Math.cos(t),y+bowl+.015,z-.42*Math.sin(t),.43,k%2?.32:.43,1,q,tint)
    }
  }
}

type Tree=(x:number,z:number,h:number,species:number,clearance?:number,diameter?:number)=>void
export function flowerbeds(batch:Batch,c:Cell,w:World,lod:number,tree:Tree,blocks:Blocker[]){
  const own=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  const clear=(x:number,z:number)=>!c.edges.some(e=>!e.r.bridge&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.25)
  const near=lod===0
  if(lod<2)for(const [x,z,s,tint] of school18Flowers){
    if(own(x,z))annualPatch(batch,x,w.height(x,z),z,-.188,s,tint,near)
  }
  if(c.i>=16&&c.i<=18&&c.j>=8&&c.j<=9){
    // The low planted islands inside the administration lawns are visible
    // in the 2016 oblique photos. Only the outer lawn outlines are surveyed.
    // Low clipped shrubs and purple-leaved trees follow the frontal
    // photograph. Keep the central entry walk and both ramps clear.
    for(let i=0;i<25;i++){
      const t=.15+2.84*i/24
      const [x,z]=festivalXY(Math.cos(t)*10.7,11.1+Math.sin(t)*4.8)
      if(!own(x,z))continue
      const y=w.height(x,z),s=.86+.16*Math.sin(31*i)
      for(let k=0;k<3;k++){
        const q=new T.Quaternion().setFromAxisAngle(up,i+k*1.047)
        batch.stamp(quad,leaves[1],x,y+.07*s,z,2.77*s,1.48*s,1,q,0xa6aa7e)
      }
      if(near)batch.shadow(x,y,z,2.31)
    }
    for(const u of [-7,.3,7.2]){
      const [x,z]=festivalXY(u,11+Math.cos(u))
      if(!own(x,z))continue
      const y=w.height(x,z)
      blocks.push([x,z,.09])
      batch.block(x,y+.91,z,.124,1.82,.124,0x4f4032,0,axis)
      for(let k=0;k<3;k++){
        const q=new T.Quaternion().setFromAxisAngle(up,u+k*1.047)
        batch.stamp(quad,leaves[2],x,y+2.34,z,2.87,3.65,1,q,0x926080)
      }
      if(near)batch.shadow(x,y,z,3.34)
    }
    for(const u of planterCenters){
      const yaw=-Math.atan2(.629,.777)
      const at=(x:number,z:number)=>festivalXY(x+u,z+37)
      const wall=(x:number,z:number,width:number,depth:number)=>{
        const [a,b]=at(x,z)
        if(!own(a,b))return
        const y=w.height(a,b)
        batch.block(a,y+.09,b,width,.49,depth,0x867e74,yaw)
        batch.block(a,y+.337,b,width+.022,.052,depth+.021,0xb1a89a,yaw)
      }
      for(const s of [-1,1]){
        for(let i=0;i<12;i++)wall(i-5.5,s*3.5,.99,.19)
        for(let i=0;i<7;i++)wall(s*6,i-3,.19,.99)
      }
      for(let j=0;j<6;j++)for(let i=0;i<12;i++){
        const [x,z]=at(i-5.5+.09*Math.sin(i+j),j-2.5)
        if(!own(x,z))continue
        const y=w.height(x,z)
        batch.block(x,y+.016,z,1.026,.54,1.026,0x514531,yaw)
        const tint=[0xeeb12a,0xad4262,0xe3859a,0xe5ddc6,0x9e3952,0xd56f29][j]
        for(let k=0;k<(near?3:1);k++){
          const rot=new T.Quaternion().setFromAxisAngle(up,(i*43+j*157)*.52+k*1.047)
          batch.stamp(quad,bloom,x,y+.47,z,1.59,.54,1,rot,tint)
        }
      }
      for(const s of [-1,1])for(let i=0;i<10;i++){
        const [x,z]=at(s*7,i*.82-3.6)
        if(!own(x,z))continue
        const y=w.height(x,z)
        for(let k=0;k<3;k++){
          const q=new T.Quaternion().setFromAxisAngle(up,k*1.047+i*.62)
          batch.stamp(quad,leaves[4],x,y+.53,z,1.87,1.37+.09*Math.sin(i*5),1,q,0xa9b096)
        }
        if(near)batch.shadow(x,y,z,1.63)
      }
    }
  }
  for(const a of c.areas){
    const kind=gardenType(a)
    if(!kind)continue
    const civic=kind==='civic'
    if(lod<2)for(const p of [a.p,...a.holes??[]])for(let i=0;i<p.length;i++){
      const start=p[i],end=p[(i+1)%p.length],d=distance(start,end)
      const n=Math.ceil(d/(civic?1.23:1.72)),step=d/n
      const dx=(end[0]-start[0])/d,dz=(end[1]-start[1])/d
      for(let j=0;j<n;j++){
        const x=start[0]+(j+.5)*step*dx,z=start[1]+(j+.5)*step*dz
        if(!own(x,z)||!clear(x,z))continue
        const h=w.height(x,z)
        const rise=w.height(x+dx*step*.5,z+dz*step*.5)-w.height(x-dx*step*.5,z-dz*step*.5)
        const q=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(dz,dx),Math.atan2(rise,step),'YXZ'))
        batch.stamp(cap,trim,x,h+.013,z,step-.009,civic?.24:.143,civic?.21:.142,q,j%5?0xa8a399:0x918d83)
      }
    }
    if(lod<2)for(const [i,p] of plants(a).entries()){
      if(!own(p.x,p.z)||!near&&i%2||!clear(p.x,p.z))continue
      annualPatch(batch,p.x,w.height(p.x,p.z),p.z,p.angle,p.size,p.color,near)
    }
    if(!civic)continue
    // Broad peaks from the 2018 canopy map inside the two lawn polygons.
    // Spruces are visible in the 2016 photographs. Individual species are estimates.
    for(const [u,v,h] of [[48,29,5.2],[-55,33,5.4],[53,36,4.6]]){
      const [x,z]=festivalXY(u,v)
      if(own(x,z)&&inArea(x,z,a))tree(x,z,h,4)
    }
    for(const u of [-60,-39,30,53]){
      const [x,z]=festivalXY(u,44)
      if(!own(x,z)||!inArea(x,z,a))continue
      const y=w.height(x,z)
      blocks.push([x,z,.078])
      batch.block(x,y+1.99,z,.087,3.98,.087,0x929599,0,axis)
      batch.block(x,y+3.93,z,.18,.14,.18,0x5c625f,0,axis)
      batch.stamp(orb,globe,x,y+4.19,z,.49,.5,.49,new T.Quaternion(),0xfff9ec)
    }
  }
}
