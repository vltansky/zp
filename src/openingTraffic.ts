import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Traffic,capacity} from './traffic.ts'
import type {World} from './geography.ts'
import type {Player} from './motion.ts'

// Use the same surveyed lanes, turns and collision bodies while fleet assets
// stream. Two draw calls per silhouette keep glass and trim independent of paint.
function fleet(scene:T.Scene,bus:boolean){
  const enamel:T.BufferGeometry[]=[],trim:T.BufferGeometry[]=[]
  const half=bus?1.12:.86,end=bus?4:2.07,belt=bus?1.3:.9,roof=bus?2.83:1.46
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color?:number){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z)
    const tint=new T.Color(color??0xffffff),n=g.attributes.position.count
    const colors=new T.BufferAttribute(new Float32Array(n*3),3)
    for(let i=0;i<n;i++)colors.setXYZ(i,tint.r,tint.g,tint.b)
    g.setAttribute('color',colors)
    if(color===undefined)enamel.push(g)
    else trim.push(g)
    return g
  }
  box(0,.31,0,half*2,.26,end*2,0x25252a)
  box(0,(belt+.38)/2,0,half*2,belt-.38,end*2)
  const glass=box(0,(belt+roof)/2,bus?0:.16,half*1.94,roof-belt,bus?7.98:2.85,0x425465)
  if(!bus){
    const p=glass.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)>1)p.setXYZ(i,p.getX(i)*.83,p.getY(i),p.getZ(i)*.59+.12)
    glass.computeVertexNormals()
  }
  box(0,roof,bus?0:.21,bus?2.2:1.42,.1,bus?8:1.74)
  for(const s of [-1,1]){
    for(const z of bus?[-3.8,-2.5,-1.25,0,1.25,2.5,3.8]:[.12])
      box(s*half*.91,(belt+roof)/2,z,.15,roof-belt,.1,0x23252a)
    box(s*half*.7,.64,end,.36,.17,.04,0xe52815)
    box(s*half*.7,.64,-end,.39,.18,.04,0xfff5c1)
    for(const z of [-1,1]){
      const r=bus?.44:.31
      box(s*(half-.09),r,z*end*.64,.25,r*2,r*2,0x18181a)
      box(s*(half+.04),r,z*end*.64,.025,r,r,0x959597)
    }
  }
  box(0,.57,end,.46,.13,.045,0xebe4dc)
  box(0,.025,0,half*2.15,.02,end*2.1,0x322f32)
  const meshes=[enamel,trim].map(parts=>{
    const mesh=new T.InstancedMesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true}),capacity)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  return meshes
}

export function openingTraffic(scene:T.Scene,world:World,p:Player){
  const traffic=new Traffic(world)
  traffic.reset(p)
  p.obstacle=(x,z,r)=>traffic.obstacle(x,z,r,undefined,p.y)
  const cars=fleet(scene,false),buses=fleet(scene,true)
  const paints=[0xeae6de,0x527087,0xefece6,0x7b2525,0xb4b5b7,0x263141,0x484846,0xc3b77e]
  const pose=new T.Object3D(),paint=new T.Color()
  return (dt:number)=>{
    if(dt)traffic.frame(p,dt)
    for(const pool of [cars,buses])for(const mesh of pool)mesh.count=0
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(const c of traffic.cars){
      const {x,z,u,v,service}=c
      const dx=x-p.x,dz=z-p.z
      if(Math.hypot(dx,dz)>135)continue
      // Keep traffic between the chase camera and the boot out of the shot.
      const along=(dx*sin-dz*cos)*(p.rear?-1:1)
      if(along<0&&along>-13&&Math.abs(dx*cos+dz*sin)<2.7)continue
      const pool=service?buses:cars
      pose.position.set(x,world.height(x,z)+.16,z)
      pose.rotation.set(Math.atan((world.height(x+u,z+v)-world.height(x-u,z-v))/2),Math.atan2(-u,-v),0,'YXZ')
      pose.scale.z=!service?1:service.trolleybus?1.46:service.coach?1:.69
      pose.updateMatrix()
      pool[0].setColorAt(pool[0].count,paint.setHex(service?(service.coach?0xf1b339:0xebe3ce):paints[Math.floor(c.paint*paints.length)]))
      for(const mesh of pool)mesh.setMatrixAt(mesh.count++,pose.matrix)
    }
    for(const pool of [cars,buses])for(const mesh of pool){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}
