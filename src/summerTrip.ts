import {aprilKiosk} from './aprilPlan.ts'
import {givers} from './games/givers.ts'
import type {Point} from './types.ts'

export const stops={
  start:{name:'Оленка · площа Поляка',p:givers.find(g=>g.host)!.p,r:24},
  shop:{name:'Кіоск «Продукти»',p:aprilKiosk.center,r:12},
  sand:{name:'Центральний пляж',p:[-190,1757] as Point,r:14}
}
export type Stop=typeof stops[keyof typeof stops]
export type Side=0|1
export type Spot={x:number;y:number;z:number;yaw:number}
export const distance=(p:Spot,q:Point)=>Math.hypot(p.x-q[0],p.z-q[1])
export const nearby=(p:Spot,q:Spot)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
export function bearing(p:Spot,stop:Stop){
  const [x,z]=stop.p,d=distance(p,stop.p)
  const turn=Math.atan2(x-p.x,p.z-z)-p.yaw
  const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(turn*4/Math.PI)%8+8)%8]
  return d<=stop.r?'На місці':arrow+' '+(d>=1000?(d/1000).toFixed(1)+' км':Math.ceil(d)+' м')
}

export const tasks=[
  ['Взяти ящик','Здати ящик · +40 ₴','Купити вугілля · 15 ₴','Поставити мангал','Розпалити вугілля','Перевернути шампури','Скуштувати'],
  ['Взяти ящик','Здати ящик · +40 ₴','Купити продукти · 25 ₴','Розстелити плед','Нанизати овочі','Зняти з вогню','Скуштувати']
] as const
const cargo=['Вільні руки','Ящик для кіоску','Вільні руки','Вугілля та мангал','Мангал на пляжі','Вугілля тліє','Шампури перевернуті','Вечеря разом']
const basket=['Вільні руки','Ящик для кіоску','Вільні руки','Кошик продуктів','Плед на піску','Шампури на решітці','Вечеря готова','Вечеря разом']
export const supplies=(side:Side,stage:number)=>(side?basket:cargo)[stage]
export const destination=(stage:number)=>stage===0?stops.start:stage<3?stops.shop:stops.sand

// Each friend owns one sequence. Independent steps commute even if both taps
// cross on BroadcastChannel. Explicit step numbers make retries idempotent.
export function trip(){
  return {steps:[0,0],passes:0,swim:[false,false],ride:false,trunk:0,packed:false,cookedAt:0}
}
export type Trip=ReturnType<typeof trip>
export function purse(t:Trip){
  return t.steps.reduce((sum,n,i)=>sum+(n>=2?40:0)-(n>=3?(i?25:15):0),0)-(t.packed?40:0)
}
export const dinner=(t:Trip)=>t.steps.every(n=>n===7)
export function waitFor(t:Trip,side:Side,now:number){
  const n=t.steps[side],other=t.steps[1-side]
  if(t.trunk)return 'Спершу розвантажте багажник'
  if(n===2&&other<2)return 'Чекаємо на другий ящик'
  if(n===4&&other<4)return 'Зберіть місце для пікніка вдвох'
  if(n===4&&side&&other<5)return 'Чекаємо на жар'
  if(n===5&&other<(side?6:5))return side?'Друг перевертає шампури':'Друг готує овочі'
  if(n===5&&now<t.cookedAt)return 'На жару · '+Math.ceil((t.cookedAt-now)/1000)+' с'
  if(n===6&&other<6)return 'Чекаємо на вечерю'
  if(n===7)return other===7?'Смачного!':'Почекайте на друга'
  return ''
}
export function apply(t:Trip,side:Side,event:string,now:number){
  const n=t.steps[side]
  // Timers and proximity are local controls. Clocks and positions of the two
  // clients can differ, so never reject a remote step on those grounds.
  if(event==='step'+n&&n<7&&!waitFor(t,side,Infinity)){
    t.steps[side]++
    if(n===4&&side===1||n===5&&side===0)t.cookedAt=now+5000
  }else if(event==='pass'+t.passes&&t.passes%2===side)t.passes++
  else if(event==='swim'&&!t.swim[side])t.swim[side]=true
  else if(event==='ride'&&!t.ride)t.ride=true
  else if((event==='load1'||event==='load3')&&!t.trunk&&t.steps.every(step=>'load'+step===event)){
    t.trunk=n
    t.ride=true
  }else if(event==='unload'+t.trunk&&t.trunk)t.trunk=0
  else if(event==='tickets'&&dinner(t)&&!t.packed)t.packed=true
  else return false
  return true
}
