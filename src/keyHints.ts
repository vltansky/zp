import {tr} from './i18n.ts'
// The key line at the bottom of the desktop screen, and the names of the
// round buttons on a phone. Both follow what the player is doing right now.
export type HintMode='foot'|'car'|'bus'|'tram'|'swim'|'passenger'|'guest'|'none'
type Row=[keys:string,what:string]
const rows:Record<Exclude<HintMode,'none'>,Row[]>={
  foot:[['W A S D',tr('Рух')],[tr('Пробіл'),tr('Стрибок')],['F',tr('Авто')],['G',tr('Помахати')],['V',tr('Транспорт')]],
  car:[['W S',tr('Газ · гальмо')],['A D',tr('Кермо')],['G',tr('Сигнал')],[tr('Пробіл'),tr('Ручник')],['J',tr('Перегони')],['F',tr('Вийти')],['V',tr('Транспорт')]],
  bus:[['W S',tr('Газ · гальмо')],['A D',tr('Кермо')],['G',tr('Сигнал')],['F',tr('Вийти')],['V',tr('Транспорт')]],
  tram:[['W S',tr('Хід · гальмо')],['E',tr('Двері')],['G',tr('Дзвінок')],[tr('Пробіл'),tr('Екстрене гальмо')],['F',tr('Вийти')]],
  swim:[['W A S D',tr('Плисти')],['E',tr('На берег')]],
  passenger:[['F',tr('Вийти')],[tr('Миша'),tr('Огляд')]],
  guest:[['E',tr('Вийти')],[tr('Миша'),tr('Огляд')]]
}
const shift:Partial<Record<HintMode,Row>>={car:['Shift',tr('Нітро')],bus:['Shift',tr('Нітро')],tram:['Shift',tr('Прискорення')],foot:['Shift',tr('Біг')],swim:['Shift',tr('Кроль')]}
const camera:Partial<Record<HintMode,Row>>={car:['Z',tr('Камера')],tram:['Z',tr('Камера')]}
const shortcuts:Row[]=[['P',tr('Фото')],['T',tr('Чат')],['Tab',tr('Рахунок (тримати)')],['M',tr('Мапа')],['K',tr('Усі клавіші')]]
const prompts={rear:['Q',tr('Вид назад')],recover:['X',tr('На дорогу')]} satisfies Record<string,Row>
type Prompt=keyof typeof prompts
export function drivingPrompt(speed:number,now:number,recoverUntil:number):Prompt|undefined{
  return now<recoverUntil?'recover':speed<-.1?'rear':undefined
}
type State={drive:boolean;bulk?:unknown;swim?:unknown;seat?:unknown;trip?:{tram?:{driver?:unknown}};ride?:unknown;clubAction?:unknown;craft?:{active?:unknown}}
// Boats, the helicopter and the stork carry their keys on their own panel.
export function hintMode(p:State):HintMode{
  if(p.craft?.active||p.seat||p.clubAction)return 'none'
  if(p.trip)return p.trip.tram?.driver?'tram':'guest'
  if(p.ride)return 'passenger'
  return p.drive?p.bulk?'bus':'car':p.swim?'swim':'foot'
}
export function hintRows(mode:HintMode,open:boolean,prompt?:Prompt){
  // A driving prompt takes the lesson's place without moving the shortcuts.
  const active=(mode==='car'||mode==='bus')&&prompt
  const context=active?[prompts[active]]:open&&mode!=='none'?rows[mode]:[]
  const action=shift[mode],view=camera[mode]
  return {context,kind:active?'prompt':'lesson',bar:[...action?[action]:[],...view?[view]:[],...shortcuts]}
}

// Mode lessons fade, leaving common shortcuts and any immediate action.
// A phone names its buttons the first few times.
const shownFor=16_000,lessons=3
const storageKey='zp-taught-buttons'
export function keyHints(line:HTMLElement,touch:boolean){
  let mode:HintMode|undefined,since=0,open:boolean|undefined,naming=false
  let previousPrompt:Prompt|undefined
  let taught:Record<string,number>={}
  try{taught=JSON.parse(localStorage.getItem(storageKey)??'{}')??{}}catch{/* Blocked or damaged storage: teach again. */}
  return (next:HintMode,now:number,keep:boolean,prompt?:Prompt)=>{
    const changed=next!==mode
    if(changed){
      mode=next;since=now
      naming=touch&&next!=='guest'&&next!=='passenger'&&(taught[next]??0)<lessons
      if(naming){
        taught[next]=(taught[next]??0)+1
        try{localStorage.setItem(storageKey,JSON.stringify(taught))}catch{/* It will teach again next time. */}
      }
      document.body.classList.toggle('naming',naming)
    }
    const fresh=now-since<shownFor
    if(naming&&!fresh){naming=false;document.body.classList.remove('naming')}
    if(touch)return
    const wide=keep||fresh
    if(!changed&&wide===open&&prompt===previousPrompt)return
    previousPrompt=prompt
    open=wide
    const {context,kind,bar}=hintRows(next,wide,prompt)
    line.innerHTML=(context.length?'<div class="'+kind+'">'+context.map(keyLabel).join('')+'</div>':'')+
      '<div class="shortcuts">'+bar.map(keyLabel).join('')+'</div>'
  }
}

function keyLabel([keys,what]:Row){
  const caps=keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')
  return '<span data-key="'+keys+'">'+caps+' <span>'+what+'</span></span>'
}
