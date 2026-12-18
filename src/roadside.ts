import {isDrive,nearest} from './geography.ts'
import type {Player} from './motion.ts'

// Search both directions along actual lane segments, nearest first.
// The last ground height keeps a vehicle under a bridge on its own road.
export function recoveryLane(p:Player){
  const candidates=[]
  for(const {a,b,len,r} of p.world.near(p.x,p.z).edges){
    if(!isDrive(r)||len<2||r.w<2.9)continue
    const [u,v]=nearest(p.x,p.z,a,b)
    const heading=Math.atan2(b[0]-a[0],a[1]-b[1])
    const yaw=!r.oneway&&Math.cos(p.yaw-heading)<0?heading+Math.PI:heading
    const side=r.oneway?0:r.w*.25
    for(const d of [0,-4,4,-8,8,-12,12]){
      const x=u+Math.sin(yaw)*d,z=v-Math.cos(yaw)*d
      if(Math.hypot(x-a[0],z-a[1])>len||Math.hypot(x-b[0],z-b[1])>len)continue
      const cx=x+Math.cos(yaw)*side,cz=z+Math.sin(yaw)*side
      const distance=Math.hypot(p.x-cx,p.z-cz)
      if(distance>35)continue
      const y=p.world.ground(cx,cz,p.y,true)
      if(Math.abs(p.y-y)>2+distance*.18)continue
      candidates.push({x:cx,z:cz,y,yaw,distance})
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance)
  return candidates.find(c=>p.free(c.x,c.z,true,c.yaw))
}

let horn:AudioContext|undefined
export async function honk(){
  const ctx=horn??=new AudioContext()
  await ctx.resume()
  const gain=ctx.createGain(),start=ctx.currentTime
  gain.connect(ctx.destination)
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(.07,start+.018)
  gain.gain.setValueAtTime(.07,start+.2)
  gain.gain.linearRampToValueAtTime(0,start+.26)
  for(const hz of [392,494]){
    const note=ctx.createOscillator()
    note.type='sawtooth'
    note.frequency.value=hz
    note.connect(gain)
    note.start(start);note.stop(start+.27)
  }
}
