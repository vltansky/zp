import {locale,tr} from './i18n.ts'
import {duration} from './itinerary.ts'

const key=(route:string)=>'zp-best-'+route
export function bestTime(route:string){
  try{
    const n=Number(localStorage.getItem(key(route)))
    return n>0&&Number.isFinite(n)?n:undefined
  }catch{return undefined}// Blocked storage: every run is the first.
}
const gap=(s:number)=>s.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:2})+tr(' с')
// The finish line of a timed route. Keeps the time when it is the best so far.
export function finishLine(route:string,seconds:number){
  const best=bestTime(route),text=tr('Фініш · ')+duration(seconds)
  seconds=Number(seconds.toFixed(2))
  if(seconds===best)return text+tr(' · повтор рекорду')
  if(best!==undefined&&seconds>best)return text+tr(' · до рекорду ')+gap(seconds-best)
  try{localStorage.setItem(key(route),seconds.toFixed(2))}catch{/* The result still shows. */}
  return text+(best===undefined?tr(' · перший результат'):tr(' · новий рекорд, швидше на ')+gap(best-seconds))
}
