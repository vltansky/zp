import {tr} from '../i18n.ts'
import type {Point} from '../types.ts'
import {Cargo} from './delivery.ts'

interface Call{
  name:string;woman:boolean;waiting:Point
  from:Point;pickup:string;to:Point;destination:string;request:string
}
export const start:Point=[-375,-830]
export const calls:Call[]=[
  {name:tr('Ірина'),woman:true,waiting:[-312.4,-776.8],from:[-311.13,-778.35],pickup:tr('Проспект Металургів'),
    to:[172.39,-388.13],destination:tr('Площа Маяковського'),request:tr('До фонтану на Маяковського, будь ласка!')},
  {name:tr('Роман'),woman:false,waiting:[531.2,-91.4],from:[532.4,-93.02],pickup:tr('Бульвар Шевченка'),
    to:[360.5,5.8],destination:tr('ДК «Дніпроспецсталь»'),request:tr('До палацу культури. Сьогодні репетиція!')},
  {name:tr('Ольга'),woman:true,waiting:[24.7,-165.4],from:[26.9,-168.1],pickup:tr('Правди, 6'),
    to:[903.69,204.27],destination:tr('Вулиця Миру'),request:tr('На Миру, будь ласка. У мене в коробці торт!')}
]
export const radius=9,dwell=1
const comfort=()=>new Cargo({fragile:.04,calm:7})

export class TaxiShift{
  index=0
  riding=false
  held=0
  fares=0
  tips=0
  passenger=comfort()
  private distances:number[]
  constructor(distances:number[]){this.distances=distances}
  get done(){return this.index===calls.length}
  get call(){return calls[this.index]}
  get target(){return this.riding?this.call.to:this.call.from}
  // Quote once using the street route. Taking a detour never raises the fare.
  get fare(){return 25+Math.round(this.distances[this.index]*.014)}
  get tip(){return Math.round(this.fare*.35*this.passenger.condition)}
  get total(){return this.fares+this.tips}
  stop(dt:number,distance:number,speed:number,driving:boolean){
    if(this.done)return
    this.held=driving&&distance<=radius&&speed<.6?this.held+dt:0
    if(this.held<dwell)return
    this.held=0
    if(!this.riding){
      this.passenger=comfort()
      this.riding=true
      return 'pickup'
    }
    this.fares+=this.fare
    this.tips+=this.tip
    this.index++
    this.riding=false
    return 'paid'
  }
}
