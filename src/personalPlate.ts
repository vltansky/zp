import {tr} from './i18n.ts'
import {playSeconds} from './playRewards.ts'
import {readSave,writeSave} from './playerSave.ts'

const key='zp-plate-digits'
const validDigits=(text:string)=>/^[0-9]{4}$/.test(text)
let digits=''
export const plateDigits=()=>digits

export function platePicker(host:HTMLElement){
  const label=document.createElement('label'),input=document.createElement('input'),note=document.createElement('small')
  label.className='plateDigits'
  input.inputMode='numeric';input.maxLength=4;input.placeholder='0000';input.autocomplete='off'
  note.setAttribute('role','status')
  label.append(tr('Цифри номера авто'),input)
  host.after(label,note)
  input.oninput=()=>{
    const value=input.value
    if(value&&!validDigits(value)){note.textContent=tr('Введіть чотири цифри');return}
    try{
      writeSave(key,value)
      digits=value
      note.textContent=value?tr('Номер збережено'):tr('Заводський номер')
    }catch{note.textContent=tr('Не вдалося зберегти номер')}
  }
  return (seconds:number)=>{
    label.hidden=seconds<playSeconds.plate
    note.textContent=''
    try{
      const value=readSave(key)??''
      digits=!label.hidden&&validDigits(value)?value:''
    }catch{/* Storage is unavailable. Keep the current plate. */}
    input.value=digits
  }
}
