import {sample,tuningPreview} from './tuningPreview.ts'
import {tuningPanel,recordTuning} from './tuningPanel.ts'
import {loadTuning,tuningOf} from './carTuning.ts'
import {carIndex} from './carChoice.ts'
import {coatOf,hexOf,factory} from './carCoat.ts'
import {activeSeconds} from './playRewards.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'
import type {Player} from './motion.ts'
import type {carStage} from './carStage.ts'

export function tuningMenu(host:HTMLElement,p:Player){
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
  const panel=tuningPanel(code=>{
    draft=code
    next.textContent=panel.heading.textContent
    if(!details.open)return
    const index=carIndex(p),hex=hexOf(coatOf(p))
    sample(fallback,hex??factory[index][1],code)
    live?.show(index,hex,code)
  })
  details.append(summary,view,panel.root)
  host.after(details)
  function refresh(){
    details.hidden=!!(p.trip||p.ride||p.borrowed&&!p.borrowed.selected)
    if(details.hidden)details.open=false
    else panel.refresh(carIndex(p))
  }
  const settings=host.closest('dialog')!
  const restore=()=>{
    const seconds=activeSeconds()
    factory.forEach((_,i)=>loadTuning(i,seconds))
    refresh()
  }
  restore()
  recordTuning('reward-restored',tuningOf(carIndex(p)))
  settings.addEventListener('zp-pause',refresh)
  window.addEventListener('zp-progress-restored',restore)
  window.addEventListener('zp-badge',refresh)
  window.addEventListener('zp-reward-drive',()=>{
    if(!details.hidden&&(!p.borrowed||p.borrowed.selected))recordTuning('reward-drive',tuningOf(carIndex(p)))
  })
  // A paused city still owns its GPU resources. Release the preview on tab
  // change or resume, including a late worker import after the user left.
  const stop=()=>{generation++;live?.stop();live=undefined;view.replaceChildren()}
  settings.addEventListener('close',()=>{details.open=false;stop()})
  const pane=host.closest<HTMLElement>('#pane-transport')!
  new MutationObserver(()=>{if(pane.hidden)details.open=false}).observe(pane,{attributes:true,attributeFilter:['hidden']})
  details.ontoggle=async()=>{
    stop()
    if(!details.open)return
    const ticket=generation,canvas=document.createElement('canvas')
    telemetry?.used('reward-open','tuning')
    view.append(fallback,canvas);fallback.hidden=false
    refresh()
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
  return refresh
}
