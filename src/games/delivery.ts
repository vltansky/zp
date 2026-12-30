import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import type {Goals,Result} from './types.ts'

interface Stop{name:string;p:Point;yaw?:number;say:string}
export interface Round{
  cargo:string
  start:Point
  stops:Stop[]
  hour:number
  weather:string
  // Seconds of driving. `limit` fails the round, `gold` earns its star.
  limit:number
  gold:number
  // Share of the cargo lost per m/s of a crash.
  fragile:number
  // Sideways and braking acceleration the cargo tolerates, m/s². Fruit in a
  // bucket does not care, a three-tier cake does.
  calm?:number
  keep:number
}

// Kerb points on real streets beside real addresses. qa/gamesDriving.spec.ts
// checks each against the map, the road network and the car's own hull.
const kiosk:Point=[620,1020.5]
export const rounds:readonly Round[]=[
  {cargo:tr('Абрикоси'),start:kiosk,hour:16,weather:'Clear',limit:410,gold:255,fragile:.045,keep:.8,stops:[
    {name:tr('ДК «Дніпроспецсталь»'),p:[360.5,5.8],say:tr('Вахтерка: «Ой, які стиглі! Галі привіт»')},
    {name:tr('Правди, 6'),p:[26.9,-168.1],say:tr('Сестра: «Буде варення. Сьогодні ж і закрию»')},
    {name:tr('Стадіон «Металург»'),p:[-109.3,-197],say:tr('Кум: «Дякую! Відро потім завезу»')}]},
  {cargo:tr('Торт'),start:[2208,1242.2],hour:18,weather:'Rain',limit:560,gold:350,fragile:.07,calm:7,keep:.8,stops:[
    {name:tr('Каскад «Райдуга»'),p:[454.9,1572.2],say:tr('Фотограф: «Сідаю ззаду, торт притримаю»')},
    {name:tr('Електротехнічний коледж'),p:[947.9,215.6],say:tr('Наречена: «Цілий! Дякую, ви нас врятували»')}]}
]
export const goals=(r:Round):Goals=>[tr('Доставити все вчасно'),tr('Упоратися за ')+clock(r.gold),tr('Уберегти щонайменше ')+Math.round(r.keep*100)+tr(' % вантажу')]
export const clock=(s:number)=>{const n=Math.max(0,Math.ceil(s-1e-6));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}

// The physics caps braking at about 17 m/s² with the drag of a fast car. A
// frame that loses more speed than that hit something. The full loss counts
// then, so the damage does not depend on the frame rate.
const braking=17,slack=.8
export class Cargo{
  condition=1
  crashes=0
  private round:Pick<Round,'fragile'|'calm'>
  private ax=0;private az=0
  constructor(round:Pick<Round,'fragile'|'calm'>){this.round=round}
  // Velocity before and after one frame. Returns the crash speed, if any.
  ride(vx:number,vz:number,ux:number,uz:number,dt:number){
    if(dt<=0)return 0
    const loss=Math.hypot(vx,vz)-Math.hypot(ux,uz)
    if(loss>braking*dt+slack){
      this.crashes++
      this.hurt((loss-slack)*this.round.fragile)
      this.ax=this.az=0
      return loss
    }
    const calm=this.round.calm
    if(calm){
      // A quarter-second filter: a cake slides on a held bend, not on a bump.
      const k=1-Math.exp(-dt*4)
      this.ax+=((ux-vx)/dt-this.ax)*k;this.az+=((uz-vz)/dt-this.az)*k
      const over=Math.hypot(this.ax,this.az)-calm
      if(over>0)this.hurt(over*.012*dt)
    }
    return 0
  }
  private hurt(n:number){this.condition=Math.max(0,this.condition-n)}
}

// Stop beside the address and stay put for a moment.
export const near=11,wait=.7
export class Trip{
  round:Round
  leg=0
  elapsed=0
  held=0
  cargo:Cargo
  constructor(round:Round){this.round=round;this.cargo=new Cargo(round)}
  get stop(){return this.round.stops[this.leg]}
  get left(){return this.round.limit-this.elapsed}
  frame(dt:number,x:number,z:number,speed:number):'delivered'|'done'|'late'|'spoiled'|undefined{
    if(!this.stop)return
    this.elapsed+=dt
    if(this.cargo.condition<=0)return 'spoiled'
    if(this.left<=0)return 'late'
    if(distance([x,z],this.stop.p)>near||Math.abs(speed)>.8){this.held=0;return}
    this.held+=dt
    if(this.held<wait)return
    this.held=0;this.leg++
    return this.stop?'delivered':'done'
  }
  result():Result{
    const {round,cargo}=this,all=!this.stop
    return {met:[all,all&&this.elapsed<=round.gold,all&&cargo.condition>=round.keep],
      rows:[[tr('Час'),clock(this.elapsed)],[round.cargo,Math.round(cargo.condition*100)+' %'],[tr('Удари'),String(cargo.crashes)]]}
  }
}
