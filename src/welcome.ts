import {nameField,savedStart} from './playerProfile.ts'
import {icon} from './controlIcons.ts'
import {placeName,tr} from './i18n.ts'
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

import estate from '../assets/garage-6.webp'
import saloon from '../assets/garage-7.webp'
import octavia from '../assets/garage-8.webp'

const photos=[classic,samara,tavria,nexia,zaz968,zaz965,estate,saloon,octavia]
type Mode=number|'foot'|'stork'
type Profile={nick:string;setNick:(s:string)=>void;tour:()=>void;mode:Mode}

// The player's own route on one page: where from, where to, on what. Every choice
// has an answer already, so «Поїхали» works at once. New players never have to
// see it: they start at the wheel and the lesson in src/lesson.ts teaches the rest.
export function welcome(models:string[],home:Place,school:Place,april:Place,profile:Profile,search:()=>void,start:(places:Places,mode:Mode,from:'home'|'april')=>void){
  const dialog=document.createElement('dialog')
  dialog.id='welcome'
  dialog.setAttribute('aria-labelledby','tripTitle')
  document.getElementById('ui')!.append(dialog)
  const fields=[['home',tr('Дім'),placeName(home.name)],['school',tr('Школа'),placeName(school.name)],['work',tr('Робота'),tr('Без зупинки')]] as const
  const places:Places={}
  let from:'home'|'april'=savedStart(),mode:Mode=2
  let editing:keyof Places|undefined
  dialog.onkeydown=e=>e.stopPropagation()
  function button(parent:Element,html:string,click:()=>void){
    const b=document.createElement('button')
    b.type='button';b.innerHTML=html;b.onclick=click;parent.append(b)
    return b
  }
  function begin(){
    mode=profile.mode
    dialog.innerHTML=`<header><h2 id="tripTitle">${tr('Мій маршрут')}</h2></header>
      <div class="scroll"><h3>${tr('Звідки')}</h3><div class="from"></div><div class="stops"></div>
      <h3>${tr('На чому')}</h3><div class="garage"></div>
      <label>${tr('Нік у грі')}<input class="nick" maxlength="20" placeholder="${tr('Гість')}" autocomplete="off"></label></div>
      <footer><div role="status"></div></footer>`
    button(dialog.querySelector('header')!,icon('close'),()=>dialog.close()).setAttribute('aria-label',tr('Закрити'))
    nameField(dialog.querySelector('input')!,profile.nick,profile.setNick)
    const footer=dialog.querySelector('footer')!
    const go=button(footer,tr('Поїхали'),()=>start(places,mode,from))
    go.className='next';go.autofocus=true
    button(footer,icon('play')+tr('Автопроліт містом'),profile.tour).className='tourStart'
    stops();garage()
  }
  function stops(){
    const origin=dialog.querySelector('.from')!,list=dialog.querySelector('.stops')!
    origin.replaceChildren();list.replaceChildren()
    for(const id of ['april','home'] as const)
      button(origin,id==='home'?tr('Від дому'):placeName(april.name),()=>{from=id;stops()}).setAttribute('aria-pressed',String(id===from))
    for(const [key,name,hint] of fields){
      if(key==='home'&&from==='april')continue
      const row=document.createElement('div')
      const b=button(row,icon('search')+'<b>'+name+'</b><span></span>',()=>{editing=key;search()})
      b.querySelector('span')!.textContent=places[key]?.label??hint
      if(places[key])button(row,icon('close'),()=>{delete places[key];stops()}).setAttribute('aria-label',tr('Скинути · ')+name)
      list.append(row)
    }
    const after=document.createElement('p')
    after.textContent=tr('Далі — шаурма й пиво в «Думці»')
    list.append(after)
  }
  function garage(){
    const list=dialog.querySelector('.garage')!
    list.replaceChildren()
    const add=(id:Mode,html:string)=>{
      const b=button(list,html,()=>{
        mode=id
        for(const other of list.children)other.setAttribute('aria-pressed',String(other===b))
      })
      b.setAttribute('aria-pressed',String(id===mode))
      return b
    }
    for(const t of transports(models)){
      if(t.model===undefined)continue
      const b=add(t.model,'<img alt=""><b></b>')
      b.querySelector('img')!.src=photos[t.model]
      b.querySelector('b')!.textContent=t.name
    }
    add('stork',icon('stork')+'<b>'+tr('Лелекою')+'</b>')
    add('foot',icon('walk')+'<b>'+tr('Пішки')+'</b>')
  }
  return {dialog,begin,
    status(text:string){dialog.querySelector('[role=status]')!.textContent=text},
    resetSearch(){editing=undefined},
    select(hit:Hit){
      if(!editing||!dialog.open)return false
      places[editing]=hit
      editing=undefined
      stops()
      return true
    }}
}
