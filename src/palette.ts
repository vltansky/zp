import {playSeconds} from './playRewards.ts'
import {tr} from './i18n.ts'

// Colours a player gives to a car. Other players receive the place in this
// list, see sharedRide.ts, so only append. Place 0 is the factory colour.
// Common enamels of Soviet and Ukrainian cars. The names say only the colour.
export const colours:readonly {id:string;name:string;hex:number;seconds?:number;streak?:number}[]=[
  {id:'white',name:tr('Біла'),hex:0xd9dad3},{id:'silver',name:tr('Срібляста'),hex:0xa9adb0},{id:'grey',name:tr('Сіра'),hex:0x4a4d52},{id:'black',name:tr('Чорна'),hex:0x17181a},
  {id:'beige',name:tr('Бежева'),hex:0xc9b991},{id:'yellow',name:tr('Жовта'),hex:0xfdc900},{id:'orange',name:tr('Помаранчева'),hex:0xc4541a},{id:'red',name:tr('Червона'),hex:0xa3201a},
  {id:'cherry',name:tr('Вишнева'),hex:0x4f1420},{id:'sky',name:tr('Блакитна'),hex:0x5d9fc4},{id:'blue',name:tr('Синя'),hex:0x1f3f7d},{id:'teal',name:tr('Бірюзова'),hex:0x2f7f80},
  {id:'green',name:tr('Темно-зелена'),hex:0x23422f},{id:'olive',name:tr('Оливкова'),hex:0x5c6036},
  {id:'mint',name:tr('М’ятна'),hex:0x78e0b3,seconds:playSeconds.mint},
  {id:'purple',name:tr('Темно-фіолетова'),hex:0x582392,seconds:playSeconds.purple},
  {id:'gold',name:tr('Золотиста'),hex:0xdda438,seconds:playSeconds.gold},
  {id:'pearl',name:tr('Перлинна'),hex:0xfae4ef,seconds:playSeconds.pearl},
  // For seven daily tasks in a row.
  {id:'coral',name:tr('Коралова'),hex:0xe8705a,streak:7},
]
// Every car of the menu in its order, with the factory colour of its swatch.
export const factory:readonly [key:string,hex:number][]=[
  ['2107',0xc2ac8a],['2109',0x852124],['tavria',0x7c9790],['nexia',0x39435a],['zaz968',0x299cdb],['zaz965',0xfdc900],['lanos',0xb6941a],
  ['2104',0x5d84a3],['2101',0xefeee9],['octavia',0xa9adb0],['aveo',0xa9adb0],['bmwm5',0x1b2a4a],['audirs6',0x8f959b]
]

export const coloursKey='zp-car-colours'
export function readColours(text:string|null|undefined,purse?:string|null):{[car:string]:string}{
  const read=(s:string|null|undefined):{[k:string]:unknown}=>{
    try{const data:unknown=JSON.parse(s??'');return data&&typeof data==='object'?data as {[k:string]:unknown}:{}}catch{return {}}// Nothing saved, or edited by hand.
  }
  if(text)return Object.fromEntries(Object.entries(read(text)).filter((e):e is [string,string]=>factory.some(f=>f[0]===e[0])&&colours.some(c=>c.id===e[1])))
  // Paint once came from the shop, one for three cars at a time.
  const {paint}=read(purse),id=typeof paint==='string'?paint.replace('paint-',''):''
  return colours.some(c=>c.id===id)?{tavria:id,zaz965:id,lanos:id}:{}
}
