import type {Record1} from '../games/progress.ts'

// The day of the task changes at midnight in Kyiv for everybody at once. Done days
// lie with the results of the other tasks, `zp-games`, as jobs without stars. So the
// wallet pays for them, two devices merge, and a guest brings a streak to an account.
type Best=Record1['best']
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'})
export const dayMs=864e5
/** Days since 1970 by the calendar of Kyiv. */
export const kyivDay=(now=Date.now())=>Date.parse(calendar.format(now)+'T00:00Z')/dayMs
const prefix='day-'
export const idOf=(day:number)=>prefix+new Date(day*dayMs).toISOString().slice(0,10)
/** The days a player has done, in order. */
export const daysOf=(best:Best)=>Object.keys(best).flatMap(id=>{
  const day=id.startsWith(prefix)?Date.parse(id.slice(prefix.length)+'T00:00Z')/dayMs:NaN
  return Number.isInteger(day)?[day]:[]
}).sort((a,b)=>a-b)
/** Hryvnias kept under the done days and the evening matches, evening.ts. */
export const dayMoney=(best:Best)=>Object.entries(best).reduce((sum,[id,b])=>/^(day|eve)-/.test(id)?sum+b.pay:sum,0)

/** The day of the streak that gives the paint. */
export const prizeDay=7
// One missed day is forgiven, two in a row start the count again.
const gap=2
export interface Streak{
  /** Done days of the run that still goes on. */
  count:number
  /** The longest run ever. What it gave stays. */
  longest:number
  done:boolean
}
export function streak(days:readonly number[],today=kyivDay()):Streak{
  let run=0,longest=0,last=-Infinity
  for(const day of days){
    if(day>today)break// A device whose clock ran ahead.
    run=day-last<=gap?run+1:1
    longest=Math.max(longest,run);last=day
  }
  return {count:today-last<=gap?run:0,longest,done:last===today}
}
/** What the nth day of a streak pays. It stops growing at the prize. */
export const payOf=(n:number)=>80+20*Math.max(1,Math.min(prizeDay,n))
