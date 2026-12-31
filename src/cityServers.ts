import {tr} from './i18n.ts'
import {icon} from './controlIcons.ts'
import {players} from './cityHud.ts'
import {askCities,shownCities} from './cityList.ts'

const refresh=5000

// The list of servers, opened from the settings, which keep the game paused. It only asks for a move, the relay decides who gets a seat.
export function cityServers(address:string,own:()=>number|undefined,move:(city:number)=>void){
  const dialog=document.createElement('dialog')
  dialog.id='servers'
  dialog.setAttribute('aria-labelledby','serversTitle')
  dialog.innerHTML=`
    <header><h2 id="serversTitle">${tr('Сервери')}</h2><span></span>
    <button type="button" data-close aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <p role="status"></p><ul></ul>`
  document.getElementById('ui')!.append(dialog)
  const total=dialog.querySelector('span')!,status=dialog.querySelector('p')!,list=dialog.querySelector('ul')!
  // The row in the settings. Without a number it hides: solo, tabs or a relay without a choice.
  const option=document.getElementById('serverOption')!,change=option.querySelector('button')!
  let timer=0,known=false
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
      button.onclick=()=>{
        dialog.close()
        // The answer about the new server is a message over the city.
        document.querySelector<HTMLDialogElement>('#settings[open]')?.close()
        move(n)
      }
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
  dialog.addEventListener('close',()=>clearTimeout(timer))
  function open(){
    if(dialog.open)return
    known=false
    total.textContent=''
    list.replaceChildren()
    status.textContent=tr('Завантаження…')
    dialog.showModal()
    void load()
  }
  change.onclick=open
  return {
    show(city?:number){
      option.hidden=!city
      change.textContent=city+' · '+tr('Змінити')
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
