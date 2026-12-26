import * as T from 'three'
import {addMover} from '../movers.ts'
import {guard,otaman} from '../cossackRite.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import {cloth,cossack,horse,horseHip,horseLeg} from './cossackLook.ts'
import {at} from './plans/horseTheatre.ts'

// The troupe: the otaman and a guard at the main gate all day, and in show
// hours a rider warming up on the sand. Shows ran at noon or two o'clock on
// weekends (timetable of autumn 2016); daily riding is a game choice.
const left=9,right=105,half=7.4,middle=14,pace=4.1
const straight=right-left,bend=Math.PI*half,lap=2*(straight+bend)
/** Place on the riding oval after `s` metres. */
export function oval(s:number):Point{
  s=((s%lap)+lap)%lap
  if(s<straight)return at(left+s,middle-half)
  s-=straight
  if(s<bend)return at(right+Math.sin(s/half)*half,middle-Math.cos(s/half)*half)
  s-=bend
  if(s<straight)return at(right-s,middle+half)
  s-=straight
  return at(left-Math.sin(s/half)*half,middle+Math.cos(s/half)*half)
}
export const troupePoints:Point[]=[otaman,guard,oval(0),oval(straight),oval(straight+bend),oval(2*straight+bend)]

export function troupe(w:World,_:Site){
  const root=new T.Group()
  root.name='horse-theatre-troupe'
  const mesh=(g:T.BufferGeometry)=>{const m=new T.Mesh(g,cloth);m.castShadow=m.receiveShadow=true;return m}
  const [gx,gz]=at(120,49.6),people=([[otaman,'otaman'],[guard,'guard']] as const).map(([p,role])=>{
    const m=mesh(cossack(role))
    m.position.set(p[0],w.height(...p),p[1])
    m.rotation.y=Math.atan2(gx-p[0],gz-p[1])
    root.add(m)
    return {m,p,yaw:m.rotation.y}
  })
  const mount=new T.Group(),body=mesh(horse()),man=mesh(cossack('rider'))
  man.position.set(0,.62,-.04)
  const legs=([[.15,.42,0,false],[-.15,.42,.18,false],[.16,-.52,.55,true],[-.16,-.52,.73,true]] as const).map(([x,z,phase,back])=>{
    const m=mesh(horseLeg(back))
    m.position.set(x,horseHip,z)
    mount.add(m)
    return {m,phase}
  })
  mount.add(body,man)
  root.add(mount)
  let s=20,v=pace,beat=0
  addMover({root,at:at(60,20),reach:420,frame(dt,seconds,viewer,hour){
    // They look at whoever comes up to them.
    for(const {m,p,yaw} of people){
      const dx=viewer.x-p[0],dz=viewer.z-p[1],near=Math.hypot(dx,dz)<9
      const turn=(near?Math.atan2(dx,dz):yaw)-m.rotation.y
      m.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-2.4*dt))
      m.rotation.z=.006*Math.sin(seconds*1.1+p[0]);m.scale.y=1+.0035*Math.sin(seconds*1.7+p[1])
      m.updateMatrix()
    }
    mount.visible=hour>=9&&hour<19.5
    if(mount.visible){
      const [ax,az]=oval(s+5),blocked=Math.hypot(viewer.x-ax,viewer.z-az)<4.5
      v+=((blocked?0:pace)-v)*(1-Math.exp(-dt*(blocked?3:.8)))
      s=(s+v*dt)%lap;beat+=dt*(.35+v*.36)
      const [x,z]=oval(s),[p,q]=oval(s+1.2),[f,b]=[w.height(p,q),w.height(x,z)],going=Math.min(1,v/2)
      mount.position.set(x,b+.035*going*Math.sin(beat*Math.PI*2),z)
      mount.rotation.set(-Math.atan2(f-b,1.2)-.03*going*Math.sin(beat*Math.PI*2+.9),Math.atan2(p-x,q-z),0,'YXZ')
      for(const {m,phase} of legs){m.rotation.x=.52*going*Math.sin((beat+phase)*Math.PI*2);m.updateMatrix()}
      man.position.y=.62+.02*going*Math.sin(beat*Math.PI*2+1.3);man.updateMatrix()
      mount.updateMatrix()
    }
    root.updateMatrixWorld(true)
  }})
}
