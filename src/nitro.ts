// Nitro tank without DOM or Three access. A full tank burns for about
// 3.3 s. After a short cooldown it refills in roughly 7 s, easing in so the
// gauge never jumps. An empty tank needs the button released before the
// next burn, so holding Shift does not stutter on a trickle of recharge.
export const nitro={
  drain:.3,cooldown:.9,recharge:.15,ramp:.6,
  // Extra push in m/s² and the speed limits in m/s (169 and 130 km/h).
  thrust:10,top:47,cruise:36,
  // Above cruise the cap falls at least this fast once the burn ends.
  bleed:5
} as const

export class NitroTank{
  level=1
  active=false
  // Smoothed 0..1 intensity for the plume, camera and sound.
  boost=0
  wait=0
  dry=false
  private charge=0
  step(dt:number,want:boolean,canBurn:boolean){
    if(!want)this.dry=false
    this.active=want&&canBurn&&!this.dry&&this.level>0
    if(this.active){
      this.level=Math.max(0,this.level-dt*nitro.drain)
      this.wait=nitro.cooldown;this.charge=0
      if(!this.level)this.dry=true
    }else{
      this.wait=Math.max(0,this.wait-dt)
      if(!this.wait&&this.level<1){
        this.charge=Math.min(1,this.charge+dt/nitro.ramp)
        this.level=Math.min(1,this.level+dt*nitro.recharge*this.charge)
      }
    }
    this.boost+=(Number(this.active)-this.boost)*(1-Math.exp(-dt*(this.active?9:3.5)))
    if(this.boost<1e-3)this.boost=0
    return this.active
  }
  // Leaving or recovering the car stops the burn but keeps the fuel.
  reset(){this.active=this.dry=false;this.boost=this.wait=this.charge=0}
}

// The speed limit for this step. A burn lifts it to the nitro top, then it
// falls back to cruise no slower than the bleed rate.
export function speedCap(active:boolean,prior:number,dt:number){
  return active?nitro.top:Math.max(nitro.cruise,Math.min(nitro.top,prior-dt*nitro.bleed))
}

// The push tapers over the last 3 m/s so the car settles on the top speed.
export function thrust(active:boolean,speed:number,grip:number){
  return active?nitro.thrust*Math.sqrt(grip)*Math.min(1,Math.max(0,(nitro.top-speed)/3)):0
}

// Gauge state for the HUD: fill fraction and the state classes.
export function gauge(t:Pick<NitroTank,'level'|'active'|'dry'|'wait'>){
  return {fill:Math.round(t.level*100)/100,on:t.active,low:t.dry||t.level<.2,charging:!t.active&&!t.wait&&t.level<1}
}
