// Nitro without DOM or Three access. Outside races the supply is unlimited: holding the
// button burns for as long as the car can use it.
export const nitro={
  // Extra push in m/s² and the speed limits in m/s (169 and 130 km/h) for races
  // and tasks. In free driving each car brings its own, see `burnTop`.
  thrust:10,top:47,cruise:36,
  // Above cruise the cap falls at least this fast once the burn ends.
  bleed:5
} as const

export class NitroTank{
  // A five-second tank in races. Recovery must not refill it.
  limited=false
  level=1
  active=false
  // Smoothed 0..1 intensity for the plume, camera and sound.
  boost=0
  step(dt:number,want:boolean,canBurn:boolean){
    this.active=want&&canBurn&&this.level>0
    if(this.limited&&this.active)this.level=Math.max(0,this.level-dt/5)
    this.boost+=(Number(this.active)-this.boost)*(1-Math.exp(-dt*(this.active?9:3.5)))
    if(this.boost<1e-3)this.boost=0
    return this.active
  }
  // Leaving or recovering the car stops the burn.
  reset(){this.active=false;this.boost=0}
}

// The ceiling of a burn in free driving. It follows the car's own top speed, so
// nitro never holds back a car that is fast without it.
export const burnTop=(own:number)=>own*1.17

// The speed limit for this step. A burn lifts it to the nitro top, then it
// falls back to cruise no slower than the bleed rate.
export function speedCap(active:boolean,prior:number,dt:number,cruise:number=nitro.cruise,top:number=nitro.top){
  return Math.max(active?top:cruise,prior-dt*nitro.bleed)
}

// The push tapers over the last 3 m/s so the car settles on the top speed.
export function thrust(active:boolean,speed:number,grip:number,push:number=nitro.thrust,top:number=nitro.top){
  return active?push*Math.sqrt(grip)*Math.min(1,Math.max(0,(top-speed)/3)):0
}

// Gauge state for the HUD: fill fraction and the state classes.
export function gauge(t:Pick<NitroTank,'level'|'active'>){
  return {fill:Math.round(t.level*100)/100,on:t.active,low:t.level<.2,charging:false}
}
