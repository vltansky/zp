import * as T from 'three'
import {lightBlend,nightPower} from './lampGlow.ts'
import type {Player} from './motion.ts'
import {lampFits} from './trafficLamps.ts'

// Flares sit on the lenses fitted for traffic, so both stay on the same
// housings: 2107, 2109, Tavria, Nexia and ZAZ-968. A soft pool rides on the
// same ground plane as the shadow without adding scene lights.
const housings=[0,1,2,3,7].map(k=>lampFits[k])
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
  const head=flare(0xffe1af,.99,.57),rear=flare(0xff2d0e,.91,.51)
  const pool=flare(0xff240a,1.56,2.7)
  const reverse=flare(0xfff7e3,.37,.25)
  function frame(p:Player,tilt:number,bank:number){
    const {head:[nose,y,w],tail:[[tail,ry,rw]]}=housings[p.model],[vy,vw]=reversing[p.model]
    const night=nightPower.value
    group.position.set(p.x,p.y,p.z)
    group.rotation.set(tilt,-p.yaw,bank,'YXZ')
    head.mat.opacity=night*.39
    rear.mat.opacity=night*.35+(p.braking?.45:0)
    pool.mat.opacity=night*(p.braking?.2:.055)
    reverse.mat.opacity=p.speed<-.15?.96:0
    for(const i of [0,1]){
      const s=i?1:-1
      head.pair[i].position.set(s*w,y+p.dive*nose+p.lean*s*w,-nose-.035)
      head.pair[i].rotation.y=Math.PI
      rear.pair[i].position.set(s*rw,ry+p.dive*tail,.048-tail)
      reverse.pair[i].position.set(s*vw,vy+p.dive*tail,.055-tail)
      pool.pair[i].position.set(s*.54,.061,.24-tail)
      pool.pair[i].rotation.x=-Math.PI/2
    }
  }
  return {group,frame}
}
