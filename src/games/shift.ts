import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import type {Goals,Result} from './types.ts'
import {Cargo,clock} from './delivery.ts'

// One run of the No. 93 minibus along Соборний. The route is real: city
// decision 292 of 23 July 2013, see docs/traffic.md. The stops are the mapped
// platforms, the passengers and what they say are invented.
export interface Halt{
  name:string
  // The mapped platform and the direction of travel past it.
  at:Point
  way:Point
  on:number
  off:number
  say:string
}
export interface Shift{
  ref:string
  start:Point
  way:Point
  // Aboard when the shift begins.
  riders:number
  halts:Halt[]
  hour:number
  weather:string
  limit:number
  gold:number
  fragile:number
  calm:number
  keep:number
}
// Where the lane passes a platform, 3.4 m to the right of the middle.
export const kerb=([x,z]:Point,[u,v]:Point):Point=>[x-v*3.4,z+u*3.4]
const halt=(name:string,at:Point,way:Point,on:number,off:number,say:string):Halt=>({name,at:kerb(at,way),way,on,off,say})
export const shifts:readonly Shift[]=[
  {ref:'93',start:kerb([-1003,-1344.61],[.752,.659]),way:[.752,.659],riders:6,hour:8.5,weather:'Clear',limit:420,gold:270,fragile:.05,calm:6,keep:.75,halts:[
    halt(tr('Проспект Металургів'),[-307.87,-782.45],[.779,.627],4,1,tr('«Передайте за двох! І здачу назад передайте»')),
    halt(tr('Площа ім. О.В. Поляка'),[174.5,-390.8],[.784,.62],3,3,tr('«На зупинці, будь ласка!» «Так ми вже на зупинці»')),
    halt(tr('Бульвар Шевченка'),[534.5,-95.7],[.787,.617],5,4,tr('«До базару їде?» «Ні, це дев’яносто третя»')),
    halt(tr('Вулиця Миру'),[905.8,201.6],[.784,.621],2,5,tr('«Двері тихіше зачиняйте, не холодильник»')),
    halt(tr('Вулиця Сталеварів'),[1131.2,383.4],[.775,.632],0,7,tr('«Дякуємо, рівно везли!» Далі за кермо сідає напарник'))]}
]
// Metres to the mark, m/s that count as standing, seconds for the doors and
// for every passenger.
export const reach=9,still=.4
export const doors=.9,step=.38
export const goals=(r:Shift):Goals=>[tr('Провести маршрут до кінця'),tr('Упоратися за ')+clock(r.gold),tr('Спокій у салоні не нижче ')+Math.round(r.keep*100)+' %']

export class Drive{
  round:Shift
  leg=0
  elapsed=0
  held=0
  riders:number
  served=0
  readonly cargo:Cargo
  constructor(round:Shift){this.round=round;this.riders=round.riders;this.cargo=new Cargo(round)}
  get halt():Halt|undefined{return this.round.halts[this.leg]}
  get left(){return this.round.limit-this.elapsed}
  // Seconds the doors stay open at the next stop.
  get stay(){return this.halt?doors*2+(this.halt.on+this.halt.off)*step:0}
  // 0..1 for the leaves of the door.
  get door(){return Math.min(1,this.held/doors,Math.max(0,this.stay-this.held)/doors)}
  frame(dt:number,x:number,z:number,speed:number):'served'|'done'|'late'|'walkout'|undefined{
    const h=this.halt
    if(!h)return
    this.elapsed+=dt
    if(this.cargo.condition<=0)return 'walkout'
    if(this.left<=0)return 'late'
    if(distance([x,z],h.at)>reach||Math.abs(speed)>still){this.held=0;return}
    this.held+=dt
    if(this.held<this.stay)return
    this.held=0;this.leg++
    this.riders+=h.on-h.off;this.served+=h.on
    return this.halt?'served':'done'
  }
  result():Result{
    const {round,cargo}=this,all=!this.halt
    return {met:[all,all&&this.elapsed<=round.gold,all&&cargo.condition>=round.keep],
      rows:[[tr('Час'),clock(this.elapsed)],[tr('Пасажирів'),String(round.riders+this.served)],[tr('Спокій у салоні'),Math.round(cargo.condition*100)+' %'],[tr('Удари'),String(cargo.crashes)]]}
  }
}
