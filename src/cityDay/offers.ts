import {tr} from '../i18n.ts'
import type {Carried} from './goods.ts'
import {counter,grills,spot,stalls,type Stall} from './plan.ts'

// What the stalls and grills offer, where to stand for it, and the way over
// the bouncy slide. Plain numbers and texts, without anything drawn.
export type Ware={what:Carried;take:string;bites:number;done:string;eat?:string}
const wares:Partial<Record<Stall['goods']|'grill',Ware>>={
  bread:{what:'bun',take:tr('Скуштувати булочку'),bites:3,done:tr('«Щойно з печі! Беріть ще одну.»')},
  honey:{what:'honey',take:tr('Скуштувати мед'),bites:3,done:tr('«Це з різнотрав’я, з-під Хортиці.»'),eat:tr('З’їсти ложечку')},
  sweets:{what:'cake',take:tr('Скуштувати пиріг'),bites:3,done:tr('«Бабусин рецепт, нікому не кажіть!»')},
  fruit:{what:'apple',take:tr('Узяти яблуко'),bites:4,done:tr('«З нашого саду, не магазинне!»')},
  meat:{what:'sausage',take:tr('Скуштувати ковбаску'),bites:3,done:tr('«Домашня, з часничком!»')},
  grill:{what:'skewer',take:tr('Узяти шашлик'),bites:4,done:tr('«Смачного! Підходьте по добавку.»')},
  pottery:{what:'jug',take:tr('Роздивитися глечик'),bites:0,done:''},
  crafts:{what:'doll',take:tr('Роздивитися мотанку'),bites:0,done:''},
  flowers:{what:'flowers',take:tr('Узяти квіти'),bites:0,done:''}
}

export type Offer={x:number;z:number;reach:number;ware?:Ware;balloons?:boolean}
/** In front of the counters and grills. Baskets are only to look at. */
export const offers=():Offer[]=>([
  ...stalls.map((s,i)=>({...spot(s.side,s.s,s.out-counter.ahead-.85),reach:1.35,ware:wares[s.goods],balloons:i%4===0})),
  ...grills.map(g=>({...spot(g.side,g.s,g.out-.7),reach:1.25,ware:wares.grill}))] as Offer[]).filter(o=>o.ware||o.balloons)

/** Way over the bouncy slide in its own frame: up the steps, across, down the
 * chute and off. Seconds at which each point is reached. */
const course:readonly (readonly [t:number,x:number,y:number,z:number])[]=[
  [0,-2.6,0,3.5],[.5,-2.6,.75,2.2],[2.9,-2.6,2.95,-1.3],[3.5,-1.5,3.05,-1.75],[4.3,.6,2.95,-1.75],[4.6,.6,2.8,-1.45],[5.9,.6,.62,2.5],[6.5,.6,0,4.2]]
export const slideTime=course.at(-1)![0]
export function slideAt(t:number){
  let i=1
  while(i<course.length-1&&course[i][0]<t)i++
  const [a,b]=[course[i-1],course[i]],raw=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
  // Gravity on the chute, steady steps elsewhere.
  const k=i===6?raw*raw*.65+raw*.35:raw,at=(n:1|2|3)=>a[n]+(b[n]-a[n])*k
  const climb=i<4?.05*Math.abs(Math.sin(t*9)):0
  return {x:at(1),y:at(2)+climb,z:at(3),stage:i<4?'up' as const:i<6?'top' as const:'down' as const}
}
