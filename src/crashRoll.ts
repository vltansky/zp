// Arcade roll about the car's longitudinal axis. Keep the existing swept
// road footprint throughout, including when the roof is facing the ground.
export type CrashRoll={time:number;kick:number;duration:number;angle:number;lift:number;air:boolean}
type Body={rollHit?:CrashRoll}
export function tip(body:Body,lateral:number,threshold=19){
  const speed=Math.abs(lateral),old=body.rollHit
  if(speed<2||old?.duration||old&&speed<Math.abs(old.kick)*Math.exp(-5*old.time))return
  body.rollHit={time:0,kick:lateral,duration:speed>=threshold?Math.max(.84,1.06-(speed-threshold)*.018):0,
    angle:old?.angle??0,lift:old?.lift??0,air:speed>=threshold}
}
export function settle(body:Body,dt:number){
  const r=body.rollHit!
  r.time+=dt
  const t=r.time-r.duration
  if(t>=.88){body.rollHit=undefined;return}
  r.air=t<0
  if(r.air){
    const a=r.time/r.duration
    r.angle=Math.sign(r.kick)*a*Math.PI*2
    // Rotate around the centre of mass, with enough clearance for the
    // roof corners at inversion. The arc returns to tyre height exactly.
    const corner=.86*Math.abs(Math.sin(r.angle))
    // Side, roof, side. Each quarter turn loses height at the next
    // contact, instead of launching the whole vehicle several metres up.
    const flight=r.duration*.5,phase=r.time%flight
    const bounce=4.905*phase*(flight-phase)*(a<.5?1:.58)
    r.lift=.74*(1-Math.cos(r.angle))+corner+bounce
    return
  }
  // A damped spring rebounds after landing. Smaller blows stay on one
  // pair of tyres, with a short suspension travel before a wheel lifts.
  const peak=r.duration?Math.sign(r.kick)*.31:r.kick*Math.min(.045,.011+Math.abs(r.kick)*.002)
  r.angle=peak*Math.sin(12*t)*Math.exp(-6*t)
  r.lift=.83*Math.max(0,Math.abs(Math.sin(r.angle))-.025)
  if(r.duration&&t<.15)r.lift+=4.905*t*(.15-t)
}
