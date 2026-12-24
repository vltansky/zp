import type {Goals,Result} from './types.ts'
import type {Point} from '../types.ts'
import {Cargo,clock} from './delivery.ts'

// Keep the runaway in sight until the patrol has closed the road ahead.
export interface Pursuit{
  start:Point
  // Direction of travel at the start, as a unit vector.
  way:Point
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
  {start:[620,1020.5],way:[1,0],hour:15,weather:'Clear',pace:14.5,need:45,limit:240,gold:75,knocks:2},
  {start:[2208,1242.2],way:[1,0],hour:20.5,weather:'Overcast',pace:16.5,need:70,limit:300,gold:115,knocks:2}
]
export const close=45,away=190,patience=9
const times=(n:number)=>n===1?'удару':'ударів'
export const goals=(r:Pursuit):Goals=>['Не загубити втікача, доки патруль перекриє дорогу','Упоратися за '+clock(r.gold),'Не більше '+r.knocks+' '+times(r.knocks)]

export class Chase{
  round:Pursuit
  elapsed=0
  // Share of the road block that is ready, 0..1.
  closed=0
  unseen=0
  readonly car=new Cargo({fragile:0})
  constructor(round:Pursuit){this.round=round}
  get left(){return this.round.limit-this.elapsed}
  // The runaway eases off when the player falls behind and hurries when
  // pressed, so a wrong turn does not end the chase at once.
  pace(gap:number){return this.round.pace*(gap>110?.62:gap>70?.8:gap<18?1.12:1)}
  frame(dt:number,gap:number):'caught'|'lost'|'late'|undefined{
    this.elapsed+=dt
    if(gap<close)this.closed=Math.min(1,this.closed+dt/this.round.need)
    this.unseen=gap>away?this.unseen+dt:0
    if(this.closed>=1)return 'caught'
    if(this.unseen>patience)return 'lost'
    if(this.left<=0)return 'late'
  }
  result():Result{
    const all=this.closed>=1,{crashes}=this.car
    return {met:[all,all&&this.elapsed<=this.round.gold,all&&crashes<=this.round.knocks],
      rows:[['Час',clock(this.elapsed)],['Дорогу перекрито',Math.round(this.closed*100)+' %'],['Удари',String(crashes)]]}
  }
}
