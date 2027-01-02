import {equipTitle} from './rewardActions.ts'
import {icon} from './controlIcons.ts'
import {locale,tr} from './i18n.ts'
import {discoveryIds,type AccountProgress} from './accountProgress.ts'
import {badges,timeAwards} from './playerBadges.ts'
import {allHours,unlimited} from './playRewards.ts'
import {playerStore,titleKey} from './playerSave.ts'
import {statsSummary} from './playerStats.ts'
import {carLabel} from './transport.ts'

const unit=(name:string)=>new Intl.NumberFormat(locale,{style:'unit',unit:name,maximumFractionDigits:1})
const metres=unit('meter'),km=unit('kilometer'),hours=unit('hour'),minutes=unit('minute'),seconds=unit('second')

function duration(value:number){
  if(value<60)return seconds.format(Math.floor(value))
  const h=Math.floor(value/3600),m=Math.floor(value/60)%60
  return [h&&hours.format(h),m&&minutes.format(m)].filter(Boolean).join(' ')
}

export function showReward(root:HTMLElement,seconds:number){
  const next=timeAwards(seconds).find(b=>!b.earned)
  root.replaceChildren()
  if(!next){
    root.textContent=tr('Усі нагороди за час у грі отримано')
    return
  }
  const name=document.createElement('strong'),left=document.createElement('small'),bar=document.createElement('progress')
  name.textContent=next.title+' · '+next.hint
  const remaining=next.target-seconds
  left.textContent=tr('Залишилось')+' '+duration(remaining<60?Math.ceil(remaining):Math.ceil(remaining/60)*60)
  bar.max=next.target
  bar.value=seconds
  bar.setAttribute('aria-label',tr('Наступна нагорода')+' · '+name.textContent)
  root.append(name,bar,left)
}

export function showMilestones(panel:HTMLElement,data:AccountProgress,status:(message:string,error?:boolean)=>void){
  const stats=statsSummary(data['zp-stats'])
  const text=(field:string,value:string)=>{panel.querySelector('[data-'+field+']')!.textContent=value}
  text('distance',stats.metres<1000?metres.format(Math.floor(stats.metres)):km.format(stats.metres/1000))
  text('playtime',duration(stats.seconds))
  text('favourite',stats.car?carLabel(stats.car):'—')
  text('places',String(discoveryIds(data).size))
  showReward(panel.querySelector('[data-reward]')!,unlimited()?allHours:stats.seconds)
  const all=badges(data)
  const earned=all.filter(b=>b.earned)
  const section=panel.querySelector<HTMLDetailsElement>('[data-achievements]')!
  section.open=false
  text('earned',earned.length+' / '+all.length)
  const list=section.querySelector('[data-awards]')!
  const selected=panel.querySelector<HTMLElement>('[data-title]')!
  const buttons=new Map<string,HTMLButtonElement>()
  function show(id:string){
    const active=earned.find(b=>b.id===id)
    selected.hidden=!active
    selected.textContent=active?.title??''
    for(const [key,button] of buttons){
      const on=active?.id===key
      button.setAttribute('aria-pressed',String(on))
      button.querySelector('span')!.textContent=on?tr('Зняти титул'):tr('Обрати титул')
    }
  }
  // Earned titles keep their catalogue order even as new badges unlock.
  list.replaceChildren(...[...earned,...all.filter(b=>!b.earned)].map(b=>{
    const button=document.createElement('button')
    button.type='button'
    button.dataset.award=b.id
    button.disabled=!b.earned
    button.innerHTML=icon(b.icon)+'<strong></strong><small></small><span></span>'
    button.querySelector('strong')!.textContent=b.title
    button.querySelector('small')!.textContent=b.hint
    if(b.earned){
      buttons.set(b.id,button)
      button.onclick=()=>{
        const id=button.getAttribute('aria-pressed')==='true'?'':b.id
        try{
          equipTitle(id)
          show(id)
        }catch{status(tr('Не вдалося зберегти титул.'),true)}
      }
    }
    return button
  }))
  show(playerStore.getItem(titleKey)??'')
}
