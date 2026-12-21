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
// WASD and the arrows hold the same axes. A direction stays held until
// every key for it is released. The photo lens keeps the arrows for aiming.
const axes=[['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyD','ArrowRight'],['KeyA','ArrowLeft']]
export function keyDrive(keys:ReadonlySet<string>,arrows=true):Drive{
  const [f,b,r,l]=axes.map(([letter,arrow])=>Number(keys.has(letter)||arrows&&keys.has(arrow)))
  return {f:f-b,s:r-l,fast:keys.has('ShiftLeft')||keys.has('ShiftRight')}
}
// Keys and the stick add up, so a keyboard on a tablet still works. The
// outer ring runs on foot. A car uses the same axes as throttle and wheel.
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
// One finger owns the stick until it lifts or the browser cancels it.
export class Thumb{
  id?:number
  origin:[number,number]=[0,0]
  offset:[number,number]=[0,0]
  value=rest
  // With a separate accelerator, only horizontal travel should turn the wheel.
  wheel=0
  // Track the accelerator independently so lifting the steering finger
  // never cancels boost. The same state crosses the opening drive handoff.
  gas?:{id:number;y:number;boost:boolean}
  gasDown(id:number,y:number){
    this.gas??={id,y,boost:false}
  }
  gasMove(id:number,y:number){
    const gas=this.gas
    if(gas?.id===id)gas.boost=gas.y-y>=(gas.boost?26:46)
  }
  gasUp(id:number){
    if(this.gas?.id===id)this.gas=undefined
  }
  drive(keys:Drive,pedal:boolean){
    return steer(keys,pedal?{...this.value,x:this.wheel}:this.value,pedal)
  }
  down(id:number,x:number,y:number){
    if(this.id!==undefined)return false
    this.id=id;this.origin=[x,y];this.offset=[0,0];this.value=rest
    return true
  }
  move(id:number,x:number,y:number,radius:number){
    if(id!==this.id)return false
    const dx=x-this.origin[0],dy=y-this.origin[1]
    this.wheel=stick(dx,0,radius).x
    this.offset=knob(dx,dy,radius);this.value=stick(dx,dy,radius)
    return true
  }
  up(id:number){
    if(id!==this.id)return false
    this.reset()
    return true
  }
  reset(){this.id=undefined;this.offset=[0,0];this.value=rest;this.wheel=0}
}
