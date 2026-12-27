import * as T from 'three'
import type {World} from '../geography.ts'
import type {Point} from '../types.ts'
import {Kit,canvas,discard,type Vec} from './kit.ts'
import type {Bay} from './valet.ts'

const amber=0xffc64d

// Where to stop: a ring on the asphalt under a column of light.
export function beacon(scene:T.Object3D,world:World,radius:number,calm:boolean){
  const map=canvas(4,64,g=>{
    const fade=g.createLinearGradient(0,0,0,64)
    fade.addColorStop(0,'#fff0');fade.addColorStop(1,'#ffff')
    g.fillStyle=fade;g.fillRect(0,0,4,64)
  })
  const group=new T.Group()
  const glow=new T.MeshBasicMaterial({color:amber,map,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide})
  const column=new T.Mesh(new T.CylinderGeometry(radius*.36,radius*.36,26,28,1,true).translate(0,13,0),glow)
  const ring=new T.Mesh(new T.RingGeometry(radius*.86,radius,48).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:amber,transparent:true,opacity:.75,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}))
  group.add(column,ring);group.name='Delivery mark'
  scene.add(group)
  let t=0
  return {
    at([x,z]:Point){
      group.position.set(x,world.ground(x,z),z)
      // A flat ring would sink into a sloping street. Drape it instead.
      const at=ring.geometry.attributes.position as T.BufferAttribute,base=group.position.y
      for(let i=0;i<at.count;i++)at.setY(i,world.ground(x+at.getX(i),z+at.getZ(i))-base+.06)
      at.needsUpdate=true
    },
    frame(dt:number,progress:number){
      t+=dt
      // Standing inside, the column would hide the street.
      glow.opacity=progress>0?.08:calm?.42:.36+.1*Math.sin(t*3)
      ring.material.color.setHex(progress>0?0x7dffc4:amber)
    },
    dispose(){discard(group)}
  }
}

export function bayMarks(scene:T.Scene,world:World,bay:Bay,cones:Point[]){
  const group=new T.Group(),paint=new T.MeshBasicMaterial({color:amber,polygonOffset:true,polygonOffsetFactor:-4})
  const s=Math.sin(bay.yaw),c=Math.cos(bay.yaw)
  const at=(along:number,side:number):Vec=>{
    const x=bay.x+along*s+side*c,z=bay.z-along*c+side*s
    return [x,world.ground(x,z)+.035,z]
  }
  const lines=new Kit()
  // Short pieces follow the slope of the yard.
  const line=(a:[number,number],b:[number,number])=>{
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6)
    const on=(t:number)=>at(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    for(let i=0;i<n;i++)lines.rod(on(i/n),on((i+1)/n),.05,0xffffff,4)
  }
  const {w,l}=bay
  line([-l,-w],[l,-w]);line([-l,w],[l,w]);line([-l,-w],[-l,w]);line([l,-w],[l,w])
  if(bay.nose){line([-.9,0],[1.3,0]);line([1.3,0],[.6,-.5]);line([1.3,0],[.6,.5])}
  const frame=lines.mesh(paint)
  group.add(frame)
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.7})
  const bodies=cones.map(([x,z])=>{
    const kit=new Kit().box([0,.02,0],[.36,.04,.36],0x2b2d2e)
      .shape(new T.CylinderGeometry(.025,.14,.5,14),[0,.29,0],0xe8541c)
      .shape(new T.CylinderGeometry(.075,.101,.11,14),[0,.33,0],0xf4f2ea,[1.03,1,1.03])
    const mesh=kit.mesh(skin)
    mesh.position.set(x,world.ground(x,z),z)
    group.add(mesh)
    return mesh
  })
  const falling=new Map<number,{yaw:number,travel:number,t:number}>()
  group.name='Parking marks'
  scene.add(group)
  return {
    frame(ok:boolean,dt:number){
      paint.color.setHex(ok?0x57f0a8:amber)
      for(const [i,f] of falling){
        const t=f.t=Math.min(1,f.t+dt*1.6),d=f.travel*t*(2-t)
        const cone=bodies[i],x=cones[i][0]+Math.sin(f.yaw)*d,z=cones[i][1]-Math.cos(f.yaw)*d
        cone.rotation.set(0,-f.yaw,0);cone.rotateX(-1.45*t)
        cone.position.set(x,world.ground(x,z)+.14*t+.48*Math.abs(Math.sin(6.28*t))*(1-t),z)
        if(t===1)falling.delete(i)
      }
    },
    fall(i:number,yaw:number,speed:number){
      falling.set(i,{yaw:yaw+(speed<0?Math.PI:0),travel:Math.min(3,.35+.2*Math.abs(speed)),t:0})
    },
    dispose(){discard(group)}
  }
}
