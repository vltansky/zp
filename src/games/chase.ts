import type {Goals,Result} from './types.ts'
import type {Point} from '../types.ts'
import {Cargo,clock} from './delivery.ts'

// Keep the runaway in sight until the patrol has closed the road ahead, or
// stop it sooner: a bump helps, blocking its way ends it. Then pull up beside it.
export interface Pursuit{
  start:Point
  // Direction of travel at the start, as a unit vector.
  way:Point
  // The streets the runaway takes, in order.
  streets:readonly string[]
  hour:number
  weather:string
  // Top speed of the runaway, m/s, before the leash below.
  pace:number
  // Seconds of close pursuit the patrol needs, all together.
  need:number
  limit:number
  gold:number
  // Crashes allowed for the third star.
  knocks:number
}
export const pursuits:readonly Pursuit[]=[
  {start:[357.3,-241.7],way:[.771,.637],
    streets:['Соборний проспект','бульвар Шевченка','вулиця Патріотична','вулиця Якова Пункіна','вулиця Перемоги','вулиця Героїв Крут'],
    hour:15,weather:'Clear',pace:14.5,need:60,limit:240,gold:95,knocks:2},
  {start:[1895.2,991.2],way:[-.781,-.625],
    streets:['Соборний проспект','вулиця Якова Новицького','вулиця Незалежної України','вулиця Вʼячеслава Зайцева','вулиця Леоніда Жаботинського'],
    hour:20.5,weather:'Overcast',pace:16.5,need:80,limit:300,gold:125,knocks:2}
]
export const close=45,away=190,patience=9
// Metres that count as beside it, seconds of standing blocked, and the share
// of the road block a bump is worth.
const beside=12
export const blocked=1.6,bump=.12
const times=(n:number)=>n===1?'удару':'ударів'
export const goals=(r:Pursuit):Goals=>['Зупинити втікача й стати поруч','Упоратися за '+clock(r.gold),'Не більше '+r.knocks+' '+times(r.knocks)+' об інших']

export class Chase{
  round:Pursuit
  elapsed=0
  // Share of the road block that is ready, 0..1.
  closed=0
  unseen=0
  // It has given up and waits for the player.
  stopped=false
  rams=0
  private held=0
  readonly car=new Cargo({fragile:0})
  constructor(round:Pursuit){this.round=round}
  get left(){return this.round.limit-this.elapsed}
  // The runaway eases off when the player falls behind and hurries when
  // pressed, so a wrong turn does not end the chase at once.
  pace(gap:number){return this.stopped?0:this.round.pace*(gap>110?.62:gap>70?.8:gap<18?1.12:1)}
  ram(){
    if(this.stopped)return
    this.rams++
    this.closed=Math.min(1,this.closed+bump)
  }
  // `own` and `his` are the speeds of the player and the runaway, `ahead` when
  // the player stands before its bonnet: a queue does not count. A sliding
  // runaway is not blocked: it drives on once it has recovered.
  frame(dt:number,gap:number,own=0,his=Infinity,ahead=false):'caught'|'lost'|'late'|undefined{
    this.elapsed+=dt
    if(this.stopped)return gap<beside&&Math.abs(own)<1.5&&his<1.5?'caught':undefined
    if(gap<close)this.closed=Math.min(1,this.closed+dt/this.round.need)
    this.unseen=gap>away?this.unseen+dt:0
    this.held=ahead&&gap<beside&&his<.8&&this.elapsed>4?this.held+dt:0
    if(this.closed>=1||this.held>blocked){this.stopped=true;return}
    if(this.unseen>patience)return 'lost'
    if(this.left<=0)return 'late'
  }
  result():Result{
    const all=this.stopped,{crashes}=this.car
    return {met:[all,all&&this.elapsed<=this.round.gold,all&&crashes<=this.round.knocks],
      rows:[['Час',clock(this.elapsed)],['Дорогу перекрито',Math.round(this.closed*100)+' %'],['Зачепили втікача',String(this.rams)],['Удари об інших',String(crashes)]]}
  }
}
