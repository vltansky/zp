// Lightning timing for the 'Storm' forecast. This module owns when a strike
// happens and how bright the sky gets. Sound subscribes to `storm.onStrike`,
// which fires at the moment of the flash, and applies its own distance/343 s
// delay. No Three.js or DOM here, so tests can drive it with a fake clock.
export type Strike={
  // Metres from the listener.
  distance:number
  // World bearing in radians, the same convention as player.yaw: 0 is north
  // (-z) and values grow clockwise.
  bearing:number
  // 0..1, how strong the discharge is before distance is applied.
  power:number
}
export const storm:{onStrike?:(strike:Strike)=>void}={}

// Return strokes of one strike: start in seconds and relative brightness.
// Never more than three rises within a second, the usual photosensitivity limit.
const strokes=[[0,.62],[.11,1],[.42,.45]] as const
export const nearest=700,farthest=5200

// Brightness of a strike `t` seconds after it began. The calm variant is one
// slow swell without flicker, for prefers-reduced-motion.
export function flashShape(t:number,calm=false){
  if(t<0)return 0
  if(calm)return t>1.8?0:.22*Math.sin(Math.PI*t/1.8)**2
  let light=0
  for(const [start,level] of strokes){
    const age=t-start
    if(age>=0)light=Math.max(light,level*Math.min(1,age/.025+.35)*Math.exp(-age*8.5))
  }
  return light<.004?0:light
}

export class Lightning{
  // Current sky brightness, 0..1, already scaled by distance.
  flash=0
  // Waits here until the picture has placed its bolt.
  struck?:Strike
  private readonly random:()=>number
  private wait:number
  private age=Infinity
  private gain=0
  constructor(random:()=>number=Math.random){
    this.random=random
    this.wait=2.5+random()*4
  }
  // `active` is false outside a storm. The flash in progress still fades out.
  frame(dt:number,active:boolean,calm=false){
    this.age+=dt
    if(active&&(this.wait-=dt)<=0){
      const distance=nearest+(farthest-nearest)*this.random()**.8
      this.strike({distance,bearing:this.random()*Math.PI*2,power:.55+.45*this.random()})
      // Mostly long pauses, now and then two strikes close together.
      this.wait=this.random()<.22?2.2+this.random()*2:7+this.random()*13
    }
    this.flash=this.age===Infinity?0:this.gain*flashShape(this.age,calm)
  }
  strike(strike:Strike){
    this.age=0
    this.struck=strike
    this.gain=strike.power*(1-.62*Math.min(1,strike.distance/farthest))
    storm.onStrike?.(strike)
  }
}
