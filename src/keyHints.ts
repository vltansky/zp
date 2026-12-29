// The key line at the bottom of the desktop screen, and the names of the
// round buttons on a phone. Both follow what the player is doing right now.
export type HintMode='foot'|'car'|'swim'|'passenger'|'guest'|'none'
type Row=[keys:string,what:string]
const rows:Record<Exclude<HintMode,'none'>,Row[]>={
  foot:[['W A S D','Рух'],['Shift','Біг'],['Пробіл','Стрибок'],['F','Авто'],['V','Транспорт'],['M','Мапа']],
  car:[['W S','Газ · гальмо'],['A D','Кермо'],['Z','Салон'],['Shift','Нітро'],['Пробіл','Ручник'],['J','Перегони'],['F','Вийти'],['V','Транспорт']],
  swim:[['W A S D','Плисти'],['Shift','Кроль'],['E','На берег']],
  passenger:[['F','Вийти'],['Миша','Огляд']],
  guest:[['E','Вийти'],['Миша','Огляд']]
}
const all:Row=['K','Усі клавіші']
type State={drive:boolean;swim?:unknown;seat?:unknown;trip?:unknown;ride?:unknown;clubAction?:unknown;craft?:{active?:unknown}}
// Boats, the helicopter and the stork carry their keys on their own panel.
export function hintMode(p:State):HintMode{
  if(p.craft?.active||p.seat||p.clubAction)return 'none'
  if(p.trip)return 'guest'
  if(p.ride)return 'passenger'
  return p.drive?'car':p.swim?'swim':'foot'
}
export const hintRows=(mode:HintMode,open:boolean):Row[]=>open&&mode!=='none'?[...rows[mode],all]:[all]

// The keys stay for a while after every change, then shrink to one key that
// opens the full list. A phone names its buttons the first few times.
const shownFor=16_000,lessons=3
const storageKey='zp-taught-buttons'
export function keyHints(line:HTMLElement,touch:boolean){
  let mode:HintMode|undefined,since=0,open:boolean|undefined,naming=false
  let taught:Record<string,number>={}
  try{taught=JSON.parse(localStorage.getItem(storageKey)??'{}')??{}}catch{/* Blocked or damaged storage: teach again. */}
  return (next:HintMode,now:number,keep:boolean)=>{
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
    if(!changed&&wide===open)return
    open=wide
    line.classList.toggle('brief',!wide||next==='none')
    line.innerHTML=hintRows(next,wide).map(([keys,what])=>'<span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+' '+what+'</span>').join('')
  }
}
