import {tr} from '../i18n.ts'
import {metres} from '../navigation.ts'
import type {View} from './invite.ts'
import {full,open,phaseOf,resultTime,type Kind,type Rally} from './plan.ts'

export type Button='join'|'travel'|'leave'|'hide'
/** What the card needs to know about the player right now. */
export type Here={
  // How the invitation may appear now. Members always see the card.
  view?:View
  // Driving inside the square, or at least standing in it.
  drives:boolean,inside:boolean
  // Distance to the place and the arrow that points there. There is none once all checkpoints are taken.
  away?:number,arrow:string
  // The player's car slides at this moment.
  slides:boolean
  // The result was closed.
  hidden:boolean,touch:boolean
  mine:number
  // How a player is called on this page. People blocked in the chat stay nameless.
  name:(name:string)=>string
}
export type Card={title:string,detail:string,line?:true,hot?:boolean,main?:Button,side?:Button}

// Nearer than this the square is quicker to reach by driving.
const far=250
// Buttons go away near a checkpoint: the finger is busy steering.
const close=60
// The relay says when a run ends. After this long without a word it is gone.
const silence=3000
const clock=(ms:number)=>{
  const s=Math.ceil(Math.max(0,ms)/1000)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export const nameOf=(kind:Kind)=>kind==='drift'?tr('Дрифт на «Райдузі»'):tr('Чекпойнти')

/** True once nothing about this rally is worth showing. */
export const faded=(r:Rally,now:number)=>now>=(r.over===undefined?r.ends+silence:r.over+resultTime)
/** The moment that matters next: the start, then the end. */
export const left=(r:Rally,now:number)=>clock((now<r.starts?r.starts:r.ends)-now)

const join=(...parts:(string|number|false|undefined)[])=>parts.filter(Boolean).join(' · ')
const wayTo=(me:Here)=>me.away===undefined?'':me.arrow+' '+metres(me.away)
const mine=(kind:Kind,n:number)=>(kind==='drift'?tr('Ваші очки: '):tr('Ваші: '))+n
/** The player's standing. With nobody to compare with, only the score. */
function standing(r:Rally,me:Here){
  const own=mine(r.kind,me.mine)
  if(r.people<2)return own
  const [name,best]=r.lead??[]
  return join(r.rank?tr('Місце: ')+r.rank+tr(' з ')+r.people:'',own,best&&r.rank!==1&&tr('Попереду: ')+me.name(name!)+' ('+best+')')
}

export function card(r:Rally,now:number,me:Here):Card|undefined{
  const phase=phaseOf(r,now)
  if(r.place===undefined){
    if(phase==='over')return
    if(!me.view){
      // Someone who drives into the square meanwhile learns what is going on.
      return r.kind==='drift'&&phase==='running'&&me.drives?{title:tr('Тут змагання з дрифту · ')+clock(r.ends-now),detail:tr('Учасників: ')+r.people}:undefined
    }
    const title=nameOf(r.kind)+' · '+left(r,now),free=open(r,now)&&!full(r)
    if(me.view==='line')return free?{title,detail:'',line:true,main:'join',side:'hide'}:undefined
    return {title,main:free?'join':undefined,side:'hide',
      detail:free?join(me.name(r.by),tr('Учасників: ')+r.people,wayTo(me)):open(r,now)?tr('Усі місця зайняті'):tr('Записатися вже не можна')}
  }
  if(phase==='over')return me.hidden?undefined:result(r,me)
  return r.kind==='drift'?drifting(r,now,me):racing(r,now,me)
}

function drifting(r:Rally,now:number,me:Here):Card{
  const people=tr('Учасників: ')+r.people,main=(me.away??0)>far?'travel':undefined
  if(now<r.starts){
    const title=nameOf('drift')+' · '+clock(r.starts-now)
    if(!me.inside)return {title,detail:join(people,wayTo(me)),main,side:'leave'}
    return {title,detail:me.drives?people+tr(' · Чекаємо інших'):tr('Сядьте в авто'),side:'leave'}
  }
  const title=tr('Дрифтуйте · ')+clock(r.ends-now)
  if(!me.inside)return {title,detail:wayTo(me),main,side:'leave'}
  // No buttons under a finger that is busy steering.
  return {title,hot:me.slides,detail:!me.drives?tr('Сядьте в авто'):
    me.mine?standing(r,me):
    me.touch?tr('Розженіться, поверніть і натисніть гальмо'):tr('Розженіться, поверніть і натисніть пробіл')}
}

function racing(r:Rally,now:number,me:Here):Card{
  const title=nameOf('checkpoints')+' · '+left(r,now)
  if(now<r.starts)return {title,detail:join(tr('Учасників: ')+r.people,wayTo(me)),side:'leave'}
  return {title,detail:join(standing(r,me),wayTo(me)),side:(me.away??Infinity)>close?'leave':undefined}
}

function result(r:Rally,me:Here):Card{
  const top=r.top??[],own=mine(r.kind,me.mine),won=r.rank===1&&r.people>1
  return {
    title:!top.length?tr('Ніхто нічого не набрав'):r.people<2?nameOf(r.kind):won?tr('Ви перемогли!'):tr('Перемога: ')+me.name(top[0][0]),
    detail:join(...r.people>1?top.map(([name,n],i)=>(i+1)+'. '+me.name(name)+' ('+n+')'):[],own),hot:won,side:'hide'
  }
}
