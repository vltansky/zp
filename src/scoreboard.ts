import {discoveryIds,readProgress,type AccountProgress} from './accountProgress.ts'
import {parse} from './games/progress.ts'
import {locale,tr} from './i18n.ts'
import type {Score} from './playerScore.ts'
import {saveScope} from './playerSave.ts'
import {statsSummary,unsavedTrip} from './playerStats.ts'

export function scoreOf(data:AccountProgress,trip={seconds:0,metres:0}):Score{
  let stars=0
  for(const key of ['zp-games','zp-racing'] as const)
    for(const best of Object.values(parse(data[key]).best))stars+=best.stars
  const saved=statsSummary(data['zp-stats'])
  return [Math.floor(saved.seconds+trip.seconds),Math.floor(saved.metres+trip.metres),stars,discoveryIds(data).size]
}
/** This player's own numbers, with the trip that is not saved yet. */
export function ownScore():Score{
  try{return scoreOf(readProgress(saveScope),unsavedTrip())}catch{return [0,0,0,0]}// Blocked storage has no record.
}

export function playedTime(seconds:number){
  const minutes=Math.floor(seconds/60),hours=Math.floor(minutes/60)
  if(!hours)return minutes+tr(' хв')
  // Minutes stop mattering after ten hours and only widen the column.
  return hours+tr(' год')+(hours<10&&minutes%60?' '+minutes%60+tr(' хв'):'')
}
const travelled=(metres:number)=>
  (metres/1000).toLocaleString(locale,{maximumFractionDigits:metres<10000?1:0})+tr(' км')

const scoreColumns=():[string,string][]=>
  [['time',tr('Час у грі')],['way',tr('Шлях')],['stars',tr('Зірки')],['places',tr('Місця')]]
/** One cell per column. Without a score the cells stay empty, never zero. */
export function scoreCells(score?:Score){
  const text=score?[playedTime(score[0]),travelled(score[1]),String(score[2]),String(score[3])]:[]
  return scoreColumns().map(([kind,title],i)=>{
    const cell=document.createElement('span')
    cell.className=kind
    cell.textContent=text[i]??''
    if(score)cell.setAttribute('aria-label',title+': '+text[i])
    return cell
  })
}

export function scoreHeader(){
  const head=document.createElement('li')
  head.className='head'
  head.setAttribute('aria-hidden','true')
  head.append(document.createElement('span'),...scoreColumns().map(([kind,title])=>{
    const cell=document.createElement('span')
    cell.className=kind
    cell.textContent=title
    return cell
  }))
  return head
}
