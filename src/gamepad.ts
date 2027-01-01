import type {Drive} from './joystick.ts'
// HTML5 Gamepad input without DOM access. Controls polls once per frame and
// receives analog movement, look rates and one-shot actions.
//
// Standard mapping (Xbox · PlayStation · Switch Pro):
//   left stick, D-pad   walk, strafe / steer; D-pad ↑↓ and stick ↑↓ drive
//                       when the triggers rest (2-axis joysticks)
//   right stick         look around, orbit the car
//   RT / R2 (7)         throttle        LT / L2 (6)   brake, reverse
//                       climb and descend in the helicopter
//   RB / R1 (5), B (1)  handbrake       LB / L1 (4)   rear view
//   A / Cross (0)       jump on foot (again in the air), nitro in the car (Shift)
//   B / Circle (1)      action beside the player (E)
//   LB / L1 (4)         light a cigarette, take a drag on foot (O)
//   Y / Triangle (3)    car, exit (F)   X / Square (2)  transport (V)
//   L3 (10)             run on foot, horn in the car (G)
//   R3 (11)             change request on foot and in the car (I)
//   Back / Share (8)    map (M)         Start / Options (9)  pause menu
// In menus the D-pad or left stick moves the focus, A confirms, B goes back.
// In the change request A or R3 sends and B cancels.
type PadButton={readonly pressed:boolean;readonly value:number}
export type PadState={readonly axes:readonly number[];readonly buttons:readonly PadButton[];readonly mapping:string;readonly connected:boolean
  readonly vibrationActuator?:{playEffect?:(type:'dual-rumble',effect:{duration:number;strongMagnitude:number;weakMagnitude:number})=>Promise<unknown>}|null}
type Navigator={getGamepads?:()=>ArrayLike<PadState|null>}
type PadAction='mode'|'chooser'|'ride'|'horn'|'map'|'pause'|'request'|'smoke'
type PadNav='up'|'down'|'left'|'right'|'confirm'|'back'|'pause'|'map'|'chooser'|'request'
// play moves the player, menu only navigates, off ignores the pad.
export type PadMode='play'|'menu'|'off'
export type PadFrame={drive:Drive;lift:number;brake:boolean;rear:boolean;look:[number,number];actions:PadAction[];nav:PadNav[]}
export const stickDeadzone=.15,triggerDeadzone=.05
const steerCurve=1.7,lookCurve=1.5,yawRate=2.6,pitchRate=1.6
// A standard pad steers on diagonals. Its stick throttles only past a wide
// axial zone so a slight lean while turning never creeps the car forward.
const throttleZone=.4
const firstRepeat=.38,nextRepeat=.16
const A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,BACK=8,START=9,L3=10,R3=11,UP=12,DOWN=13,LEFT=14,RIGHT=15
const still:Drive={f:0,s:0,fast:false}
const idle:PadFrame={drive:still,lift:0,brake:false,rear:false,look:[0,0],actions:[],nav:[]}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))

// Restricted iframes and old browsers lack the API or throw on access.
export function connectedPad(nav:Navigator|undefined):PadState|undefined{
  let list:ArrayLike<PadState|null>|undefined
  try{list=nav?.getGamepads?.()}catch{return}// A blocked API means no pad, not a broken frame.
  if(!list)return
  let first:PadState|undefined
  for(let i=0;i<list.length;i++){
    const pad=list[i]
    if(!pad||pad.connected===false)continue
    if(pad.mapping==='standard')return pad
    first??=pad
  }
  return first
}
// Firefox and older pads have no actuator, and a pad may refuse the effect.
export function rumble(pad:PadState|undefined,{duration,strong,weak}:{duration:number;strong:number;weak:number}){
  try{void pad?.vibrationActuator?.playEffect?.('dual-rumble',{duration,strongMagnitude:strong,weakMagnitude:weak})?.catch(()=>{})}catch{/* No rumble, the crash still shows and sounds. */}
}
// Rescale travel past a round deadzone so motion starts at zero.
export function radial(x:number,y:number,zone=stickDeadzone):[number,number]{
  const d=Math.hypot(x,y)
  if(!(d>zone))return [0,0]
  const power=Math.min(1,(d-zone)/(1-zone))
  return [x/d*power,y/d*power]
}
export function trigger(v:number,zone=triggerDeadzone){
  return v>zone?Math.min(1,(v-zone)/(1-zone)):0
}
// Small deflections stay fine, the rim still reaches full lock.
export function response(v:number,power:number){
  return v?Math.sign(v)*Math.abs(v)**power:0
}
type Direction='up'|'down'|'left'|'right'
export class GamepadInput{
  private prev:boolean[]=[]
  // Buttons pressed in a menu or while hidden stay inert until released, so
  // B that closed a dialog is not a handbrake and A that pressed Play no jump.
  private latched=new Set<number>()
  private run=false
  private centred=false
  private held?:Direction
  private wait=0
  reset(){
    this.centred=false
    this.prev=[];this.latched.clear();this.run=false;this.held=undefined;this.wait=0
  }
  poll(pad:PadState|undefined,dt:number,mode:PadMode,drive:boolean):PadFrame{
    if(!pad){this.reset();return idle}
    const n=pad.buttons.length,now:boolean[]=[]
    for(let i=0;i<n;i++){
      const b=pad.buttons[i]
      now.push(!!b&&(b.pressed||b.value>.5))
      if(!now[i])this.latched.delete(i)
    }
    const edge=(i:number)=>now[i]&&!this.prev[i]&&!this.latched.has(i)
    const hold=(i:number)=>!!now[i]&&!this.latched.has(i)
    const analog=(i:number)=>this.latched.has(i)?0:trigger(pad.buttons[i]?.value??0)
    const axis=(i:number)=>{const v=pad.axes[i];return Number.isFinite(v)?v:0}
    const [lx,ly]=radial(axis(0),axis(1)),[rx,ry]=radial(axis(2),axis(3))
    // On unmapped pads axes 2/3 can be triggers resting at -1. Only
    // accept them as a stick once both axes have been seen at rest.
    if(pad.mapping==='standard')this.centred=false
    else if(pad.axes.length>=4&&!rx&&!ry)this.centred=true
    const canLook=pad.mapping==='standard'||this.centred
    let out=idle
    if(mode==='menu'){
      const nav:PadNav[]=[]
      const dir:Direction|undefined=now[UP]?'up':now[DOWN]?'down':now[LEFT]?'left':now[RIGHT]?'right':
        Math.max(Math.abs(lx),Math.abs(ly))<.5?undefined:Math.abs(lx)>Math.abs(ly)?lx>0?'right':'left':ly>0?'down':'up'
      if(dir!==this.held){
        this.held=dir;this.wait=firstRepeat
        if(dir)nav.push(dir)
      }else if(dir){
        this.wait-=dt
        if(this.wait<=0){nav.push(dir);this.wait+=nextRepeat}
      }
      if(edge(A))nav.push('confirm')
      if(edge(B))nav.push('back')
      if(edge(START))nav.push('pause')
      if(edge(BACK))nav.push('map')
      if(edge(X))nav.push('chooser')
      if(edge(R3))nav.push('request')
      if(nav.length)out={...idle,nav}
    }else if(mode==='play'){
      this.held=undefined
      const dx=Number(hold(RIGHT))-Number(hold(LEFT)),dy=Number(hold(UP))-Number(hold(DOWN))
      const actions:PadAction[]=[]
      if(edge(Y))actions.push('mode')
      if(edge(X))actions.push('chooser')
      if(edge(START))actions.push('pause')
      if(edge(BACK))actions.push('map')
      if(edge(R3))actions.push('request')
      let f:number,s:number,fast=false,brake:boolean,rear=false,lift=0
      if(drive){
        if(edge(L3))actions.push('horn')
        const gas=analog(RT),stop=analog(LT)
        const lean=pad.mapping==='standard'?trigger(Math.abs(axis(1)),throttleZone)*(axis(1)<0?1:-1):-ly
        f=gas||stop?gas-stop:clamp(dy+lean,-1,1)
        s=clamp(response(lx,steerCurve)+dx,-1,1)
        brake=hold(RB)||hold(B)
        rear=hold(LB)
        // In the car fast is the nitro request, so A pairs with RT.
        fast=hold(A)
        this.run=false
      }else{
        if(edge(B))actions.push('ride')
        if(edge(LB))actions.push('smoke')
        f=clamp(dy-ly,-1,1);s=clamp(dx+lx,-1,1)
        // L3 starts a run that lasts until the stick returns to rest.
        if(edge(L3))this.run=true
        if(!f&&!s)this.run=false
        fast=this.run
        brake=hold(A)
        // The triggers climb and descend in the helicopter.
        lift=analog(RT)-analog(LT)
      }
      const look:[number,number]=canLook&&(rx||ry)?[response(rx,lookCurve)*yawRate*dt,-response(ry,lookCurve)*pitchRate*dt]:[0,0]
      if(f||s||fast||brake||rear||lift||look[0]||look[1]||actions.length)
        out={drive:f||s||fast?{f,s,fast}:still,lift,brake,rear,look,actions,nav:[]}
    }
    if(mode!=='play'){
      this.run=false
      if(mode==='off')this.held=undefined
      for(let i=0;i<n;i++)if(now[i])this.latched.add(i)
    }
    this.prev=now
    return out
  }
}
// Gamepad axes add to the keys and the touch stick. A pad at rest returns
// the original object, so play without a pad stays exactly as before.
export function withPad(keys:Drive,pad:Drive):Drive{
  if(pad===still||!pad.f&&!pad.s&&!pad.fast)return keys
  return {f:clamp(keys.f+pad.f,-1,1),s:clamp(keys.s+pad.s,-1,1),fast:keys.fast||pad.fast}
}
// What owns the pad this frame. A hidden, unfocused or loading page ignores
// it. Any open dialog, the chat being written, the chooser, photo mode and
// pause only navigate, so no stick or button reaches the player behind them.
export type PadScene={hidden:boolean;focused:boolean;loading:boolean;layer:boolean;paused:boolean}
export function padMode(s:PadScene):PadMode{
  return s.hidden||!s.focused||s.loading?'off':s.layer||s.paused?'menu':'play'
}
// Dialogs opened from the menu or settings, such as the change request, sit
// above them, so an open dialog outside the known stack gets the pad first.
export function topLayer<T>(open:readonly T[],stack:readonly T[]):T|undefined{
  return open.find(d=>!stack.includes(d))??stack.find(d=>open.includes(d))
}
// Menu focus moves through the visible controls of the top layer and wraps.
export function focusStep(count:number,index:number,step:number){
  if(count<=0)return -1
  if(index<0)return step>0?0:count-1
  return ((index+step)%count+count)%count
}
