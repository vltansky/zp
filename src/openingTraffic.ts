import {longBody} from './bulk.ts'
import * as T from 'three'
import {openingWalkers} from './openingWalkers.ts'
import {openingFleetMap,fleetUV} from './openingFleetMap.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Traffic,most} from './traffic.ts'
import type {World} from './geography.ts'
import type {Player} from './motion.ts'

// Use the same surveyed lanes, turns and collision bodies while fleet assets
// stream. Two draw calls per silhouette keep glass and trim independent of paint.
function fleet(scene:T.Object3D,bus:boolean,map:T.Texture|null){
  const enamel:T.BufferGeometry[]=[],trim:T.BufferGeometry[]=[]
  const half=bus?1.12:.86,end=bus?4:2.07,belt=bus?1.3:.9,roof=bus?2.83:1.46
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color?:number,tile=0){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z)
    fleetUV(g,color===undefined&&y<1?7:tile)
    return add(g,color)
  }
  function add<G extends T.BufferGeometry>(g:G,color?:number){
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
  const glass=box(0,(belt+roof)/2,bus?0:.16,half*1.94,roof-belt,bus?7.98:2.85,0xffffff,1)
  if(!bus){
    const p=glass.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)>1)p.setXYZ(i,p.getX(i)*.83,p.getY(i),p.getZ(i)*.59+.12)
    glass.computeVertexNormals()
  }
  box(0,roof,bus?0:.21,bus?2.2:1.42,.1,bus?8:1.74)
  for(const s of [-1,1]){
    for(const z of bus?[-3.8,-2.5,-1.25,0,1.25,2.5,3.8]:[.12])
      box(s*half*.91,(belt+roof)/2,z,.15,roof-belt,.1,0x23252a)
    box(s*half*.7,.68,end,.41,.195,.04,0xffffff,4)
    box(s*half*.7,.68,-end,.41,.18,.04,0xffffff,5)
    box(s*(half+.071),belt+.055,-end*.41,.21,.115,.14,0x282829)
    box(s*half,belt-.13,.06,.028,.034,.16,0x424345)
    for(const z of [-1,1]){
      const r=bus?.44:.31
      const tire=new T.CylinderGeometry(r,r,.24,12).rotateZ(Math.PI/2).translate(s*(half-.09),r,z*end*.64)
      fleetUV(add(tire,0xffffff),6)
    }
  }
  box(0,.69,-end,.73,.17,.036,0xffffff,2)
  for(const s of [-1,1]){
    box(0,.46,s*end,half*1.98,.13,.095,0x29292b)
    box(0,s>0?.665:.465,s*(end+.047),.48,.126,.028,0xffffff,3)
  }
  box(0,.025,0,half*2.15,.02,end*2.1,0x322f32)
  const meshes=[enamel,trim].map(parts=>{
    const mesh=new T.InstancedMesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true,map}),most)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  return meshes
}

export function openingTraffic(scene:T.Object3D,world:World,p:Player,previous?:Traffic){
  const traffic=new Traffic(world)
  if(!previous||!traffic.resume(p,previous.cars))traffic.reset(p)
  p.trafficAt=(x,z,r)=>traffic.obstacle(x,z,r,undefined,p.y)
  p.obstacle=(x,z,r,moving)=>!(moving&&p.ghost)&&p.trafficAt(x,z,r)
  const walkers=openingWalkers(scene,world),map=openingFleetMap()
  const cars=fleet(scene,false,map),buses=fleet(scene,true,map)
  const paints=[0xeae6de,0x527087,0xefece6,0x7b2525,0xb4b5b7,0x263141,0x484846,0xc3b77e]
  const pose=new T.Object3D(),paint=new T.Color()
  function frame(dt:number){
    if(dt)traffic.frame(p,dt)
    walkers(p.x,p.z,dt)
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
      pose.scale.z=!service?1:longBody(service)?1.46:service.coach?1:.69
      pose.updateMatrix()
      pool[0].setColorAt(pool[0].count,paint.setHex(service?(service.coach?0xf1b339:0xebe3ce):paints[Math.floor(c.paint*paints.length)]))
      for(const mesh of pool)mesh.setMatrixAt(mesh.count++,pose.matrix)
    }
    for(const pool of [cars,buses])for(const mesh of pool){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  return {frame,traffic}
}
