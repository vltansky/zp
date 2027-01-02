import {locale,tr} from '../i18n.ts'
import {dayMs,kyivDay} from './calendar.ts'

// The big five-a-side match, every evening at 20:00 in Kyiv. Nothing runs on the
// relay for it: every page knows the hour from its clock, and whoever said "I am
// coming" signs up half a minute before, so the first match starts full.
const hour=20,hourMs=36e5
/** The card comes this long before the start, ms. */
export const notice=10*60_000
/** Pages sign their players up this long before. The relay starts ten seconds after the last place is taken. */
export const signUp=30_000
/** Matches that end within this time after the start pay the evening's money. */
const lasts=65*60_000
export const evePay={played:150,won:300}
export const eveOf=(day:number)=>'eve-'+new Date(day*dayMs).toISOString().slice(0,10)

const clockOf=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',hour:'2-digit',hourCycle:'h23'})
/** The start on a day of Kyiv's calendar, ms. */
export function startOn(day:number){
  // Kyiv is two hours ahead in winter and three in summer.
  const at=day*dayMs+(hour-2)*hourMs
  return at-(Number(clockOf.format(at))-hour)*hourMs
}
/** The next start, or the one whose evening still goes on. */
export function evening(now=Date.now()){
  const today=kyivDay(now),over=now>startOn(today)+lasts,day=over?today+1:today,start=startOn(day)
  return {day,start,left:start-now,live:now>=start,today:!over}
}
/** The start by the player's own clock. */
export const startTime=(start:number)=>new Date(start).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})
/** How long until then, in words. */
export function wait(left:number){
  const m=Math.max(1,Math.ceil(left/60_000)),h=Math.floor(m/60)
  return tr('через ')+(h?h+tr(' год')+(m%60?' '+m%60+tr(' хв'):''):m+tr(' хв'))
}
export const eveningLine=(now=Date.now())=>{
  const e=evening(now)
  return tr('Великий матч 5 на 5 о ')+startTime(e.start)+' · '+(e.live?tr('уже триває'):wait(e.left))
}
const key='zp-evening'
/** Whether the player said "I am coming" for this day. Blocked storage keeps it until the page closes. */
let said:number|undefined
export function coming(day:number){
  try{return (said??Number(localStorage.getItem(key)))===day}catch{return said===day}
}
export function sayComing(day:number|undefined){
  said=day??0
  try{if(day)localStorage.setItem(key,String(day));else localStorage.removeItem(key)}catch{/* This visit only. */}
}
