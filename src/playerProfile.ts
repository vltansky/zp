import {blockedChat} from './chatFilter.ts'
import {tr} from './i18n.ts'
import {playerStore} from './playerSave.ts'
import {nickTerms} from './playerTerms.ts'
// Display text only. Guest IDs remain the authority for rides, chat and sync.
export function nickname(value:unknown){
  if(typeof value!=='string')return ''
  return [...value.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.’'-]/gu,'').trim().replace(/ +/g,' ')].slice(0,20).join('')
}
// A name saved before the swear filter is dropped too, so its owner can pick another.
export function savedNick(){
  try{
    const nick=nickname(playerStore.getItem('zp-nick'))
    return blockedChat(nick)?'':nick
  }catch{return ''}
}
// Reads the field, saves the name and returns it. A swear word clears the field
// and says why in its placeholder, because a dialog can cover the toast.
export function commitName(input:HTMLInputElement){
  const typed=nickname(input.value),refused=blockedChat(typed),nick=refused?'':typed
  input.value=nick
  if(refused)input.placeholder=tr('Без лайки, будь ласка')
  try{if(refused||nick!==savedNick())playerStore.setItem('zp-nick',nick)}catch{/* session only */}
  return {nick,refused}
}
export function savedStart(){
  try{if(localStorage.getItem('zp-start')==='home')return 'home'}catch{/* unavailable */}
  return 'april'
}
export function saveStart(place:'april'|'home'){
  try{localStorage.setItem('zp-start',place)}catch{/* this trip still works */}
}

export function nameField(input:HTMLInputElement,value:string,apply:(nick:string,refused?:boolean)=>void){
  input.value=value
  nickTerms(input)
  input.onkeydown=e=>{
    if(e.key==='Escape')return
    e.stopPropagation()
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();input.blur()}
  }
  input.onchange=()=>{
    const {nick,refused}=commitName(input)
    apply(nick,refused)
  }
}
