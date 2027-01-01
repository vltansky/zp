import {tr} from '../i18n.ts'
import type {Goals,Result} from './types.ts'
import type {Point} from '../types.ts'
import {Cargo,clock} from './delivery.ts'

// One rival in an ordinary traffic car, from one square of Соборний to
// another through live traffic. Whoever crosses the line first wins.
export interface Course{
  // On the axis of the carriageway. The avenue is straight between them.
  start:Point
  finish:Point
  hour:number
  weather:string
  // Cruising speed of the rival on a free road, m/s, before `pace` below.
  pace:number
  limit:number
  gold:number
  knocks:number
}
export const avenue='Соборний проспект'
export const courses:readonly Course[]=[
  {start:[2242.7,1272.1],finish:[512,-133],hour:6,weather:'Clear',pace:25,limit:210,gold:110,knocks:2},
  {start:[535.5,-94.5],finish:[2250,1294],hour:23,weather:'Clear',pace:27,limit:210,gold:115,knocks:2}
]
// Share of the nitro tank for a pass within a metre, and for a clean drift.
export const close=.2,drift=.15
// Seconds the player may still roll in after the rival has finished.
export const grace=4
export const goals=(r:Course):Goals=>[tr('Обігнати Рому до фінішу'),tr('Виграти швидше ніж за ')+clock(r.gold),tr('Виграти й ударитися не більше ')+r.knocks+tr(' разів')]

export class Duel{
  course:Course
  // Negative while the countdown runs.
  elapsed=-3
  // Metres from the start line along the avenue.
  own=0
  his=0
  passes=0
  length:number
  // When each of them crossed the line.
  done?:number
  beaten?:number
  readonly car=new Cargo({fragile:0})
  private u:number
  private v:number
  constructor(course:Course){
    this.course=course
    const dx=course.finish[0]-course.start[0],dz=course.finish[1]-course.start[1]
    this.length=Math.hypot(dx,dz);this.u=dx/this.length;this.v=dz/this.length
  }
  get way():Point{return [this.u,this.v]}
  get left(){return this.course.limit-Math.max(0,this.elapsed)}
  // Metres the player is ahead.
  get lead(){return this.own-this.his}
  get won(){return this.done!==undefined&&(this.beaten===undefined||this.done<this.beaten)}
  along(x:number,z:number){return (x-this.course.start[0])*this.u+(z-this.course.start[1])*this.v}
  // He hurries when he falls behind and looks round when he is far ahead, so
  // a queue costs neither of them the race. His mood comes and goes as well.
  // The last stretch is honest: whoever is ahead there has to hold it.
  pace(){
    if(this.elapsed<0)return 0
    const {pace}=this.course,{lead}=this
    if(this.length-this.his<250)return pace
    return pace*(lead>70?1.24:lead>25?1.12:lead>-15?1:lead>-45?.8:.6)*(1+.07*Math.sin(this.elapsed/2.9))
  }
  frame(dt:number,own:Point,his:Point):'won'|'lost'|'late'|undefined{
    this.elapsed+=dt
    if(this.elapsed<0)return
    this.own=this.along(...own);this.his=this.along(...his)
    if(this.his>=this.length)this.beaten??=this.elapsed
    if(this.own>=this.length){this.done=this.elapsed;return this.won?'won':'lost'}
    if(this.beaten!==undefined&&this.elapsed-this.beaten>grace)return 'lost'
    if(this.left<=0)return 'late'
  }
  result():Result{
    const {won,course:c,car:{crashes}}=this
    return {seconds:won?this.done:undefined,met:[won,won&&this.done!<=c.gold,won&&crashes<=c.knocks],
      rows:[[tr('Час'),this.done===undefined?tr('Не фінішували'):clock(this.done)],
        [this.lead>0?tr('Рома відстав на'):tr('Рома попереду на'),Math.abs(Math.round(this.lead))+tr(' м')],
        [tr('Проїзди впритул'),String(this.passes)],[tr('Удари'),String(crashes)]]}
  }
}
