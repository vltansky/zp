import {clear,firstBunker,throughCan} from './field.ts'
import {aimAt,body,clamp,gun,muzzleHeight,turnTo,type State} from './rules.ts'

// From the view over the shoulder to the barrel, and the help that a thumb gets.
// It only turns the aim: the same balls with the same spread leave every barrel.

export type View={yaw:number,pitch:number}
export type Spot={u:number,v:number,vu:number,vv:number,team:0|1,state:State}
/** Behind, beside and over the head, in metres. */
const shoulder={back:2.7,side:.62,up:1.72}
const rad=Math.PI/180

/** Where the eye stands. It comes closer when a bunker is behind the player. */
export function eyeOf(m:{u:number,v:number},view:View){
  const c=Math.cos(view.yaw),s=Math.sin(view.yaw),flat=Math.cos(view.pitch)
  const from={u:m.u-s*shoulder.side*.6,v:m.v+c*shoulder.side*.6,h:shoulder.up}
  const to={u:m.u-s*shoulder.side-c*flat*shoulder.back,v:m.v+c*shoulder.side-s*flat*shoulder.back,h:Math.max(.5,shoulder.up+.12-Math.sin(view.pitch)*shoulder.back)}
  const move={du:to.u-from.u,dv:to.v-from.v,dh:to.h-from.h},wall=firstBunker({...from,...move},.18),k=wall?Math.max(.12,wall.at-.04):1
  return {u:from.u+move.du*k,v:from.v+move.dv*k,h:from.h+move.dh*k}
}
/** The barrel's aim for what is in the middle of the picture. The ball's drop is counted in, up to `reach`. */
export function barrel(m:{u:number,v:number},view:View,others:readonly {u:number,v:number}[],reach=20):View{
  const eye=eyeOf(m,view),flat=Math.cos(view.pitch),far=34
  const du=Math.cos(view.yaw)*flat*far,dv=Math.sin(view.yaw)*flat*far,dh=Math.sin(view.pitch)*far
  // Nothing between the eye and the player is aimed at.
  const near=Math.max(1,(m.u-eye.u)*Math.cos(view.yaw)+(m.v-eye.v)*Math.sin(view.yaw)+.8)/far
  const p={u:eye.u+du*near,v:eye.v+dv*near,h:eye.h+dh*near,du:du*(1-near),dv:dv*(1-near),dh:dh*(1-near)}
  let at=1
  if(p.dh<0)at=Math.min(at,Math.max(0,p.h/-p.dh))
  const wall=firstBunker(p,0)
  if(wall)at=Math.min(at,wall.at)
  for(const o of others){
    const span=throughCan(p,o.u,o.v,body.r)
    if(span&&span[0]>0&&span[0]<at&&p.h+p.dh*span[0]<body.h&&p.h+p.dh*span[0]>0)at=span[0]
  }
  const u=p.u+p.du*at,v=p.v+p.dv*at,h=p.h+p.dh*at,d=Math.hypot(u-m.u,v-m.v)
  if(d<1.3)return {...view}
  if(d<=reach){const [yaw,pitch]=aimAt(m,u,v,h,view.yaw);return {yaw,pitch}}
  // Far away the barrel follows the line of sight and lifts as for the longest help.
  const k=reach/d,[yaw,pitch]=aimAt(m,m.u+(u-m.u)*k,m.v+(v-m.v)*k,muzzleHeight+(h-muzzleHeight)*k,view.yaw)
  return {yaw,pitch}
}

/** Within this the help sees a target, and turns by at most `turn`. */
const help={see:6*rad,turn:4*rad,lead:.6,far:20}
export type Help={yaw:number,pitch:number,
  /** The place of who is being aimed at, and whether the ball is likely to reach. */
  target:number,ready:boolean}
/** Turns an aim towards an open target near it. `part` is 1 for a thumb on glass, half for a gamepad, 0 for a mouse. */
export function assist(m:{u:number,v:number},team:0|1,aim:View,men:readonly Spot[],part:number):Help{
  let target=-1,least=help.see,best:[number,number]=[0,0]
  men.forEach((o,i)=>{
    const d=Math.hypot(o.u-m.u,o.v-m.v)
    if(o.team===team||o.state!=='in'||d>help.far||d<.6)return
    const t=d/gun.speed*help.lead,[yaw,pitch]=aimAt(m,o.u+o.vu*t,o.v+o.vv*t,1.3,aim.yaw)
    // A near one is wide: the edge of the body counts, not its middle.
    const off=Math.max(0,Math.hypot(turnTo(aim.yaw,yaw),(pitch-aim.pitch)*.7)-Math.atan2(body.r,d))
    if(off>=least||!clear({u:m.u,v:m.v,h:muzzleHeight},{u:o.u,v:o.v,h:1.45}))return
    least=off;target=i;best=[yaw,pitch]
  })
  if(target<0||!part)return {...aim,target,ready:false}
  const o=men[target],wide=Math.atan2(body.r*.9,Math.hypot(o.u-m.u,o.v-m.v)),most=help.turn*part
  const dy=turnTo(aim.yaw,best[0]),dp=best[1]-aim.pitch,turned={yaw:aim.yaw+clamp(dy,-most,most),pitch:aim.pitch+clamp(dp,-most,most)}
  return {...turned,target,ready:Math.abs(turnTo(turned.yaw,best[0]))<wide&&Math.abs(turned.pitch-best[1])<wide*1.8}
}
