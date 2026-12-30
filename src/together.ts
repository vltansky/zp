import {tr} from './i18n.ts'
import type {Point} from './types.ts'

// The pin travels between players, so its text is the same in every language.
// The chat relay is room-wide. Only companions at the same table or in
// the same vehicle offer the pin, and accepting it is always a local choice.
export function pinMessage(p:Point){
  return '📍 Маршрут '+Math.round(p[0])+' '+Math.round(p[1])
}
export function readPin(text:string,bounds:readonly number[]):Point|undefined{
  const match=/^📍 Маршрут (-?\d{1,6}) (-?\d{1,6})$/u.exec(text)
  if(!match)return
  const x=Number(match[1]),z=Number(match[2])
  const [l,t,r,b]=bounds
  if(x>=l&&x<=r&&z>=t&&z<=b)return [x,z]
}

// Refresh a moving destination without rebuilding road guidance every frame.
// Replacing the goal (even with an identical static pin) ends the follow.
export function convoy(){
  let peer='',pin:Point|undefined,next=0,height=0
  return {
    altitude(y:number){
      const delta=Math.round(height-y)
      return Math.abs(delta)<3?' · ≈':(delta>0?' · ↑':' · ↓')+Math.abs(delta)+tr(' м')
    },
    start(id:string,point:Point){
      peer=id;pin=point;next=0
    },
    update(map:{goal:Point|undefined},now:number,find:(id:string)=>{x:number;y:number;z:number}|undefined){
      if(!pin||pin!==map.goal){pin=undefined;return false}
      if(now<next)return true
      next=now+1000
      const player=find(peer)
      if(!player){pin=map.goal=undefined;return false}
      height=player.y
      if(Math.hypot(player.x-pin[0],player.z-pin[1])>=6){
        pin=[player.x,player.z]
        map.goal=pin
      }
      return true
    }
  }
}

// A raised glass can meet one reply, in either order. The chair object
// prevents a toast carrying over to the next table.
export function toastPair(){
  let chair:object|undefined,local=-Infinity,remote=-Infinity,guest=''
  return (seat:object,name:string,now:number)=>{
    if(chair!==seat){chair=seat;local=remote=-Infinity}
    if(name){remote=now;guest=name}
    else local=now
    if(!Number.isFinite(local)||!Number.isFinite(remote)||Math.abs(local-remote)>3000)return
    local=remote=-Infinity
    return guest
  }
}
