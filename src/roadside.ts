import {isDrive,nearest,size,type Edge} from './geography.ts'
import type {Player} from './motion.ts'

// Search both directions along actual lane segments, nearest first.
// The last ground height keeps a vehicle under a bridge on its own road.
export function recoveryLane(p:Player){
  return laneAmong(p,p.world.near(p.x,p.z).edges,35)??distantLane(p)
}

// Off the roads, on a cliff or an island slope, no lane may be in reach.
// Widen the search square by square, so the button always gets the car back.
const rings=6
function distantLane(p:Player){
  const i=Math.floor(p.x/size),j=Math.floor(p.z/size),edges=new Set<Edge>()
  for(let r=0;r<=rings;r++){
    for(let di=-r;di<=r;di++)for(let dj=-r;dj<=r;dj++)
      if(Math.max(Math.abs(di),Math.abs(dj))===r)for(const e of p.world.at(i+di,j+dj).edges)edges.add(e)
    // Every road closer than r squares is in the set by now.
    const lane=r&&laneAmong(p,edges,r*size,true)
    if(lane)return lane
  }
}

function laneAmong(p:Player,edges:Iterable<Edge>,reach:number,anyLevel=false){
  const candidates=[]
  for(const {a,b,len,r} of edges){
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
      if(distance>reach)continue
      const y=p.world.ground(cx,cz,anyLevel?undefined:p.y,true)
      if(!anyLevel&&Math.abs(p.y-y)>2+distance*.18)continue
      candidates.push({x:cx,z:cz,y,yaw,distance})
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance)
  const level=p.y
  try{
    return candidates.find(c=>{
      // Clearance above and below a deck depends on the lane's own height.
      p.y=c.y
      return p.free(c.x,c.z,true,c.yaw)
    })
  }finally{p.y=level}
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
