import {keyCap} from './cardKeys.ts'
import {metres} from './navigation.ts'
import {garageAt,nearestGarage,parkedAt} from './tuningGarages.ts'
import type {Point} from './types.ts'
import {sample,tuningPreview} from './tuningPreview.ts'
import {tuningPanel,recordTuning,tuningAward} from './tuningPanel.ts'
import {nextTuning} from './tuning.ts'
import {recordEligibility} from './tuningEligibility.ts'
import {hasVipFinishPass,loadTuning,tuningOf} from './carTuning.ts'
import {carIndex} from './carChoice.ts'
import {coatOf,hexOf,factory} from './carCoat.ts'
import {activeSeconds} from './playRewards.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'
import type {Player} from './motion.ts'
import type {carStage} from './carStage.ts'

export function tuningMenu(host:HTMLElement,p:Player,mark:(point:Point)=>void){
  const details=document.createElement('details'),summary=document.createElement('summary')
  const title=document.createElement('b'),next=document.createElement('span')
  title.textContent=tr('Тюнінг')
  summary.append(title,next)
  details.className='tuningMenu'
  const view=document.createElement('div'),fallback=document.createElement('canvas')
  fallback.width=360;fallback.height=128
  view.className='tuneView'
  let live:ReturnType<typeof carStage>,generation=0
  let draft=0
  const shortcut=document.createElement('button')
  shortcut.type='button'
  shortcut.id='quickTuning'
  shortcut.className='tuneShortcut'
  const label=document.createElement('b'),goal=document.createElement('span')
  label.textContent=title.textContent
  shortcut.append(label,goal)
  const gps=document.createElement('button')
  gps.id='quickGarage';gps.type='button'
  const distance=document.createElement('span')
  gps.append(tr('GPS до СТО'),distance)
  gps.onclick=()=>{
    const g=nearestGarage(p)
    telemetry?.used('garage-quick',g.id)
    mark(g.p)
  }
  function directions(){
    gps.hidden=shortcut.hidden||!!garageAt(p)
    if(gps.hidden)return
    const {name,p:[x,z]}=nearestGarage(p)
    distance.textContent=name+' · '+metres(Math.hypot(x-p.x,z-p.z))
  }
  const panel=tuningPanel(code=>{
    draft=code
    next.textContent=panel.heading.textContent
    const fresh=panel.root.querySelector('[data-fresh]')
    label.textContent=title.textContent+(fresh?' · '+tr('НОВЕ'):'')
    const seconds=activeSeconds(),target=nextTuning(seconds)
    goal.textContent=target?tuningAward(target)+' · '+Math.ceil((target-seconds)/60)+tr(' хв'):panel.heading.textContent
    if(!details.open)return
    const index=carIndex(p),hex=hexOf(coatOf(p))
    sample(fallback,hex??factory[index][1],code)
    live?.show(index,hex,code)
  },{player:p,route:g=>{telemetry?.used('garage-route',g.id);mark(g.p)}})
  details.append(summary,view,panel.root)
  host.after(details)
  function refresh(){
    details.hidden=!available()
    shortcut.hidden=details.open||details.hidden
    directions()
    if(details.hidden)details.open=false
    else panel.refresh(carIndex(p))
  }
  const settings=host.closest('dialog')!
  const available=()=>!p.trip&&!p.ride&&(!p.borrowed||!!p.borrowed.selected)
  let pending=0
  function open(at=0){
    if(!available())return
    if(!settings.open)document.getElementById('menuBtn')!.click()
    if(!settings.open)return
    document.getElementById('tab-transport')!.click()
    pending=at
    details.open=true
    summary.focus({preventScroll:true})
  }
  settings.querySelector('.quickActions')!.after(shortcut,gps)
  shortcut.onclick=()=>open()
  const restore=()=>{
    const seconds=activeSeconds()
    recordEligibility(seconds,hasVipFinishPass())
    factory.forEach((_,i)=>loadTuning(i,seconds))
    refresh()
  }
  restore()
  recordTuning('reward-restored',tuningOf(carIndex(p)))
  settings.addEventListener('zp-pause',refresh)
  window.addEventListener('zp-progress-restored',restore)
  window.addEventListener('zp-badge',()=>{
    recordEligibility(activeSeconds(),hasVipFinishPass())
    refresh()
  })
  window.addEventListener('zp-reward-drive',()=>{
    if(available())recordTuning('reward-drive',tuningOf(carIndex(p)))
  })
  // A paused city still owns its GPU resources. Release the preview on tab
  // change or resume, including a late worker import after the user left.
  const stop=()=>{generation++;live?.stop();live=undefined;view.replaceChildren()}
  settings.addEventListener('close',()=>{details.open=false;stop()})
  const pane=host.closest<HTMLElement>('#pane-transport')!
  new MutationObserver(()=>{if(pane.hidden)details.open=false}).observe(pane,{attributes:true,attributeFilter:['hidden']})
  details.ontoggle=async()=>{
    stop()
    shortcut.hidden=details.open||!available()
    directions()
    if(!details.open){pending=0;return}
    const ticket=generation,canvas=document.createElement('canvas')
    telemetry?.used('reward-open','tuning')
    view.append(fallback,canvas);fallback.hidden=false
    refresh()
    // Refresh resets the draft, so preview the reward only after the pane opens.
    if(pending){panel.tryFinish(pending);pending=0}
    panel.root.scrollIntoView({block:'nearest'})
    try{
      if(!tuningPreview.load)return
      const {carStage}=await tuningPreview.load()
      if(ticket!==generation)return
      live=carStage(canvas,m=>{
        if(ticket!==generation)return
        fallback.hidden=m.type==='shown'&&m.model===carIndex(p)
        canvas.style.visibility=fallback.hidden?'visible':'hidden'
      })
      if(live)live.show(carIndex(p),hexOf(coatOf(p)),draft)
    }catch{telemetry?.used('reward-failed','tuning-preview')}
  }
  const enter=document.createElement('button')
  enter.id='garageService';enter.type='button';enter.hidden=true
  enter.innerHTML=tr('СТО · Тюнінг')+keyCap('Digit7',document.body.classList.contains('touchUi'))
  enter.onclick=()=>{
    const here=parkedAt(p)
    if(!here)return
    telemetry?.used('garage-open',here.id)
    open()
  }
  document.getElementById('ui')!.append(enter)
  let visible=false
  function garage(){
    const here=parkedAt(p)
    const show=!!here&&!settings.open&&!document.body.classList.contains('gaming')
    if(visible===show)return
    visible=show;enter.hidden=!show
    if(show)telemetry?.used('garage-arrive',here!.id)
  }
  return {refresh,available,open,garage}
}
