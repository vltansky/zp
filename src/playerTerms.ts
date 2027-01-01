import {tr} from './i18n.ts'

// Both app stores want players to accept the rules before they write, speak or publish.
// The full text is docs/terms.md. Raise the version when its meaning changes: everyone is asked again.
const key='zp-terms',version='1'
export const termsUrl='https://www.vltansky.com/zp/terms/'
let accepted=false
export function agreed(){
  try{accepted||=localStorage.getItem(key)===version}catch{/* Private mode: the answer lasts until a reload. */}
  return accepted
}
export function accept(){
  accepted=true
  try{localStorage.setItem(key,version)}catch{/* session only */}
}
export const termsLink=(text:string)=>`<a href="${termsUrl}" target="_blank" rel="noopener">${text}</a>`

/** Under a nickname field: others see the name, so saving it accepts the same rules. */
export function nickTerms(input:HTMLInputElement){
  const note=document.createElement('small')
  note.className='nickTerms'
  note.innerHTML=tr('Нік бачать усі. Зберігаючи його, ви приймаєте ')+termsLink(tr('умови користування'))+'.'
  const show=()=>{note.hidden=agreed()||!input.value.trim()}
  input.addEventListener('input',show)
  const field=input.closest('label')??input
  field.after(note)
  show()
}
/** The line beside the sign-in buttons. */
export const signInTerms=()=>tr('Входячи, ви приймаєте ')+termsLink(tr('умови користування'))+'.'
