import {driveMenu,type DriveItem} from '../driveMenu.ts'
import {foodPhotos} from '../retailMarks.ts'
import {tr} from '../i18n.ts'
import {left} from './wallet.ts'

function itemName(item:DriveItem){
  return item.id==='burger'?tr('Бургер'):item.id==='fries'?tr('Картопля фрі'):tr('Кава')
}

export function driveDialog(choose:(item:DriveItem)=>void){
  const dialog=document.createElement('dialog')
  dialog.id='driveMenu'
  dialog.setAttribute('aria-labelledby','driveTitle')
  dialog.innerHTML=`<header><strong id="driveTitle">${tr('МакДрайв')}</strong><span>${tr('Баланс')} · ${left()}${tr(' грн')}</span><button aria-label="${tr('Закрити')}">×</button></header>
    <div></div><footer><span><kbd>1–3</kbd> <kbd>← →</kbd> ${tr('Вибрати')}</span><span><kbd>Enter</kbd> ${tr('Замовити')}</span><span><kbd>Esc</kbd> ${tr('Закрити')}</span></footer>`
  const list=dialog.querySelector('div')!
  const cards=driveMenu.map((item,i)=>{
    const card=document.createElement('button')
    card.innerHTML=`<img alt=""><kbd>${i+1}</kbd><b>${itemName(item)}</b><span>${item.price}${tr(' грн')}</span>`
    card.querySelector('img')!.src=foodPhotos[item.id]
    card.onclick=()=>{
      if(!dialog.open)return
      dialog.close()
      choose(item)
    }
    list.append(card)
    return card
  })
  dialog.querySelector('button')!.onclick=()=>dialog.close()
  // Keep Enter, digits and steering keys away from the car while choosing.
  dialog.onkeydown=e=>{
    e.stopPropagation()
    if(e.ctrlKey||e.altKey||e.metaKey||e.key==='Tab')return
    const i=cards.findIndex(c=>c===document.activeElement)
    const number=/^(?:Digit|Numpad)([1-3])$/.exec(e.code)
    if(e.key==='Escape')dialog.close()
    else if(number)cards[Number(number[1])-1].focus()
    else if(e.key==='ArrowRight'||e.key==='ArrowDown')cards[(i+1)%cards.length].focus()
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp')cards[(i+cards.length-1)%cards.length].focus()
    else if((e.key==='Enter'||e.key===' ')&&!e.repeat)(document.activeElement as HTMLButtonElement).click()
    e.preventDefault()
  }
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog)
  dialog.showModal()
  cards[0].focus()
}
