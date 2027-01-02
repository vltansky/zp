import {tr} from '../i18n.ts'
import {distance,isDrive,type World} from '../geography.ts'
import type {Point} from '../types.ts'
import type {Goals,Result} from './types.ts'
import {Cargo} from './delivery.ts'
import {doors,kerb,reach,step,still} from './shift.ts'

// An open-ended shift on route 93: there and back over the mapped platforms
// until the player has had enough or the saloon has. The platforms are real.
// The passengers, what they say and the fare are invented, see docs/games.md.
interface Halt{
  name:string
  at:Point
  way:Point
  /** Everybody gets off here and the van turns round empty. */
  last?:true
}
const halt=(name:string,at:Point,way:Point,last?:true):Halt=>({name,at:kerb(at,way),way,last})
export const circle:readonly Halt[]=[
  halt(tr('Площа Запорізька'),[-1003.1,-1344.7],[.762,.647]),
  halt(tr('Проспект Металургів'),[-307.87,-782.45],[.779,.627]),
  halt(tr('Площа ім. О.В. Поляка'),[174.5,-390.8],[.784,.62]),
  halt(tr('Бульвар Шевченка'),[534.5,-95.7],[.787,.617]),
  halt(tr('Вулиця Миру'),[905.8,201.6],[.784,.621]),
  halt(tr('Вулиця Сталеварів'),[1131.2,383.4],[.775,.632],true),
  halt(tr('Вулиця Сталеварів'),[1207.4,427.2],[-.781,-.624]),
  halt(tr('Вулиця Миру'),[880,163.6],[-.789,-.615]),
  halt(tr('Бульвар Шевченка'),[416.6,-211.1],[-.776,-.63]),
  halt(tr('Площа ім. О.В. Поляка'),[73.3,-490.5],[-.777,-.629]),
  halt(tr('Проспект Металургів'),[-531.4,-980.4],[-.777,-.629]),
  halt(tr('Площа Запорізька'),[-1035.7,-1391.8],[-.768,-.641],true)
]
export const fare=4,seats=18

// What sets one trip apart from the next.
export interface Mood{
  name:string
  note:string
  /** Passengers at a stop, against an ordinary trip. */
  crowd:number
  /** Cornering and braking they put up with, m/s². */
  calm:number
  /** How much sooner they want to be there. */
  rush:number
  /** Chance that somebody wants out between two stops. */
  asks:number
  /** Seconds at the door for each of them, against an ordinary trip. */
  slow:number
  says:string[]
}
export const moods:readonly Mood[]=[
  {name:tr('Звичайний рейс'),note:tr('Людей небагато, їдьте рівно'),crowd:1,calm:6,rush:1,asks:.2,slow:1,says:[]},
  {name:tr('Година пік'),note:tr('На зупинках повно людей'),crowd:1.8,calm:6,rush:1.05,asks:.15,slow:.8,
    says:[tr('«Пройдіть у салон, там посередині вільно!»'),tr('«Ще один влізе. Я худенький»'),tr('«Не штовхайтеся, я ще не зайшла»')]},
  {name:tr('Розсада й банки'),note:tr('Пасажири з вантажем, повертайте плавно'),crowd:1,calm:4.5,rush:.95,asks:.2,slow:1.7,
    says:[tr('«Обережно, там помідори! Розсада, не чіпайте»'),tr('«Притримайте банку, я за проїзд дістану»'),tr('«Це не мішок, це мені на дачу»')]},
  {name:tr('Кожному під під’їзд'),note:tr('Часто проситимуть зупинити на вимогу'),crowd:.9,calm:6,rush:1,asks:.8,slow:1,
    says:[tr('«А до під’їзду не довезете?»'),tr('«Мені одну зупинку, я потім скажу де»'),tr('«Я вийду там, де й учора»')]},
  {name:tr('Усі запізнюються'),note:tr('Часу до зупинки менше'),crowd:1.3,calm:6.5,rush:1.18,asks:.15,slow:.8,
    says:[tr('«Шефе, а швидше можна? Тільки рівно»'),tr('«У мене пара через десять хвилин!»'),tr('«Кажіть, що ми вже під’їжджаємо»')]}
]
const talk=[
  tr('«Передайте за одного!» «А здачу назад»'),
  tr('«За двох передали?» «За двох. Другий я»'),
  tr('«З п’ятисот здача буде?» «Буде екскурсія»'),
  tr('«Це дев’яносто третя?» «На склі написано» «А я без окулярів»'),
  tr('«Вікно зачиніть, дме!» «Відчиніть, дихати нічим!»'),
  tr('«Хто не передав за проїзд?» Усі дивляться у вікно'),
  tr('«Зробіть радіо голосніше» «Це в мене телефон»'),
  tr('«Сідайте, бабусю» «Я ще постою, мені виходити завтра»'),
  tr('«Моя здача де?» «Ще їде з першого ряду»'),
  tr('«До вокзалу йде?» «Ні, але історія цікава»'),
  tr('«Не притуляйтеся до дверей, вони образливі»'),
  tr('«Молодий чоловіче, ви мені на пакет сіли»')
]
const pleas=[
  tr('«Зупиніть десь тут, будь ласка!»'),
  tr('«На вимогу! Я скраєчку вийду»'),
  tr('«Ой, мені ж тут виходити!»'),
  tr('«Водію, пригальмуйте, я вже стою біля дверей»'),
  tr('«А можна отут? Дякую, ви золото»')
]
const grudges=[tr('«Я ж просила зупинити!»'),tr('«Проїхали. Тепер пішки назад»'),tr('«Дякую, я хотів подивитися місто»')]

export interface Spot{at:Point;way:Point}
export type Event='served'|'trip'|'wish'|'let out'|'missed'|'walkout'
const clamp=(n:number)=>Math.max(0,Math.min(1,n))

export class FreeShift{
  /** Index into the circle. The shift starts at the first platform, already boarded. */
  leg=1
  trip=1
  mood=moods[0]
  riders=6
  carried=6
  /** Platforms served in the whole shift. */
  stops=0
  takings=0
  /** Seconds the passengers still wait patiently for the next stop. */
  left=0
  held=0
  /** The place somebody asked for. */
  spot?:Spot
  /** What was just said, and what was just paid. */
  say=''
  paid=0
  on=0
  off=0
  walkout=false
  private ridden={fragile:.05,calm:moods[0].calm}
  readonly cargo=new Cargo(this.ridden)
  private random:()=>number
  private decks=new Map<readonly unknown[],unknown[]>()
  private last=new Map<readonly unknown[],unknown>()
  private gone=0
  private wish=Infinity
  private quiet=0
  constructor(random:()=>number=Math.random){this.random=random;this.plan()}
  get halt(){return circle[this.leg]}
  get target(){return this.spot?.at??this.halt.at}
  /** Each trip is a little faster than the one before, so no shift lasts for ever. */
  get pace(){return 9*1.06**(this.trip-1)*this.mood.rush}
  get stay(){return doors*2+(this.spot?step:(this.on+this.off)*step*this.mood.slow)}
  get door(){return Math.min(1,this.held/doors,Math.max(0,this.stay-this.held)/doors)}
  get late(){return this.riders>0&&this.left<=0}
  /** Shuffled: everything comes once before a second time, and never twice in a row. */
  private draw<T>(from:readonly T[]):T{
    let deck=this.decks.get(from) as T[]|undefined
    if(!deck?.length)this.decks.set(from,deck=from.filter(t=>t!==this.last.get(from)))
    const [card]=deck.splice(Math.floor(this.random()*deck.length),1)
    this.last.set(from,card)
    return card
  }
  private plan(){
    const {halt,mood,riders}=this
    this.off=halt.last?riders:Math.round(riders*(.2+.4*this.random()))
    this.on=halt.last?0:Math.min(seats-riders+this.off,Math.max(1,Math.round((1.5+4*this.random())*mood.crowd)))
    // Four quiet legs are enough: then somebody does want out.
    const asked=riders>0&&(this.random()<mood.asks||this.quiet>3)
    this.quiet=asked?0:this.quiet+1
    this.wish=asked?50+90*this.random():Infinity
    this.gone=0
  }
  /** The length of the way to the next stop sets how long the saloon stays patient. */
  depart(metres:number){this.left=metres/this.pace+8}
  /** The answer to a `wish`. Without a safe place ahead the passenger rides on. */
  ask(spot:Spot|undefined){
    if(!spot)return
    this.spot=spot;this.left+=14;this.say=this.draw(pleas)
  }
  private collect(people:number){
    this.paid=Math.round(people*fare*this.cargo.condition)
    this.takings+=this.paid;this.riders-=people
  }
  private soothe(part:number){this.cargo.condition+=(1-this.cargo.condition)*clamp(part)}
  frame(dt:number,x:number,z:number,speed:number):Event|undefined{
    if(this.walkout)return
    if(this.late&&!this.held)this.cargo.condition=Math.max(0,this.cargo.condition-.02*dt)
    if(this.cargo.condition<=0){this.walkout=true;this.riders=0;return 'walkout'}
    if(!this.held){this.left=Math.max(0,this.left-dt);this.gone+=Math.abs(speed)*dt}
    if(this.gone>this.wish){this.wish=Infinity;return 'wish'}
    const {spot}=this,away=distance([x,z],this.target)
    if(spot&&away>reach&&(x-spot.at[0])*spot.way[0]+(z-spot.at[1])*spot.way[1]>0){
      this.spot=undefined;this.held=0;this.say=this.draw(grudges)
      this.cargo.condition=Math.max(0,this.cargo.condition-.1)
      return 'missed'
    }
    if(away>reach||Math.abs(speed)>still){this.held=0;return}
    this.held+=dt
    if(this.held<this.stay)return
    this.held=0
    if(spot){
      this.collect(1);this.spot=undefined;this.soothe(.25)
      this.off=Math.min(this.off,this.riders);if(this.halt.last)this.off=this.riders
      return 'let out'
    }
    return this.serve()
  }
  private serve():Event{
    const {halt,on}=this
    this.collect(this.off)
    this.riders+=on;this.carried+=on;this.stops++
    // New people have not been shaken yet.
    if(on)this.soothe(.4*on/this.riders)
    this.leg=(this.leg+1)%circle.length
    if(!halt.last){
      const own=this.mood.says
      this.say=own.length&&this.random()<.5?this.draw(own):this.draw(talk)
      this.plan()
      return 'served'
    }
    this.trip++
    this.mood=this.draw(this.trip<=moods.length?unusual:moods)
    this.ridden.calm=this.mood.calm
    this.plan()
    return 'trip'
  }
  /** Passengers still on board have not paid: they do it at the door. */
  result():Result{
    return {met:[this.takings>0,false,false],takings:this.takings,walkout:this.walkout,
      rows:[[tr('Виторг'),this.takings+tr(' грн')],[tr('Пасажирів'),String(this.carried)],[tr('Рейсів'),String(this.trip-1)],[tr('Спокій у салоні'),Math.round(this.cargo.condition*100)+' %']]}
  }
}
// The first trip was the ordinary one, so the next four are all different.
const unusual=moods.slice(1)

export const goals=():Goals=>[
  tr('Кожен платить на виході: ')+fare+tr(' грн, помножені на спокій у салоні'),
  tr('Встигайте до зупинки: кожен рейс трохи швидший за попередній'),
  tr('Просять зупинити на вимогу? Зупиніть, і салон подобрішає')]

/** A free piece of kerb ahead on the way, clear of junctions and of the next stop. */
export function kerbside(world:World,path:readonly Point[],free:(x:number,z:number,yaw:number)=>boolean):Spot|undefined{
  const total=path.reduce((s,q,i)=>i?s+distance(q,path[i-1]):0,0)
  let gone=0
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]],len=distance(a,b)
    if(len<1)continue
    const way:Point=[(b[0]-a[0])/len,(b[1]-a[1])/len]
    for(let m=Math.max(0,110-gone);m<len&&gone+m<Math.min(260,total-90);m+=10){
      const x=a[0]+way[0]*m,z=a[1]+way[1]*m,edges=world.near(x,z).edges.filter(e=>isDrive(e.r))
      const road=world.street(x,z,false,true).edge?.r
      // Any carriageway across the way within a van's length is a junction.
      if(!road||road.w<7||edges.some(e=>{
        const l=distance(e.a,e.b),t=clamp(((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/l**2)
        return distance([x,z],[e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t])<18&&Math.abs((e.b[0]-e.a[0])*way[0]+(e.b[1]-e.a[1])*way[1])/l<.9
      }))continue
      const side=road.w/2-1.6,at:Point=[x-way[1]*side,z+way[0]*side]
      if(free(...at,Math.atan2(way[0],-way[1])))return {at,way}
    }
    gone+=len
  }
  return undefined
}
