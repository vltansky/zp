// Touch movement without DOM access. Screen y grows downwards, the stick
// reports forward as positive y. Power is the rescaled travel past the
// deadzone, so a small tremor stays still and the rim gives full speed.
export type Stick={x:number;y:number;power:number}
export type Drive={f:number;s:number;fast:boolean}
export const deadzone=.16,sprint=.92
const rest:Stick={x:0,y:0,power:0}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))

export function stick(dx:number,dy:number,radius:number):Stick{
  const d=Math.hypot(dx,dy)
  if(!(radius>0)||!(d>radius*deadzone))return rest
  const power=Math.min(1,(d/radius-deadzone)/(1-deadzone))
  return {x:dx/d*power,y:-dy/d*power,power}
}
// The knob stops on the ring while the thumb travels further.
export function knob(dx:number,dy:number,radius:number):[number,number]{
  const d=Math.hypot(dx,dy),k=d>radius?radius/d:1
  return [dx*k,dy*k]
}
// Steering follows horizontal displacement even at full throttle.
const wheelZone=.1,wheelCurve=1.5
const past=(v:number,from:number,to=1)=>clamp((v-from)/(to-from),0,1)
// A higher sensitivity flattens the curve. The rim is full lock at any value.
function wheel(x:number,sensitivity=1){
  return Math.sign(x)*past(Math.abs(x),wheelZone)**(wheelCurve/sensitivity)
}
// A firm turn and brake together loosen the rear. Below cornering
// speed the same pedal stops the car and can engage reverse.
export const driftBrake=(buttons:ReadonlySet<string>,speed:number,steering:number)=>
  buttons.has('FootBrake')&&speed>9&&Math.abs(steering)>.42

// A thumb needs less lock at speed than handling allows. This equals raising
// its speed coefficient from .009 to .018 without touching keys or gamepads.
export const calm=(speed:number)=>(1+.009*speed**2)/(1+.018*speed**2)
// WASD and the arrows hold the same axes. A direction stays held until
// every key for it is released. The photo lens keeps the arrows for aiming.
const axes=[['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyD','ArrowRight'],['KeyA','ArrowLeft']]
export function keyDrive(keys:ReadonlySet<string>,arrows=true):Drive{
  const [f,b,r,l]=axes.map(([letter,arrow])=>Number(keys.has(letter)||arrows&&keys.has(arrow)))
  return {f:f-b,s:r-l,fast:keys.has('ShiftLeft')||keys.has('ShiftRight')}
}
// Keys and the stick add up, so a keyboard on a tablet still works. The
// outer ring runs on foot.
export function steer(keys:Drive,v:Stick,pedal=false):Drive{
  return {f:pedal?1:clamp(keys.f+v.y,-1,1),s:clamp(keys.s+v.x,-1,1),fast:keys.fast||v.power>=sprint}
}
// ?touch=1 and ?touch=0 override detection. A touch laptop with a mouse
// keeps the desktop layout.
export function touchMode(search:string,coarse:boolean,points:number,hover:boolean){
  const forced=new URLSearchParams(search).get('touch')
  if(forced==='1'||forced==='0')return forced==='1'
  return coarse||points>0&&!hover
}
// Pulling the thumb down brakes and then reverses. A sideways turn sags
// below the centre, so it takes a clear downward pull to enter. Once in
// reverse the thumb may swing wide to steer before the gas returns.
const pullBack={enter:.45,slope:1.2,leave:.25,swing:.5}
function pulling(dx:number,dy:number,radius:number,held:boolean){
  const {enter,slope,leave,swing}=pullBack
  return radius>0&&(held?dy>radius*leave&&dy>Math.abs(dx)*swing:dy>radius*enter&&dy>Math.abs(dx)*slope)
}
// One finger owns the stick until it lifts or the browser cancels it.
export class Thumb{
  id?:number
  origin:[number,number]=[0,0]
  offset:[number,number]=[0,0]
  value=rest
  private travel=0
  // The thumb is pulled down: brake, then reverse.
  back=false
  sensitivity:number
  splitPedals:boolean
  // Arrows stand in for the stick, see phoneHold.ts.
  arrows=false
  constructor(sensitivity=1,splitPedals=false){this.sensitivity=sensitivity;this.splitPedals=splitPedals}
  get wheel(){return wheel(this.travel,this.sensitivity)}
  walk(keys:Drive){return steer(keys,this.value)}
  // Keep a quiet centre at speed. The outer thumb travel still reaches
  // the same tyre limit as a keyboard, including when catching a slide.
  drive(keys:Drive,pedal:boolean,speed:number,sport=false,side=0,buttons?:ReadonlySet<string>){
    const x=this.wheel
    const catchSlide=x*side>0?past(Math.abs(side),.6,2):0
    const reach=sport?Math.max(past(Math.abs(x),.28),catchSlide):0
    const lock=calm(speed)
    const wheel=x*(lock+(1-lock)*reach)
    // Hold the centre to accelerate straight. Precision missions still
    // scale throttle with travel so a light nudge can park the car.
    const push=sport?Number(this.id!==undefined):this.value.power
    const gas=this.splitPedals?Number(!!buttons?.has('Throttle')):this.back?-push:push
    const result=steer(keys,{x:wheel,y:gas,power:0},pedal)
    // In split mode stop against the direction of travel. Only R can
    // start reversing. The default brake still doubles as reverse.
    if(buttons?.has('FootBrake'))result.f=this.splitPedals?(speed?-Math.sign(speed):0):-1
    else if(this.splitPedals&&buttons?.has('Reverse'))result.f=-1
    return result
  }
  down(id:number,x:number,y:number){
    if(this.id!==undefined)return false
    this.reset()
    this.id=id;this.origin=[x,y]
    return true
  }
  move(id:number,x:number,y:number,radius:number){
    if(id!==this.id)return false
    const dx=x-this.origin[0],dy=y-this.origin[1]
    this.travel=radius>0?dx/radius:0
    this.back=pulling(dx,dy,radius,this.back)
    this.offset=knob(dx,dy,radius);this.value=stick(dx,dy,radius)
    return true
  }
  up(id:number){
    if(id!==this.id)return false
    this.reset()
    return true
  }
  reset(){this.id=undefined;this.offset=[0,0];this.value=rest;this.travel=0;this.back=false}
}
