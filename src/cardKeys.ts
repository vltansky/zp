import {telemetry} from './telemetry.ts'

/** A key meant for the game: no field, no dialog, no shortcut of the browser. */
export const plainKey=(e:KeyboardEvent)=>!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&
  !(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,dialog,[contenteditable=true]'))&&!document.querySelector('dialog[open]')

// On a computer the mouse turns the view and has no pointer, so every button
// over the running game needs a key. A cap drawn here is both the label and the
// shortcut: the key works exactly while its cap can be seen.
const names={Backspace:'⌫',KeyB:'B',KeyY:'Y',Digit1:'1',Digit2:'2',Digit3:'3',Digit4:'4',Digit5:'5',Digit6:'6',Digit7:'7'} as const
export type CardKey=keyof typeof names
export const keyCap=(key:CardKey,touch:boolean)=>touch?'':'<kbd data-press="'+key+'">'+names[key]+'</kbd>'
/** The cross of a card. Phones get the cross alone. */
export const closeMark=(touch:boolean)=>'<span aria-hidden="true">×</span>'+keyCap('Backspace',touch)

const seen=(e:Element)=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})
// These answer Y themselves and come before a chip.
const ownY='#event,#events,#voiceHint,#fairHint'
function press(e:KeyboardEvent){
  if(!(e.code in names)||!plainKey(e)||document.querySelector('#chooser:not([hidden]),#voicePeople:not([hidden])'))return
  if(e.code==='KeyY'&&([...document.querySelectorAll(ownY)].some(seen)||document.querySelector('#alternate:not([hidden])')))return
  const caps=[...document.querySelectorAll('kbd[data-press="'+e.code+'"]')].filter(seen)
  // Cards close before the key takes the mark off the map.
  const button=(caps.find(c=>!c.closest('#goal'))??caps[0])?.closest('button')
  if(!button)return
  e.preventDefault();e.stopImmediatePropagation()
  telemetry?.used('card-key',(button.closest('[id]')?.id??'card')+'-'+names[e.code as CardKey])
  button.click()
}
if(typeof document!=='undefined')window.addEventListener('keydown',press,true)
