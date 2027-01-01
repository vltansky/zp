import {tr} from './i18n.ts'
import {districts,isDistrict,type District} from './publicStyle.ts'
import {readSave,writeSave} from './playerSave.ts'
import {telemetry} from './telemetry.ts'

// The badge is a voluntary affiliation, independent of location and home.
const labels:Record<District,[string,string,string]>={
  baburka:[tr('Бабурка'),tr('ББ'),'#7646b7'],kosmos:[tr('Космос'),tr('КО'),'#225bb5'],
  shevchyk:[tr('Шевчик'),tr('ШВ'),'#b74431'],sotsmisto:[tr('Соцмісто'),tr('СМ'),'#23664c'],
  center:[tr('Центр'),tr('ЦТ'),'#b33a76'],pisky:[tr('Піски'),tr('ПС'),'#945311'],
  osypenko:[tr('Осипенківський'),tr('ОС'),'#27527c'],pavlo:[tr('Павло-Кічкас'),tr('ПК'),'#4c5268'],
  borodyn:[tr('Бородинський'),tr('БР'),'#016863'],velykyi:[tr('Великий Луг'),tr('ВЛ'),'#447029'],
  zavod:[tr('Заводський'),tr('ЗВ'),'#94352b'],voznesenka:[tr('Вознесенка'),tr('ВЗ'),'#5f479a'],
}
export const districtLabel=(id:District)=>labels[id]
export const styleChanged='zp-style-changed'
let current:District|undefined
export const district=()=>current
export function districtPicker(host:HTMLElement){
  const label=document.createElement('label'),select=document.createElement('select'),tag=document.createElement('b')
  label.className='districtPick'
  label.append(tr('Значок і наліпка району'),tag,select)
  select.add(new Option(tr('Без району'),''))
  for(const id of districts)select.add(new Option(labels[id][0],id))
  host.after(label)
  function refresh(){
    try{
      const value=readSave('zp-district')
      current=isDistrict(value)?value:undefined
    }catch{/* Keep the in-session choice if storage is blocked. */}
    select.value=current??''
    tag.hidden=!current
    if(current){tag.textContent=labels[current][1];tag.style.background=labels[current][2]}
  }
  select.onchange=()=>{
    try{
      writeSave('zp-district',select.value)
      telemetry?.used(select.value?'reward-equip':'reward-remove','district')
      refresh()
      window.dispatchEvent(new Event(styleChanged))
    }catch{telemetry?.used('reward-failed','district');select.value=current??'';tag.hidden=false;tag.textContent=tr('Не збережено')}
  }
  refresh()
  return refresh
}
