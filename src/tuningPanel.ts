import {hostedAccounts,readSave,writeSave} from './playerSave.ts'
import {openPlayerAccount} from './accountEntry.ts'
import {recordEligibility,tintIds,rimIds} from './tuningEligibility.ts'
import {tr} from './i18n.ts'
import {applyTuning,canUseChrome,loadTuning,tuningOf} from './carTuning.ts'
import {glassTimes,nextTuning,rimOf,rimPaint,rimTimes,tintOf,tuningTime,vipRim} from './tuning.ts'
import {activeSeconds} from './playRewards.ts'
import {telemetry} from './telemetry.ts'

const glass=[tr('Без тонування'),tr('Легке тонування'),tr('Середнє тонування'),tr('Темне тонування')]
const rims=[tr('Стандартні диски'),tr('Чорні диски'),tr('Білі диски'),tr('Бронзові диски'),tr('Золоті диски'),tr('Кобальтовий хром · VIP')]
const clock=(s:number)=>Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')
export const tuningAward=(at:number)=>at===3600?tr('Чорні та білі диски'):glass[glassTimes.findIndex(t=>t===at)]??rims[rimTimes.findIndex(t=>t===at)]
const seenKey='zp-finish-seen'
const seen=new Set<string>()
try{for(const id of readSave(seenKey)?.split(' ')??[])seen.add(id)}catch{/* Keep this session's markers in memory. */}
const remaining=(target:number,seconds:number)=>tr('Залишилось')+' '+Math.ceil((target-seconds)/60)+tr(' хв')
export function recordTuning(action:string,code:number){
  if(tintOf(code))telemetry?.used(action,tintIds[tintOf(code)])
  if(rimOf(code))telemetry?.used(action,rimIds[rimOf(code)])
}
export function tuningPanel(preview:(code:number)=>void){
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
  function row(wheel:boolean){
    const group=document.createElement('div')
    group.className='finishes'
    const label=document.createElement('span')
    label.textContent=wheel?tr('Диски'):tr('Скло')
    group.append(label)
    root.append(group)
    return (wheel?rims:glass).map((name,i)=>{
      const id=(wheel?rimIds:tintIds)[i]
      const b=button(group,'',()=>{
        draft=wheel?tintOf(draft)+i*4:rimOf(draft)*4+i
        if(b.dataset.fresh){
          seen.add(id)
          try{writeSave(seenKey,[...seen].join(' '))}catch{/* Session-only when storage is blocked. */}
        }
        telemetry?.used('reward-preview',id||(wheel?'rim-stock':'tint-stock'))
        draw(name)
      })
      b.style.setProperty('--finish',i?wheel?'#'+rimPaint[i].toString(16):['','#819ca8','#435963','#121a21'][i]:'#a9afb2')
      b.className=wheel?'rim':'film'
      if(!i)b.classList.add('original')
      if(wheel&&i===5)b.dataset.vip='VIP'
      return {b,id,name,at:(wheel?rimTimes:glassTimes)[i]}
    })
  }
  const panes=row(false),wheels=row(true)
  const line=document.createElement('div'),note=document.createElement('span')
  line.className='tuneActions'
  note.setAttribute('role','status')
  line.append(note);root.append(line)
  const reset=button(line,tr('Скинути'),()=>{draft=0;draw()})
  const apply=button(line,tr('Застосувати'),()=>{
    if(vipRim(draft)&&!canUseChrome()){
      if(hostedAccounts){telemetry?.used('reward-open','tuning-vip');openPlayerAccount('vip')}
      return
    }
    if(!applyTuning(index,draft)){note.textContent=tr('Не збережено');telemetry?.used('reward-failed','tuning');return}
    if(draft)recordTuning('reward-equip',draft)
    else telemetry?.used('reward-remove','tuning')
    draw(tr('Збережено'))
  })
  function draw(message=''){
    const next=nextTuning(seconds),at=tuningTime(draft)
    heading.textContent=next?tuningAward(next)+' · '+clock(seconds)+' / '+clock(next)+' · '+remaining(next,seconds):tr('Усі модифікації відкрито')
    progress.hidden=!next
    progress.max=next??1;progress.value=seconds
    for(const list of [panes,wheels])list.forEach(({b,id,name,at},i)=>{
      const locked=at>seconds||!!b.dataset.vip&&!canUseChrome()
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
      b.setAttribute('aria-pressed',String((list===panes?tintOf(draft):rimOf(draft))===i))
      b.classList.toggle('paintLocked',locked)
    })
    const vip=vipRim(draft)&&!canUseChrome()
    note.textContent=vip?rims[5]:at>seconds?tuningAward(at)+' · '+remaining(at,seconds):message
    reset.disabled=!draft
    apply.textContent=vip&&hostedAccounts?tr('Отримати VIP'):tr('Застосувати')
    apply.disabled=vip?!hostedAccounts:draft===tuningOf(index)||at>seconds
    preview(draft)
  }
  return {root,heading,
    tryFinish(at:number){
      const item=[...panes,...wheels].find(item=>item.at===at)
      if(!item||at>seconds)return
      item.b.click()
      item.b.focus({preventScroll:true})
    },
    refresh(car:number){
      index=car;seconds=activeSeconds();draft=loadTuning(index,seconds)
      recordEligibility(seconds,canUseChrome())
      draw()
    }
  }
}
