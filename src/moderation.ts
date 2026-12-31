import {decimal,tr} from './i18n.ts'
import {icon} from './controlIcons.ts'
import {markRole} from './cityHud.ts'
import type {Role} from './roleBadge.ts'
import type {Act} from './cityWire.ts'
import type {Controls} from './control.ts'

// `name` is the relay's own name of a guest, `label` what everyone reads.
export type Suspect={name:string;label:string;role?:Role;metres?:number}

// The list of players for an admin. It only asks: the relay decides who may act.
export function moderation(ui:Controls,players:()=>Suspect[],act:(name:string,act:Act)=>boolean){
  const dialog=document.createElement('dialog')
  dialog.id='moderation'
  dialog.setAttribute('aria-labelledby','moderationTitle')
  dialog.innerHTML=`
    <header><h2 id="moderationTitle">${tr('Гравці в місті')}</h2>
    <button type="button" data-close aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <p>${tr('Обидві дії діють 30 хвилин. Найближчі гравці вгорі.')}</p>
    <input type="search" aria-label="${tr('Знайти гравця')}" placeholder="${tr('Знайти гравця')}" autocomplete="off">
    <ul></ul>`
  document.getElementById('ui')!.append(dialog)
  const search=dialog.querySelector('input')!,list=dialog.querySelector('ul')!
  let paused=false
  function choice(name:string,label:string,text:string,what:Act){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=text
    button.setAttribute('aria-label',text+' · '+label)
    let armed=0
    // The first press only asks, so a slip on a phone removes nobody.
    button.onclick=()=>{
      if(!armed){
        button.textContent=tr('Точно?')
        button.dataset.armed=''
        armed=window.setTimeout(()=>{armed=0;button.textContent=text;delete button.dataset.armed},4000)
        return
      }
      clearTimeout(armed)
      armed=0
      button.textContent=text
      delete button.dataset.armed
      if(!act(name,what))ui.toast(tr('Немає зв’язку'))
    }
    return button
  }
  function row({name,label,role,metres}:Suspect){
    const item=document.createElement('li'),who=document.createElement('bdi'),far=document.createElement('small')
    item.dataset.name=name
    who.textContent=label
    markRole(who,role)
    if(metres!==undefined)far.textContent=metres<1000?Math.round(metres)+tr(' м'):decimal((metres/1000).toFixed(1))+tr(' км')
    item.append(who,far)
    if(role!=='admin')item.append(choice(name,label,tr('Вимкнути чат'),'mute'),choice(name,label,tr('Прибрати з міста'),'remove'))
    return item
  }
  function filter(){
    const text=search.value.trim().toLowerCase()
    for(const item of list.children as HTMLCollectionOf<HTMLElement>)item.hidden=!item.firstChild!.textContent!.toLowerCase().includes(text)
  }
  search.oninput=filter
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    list.replaceChildren()
    ui.paused=paused||!!document.querySelector('dialog[open]')
    ui.last=0
  })
  return {
    open(){
      if(dialog.open||document.querySelector('dialog[open]'))return
      if(document.pointerLockElement)document.exitPointerLock()
      ui.release()
      paused=ui.paused
      ui.paused=true
      search.value=''
      const people=players().sort((a,b)=>(a.metres??Infinity)-(b.metres??Infinity))
      list.replaceChildren(...people.map(row))
      if(!people.length)list.textContent=tr('Крім вас, у місті нікого немає.')
      dialog.showModal()
    },
    // Someone left while the list was open.
    gone(name:string){
      for(const item of list.children as HTMLCollectionOf<HTMLElement>)if(item.dataset.name===name){item.remove();break}
    },
    close(){if(dialog.open)dialog.close()}
  }
}
