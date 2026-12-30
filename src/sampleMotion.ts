type Sample={x:number,y:number,z:number,yaw:number,sent?:number}
export type Motion={at:number,gap:number,vx:number,vy:number,vz:number,spin:number,sampleAt?:number}

// The relay batches positions, so consecutive samples can arrive in the same frame.
// Compare sender intervals only. Its clock origin is unrelated to the receiver's.
export function track(m:Motion,from:Sample,to:Sample,now:number,longest=1.5){
  const arrival=(now-m.at)/1000
  const interval=from.sent!==undefined&&to.sent!==undefined?(to.sent-from.sent)/1000:undefined
  const dt=interval??arrival
  const previous=m.sampleAt??m.at
  m.at=now
  if(!(arrival>=0&&arrival<longest&&dt>.02&&dt<longest)){
    m.vx=m.vy=m.vz=m.spin=m.gap=0
    m.sampleAt=undefined
    return
  }
  // Keep phase through short bursts. Re-anchor at earlier arrivals, and ease
  // back toward a permanently slower route rather than accumulating clock drift.
  m.sampleAt=interval!==undefined?Math.min(now,Math.max(now-100,previous+dt*1000+1)):undefined
  // Only arrival-based streams need averaging. A nearby player may have just
  // switched from sparse map updates to 20 Hz movement.
  m.gap=interval===undefined&&m.gap?m.gap*.7+dt*.3:dt
  m.vx=(to.x-from.x)/dt;m.vy=(to.y-from.y)/dt;m.vz=(to.z-from.z)/dt
  m.spin=Math.atan2(Math.sin(to.yaw-from.yaw),Math.cos(to.yaw-from.yaw))/dt
}
// Timed car samples retain their phase through relay bursts. Untimed peers
// still need the longer filter to absorb arrival jitter.
export const carBlend=(m:Motion,dt:number)=>1-Math.exp(-dt*(m.sampleAt!==undefined&&m.gap<=.12?28:16))

export function predict(m:Motion,p:Sample,now:number){
  // Cover one missing 20 Hz tick without exceeding the former 100 ms lead.
  // Untimed NPCs, older clients and distant aircraft keep a single sample gap.
  const limit=m.sampleAt===undefined?m.gap:Math.max(m.gap,Math.min(.1,m.gap*2))
  const lead=Math.min(Math.max((now-(m.sampleAt??m.at))/1000,0),limit)
  return {x:p.x+m.vx*lead,y:p.y+m.vy*lead,z:p.z+m.vz*lead,yaw:p.yaw+m.spin*lead}
}
