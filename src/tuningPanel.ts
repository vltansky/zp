import {garageAt,nearestGarage,parkedAt,type Garage} from './tuningGarages.ts'
import type {Player} from './motion.ts'
import {hostedAccounts,readSave,writeSave} from './playerSave.ts'
import {planKey} from './carLook.ts'
import {factory} from './palette.ts'
import {openPlayerAccount} from './accountEntry.ts'
import {recordEligibility,tintIds,rimIds,bodyIds} from './tuningEligibility.ts'
import {tr} from './i18n.ts'
import {applyTuning,hasVipFinishPass,loadTuning,tuningOf} from './carTuning.ts'
import {validTuning,bodyOf,bodyTimes,glassTimes,nextTuning,rimOf,rimPaint,rimTimes,tintOf,tuningCode,tuningTime,needsVip,vipRim} from './tuning.ts'
import {activeSeconds} from './playRewards.ts'
import {telemetry} from './telemetry.ts'

const glass=[tr('Без тонування'),tr('Легке тонування'),tr('Середнє тонування'),tr('Темне тонування')]
const rims=[tr('Стандартні диски'),tr('Чорні диски'),tr('Білі диски'),tr('Бронзові диски'),tr('Золоті диски'),tr('Кобальтовий хром · VIP'),tr('Хромовані диски')]
const bodies=[tr('Заводський кузов'),tr('Чорний капот'),tr('Подвійні смуги'),tr('Карбон · VIP')]
const clock=(s:number)=>Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')
export const tuningAward=(at:number)=>{
  if(at===3600)return tr('Чорні та білі диски')
  const body=bodyTimes.findIndex(t=>t===at),tint=glassTimes.findIndex(t=>t===at),rim=rimTimes.findIndex(t=>t===at)
  return body>0?bodies[body]:tint>0?glass[tint]:rim>0?rims[rim]:tr('Тюнінг')
}
const seenKey='zp-finish-seen'
const seen=new Set<string>()
try{for(const id of readSave(seenKey)?.split(' ')??[])seen.add(id)}catch{/* Keep this session's markers in memory. */}
const remaining=(target:number,seconds:number)=>tr('Залишилось')+' '+Math.ceil((target-seconds)/60)+tr(' хв')
export function recordTuning(action:string,code:number){
  if(tintOf(code))telemetry?.used(action,tintIds[tintOf(code)])
  if(rimOf(code))telemetry?.used(action,rimIds[rimOf(code)])
  if(bodyOf(code))telemetry?.used(action,bodyIds[bodyOf(code)])
}
// The lobby has no driver. Only a live car can author a saved setup.
export function tuningPanel(preview:(code:number)=>void,service?:{player:Player;route:(g:Garage)=>void}){
  // A look chosen in the menu waits for the garage, also after the game was closed.
  const plans=new Map<number,number>()
  function plan(code?:number){
    if(code===undefined)plans.delete(index)
    else plans.set(index,code)
    try{writeSave(planKey(factory[index][0]),code===undefined?'':String(code))}catch{/* It waits until the page closes. */}
  }
  function planned(){
    if(!plans.has(index))try{
      const text=readSave(planKey(factory[index][0]))
      if(text)plans.set(index,Number(text))
    }catch{/* Nothing was kept. */}
    return plans.get(index)
  }
  const choose=()=>{
    if(draft===tuningOf(index))plan()
    else if(validTuning(draft,seconds,hasVipFinishPass()))plan(draft)
  }
  const root=document.createElement('div')
  root.className='tuning'
  const heading=document.createElement('strong'),progress=document.createElement('progress')
  progress.setAttribute('aria-label',tr('До наступної модифікації'))
  root.append(heading,progress)
  let index=0,draft=0,seconds=0
  const button=(host:HTMLElement,text:string,click:()=>void)=>{
    const b=document.createElement('button')
    b.type='button';b.textContent=text;b.onclick=click;host.append(b)
    return b
  }
  function row(kind:'glass'|'rim'|'body'){
    const wheel=kind==='rim',body=kind==='body'
    const names=wheel?rims:body?bodies:glass
    const ids=wheel?rimIds:body?bodyIds:tintIds
    const times=wheel?rimTimes:body?bodyTimes:glassTimes
    const swatches=body?['','#15171b','#34424e','#34424e']:['','#819ca8','#435963','#121a21']
    const group=document.createElement('div')
    group.className='finishes'
    const label=document.createElement('span')
    label.textContent=wheel?tr('Диски'):body?tr('Кузов'):tr('Скло')
    group.append(label)
    root.append(group)
    return names.map((name,i)=>{
      const id=ids[i]
      const b=button(group,'',()=>{
        draft=tuningCode(kind==='glass'?i:tintOf(draft),wheel?i:rimOf(draft),body?i:bodyOf(draft))
        if(b.dataset.fresh){
          seen.add(id)
          try{writeSave(seenKey,[...seen].join(' '))}catch{/* Session-only when storage is blocked. */}
        }
        telemetry?.used('reward-preview',id||(wheel?'rim-stock':body?'body-stock':'tint-stock'))
        choose()
        draw(name)
      })
      if(i)b.style.setProperty('--finish',wheel?'#'+rimPaint[i].toString(16):swatches[i])
      b.className=wheel?'rim':body?'bodyFinish':'film'
      if(!i)b.classList.add('original')
      if(needsVip(tuningCode(0,wheel?i:0,body?i:0)))b.dataset.vip='VIP'
      if(id)b.dataset.finish=id
      return {b,id,name,at:times[i]}
    })
  }
  const panes=row('glass'),wheels=row('rim'),finishes=row('body')
  const line=document.createElement('div'),note=document.createElement('span')
  line.className='tuneActions'
  note.setAttribute('role','status')
  line.append(note);root.append(line)
  const reset=button(line,tr('Скинути'),()=>{draft=0;choose();draw()})
  const apply=button(line,tr('Застосувати'),()=>{
    if(needsVip(draft)&&!hasVipFinishPass()){
      if(hostedAccounts){telemetry?.used('reward-open','tuning-vip');openPlayerAccount('vip')}
      return
    }
    if(!service)return
    const garage=parkedAt(service.player)
    if(!garage){
      if(!validTuning(draft,seconds,hasVipFinishPass()))return
      plan(draft)
      service.route(nearestGarage(service.player))
      return
    }
    if(!applyTuning(index,draft,service.player)){note.textContent=tr('Не збережено');telemetry?.used('reward-failed','tuning');return}
    plan()
    telemetry?.used('garage-fit',garage.id)
    if(draft)recordTuning('reward-equip',draft)
    else telemetry?.used('reward-remove','tuning')
    draw(tr('Збережено'))
  })
  function draw(message=''){
    const next=nextTuning(seconds),at=tuningTime(draft)
    heading.textContent=next?tuningAward(next)+' · '+clock(seconds)+' / '+clock(next)+' · '+remaining(next,seconds):tr('Усі модифікації відкрито')
    progress.hidden=!next
    progress.max=next??1;progress.value=seconds
    for(const list of [panes,wheels,finishes])list.forEach(({b,id,name,at},i)=>{
      const locked=at>seconds||!!b.dataset.vip&&!hasVipFinishPass()
      if(id&&!locked&&!seen.has(id))b.dataset.fresh=tr('НОВЕ')
      else delete b.dataset.fresh
      b.querySelector('small')?.remove()
      if(b.dataset.fresh){
        const tag=document.createElement('small')
        tag.textContent=b.dataset.fresh
        b.append(tag)
      }
      b.title=name+(at>seconds?' · '+clock(at):'')
      b.setAttribute('aria-label',b.title+(b.dataset.fresh?' · '+b.dataset.fresh:''))
      b.setAttribute('aria-pressed',String((list===panes?tintOf(draft):list===wheels?rimOf(draft):bodyOf(draft))===i))
      b.classList.toggle('paintLocked',locked)
    })
    const vip=needsVip(draft)&&!hasVipFinishPass()
    note.textContent=vip?(vipRim(draft)?rims[5]:bodies[3]):at>seconds?tuningAward(at)+' · '+remaining(at,seconds):message
    reset.disabled=!draft
    const here=service&&parkedAt(service.player)
    const nearest=service&&nearestGarage(service.player)
    const close=service&&garageAt(service.player)
    if(!vip&&at<=seconds&&!message)note.textContent=here?here.name:close?tr('Зупиніться за кермом свого авто'):nearest?.name??tr('Встановлення на СТО')
    apply.textContent=vip&&hostedAccounts?tr('Отримати VIP'):here?tr('Встановити'):service?tr('GPS до СТО'):tr('На СТО')
    apply.disabled=vip?!hostedAccounts:!service||at>seconds||(here?draft===tuningOf(index):!!close)
    preview(draft)
  }
  return {root,heading,
    tryFinish(at:number){
      const item=[...panes,...wheels,...finishes].find(item=>item.at===at)
      if(!item||at>seconds)return
      item.b.click()
      item.b.focus({preventScroll:true})
    },
    refresh(car:number){
      index=car;seconds=activeSeconds();draft=loadTuning(index,seconds)
      // Keep the preview while driving to the shop, separately for each car.
      const waiting=planned()
      if(waiting!==undefined&&validTuning(waiting,seconds,hasVipFinishPass()))draft=waiting
      recordEligibility(seconds,hasVipFinishPass())
      draw()
    }
  }
}
