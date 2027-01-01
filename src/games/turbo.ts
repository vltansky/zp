import {tr} from '../i18n.ts'
import type {Point} from '../types.ts'
import {calls} from './taxi.ts'

// A short drive separates each arrival from the next waiting passenger.
// After the opening run the loop rejoins the square from the stadium.
interface Ride{
  name:string;woman:boolean;from:Point;waiting:Point;to:Point;destination:string;request:string
}
export const rides:Ride[]=[
  {...calls[0],to:[123.2,-433.2]},
  {name:tr('Данило'),woman:false,from:calls[0].to,waiting:[171.2,-386.6],to:[482.8,-137.7],destination:tr('Бульвар Шевченка'),request:tr('До бульвару! Я вже запізнююсь!')},
  {...calls[1],to:[853.8,160],destination:tr('Вулиця Миру'),request:tr('На Миру! Встигнемо до початку матчу?')},
  {name:tr('Марта'),woman:true,from:calls[2].to,waiting:[902.4,205.8],to:[1079.6,341.3],destination:tr('Сталеварів'),request:tr('До Сталеварів, тут зовсім близько!')},
  {name:tr('Павло'),woman:false,from:[1129.05,386.03],waiting:[1127.8,387.6],to:[999.7,259.9],destination:tr('Електротехнічний коледж'),request:tr('До коледжу! Знаєте коротку дорогу?')},
  {name:tr('Ніна'),woman:true,from:[947.9,215.6],waiting:[950.1,212.9],to:[402.7,-48.5],destination:tr('ДК «Дніпроспецсталь»'),request:tr('До палацу культури! Я сьогодні на сцені!')},
  {name:tr('Єгор'),woman:false,from:calls[1].to,waiting:[356.6,2.7],to:[-150.1,-141.7],destination:tr('Стадіон «Металург»'),request:tr('На стадіон! Там уже другий тайм!')},
  {name:tr('Катя'),woman:true,from:[-109.3,-197],waiting:[-111.7,-198.8],to:[123.2,-433.2],destination:tr('Площа ім. О.В. Поляка'),request:tr('На площу! Покажіть, як ви їздите!')}
]
const ranks=[tr('Стажер'),tr('Водій'),tr('Профі'),tr('Ас'),tr('Легенда міста')]
export const radius=11,dwell=.22
export class Turbo{
  left=90
  trips=0
  riding=false
  held=0
  fares=0
  bonuses=0
  combo=0
  window=0
  longest=0
  extra=0
  get total(){return this.fares+this.bonuses}
  get rank(){return ranks[[70,180,340,550].filter(n=>this.total>=n).length]}
  private get index(){return this.trips?1+(this.trips-1)%(rides.length-1):0}
  get ride(){return rides[this.index]}
  get target(){return this.riding?this.ride.to:this.ride.from}
  private metres:number[]
  constructor(metres:number[]){this.metres=metres}
  get distance(){return this.metres[this.index]}
  get fare(){return 30+Math.round(this.distance*.08)}
  breakChain(){this.combo=this.window=0}
  trick(base:number){
    if(!this.riding||this.left<=0)return 0
    this.combo=Math.min(5,this.combo+1)
    this.window=5
    this.longest=Math.max(this.longest,this.combo)
    const reward=base*this.combo
    this.bonuses+=reward
    return reward
  }
  tick(dt:number){
    this.left=Math.max(0,this.left-dt)
    this.window=Math.max(0,this.window-dt)
    if(!this.window)this.breakChain()
  }
  stop(dt:number,metres:number,speed:number,drive:boolean){
    if(!this.left)return
    this.held=drive&&metres<=radius&&speed<=3?this.held+dt:0
    if(this.held<dwell)return
    this.held=0
    if(!this.riding){this.riding=true;return 'pickup'}
    this.extra=Math.min(42,Math.round(10+this.distance/25))
    this.left+=this.extra
    this.fares+=this.fare
    this.trips++
    this.riding=false
    this.breakChain()
    return 'paid'
  }
}
