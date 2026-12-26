import {nameField,savedStart} from './playerProfile.ts'
import {icon} from './controlIcons.ts'
import {transports} from './transport.ts'
import {winter} from './season.ts'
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

export function welcome(models:string[],touch:boolean,home:Place,school:Place,april:Place,profile:{nick:string;setNick:(s:string)=>void;settings:()=>void;tour:()=>void},search:()=>void,start:(places:Places,mode:Mode,from:'home'|'april')=>void){
  const dialog=document.createElement('dialog')
  dialog.id='welcome'
  dialog.setAttribute('aria-labelledby','tripTitle')
  document.getElementById('ui')!.append(dialog)
  const fields=[['home','Дім',home.name],['school','Школа',school.name],['work','Робота','Без зупинки']] as const
  const places:Places={}
  let from:'home'|'april'=savedStart()
  let editing:keyof Places|undefined
  dialog.onkeydown=e=>e.stopPropagation()
  function page(step:number,title:string,note:string){
    dialog.innerHTML=`<header>ЗАПОРІЖЖЯ  ·  ${winter?'НОВИЙ 2016 РІК':'ЛІТО 2016'}<button>Пропустити</button></header>
      <h2 id="tripTitle">${title}</h2><p></p><div role="status"></div><section></section><footer></footer>`
    dialog.querySelector('p')!.textContent=note
    dialog.querySelector('button')!.onclick=()=>dialog.close()
    const footer=dialog.querySelector('footer')!
    if(step)button(footer,'← Назад',step===1?begin:step===2?addresses:transport)
    dialog.scrollTop=0
    return dialog.querySelector('section')!
  }
  function button(parent:HTMLElement,html:string,click:()=>void){
    const b=document.createElement('button')
    b.innerHTML=html;b.onclick=click;parent.append(b)
    return b
  }
  function begin(){
    const list=page(0,'Вітаємо в Запоріжжі!','Поглянь на місто з висоти або обери, звідки почати гру.')
    const tour=button(list,icon('play')+'<b>Автопроліт містом</b><small>8 місць від Хортиці до «Райдуги» · без керування</small>',profile.tour)
    tour.className='tourStart'
    list.insertAdjacentHTML('beforeend','<label>Нік у грі<input class="nick" maxlength="20" placeholder="Гість" autocomplete="off"></label><small>Інші гравці бачитимуть твій нік.</small>')
    nameField(list.querySelector('input')!,profile.nick,profile.setNick)
    for(const id of ['home','april'] as const){
      const b=button(list,icon('map')+'<b></b><span></span>',()=>{from=id;addresses()})
      b.querySelector('b')!.textContent=id==='home'?'Від дому':april.name
      b.querySelector('span')!.textContent=id==='home'?'Обрати адресу →':'На проспекті →'
      if(id===from)b.className='preferred'
    }
    button(dialog.querySelector('footer')!,icon('settings')+'Налаштування',profile.settings)
  }
  function addresses(){
    const list=page(1,from==='home'?'Старт від дому':april.name,'Обери знайомі місця або залиш готовий маршрут. Власні адреси діють лише до перезавантаження.')
    for(const [key,name,hint] of fields){
      if(key==='home'&&from==='april')continue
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
      button(list,icon(id)+'<b>'+name+'</b><span>'+hint+'</span>',()=>id==='car'?cars():start(places,id==='walk'?'foot':'stork',from))
    }
  }
  function cars(){
    const list=page(3,'Твоє авто','Обери машину, щоб вирушити до школи.')
    list.className='garage'
    for(const t of transports(models)){
      const i=t.model
      if(i===undefined)continue
      const b=button(list,'<img alt=""><b></b><small>'+t.note+'</small>',()=>start(places,i,from))
      b.querySelector('img')!.src=photos[i]
      b.querySelector('b')!.textContent=t.name
    }
  }
  return {dialog,begin,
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
