import {districtPicker,styleChanged} from './districtBadge.ts'
import {validDigits} from './publicStyle.ts'
import {telemetry} from './telemetry.ts'
import {tr} from './i18n.ts'
import {playSeconds} from './playRewards.ts'
import {readSave,writeSave} from './playerSave.ts'

const key='zp-plate-digits'
const publicKey='zp-public-plate'
let shared=false
export const publicDigits=()=>shared?digits:''
let digits=''
export const plateDigits=()=>digits

export function platePicker(host:HTMLElement){
  const label=document.createElement('label'),input=document.createElement('input'),note=document.createElement('small')
  label.className='plateDigits'
  input.inputMode='numeric';input.maxLength=4;input.placeholder='0000';input.autocomplete='off'
  note.setAttribute('role','status')
  label.append(tr('Цифри номера авто'),input)
  host.after(label,note)
  const sharing=document.createElement('label'),check=document.createElement('input')
  sharing.className='plateShare'
  check.type='checkbox'
  sharing.append(check,tr('Показувати номер іншим гравцям'))
  note.after(sharing)
  const badge=districtPicker(sharing)
  check.onchange=()=>{
    try{
      writeSave(publicKey,check.checked?'1':'')
      shared=check.checked
      telemetry?.used(shared?'reward-equip':'reward-remove','public-plate')
      window.dispatchEvent(new Event(styleChanged))
    }catch{telemetry?.used('reward-failed','public-plate');check.checked=shared;note.textContent=tr('Не вдалося зберегти номер')}
  }
  input.oninput=()=>{
    const value=input.value
    if(value&&!validDigits(value)){note.textContent=tr('Введіть чотири цифри');return}
    try{
      writeSave(key,value)
      digits=value
      telemetry?.used(value?'reward-equip':'reward-remove','plate')
      window.dispatchEvent(new Event(styleChanged))
      note.textContent=value?tr('Номер збережено'):tr('Заводський номер')
    }catch{telemetry?.used('reward-failed','plate');note.textContent=tr('Не вдалося зберегти номер')}
  }
  return (seconds:number)=>{
    label.hidden=seconds<playSeconds.plate
    note.textContent=''
    try{
      const value=readSave(key)??''
      digits=!label.hidden&&validDigits(value)?value:''
    }catch{/* Storage is unavailable. Keep the current plate. */}
    try{shared=readSave(publicKey)==='1'}catch{shared=false}
    check.checked=shared
    sharing.hidden=label.hidden
    badge()
    input.value=digits
  }
}
