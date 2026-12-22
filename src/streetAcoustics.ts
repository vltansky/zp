import {courtArches,inCourtArch} from './courtyardArchPlan.ts'
import {rows} from './passageRows.ts'
import {key,size} from './grid.ts'
import type {World} from './geography.ts'
import type {Building} from './types.ts'

// The collision index includes every page touched by a footprint. Reuse it
// across streaming boundaries, including openings under apartment blocks.
export function streetAcoustics(world:World){
  let lastX=Infinity,lastZ=Infinity,lastY=Infinity
  const walls=new Set<Building>()
  function opening(b:Building,x:number,z:number){
    const arch=courtArches.get(b)
    return arch&&(inCourtArch(arch,x,z,0,world.height,lastY)||
      rows.get(b)?.some(a=>inCourtArch(a,x,z,0,world.height,lastY)))
  }
  function ray(dx:number,dz:number){
    let first=1
    for(const b of walls){
      const p=b.p
      for(let j=p.length-1,i=0;i<p.length;j=i++){
        const ax=p[j][0]-lastX,az=p[j][1]-lastZ
        const ux=p[i][0]-p[j][0],uz=p[i][1]-p[j][1]
        const det=dx*uz-dz*ux
        if(Math.abs(det)<1e-6)continue
        const t=(ax*uz-az*ux)/det
        if(t<=0||t>=first)continue
        const u=(ax*dz-az*dx)/det
        if(u<0||u>1||opening(b,lastX+dx*t,lastZ+dz*t))continue
        first=t
      }
    }
    return first
  }
  const room={reflection:0,covered:false,shadow(x:number,z:number){
    const dx=x-lastX,dz=z-lastZ
    // Leave sounds on the facing facade (windows, garden gates) clear.
    const d=Math.hypot(dx,dz)
    if(d<1)return 0
    return Math.max(0,Math.min(1,((1-ray(dx,dz))*d-.35)/2))
  }}
  return (x:number,z:number,y:number)=>{
    if(Math.abs(x-lastX)+Math.abs(z-lastZ)+Math.abs(y-lastY)<.25)return room
    lastX=x;lastZ=z;lastY=y
    const cell=world.near(x,z)
    walls.clear()
    room.covered=false
    for(let i=Math.floor((x-96)/size);i<=Math.floor((x+96)/size);i++)
      for(let j=Math.floor((z-96)/size);j<=Math.floor((z+96)/size);j++){
        const block=world.cells.get(key(i,j))
        if(!block)continue
        for(const b of block.walls){
          if(b.type==='roof'||walls.has(b))continue
          if(opening(b,x,z))room.covered=true
          walls.add(b)
        }
      }
    for(const e of cell.edges){
      if(!e.r.bridge||!e.len)continue
      const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1]
      const t=((x-e.a[0])*dx+(z-e.a[1])*dz)/(e.len*e.len)
      if(t<0||t>1||Math.abs((x-e.a[0])*dz-(z-e.a[1])*dx)>e.r.w*e.len/2)continue
      const above=world.deck(e,t)-y
      if(above>1&&above<20)room.covered=true
    }
    let enclosed=0
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6
      enclosed+=1-ray(38*Math.cos(angle),38*Math.sin(angle))
    }
    room.reflection=room.covered?1:Math.min(.88,enclosed/9)
    return room
  }
}

// Parallel, damped early returns and a quiet, bounded tail. Keep the direct
// path intact and ramp the sends so crossing a doorway never clicks.
export function reflections(audio:AudioContext,source:AudioNode,destination:AudioNode){
  const send=audio.createGain(),filter=audio.createBiquadFilter()
  filter.frequency.value=3200
  send.gain.value=0
  source.connect(filter).connect(send)
  for(const [seconds,level,pan] of [[.024,.26,-.68],[.051,.19,.74],[.083,.12,.1]]){
    const delay=audio.createDelay(.1),gain=audio.createGain(),side=audio.createStereoPanner()
    delay.delayTime.value=seconds;gain.gain.value=level;side.pan.value=pan
    send.connect(delay).connect(gain).connect(side).connect(destination)
    if(seconds>.08){
      const feedback=audio.createGain()
      feedback.gain.value=.32
      delay.connect(feedback).connect(delay)
    }
  }
  return (amount:number)=>send.gain.setTargetAtTime(amount,audio.currentTime,.09)
}
