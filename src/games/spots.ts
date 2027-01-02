import {arenaPoint} from '../arenaPlan.ts'
import {tr} from '../i18n.ts'
import type {Caller} from '../map.ts'
import type {Place,Point} from '../types.ts'
import {myruStart,rainbowSquare} from './drive.ts'
import type {Giver} from './givers.ts'

// Where each game of the list J starts in the city. People with a task have
// their own places in givers.ts, games of players theirs in creator/routes.ts.
// This ships with the start-up code, so it holds places and short texts only.

export type Quick='lap'|'meet'|'cabs'|'cup'|'checkpoints'
export interface Spot{
  id:Quick
  p:Point
  /** How near the button appears, in metres. */
  reach:number
  /** Who sees it: a slow driver, a slow driver or somebody on foot, or everybody who comes by. */
  for:'driver'|'slow'|'all'
  /** The name on the map. */
  name:string
  /** The text of the button on the spot. */
  text:string
  note:string
  tone:string
}
const ready=()=>tr('Кнопка старту з’явиться на місці.')
/** Starts written in files that load with the games; qa/gameSpots.spec.ts compares them. */
const avenue:Point=[457,-178]
const rank:Point=[-375,-830],square:Point=[2224,1222]
export const spots:readonly Spot[]=[
  {id:'lap',p:myruStart,reach:26,for:'driver',name:tr('Коло на час'),text:tr('Коло на час · Квартал Миру'),note:tr('Квартал Миру, 790 м. Під’їдьте на авто.')+' '+ready(),tone:'#54e4ee'},
  // The square also calls people on foot and at speed: the boulevard passes 52 m from its middle.
  {id:'meet',p:rainbowSquare,reach:60,for:'all',name:tr('Ніч на Райдузі'),text:tr('Ніч на Райдузі · дрифт'),note:tr('Дрифт на площі. Кнопка старту з’явиться на місці.'),tone:'#ff8f5a'},
  {id:'cabs',p:rank,reach:30,for:'slow',name:tr('Таксі й Турбо Таксі'),text:tr('Таксі й Турбо Таксі'),note:tr('Три спокійні поїздки або 90 секунд на швидкість.')+' '+ready(),tone:'#ffe14d'},
  {id:'cup',p:avenue,reach:26,for:'slow',name:tr('Кубок Запоріжжя'),text:tr('Кубок Запоріжжя'),note:tr('Перегони вулицями міста.')+' '+ready(),tone:'#c4ff61'},
  {id:'checkpoints',p:square,reach:40,for:'slow',name:tr('Чекпойнти'),text:tr('Чекпойнти · покликати місто'),note:tr('Хто збере більше точок. Грають усі, хто онлайн.')+' '+ready(),tone:'#7cd6ff'}
]
/** Every other marker waits at the edge of the minimap from this near. */
const near=600,hidden=1
type Here={player:{x:number;z:number;speed:number;drive:boolean}}
/** The spot whose button a player sees now. `open` leaves out what cannot start. */
export const spotAt=({player:p}:Here,open:(id:Quick)=>boolean)=>spots.find(s=>
  (s.for==='all'||Math.abs(p.speed)<=8&&(p.drive||s.for==='slow'))&&Math.hypot(p.x-s.p[0],p.z-s.p[1])<=s.reach&&open(s.id))

/** Where the people of a mode are brought to, beside the pitch. */
export const arenaSide=arenaPoint(-36.5,0)
/** All modes that this player can see share one mark: they share the pitch. */
const arenaMark=(titles:readonly string[]):Caller|undefined=>titles.length?{who:titles.join(' · '),p:arenaSide,tone:'#8dffb0',reach:near,
  note:tr('Матч з іншими гравцями на полі «Славутич-Арени». Запишіться біля поля.')}:undefined

/** Marks beside those of the people who wait with a new task. */
export function marks({open,givers,done,shift,picked,modes}:{
  open(id:Quick):boolean
  /** People without a new task. */
  givers:readonly Giver[]
  done(g:Giver):boolean
  /** The open-ended shift is there for whoever has finished the first one. */
  shift(g:Giver):boolean
  picked(id:string):void
  modes:readonly string[]
}):Caller[]{
  const arena=arenaMark(modes)
  return [
    ...spots.filter(s=>open(s.id)).map((s):Caller=>({who:s.name,p:s.p,note:s.note,tone:s.tone,reach:near,picked:()=>picked(s.id)})),
    ...arena?[{...arena,picked:()=>picked('arena')}]:[],
    ...givers.filter(done).map((g):Caller=>shift(g)?{who:tr('Вільна зміна'),p:g.p,note:tr('Маршрутка №93 без кінця. Поговоріть із диспетчеркою.'),reach:near,picked:()=>picked('shift')}:
      {who:g.who,p:g.p,note:tr('Завдання виконано. Можна зіграти ще раз.'),tone:'#b9c7c2',reach:hidden,picked:()=>picked('again')})
  ]
}
/** The same marks as rows of the map's «Ігри» tab, people after the games. Walking there ends on a free pavement. */
export function places(callers:readonly Caller[]):Place[]{
  const person=(c:Caller)=>!c.note||c.reach===hidden
  return [...callers.filter(c=>!person(c)),...callers.filter(person)].map(c=>({id:'poi/game/'+c.p.map(Math.round).join(),name:person(c)?tr('Завдання · ')+c.who:c.who,current:c.who,p:c.p,target:c.p,
    note:c.note??tr('Має для вас завдання. Позначте місце, щоб доїхати, або перейдіть одразу.')}))
}
