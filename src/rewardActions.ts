import {tuningAward} from './tuningPanel.ts'
import {recordEligibility} from './tuningEligibility.ts'
import {hasVipFinishPass} from './carTuning.ts'
import type {tuningMenu} from './tuningMenu.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {carIndex} from './carChoice.ts'
import {colours,setCoat,coatOf} from './carCoat.ts'
import {district,styleChanged} from './districtBadge.ts'
import {plateDigits} from './personalPlate.ts'
import {timeAwards} from './playerBadges.ts'
import {activeSeconds,unlimited} from './playRewards.ts'
import {playerStore,readSave,titleKey,writeSave} from './playerSave.ts'
import {telemetry} from './telemetry.ts'

type Award=ReturnType<typeof timeAwards>[number]
function saved(key:string){
  try{return readSave(key)}catch{return null}
}
const seenKey='zp-rewards-seen'
const keyOf=(a:Award)=>a.id.slice(5)
function button(host:HTMLElement,text:string,click:()=>void){
  const b=document.createElement('button')
  b.type='button';b.textContent=text;b.onclick=click
  host.append(b)
  return b
}
export function equipTitle(id:string){
  playerStore.setItem(titleKey,id)
  telemetry?.used(id?'reward-equip':'reward-remove',id||'title')
  window.dispatchEvent(new Event(styleChanged))
}

// Once per game start, before any action here. A restored selection and an
// explicit equip are separate signals. Neither includes the plate or district.
function restored(p:Player){
  const title=saved(titleKey)
  if(title?.startsWith('time-'))telemetry?.used('reward-restored',title)
  if(plateDigits())telemetry?.used('reward-restored','plate')
  if(district())telemetry?.used('reward-restored','district')
  const paint=colours[coatOf(p)-1]
  if(paint?.seconds||paint?.streak)telemetry?.used('reward-restored',paint.id)
}
export function rewardActions(p:Player,refresh:()=>void,available:()=>boolean,tuning:ReturnType<typeof tuningMenu>){
  const settings=document.querySelector<HTMLDialogElement>('#settings')!
  const rail=settings.querySelector('.quickActions')!,pane=settings.querySelector('#pane-transport')!
  const summary=document.createElement('aside'),list=document.createElement('details')
  summary.className='rewardSummary'
  list.className='rewardList'
  rail.after(summary)
  pane.querySelector('.actions')!.after(list)
  const notice=document.createElement('aside')
  notice.className='rewardNotice'
  notice.setAttribute('role','status')
  notice.hidden=true
  document.body.append(notice)
  let timer=0
  const awards=()=>timeAwards(activeSeconds()).filter(a=>a.earned)
  const hide=()=>{notice.hidden=true;clearTimeout(timer)}
  function open(plate=false){
    hide()
    if(!settings.open)document.getElementById('menuBtn')!.click()
    document.getElementById('tab-transport')!.click()
    draw()
    list.open=!plate
    const target=plate?pane.querySelector<HTMLElement>('.plateDigits input'):list.querySelector('summary')
    target?.focus()
    target?.scrollIntoView({block:'nearest'})
    telemetry?.used('reward-open',plate?'plate':'summary')
  }
  function actions(host:HTMLElement,a:Award){
    const key=keyOf(a),n=colours.findIndex(c=>c.id===key)+1
    const title=document.createElement('strong')
    title.textContent=a.title
    const hint=document.createElement('small')
    hint.textContent=a.hint
    if(n)host.style.setProperty('--swatch','#'+colours[n-1].hex.toString(16).padStart(6,'0'))
    const text=document.createElement('div')
    text.append(title,hint)
    host.append(text)
    if(n&&available()){
      const paint=button(host,tr('Пофарбувати'),()=>{
        const previous=coatOf(p),car=carIndex(p),borrowed=p.borrowed
        setCoat(p,n);refresh()
        if(coatOf(p)!==n){telemetry?.used('reward-failed','paint');hint.textContent=tr('Не збережено');return}
        telemetry?.used('reward-equip',key)
        paint.textContent=tr('Скасувати')
        paint.onclick=()=>{
          if(car===carIndex(p)&&borrowed===p.borrowed&&coatOf(p)===n){
            setCoat(p,previous);refresh()
            telemetry?.used('reward-undo',key)
          }
          hide();draw()
        }
      })
      if(coatOf(p)===n){paint.textContent=tr('На авто');paint.disabled=true}
    }
    if(key==='plate')button(host,tr('Номер'),()=>open(true))
    const selected=saved(titleKey)===a.id
    const choose=button(host,selected?tr('Зняти титул'):tr('Обрати титул'),()=>{
      try{equipTitle(selected?'':a.id);hide();draw()}catch{telemetry?.used('reward-failed','title');hint.textContent=tr('Не збережено')}
    })
    choose.setAttribute('aria-pressed',String(selected))
  }
  function draw(){
    const all=awards()
    list.hidden=!all.length
    const heading=document.createElement('summary')
    heading.textContent=tr('Нагороди за час у грі')+' · '+all.length
    list.replaceChildren(heading)
    for(const a of all.reverse()){
      const row=document.createElement('div')
      actions(row,a)
      list.append(row)
    }
    return all
  }
  list.ontoggle=()=>{if(list.open)telemetry?.used('reward-open','list')}
  function pause(){
    summary.hidden=true
    if(!settings.open)return
    hide()
    const all=draw()
    if(settings.classList.contains('inside')&&matchMedia('(max-width:720px) and (orientation:portrait)').matches)return
    if(!all.length||Number(saved(seenKey))>=all.length)return
    summary.replaceChildren()
    const info=document.createElement('strong')
    info.textContent=tr('Нагороди за час у грі')+' · '+all.length
    const latest=document.createElement('small')
    latest.textContent=all[0].title+' · '+all[0].hint
    summary.append(info,latest)
    const done=()=>{
      summary.hidden=true
      try{writeSave(seenKey,String(all.length))}catch{/* Remind again if the device cannot save. */}
    }
    button(summary,tr('Переглянути'),()=>{done();open()})
    button(summary,tr('Пізніше'),()=>{summary.hidden=true;telemetry?.used('reward-later','summary')})
    summary.hidden=false
    telemetry?.used('reward-seen','summary')
  }
  summary.hidden=true
  // Evaluate before the optional share invitation. Two cards at once would
  // push the phone's navigation off screen and bury the new rewards.
  settings.addEventListener('zp-pause',pause)
  window.addEventListener('zp-progress-restored',()=>{refresh();pause()})
  // Only when the role changes: a renewed pass must not redraw what the player is typing.
  let all=unlimited()
  window.addEventListener('zp-badge',()=>{
    if(all===unlimited())return
    all=unlimited()
    if(all)telemetry?.used('reward-unlock','admin')
    refresh()
  })
  window.addEventListener('zp-reward',e=>{
    const a=(e as CustomEvent<Award>).detail
    telemetry?.used('reward-unlock',keyOf(a))
    if(document.hidden||document.querySelector('dialog[open]'))return
    hide()
    notice.removeAttribute('style')
    notice.replaceChildren()
    actions(notice,a)
    button(notice,tr('Пізніше'),hide)
    notice.hidden=false
    timer=window.setTimeout(hide,12000)
    telemetry?.used('reward-seen',keyOf(a))
  })
  window.addEventListener('zp-tuning-unlock',e=>{
    const {target,after,shared}=(e as CustomEvent<{target:number;after:number;shared:boolean}>).detail
    recordEligibility(after,hasVipFinishPass())
    if(document.hidden||document.querySelector('dialog[open]')||!tuning.available())return
    if(!shared){
      hide()
      notice.removeAttribute('style')
      notice.replaceChildren()
      button(notice,tr('Пізніше'),hide)
    }
    const info=document.createElement('div'),title=document.createElement('strong')
    title.textContent=tuningAward(target)
    info.append(title)
    const tryIt=button(notice,tr('Спробувати'),()=>{hide();tuning.open(target)})
    notice.prepend(info,tryIt)
    notice.hidden=false
    clearTimeout(timer)
    timer=window.setTimeout(hide,12000)
    telemetry?.used('reward-seen','tuning-'+target)
  })
  // Sample only active drivers at the existing stats save boundary. A restored
  // swatch alone does not mean that the player actually drove the car.
  window.addEventListener('zp-reward-drive',()=>{
    const paint=colours[coatOf(p)-1]
    if(paint?.seconds||paint?.streak)telemetry?.used('reward-drive',paint.id)
    if(p.borrowed&&!p.borrowed.selected)return
    if(plateDigits())telemetry?.used('reward-drive','plate')
    if(district())telemetry?.used('reward-drive','district')
  })
  try{restored(p)}catch{/* Blocked storage has no previous selection. */}
}
