type Sample={x:number,y:number,z:number,yaw:number}
export type Motion={at:number,gap:number,vx:number,vy:number,vz:number,spin:number}

// Dead reckoning between sparse samples. Velocity comes from the last two arrivals;
// the lead is capped at one sample gap so a missed stop overshoots by at most one step.
// `longest` is the widest gap that still says how fast the player moves.
export function track(m:Motion,from:Sample,to:Sample,now:number,longest=1.5){
  const dt=(now-m.at)/1000
  m.at=now
  if(!(dt>.02&&dt<longest)){m.vx=m.vy=m.vz=m.spin=0;return}
  m.gap=m.gap?m.gap*.7+dt*.3:dt
  m.vx=(to.x-from.x)/dt;m.vy=(to.y-from.y)/dt;m.vz=(to.z-from.z)/dt
  m.spin=Math.atan2(Math.sin(to.yaw-from.yaw),Math.cos(to.yaw-from.yaw))/dt
}
export function predict(m:Motion,p:Sample,now:number){
  const lead=Math.min(Math.max((now-m.at)/1000,0),m.gap||0)
  return {x:p.x+m.vx*lead,y:p.y+m.vy*lead,z:p.z+m.vz*lead,yaw:p.yaw+m.spin*lead}
}
