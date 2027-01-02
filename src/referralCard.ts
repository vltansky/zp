import {gameUrl} from './gameUrl.ts'
import {icon} from './controlIcons.ts'
import {sharedInvite} from './guestReferral.ts'
import {referralStep} from './referralFunnel.ts'
import {rewards} from './referralRewards.ts'
import {tr} from './i18n.ts'

type Counts={joined:number;played:number}
type Summary=Counts&{opened:number;active:number;seconds:number}
type Title='permanent'|'diamond'|'legend'
type Leaders={top:{nickname:string;score:number;title?:Title}[];rank:number;score:number}
export type Referrals=Counts&{code:string;opened?:number;remaining?:number;title?:Title;report?:{total:Summary;people:(Summary&{nickname:string})[]}}

const time=(seconds:number)=>seconds<3600?Math.round(seconds/60)+' '+tr('хв'):(seconds/3600).toFixed(1)+' '+tr('год')

const badge=(title:Title)=>title==='legend'?tr('Легенда міста'):title==='diamond'?tr('Діамантовий VIP'):tr('VIP назавжди')
const prize=(step:typeof rewards[number])=>'hours' in step?'+'+(step.hours<1?step.hours*60+' '+tr('хв'):step.hours+' '+tr('год'))+' VIP':badge(step.title)

const benefits=()=>tr('VIP відкриває BMW M5 та Audi RS6, робить лелеку золотим, а гелікоптер малиновим і додає значок біля ніка.')
const rules=()=>tr('Новий друг за вашим посиланням зараховується один раз. Гостю потрібно 15 хвилин руху в грі, після реєстрації — 10 хвилин активної гри.')
const promote=()=>tr('Додайте посилання до допису в Threads, Instagram, TikTok чи Telegram.')
const milestones=()=>`
  <details class="vipRewards"><summary>${tr('Усі нагороди')}</summary>
    <dl>${rewards.map(step=>'<div><dt>'+step.goal+' '+(step.goal===1?tr('друг'):tr('друзів'))+'</dt><dd>'+prize(step)+'</dd></div>').join('')}</dl>
  </details>`

export const vipIntro=()=>`
    <div data-vip-intro hidden>
      <div class="vipProgress">
        <strong>${tr('30 хвилин VIP')}</strong>
        <b>${tr('за першого друга')}</b>
        <p>${benefits()}</p>
        ${milestones()}
      </div>
      <p>${rules()}</p>
      <p class="vipTime">${tr('Час VIP витрачається лише під час гри.')}</p>
      <p class="vipPost">${promote()}</p>
    </div>`

export const referralSection=()=>`
      <section data-referrals hidden>
        <h3>${tr('Запросіть друзів')}</h3>
        <div class="vipProgress">
          <strong data-balance></strong>
          <p data-next></p>
          <progress aria-label="${tr('Зараховано друзів')}"></progress>
          <p>${benefits()}</p>
          <p class="vipTime">${tr('Час VIP витрачається лише під час гри.')}</p>
          ${milestones()}
        </div>
        <p>${rules()}</p>
        <p class="vipPost">${promote()}</p>
        <div class="vipActions">
          <button type="button" data-share-post>${icon('share')}${tr('Поділитися')}</button>
          <button type="button" data-copy-post>${tr('Скопіювати допис')}</button>
        </div>
        <p data-post-status role="status"></p>
        <form data-referral-form>
          <label for="referralLink">${tr('Ваше посилання')}</label>
          <input id="referralLink" readonly>
          <button type="submit">${tr('Копіювати')}</button>
        </form>
        <dl>
          <div><dt>${tr('Відкрили')}</dt><dd data-opened></dd></div>
          <div><dt>${tr('Приєдналися')}</dt><dd data-joined></dd></div>
          <div><dt>${tr('Зараховано')}</dt><dd data-played></dd></div>
        </dl>
        <details data-week><summary>${tr('Лідери тижня')}</summary>
          <p>${tr('Нові зараховані друзі з понеділка, 00:00 UTC.')}</p>
          <dl data-top></dl>
        </details>
        <details data-inviters hidden><summary>${tr('Хто запросив гравців')}</summary>
          <p>${tr('Активні — ті, хто грав за останні 7 днів. Гостей додаємо після 15 хвилин руху.')}</p>
          <div data-inviter-list></div>
        </details>
      </section>`

export function showReferrals(panel:HTMLElement,data:Referrals,load:()=>Promise<Leaders>){
  const section=panel.querySelector<HTMLElement>('[data-referrals]')!
  const form=section.querySelector('form')!,link=form.querySelector('input')!
  const get=(key:string)=>section.querySelector<HTMLElement>('[data-'+key+']')!
  const next=rewards.find(step=>step.goal>data.played)
  const left=Math.ceil((data.remaining??0)/60)
  get('balance').textContent=data.title?badge(data.title):left?
    tr('Залишок VIP')+' · '+Math.floor(left/60)+' '+tr('год')+' '+left%60+' '+tr('хв'):tr('VIP за запрошення')
  get('next').textContent=next?data.played+' / '+next.goal+' → '+prize(next):tr('Усі нагороди отримано')
  const progress=section.querySelector('progress')!
  progress.max=next?.goal??1000
  progress.value=data.played
  get('opened').textContent=String(data.opened??0)
  const weekly=get('week') as HTMLDetailsElement,top=get('top')
  weekly.open=false
  top.replaceChildren()
  weekly.ontoggle=async()=>{
    if(!weekly.open)return
    top.textContent=tr('Завантаження…')
    try{
      const list=await load()
      const line=(name:string,score:number)=>{
        const row=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd')
        label.textContent=name
        value.textContent=String(score)
        row.append(label,value)
        return row
      }
      top.replaceChildren(...list.top.map((p,i)=>line((i+1)+'. '+(p.nickname||tr('Гість'))+(p.title?' · '+badge(p.title):''),p.score)),
        line(tr('Ваше місце')+' · '+(list.rank||'—'),list.score))
    }catch{top.textContent=tr('Не вдалося завантажити рейтинг.')}
  }
  link.value=gameUrl+'?ref='+data.code
  link.onfocus=()=>link.select()
  section.querySelector('[data-joined]')!.textContent=String(data.joined)
  section.querySelector('[data-played]')!.textContent=String(data.played)
  const feedback=get('post-status'),share=get('share-post')
  const text=tr('Хто зі мною на прогулянку Запоріжжям? Заходьте за посиланням і грайте без реєстрації!')
  feedback.textContent=''
  const copy=async(post:boolean)=>{
    try{
      await navigator.clipboard.writeText(post?text+'\n'+link.value:link.value)
      sharedInvite()
      referralStep('share','copied',post?'post':'link')
      feedback.textContent=post?tr('Допис із посиланням скопійовано.'):tr('Посилання скопійовано.')
    }catch{
      referralStep('share','failed',post?'post':'link')
      link.focus()
      feedback.textContent=tr('Не вдалося скопіювати. Виділіть посилання й скопіюйте вручну.')
    }
  }
  share.hidden=typeof navigator.share!=='function'
  share.onclick=async()=>{
    feedback.textContent=''
    try{await navigator.share({text,url:link.value});sharedInvite();referralStep('share','handoff','native')}
    catch(error){
      referralStep('share',(error as Error).name==='AbortError'?'cancel':'failed','native')
      if((error as Error).name!=='AbortError')feedback.textContent=tr('Не вдалося поділитися. Скопіюйте допис.')
    }
  }
  get('copy-post').onclick=()=>copy(true)
  form.onsubmit=event=>{
    event.preventDefault()
    void copy(false)
  }
  const people=section.querySelector<HTMLElement>('[data-inviters]')!
  people.hidden=!data.report?.people.length
  if(data.report){
    const block=(name:string,row:Summary)=>{
      const box=document.createElement('section'),title=document.createElement('h4'),list=document.createElement('dl')
      title.textContent=name
      for(const [label,value] of [[tr('Відкрили'),row.opened],[tr('Приєдналися'),row.joined],[tr('Активні'),row.active],
        [tr('Зараховано'),row.played],[tr('Час у грі'),time(row.seconds)]] as const){
        const cell=document.createElement('div'),term=document.createElement('dt'),number=document.createElement('dd')
        term.textContent=label
        number.textContent=String(value)
        cell.append(term,number)
        list.append(cell)
      }
      box.append(title,list)
      return box
    }
    people.querySelector('[data-inviter-list]')!.replaceChildren(block(tr('Усього'),data.report.total),
      ...data.report.people.map(row=>block(row.nickname||tr('Гість'),row)))
  }
  section.hidden=false
}
