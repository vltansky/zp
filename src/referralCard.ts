import {rewards} from './referralRewards.ts'
import {tr} from './i18n.ts'

type Counts={joined:number;played:number}
type Summary=Counts&{opened:number;active:number;seconds:number}
type Title='permanent'|'diamond'|'legend'
type Leaders={top:{nickname:string;score:number;title?:Title}[];rank:number;score:number}
export type Referrals=Counts&{code:string;opened?:number;remaining?:number;title?:Title;report?:{total:Summary;people:(Summary&{nickname:string})[]}}

const time=(seconds:number)=>seconds<3600?Math.round(seconds/60)+' '+tr('хв'):(seconds/3600).toFixed(1)+' '+tr('год')

const badge=(title:Title)=>title==='legend'?tr('Легенда міста'):title==='diamond'?tr('Діамантовий VIP'):tr('VIP назавжди')
const prize=(step:typeof rewards[number])=>'hours' in step?'+'+step.hours+' '+tr('год')+' VIP':badge(step.title)

export const referralSection=()=>`
      <section data-referrals hidden>
        <h3>${tr('Запросіть друзів')}</h3>
        <div class="vipProgress">
          <strong data-balance></strong>
          <p>${tr('З VIP ви отримуєте BMW M5, Audi RS6 і значок біля ніка. Скоро — більше!')}</p>
          <p data-next></p>
          <progress aria-label="${tr('Зараховано друзів')}"></progress>
          <p>${tr('Друг має створити обліковий запис за вашим посиланням і зіграти 10 хвилин після входу. Можна за кілька разів.')}</p>
          <details><summary>${tr('Усі нагороди')}</summary>
            <p>${tr('Години VIP додаються за кожну досягнуту ціль і витрачаються лише під час активної гри.')}</p>
            <dl>${rewards.map(step=>'<div><dt>'+step.goal+'</dt><dd>'+prize(step)+'</dd></div>').join('')}</dl>
          </details>
        </div>
        <form data-referral-form>
          <label for="referralLink">${tr('Ваше посилання')}</label>
          <input id="referralLink" readonly>
          <button type="submit">${tr('Копіювати')}</button>
        </form>
        <dl>
          <div><dt>${tr('Відкрили')}</dt><dd data-opened></dd></div>
          <div><dt>${tr('Зареєструвалися')}</dt><dd data-joined></dd></div>
          <div><dt>${tr('Грали від 10 хвилин')}</dt><dd data-played></dd></div>
        </dl>
        <details data-week><summary>${tr('Лідери тижня')}</summary>
          <p>${tr('Нові зараховані друзі з понеділка, 00:00 UTC.')}</p>
          <dl data-top></dl>
        </details>
        <details data-inviters hidden><summary>${tr('Хто запросив гравців')}</summary>
          <p>${tr('Активні — ті, хто грав за останні 7 днів. Час рахуємо після входу в обліковий запис.')}</p>
          <div data-inviter-list></div>
        </details>
      </section>`

export function showReferrals(panel:HTMLElement,data:Referrals,status:(message:string,error?:boolean)=>void,load:()=>Promise<Leaders>){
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
  link.value=location.origin+'/zp/?ref='+data.code
  link.onfocus=()=>link.select()
  section.querySelector('[data-joined]')!.textContent=String(data.joined)
  section.querySelector('[data-played]')!.textContent=String(data.played)
  form.onsubmit=async event=>{
    event.preventDefault()
    try{
      await navigator.clipboard.writeText(link.value)
      status(tr('Посилання скопійовано.'))
    }catch{
      link.focus()
      status(tr('Не вдалося скопіювати. Виділіть посилання й скопіюйте вручну.'),true)
    }
  }
  const people=section.querySelector<HTMLElement>('[data-inviters]')!
  people.hidden=!data.report?.people.length
  if(data.report){
    const block=(name:string,row:Summary)=>{
      const box=document.createElement('section'),title=document.createElement('h4'),list=document.createElement('dl')
      title.textContent=name
      for(const [label,value] of [[tr('Відкрили'),row.opened],[tr('Зареєструвалися'),row.joined],[tr('Активні'),row.active],
        [tr('Від 10 хвилин'),row.played],[tr('Час у грі'),time(row.seconds)]] as const){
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
