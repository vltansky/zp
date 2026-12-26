import {icon} from './controlIcons.ts'
import {transports} from './transport.ts'
import type {Place} from './types.ts'
import type {Hit} from './addressSearch.ts'
import type {Places} from './firstTrip.ts'
import classic from '../assets/garage-0.webp'
import samara from '../assets/garage-1.webp'
import tavria from '../assets/garage-2.webp'
import nexia from '../assets/garage-3.webp'
import zaz968 from '../assets/garage-4.webp'
import zaz965 from '../assets/garage-5.webp'

const photos=[classic,samara,tavria,nexia,zaz968,zaz965]
type Mode=number|'foot'|'stork'

export function welcome(models:string[],touch:boolean,home:Place,school:Place,search:()=>void,start:(places:Places,mode:Mode)=>void){
  const dialog=document.createElement('dialog')
  dialog.id='welcome'
  dialog.setAttribute('aria-labelledby','tripTitle')
  document.getElementById('ui')!.append(dialog)
  const fields=[['home','Дім',home.name],['school','Школа',school.name],['work','Робота','Без зупинки']] as const
  const places:Places={}
  let editing:keyof Places|undefined
  dialog.onkeydown=e=>e.stopPropagation()
  function page(step:number,title:string,note:string){
    dialog.innerHTML=`<header>ЗАПОРІЖЖЯ  ·  ЛІТО 2016<button>Пропустити</button></header>
      <h2 id="tripTitle">${title}</h2><p></p><div role="status"></div><section></section><footer></footer>`
    dialog.querySelector('p')!.textContent=note
    dialog.querySelector('button')!.onclick=()=>dialog.close()
    const footer=dialog.querySelector('footer')!
    if(step>1)button(footer,'← Назад',step===2?addresses:transport)
    dialog.scrollTop=0
    return dialog.querySelector('section')!
  }
  function button(parent:HTMLElement,html:string,click:()=>void){
    const b=document.createElement('button')
    b.innerHTML=html;b.onclick=click;parent.append(b)
    return b
  }
  function addresses(){
    const list=page(1,'Твоє Запоріжжя','Звідки почнемо? Обери знайомі місця або залиш готовий маршрут. Після перезавантаження адреси зникнуть.')
    for(const [key,name,hint] of fields){
      const row=document.createElement('div')
      const b=button(row,icon('search')+'<b>'+name+'</b><span></span>',()=>{editing=key;search()})
      b.querySelector('span')!.textContent=places[key]?.label??hint
      if(places[key])button(row,icon('close'),()=>{delete places[key];addresses()}).setAttribute('aria-label','Скинути · '+name)
      list.append(row)
    }
    button(dialog.querySelector('footer')!,'Обрати транспорт →',transport).className='next'
  }
  function transport(){
    const list=page(2,'Як рушимо?',(places.school?.label??school.name)+(places.work?' → Робота':'')+' → Шаурма → Пиво в «Думці»')
    for(const [id,name,hint] of [
      ['car','За кермом',touch?'Педалі й кермо':'WASD або стрілки'],
      ['stork','Лелекою',touch?'Джойстик і кнопки висоти':'A D · Пробіл вище · Q піке'],
      ['walk','Пішки',touch?'Лівий джойстик':'WASD · Shift біг']
    ]){
      button(list,icon(id)+'<b>'+name+'</b><span>'+hint+'</span>',()=>id==='car'?cars():start(places,id==='walk'?'foot':'stork'))
    }
  }
  function cars(){
    const list=page(3,'Твоє авто','Обери машину, щоб вирушити до школи.')
    list.className='garage'
    for(const t of transports(models)){
      const i=t.model
      if(i===undefined)continue
      const b=button(list,'<img alt=""><b></b><small>'+t.note+'</small>',()=>start(places,i))
      b.querySelector('img')!.src=photos[i]
      b.querySelector('b')!.textContent=t.name
    }
  }
  return {dialog,addresses,
    status(text:string){dialog.querySelector('[role=status]')!.textContent=text},
    resetSearch(){editing=undefined},
    select(hit:Hit){
      if(!editing||!dialog.open)return false
      places[editing]=hit
      editing=undefined
      addresses()
      return true
    }}
}
