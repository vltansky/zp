import {tr} from './i18n.ts'
import {icon} from './controlIcons.ts'
import {players} from './cityHud.ts'
import {cities,citiesPath} from './cityWire.ts'
import type {Controls} from './control.ts'

export type Cities={seats:number;online:number[]}
const patience=4000,refresh=5000
// The last server is where idle players wait. New players reach it only when all others are full.
export const idleCity=cities

export async function askCities(address:string,ask:typeof fetch=fetch):Promise<Cities|undefined>{
  try{
    const reply=await ask(new URL(citiesPath,address.replace(/^ws/,'http')),{signal:AbortSignal.timeout(patience)})
    if(!reply.ok)return
    const {seats,online}=await reply.json() as Partial<Cities>
    if(Number.isInteger(seats)&&seats!>0&&Array.isArray(online)&&online.every(n=>Number.isInteger(n)&&n>=0))return {seats:seats!,online}
  }catch{/* The caller shows that the list is unavailable. */}
}
// Cities with people. The player's own stays even when the shared count is a few seconds old.
// Nobody plays on the waiting server, so it is not offered.
export function shownCities(online:readonly number[],own?:number){
  return online.map((_,i)=>i+1).filter(n=>n===own||online[n-1]&&n!==idleCity)
}

// The list of servers. It only asks for a move, the relay decides who gets a seat.
export function cityServers(ui:Controls,address:string,own:()=>number|undefined,move:(city:number)=>void){
  const dialog=document.createElement('dialog')
  dialog.id='servers'
  dialog.setAttribute('aria-labelledby','serversTitle')
  dialog.innerHTML=`
    <header><h2 id="serversTitle">${tr('Сервери')}</h2><span></span>
    <button type="button" data-close aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <p role="status"></p><ul></ul>`
  document.getElementById('ui')!.append(dialog)
  const total=dialog.querySelector('span')!,status=dialog.querySelector('p')!,list=dialog.querySelector('ul')!
  let paused=false,timer=0,known=false
  function row(n:number,online:number,seats:number){
    const item=document.createElement('li'),name=document.createElement('b'),bar=document.createElement('i'),count=document.createElement('small')
    name.textContent=String(n)
    bar.style.setProperty('--full',Math.min(1,online/seats)*100+'%')
    count.textContent=online+' / '+seats
    item.append(name,bar,count)
    if(n===own()||online>=seats){
      const state=document.createElement('em')
      state.textContent=n===own()?tr('Ви тут'):tr('Повний')
      if(n===own())item.setAttribute('aria-current','true')
      item.append(state)
    }else{
      const button=document.createElement('button')
      button.type='button'
      button.textContent=tr('Перейти')
      button.setAttribute('aria-label',tr('Перейти')+' · '+tr('Сервер')+' '+n)
      button.dataset.city=String(n)
      button.onclick=()=>{dialog.close();move(n)}
      item.append(button)
    }
    return item
  }
  async function load(){
    const cities=await askCities(address)
    if(!dialog.open)return
    clearTimeout(timer)
    timer=window.setTimeout(load,refresh)
    // One lost answer keeps the last list, it is only a few seconds old.
    if(!cities){
      if(!known)status.textContent=tr('Не вдалося отримати список. Пробуємо ще раз…')
      return
    }
    known=true
    status.textContent=''
    total.textContent=tr('Грають')+' '+cities.online.reduce((a,b)=>a+b,0)
    // A refresh replaces the rows, so the keyboard keeps its place by city.
    const focused=(document.activeElement as HTMLElement|null)?.dataset.city
    list.replaceChildren(...shownCities(cities.online,own()).map(n=>row(n,cities.online[n-1]||1,cities.seats)))
    if(focused)list.querySelector<HTMLElement>(`[data-city="${focused}"]`)?.focus()
  }
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    clearTimeout(timer)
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
      known=false
      total.textContent=''
      list.replaceChildren()
      status.textContent=tr('Завантаження…')
      dialog.showModal()
      void load()
    },
    close(){if(dialog.open)dialog.close()}
  }
}
// What a player reads on entering a server by choice or because the first is full.
export function arrival(city:number,online:number,wanted?:number){
  const here=tr('зараз')+' '+players(online)+'.'
  return wanted&&wanted!==city?tr('Сервер')+' '+wanted+' '+tr('заповнений, ви на сервері')+' '+city+', '+here:
    tr('Ви на сервері')+' '+city+', '+here
}
