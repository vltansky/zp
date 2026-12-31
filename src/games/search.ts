import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import {clock} from './delivery.ts'
import type {Goals,Result} from './types.ts'

export interface Ground{
  owner:Point
  // Where the finder starts: a step from the owner, facing the grass.
  start:Point
  look:Point
  // The phone lies on one of these, a new one each time. qa/gamesSearch.spec.ts
  // walks to every one of them without stepping on a road.
  spots:readonly Point[]
  // Seconds the battery lasts, and the time that earns the second star.
  limit:number
  gold:number
  // How many times the ringing may get farther away for the third star.
  slips:number
}
export const grounds:readonly Ground[]=[
  {owner:[468,7],start:[470.5,8.5],look:[490,14],limit:300,gold:100,slips:4,spots:[
    [516,8],[532,17],[525,37],[510,32],[515,57],[501,65],[475,-58],[493,-40],[516,-19],[498,-65],[538,-11]]}
]
export const goals=(g:Ground):Goals=>[tr('Знайти телефон і повернути'),tr('Упоратися за ')+clock(g.gold),tr('Відійти від дзвінка не більше ніж ')+g.slips+tr(' рази')]

// A ring every couple of seconds. Between two of them a walker covers three
// metres and a runner ten, enough to hear which way it went.
const reach=2
export const period=2.2,hand=3.4,close=9
const step=.8
export class Search{
  ground:Ground
  spot:Point
  elapsed=0
  found=false
  returned=false
  slips=0
  // How the last ring compared with the one before it.
  trend:'closer'|'farther'|'same'|undefined
  private since=period-.8
  private last:number|undefined
  constructor(ground:Ground,pick:number){
    this.ground=ground
    this.spot=ground.spots[Math.min(ground.spots.length-1,Math.floor(pick*ground.spots.length))]
  }
  get left(){return this.ground.limit-this.elapsed}
  get target(){return this.found?this.ground.owner:this.spot}
  // Nobody hears a phone in the grass from behind the wheel.
  frame(dt:number,x:number,z:number,walking:boolean):'ring'|'found'|'done'|'dead'|undefined{
    if(this.returned)return
    this.elapsed+=dt
    if(!this.found&&this.left<=0)return 'dead'
    if(!walking){this.last=this.trend=undefined;return}
    const d=distance([x,z],this.target)
    if(this.found){
      if(d>hand)return
      this.returned=true
      return 'done'
    }
    if(d<reach){this.found=true;return 'found'}
    this.since+=dt
    if(this.since<period)return
    this.since-=period
    if(this.last!==undefined){
      this.trend=d<this.last-step?'closer':d>this.last+step?'farther':'same'
      if(this.trend==='farther')this.slips++
    }
    this.last=d
    return 'ring'
  }
  result():Result{
    const {ground:g,returned}=this
    return {met:[returned,returned&&this.elapsed<=g.gold,returned&&this.slips<=g.slips],
      rows:[[tr('Час'),clock(this.elapsed)],[tr('Відійшли від дзвінка'),String(this.slips)]]}
  }
}
