import * as T from 'three'
import {headBeam,lightBlend,nightPower} from './lampGlow.ts'
import type {Player} from './motion.ts'
import {lampFits,lampSlots,trafficLamps} from './trafficLamps.ts'

// The player's lenses and halos come from the traffic lamp pool, so the
// glass, brake red and halo falloff match the street: 2107, 2109, Tavria,
// Nexia and ZAZ-968. A soft pool rides on the same ground plane as the
// shadow without adding scene lights.
const fits=[0,1,2,3,7]
// Reversing lamp centre (height, half-track) inside each rear cluster.
const reversing=[[.636,.41],[.582,.4],[.742,.425],[.775,.47],[.57,.44]] as const
function bloom(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const c=canvas.getContext('2d')!
  const g=c.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#fff');g.addColorStop(.23,'#ffffff72');g.addColorStop(.59,'#ffffff18');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,96,96)
  return new T.CanvasTexture(canvas)
}

export function driveLights(){
  const map=bloom(),group=new T.Group()
  group.name='Driver lights'
  function flare(color:number,width:number,height:number){
    const mat=new T.MeshBasicMaterial({color,map,transparent:true,depthWrite:false,...lightBlend})
    const quad=new T.PlaneGeometry(width,height)
    const pair=[new T.Mesh(quad,mat),new T.Mesh(quad,mat)] as const
    group.add(...pair)
    return {mat,pair}
  }
  let mesh:T.InstancedMesh|undefined
  const lamps=trafficLamps((g,m)=>{
    mesh=new T.InstancedMesh(g,m,lampSlots)
    mesh.frustumCulled=false
    return mesh
  },(batch,m,color)=>{batch.setMatrixAt(batch.count,m);batch.setColorAt(batch.count++,color)})
  group.add(mesh!)
  const pool=flare(0xff240a,1.56,2.7)
  const reverse=flare(0xfff7e3,.37,.25)
  // Traffic poses face +X; the group faces -Z. Dive and lean pitch the body
  // about the group axes, so the lenses follow the shell.
  const pose=new T.Matrix4(),turn=new T.Matrix4().makeRotationY(Math.PI/2),sway=new T.Matrix4()
  return {group,frame(p:Player,tilt:number,bank:number){
    const fit=lampFits[fits[p.model]],{head:[nose,y],tail:[[tail]]}=fit,[vy,vw]=reversing[p.model]
    const night=nightPower.value
    group.position.set(p.x,p.y,p.z)
    group.rotation.set(tilt,-p.yaw,bank,'YXZ')
    pool.mat.opacity=night*(p.braking?.2:.055)
    reverse.mat.opacity=p.speed<-.15?.96:0
    // The Tavria is a single mesh, so its see-through windows put the whole
    // body in the transparent pass at order 1 (driverSeat.ts). Lamps drawn
    // before it are painted over. The other models keep the lamps first, as
    // the Nexia stop lamp shines through its rear glass.
    mesh!.renderOrder=p.model===2?2:0
    for(const flare of reverse.pair)flare.renderOrder=mesh!.renderOrder
    mesh!.count=0
    pose.makeRotationX(p.dive).multiply(sway.makeRotationZ(p.lean)).multiply(turn)
    lamps(pose,fits[p.model],night,p.braking,0,false)
    mesh!.instanceMatrix.needsUpdate=true
    if(mesh!.instanceColor)mesh!.instanceColor.needsUpdate=true
    for(const i of [0,1]){
      const s=i?1:-1
      reverse.pair[i].position.set(s*vw,vy+p.dive*tail,.055-tail)
      pool.pair[i].position.set(s*.54,.061,.24-tail)
      pool.pair[i].rotation.x=-Math.PI/2
    }
    // Retroreflectors on the street answer this beam at night.
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    headBeam.origin.value.set(p.x+sin*nose,p.y+y,p.z-cos*nose)
    headBeam.aim.value.set(sin,0,-cos)
    headBeam.power.value=night>.03?night:0
    headBeam.stamp=performance.now()
  }}
}
