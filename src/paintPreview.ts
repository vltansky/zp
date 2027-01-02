import {tr} from './i18n.ts'
import {colours} from './palette.ts'
import {paintOpen} from './paintLock.ts'
import {savedStreak} from './daily/book.ts'
import {telemetry} from './telemetry.ts'

export function lockedPaint(n:number,seconds:number){
  const paint=colours[n-1]
  if(paintOpen(n,seconds))return ''
  if(paint.streak)return paint.name+' · '+tr('Завдання дня 7 днів поспіль')+' · '+Math.min(savedStreak().count,paint.streak)+' / '+paint.streak
  const left=Math.ceil((paint.seconds!-seconds)/60)
  return paint.name+' · '+tr('Залишилось')+' '+left+tr(' хв')
}
export function markPaint(b:HTMLButtonElement,n:number,seconds:number,title:string){
  const note=lockedPaint(n,seconds)
  b.classList.toggle('paintLocked',!!note)
  b.title=note||title
  b.setAttribute('aria-label',b.title)
}
export function previewPaint(n:number){
  telemetry?.used('reward-preview',colours[n-1].id)
}
