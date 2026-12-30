import {playerStore} from './playerSave.ts'
// Display text only. Guest IDs remain the authority for rides, chat and sync.
export function nickname(value:unknown){
  if(typeof value!=='string')return ''
  return [...value.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.’'-]/gu,'').trim().replace(/ +/g,' ')].slice(0,20).join('')
}
export function savedNick(){
  try{return nickname(playerStore.getItem('zp-nick'))}catch{return ''}
}
export function savedStart(){
  try{if(localStorage.getItem('zp-start')==='home')return 'home'}catch{/* unavailable */}
  return 'april'
}
export function saveStart(place:'april'|'home'){
  try{localStorage.setItem('zp-start',place)}catch{/* this trip still works */}
}

export function nameField(input:HTMLInputElement,value:string,apply:(nick:string)=>void){
  input.value=value
  input.onkeydown=e=>{
    if(e.key==='Escape')return
    e.stopPropagation()
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();input.blur()}
  }
  input.onchange=()=>{
    const nick=input.value=nickname(input.value)
    try{playerStore.setItem('zp-nick',nick)}catch{/* session only */}
    apply(nick)
  }
}
