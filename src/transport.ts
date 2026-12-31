import {english,tr} from './i18n.ts'
import {carIndex,profileFor} from './carChoice.ts'
import {rearDriven} from './handling.ts'

// Entries for the V chooser. Walking comes first, then the garage in
// model order, so card n + 2 always drives model n. City transport boards the
// bus or the tram beside the player, or sends a tram to the closest stop. A boat
// out of reach marks the closest one on the map, a helicopter comes over.
export type Transport={kind:'foot'|'car'|'bus'|'boat'|'heli'|'stork';name:string;note:string;icon:string;model?:number}
export const carLabel=(name:string)=>english?tr(name):name.replace(/^VAZ-/,'ВАЗ-')
export function transports(models:string[]):Transport[]{
  return [
    {kind:'foot',name:tr('Пішки'),note:tr('Біг — Shift'),icon:'walk'},
    ...models.map((name,model):Transport=>({kind:'car',name:carLabel(name),note:rearDriven(profileFor(model))?tr('Задній привід'):tr('Передній привід'),icon:'car',model})),
    {kind:'bus',name:tr('Міський транспорт'),note:tr('Маршрут і модель або посадка поруч'),icon:'bus'},
    {kind:'boat',name:tr('Моторний човен'),note:tr('Біля причалів Дніпра'),icon:'boat'},
    {kind:'heli',name:tr('Гелікоптер'),note:tr('Стане поруч із вами'),icon:'heli'},
    {kind:'stork',name:tr('Лелека'),note:tr('Злетіти просто звідси'),icon:'stork'}
  ]
}
export function activeTransport(list:Transport[],p:Parameters<typeof carIndex>[0]&{drive:boolean;trip?:unknown}){
  const i=list.findIndex(t=>p.trip||p.drive&&p.borrowed?.bus?t.kind==='bus':p.drive?t.model===carIndex(p):t.kind==='foot')
  return Math.max(0,i)
}
// Keyboard inside the open chooser. Arrows move the focus and skip
// unavailable cards, digits and Enter pick, Escape or V closes.
type Choice={focus?:number;pick?:number;close?:true}
// Keep 8, 9 and 0 for public transport, boat and helicopter.
export function shortcut(t:Transport,i:number){
  if(t.kind==='car'||t.kind==='foot')return '1234567QASDF'[i]
  return {bus:'8',boat:'9',heli:'0',stork:'L'}[t.kind]
}
export function chooserKey(code:string,focus:number,enabled:boolean[],keys?:string[]):Choice|undefined{
  const n=enabled.length
  if(code==='Escape'||code==='KeyV')return {close:true}
  if(code==='Enter'||code==='NumpadEnter'||code==='Space')return enabled[focus]?{pick:focus}:undefined
  const digit=/^(?:Digit|Numpad)(\d)$/.exec(code)
  if(keys&&(digit||code.startsWith('Key'))){
    const i=keys.indexOf(digit?.[1]??code.slice(3))
    return enabled[i]?{pick:i}:undefined
  }
  if(digit){
    // 0 follows 9 on the keyboard and picks the tenth card.
    const i=(+digit[1]+9)%10
    return i<n&&enabled[i]?{pick:i}:undefined
  }
  const step=code==='ArrowRight'||code==='ArrowDown'||code==='Tab'?1:code==='ArrowLeft'||code==='ArrowUp'?-1:0
  if(!step)return
  for(let k=1;k<=n;k++){
    const i=((focus+step*k)%n+n)%n
    if(enabled[i])return {focus:i}
  }
}
// The dial spans the arcade top speed of 36 m/s with some headroom.
export const dialTop=140
export function speedReadout(speed:number,gear:number){
  const kmh=Math.round(Math.abs(speed)*3.6)
  return {kmh,gear:speed<-.1?'R':kmh?String(gear):'N',dial:Math.min(1,kmh/dialTop)}
}
